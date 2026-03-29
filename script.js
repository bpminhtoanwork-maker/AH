let bookings = JSON.parse(localStorage.getItem('homestay_db_v15')) || [];
let users = JSON.parse(localStorage.getItem('homestay_users')) || [];
let currentUser = JSON.parse(localStorage.getItem('homestay_current_user')) || null;
const roomsCount = 10;
let weeklyOffset = 0;
let authMode = 'login';

// --- KHỞI TẠO ---
function init() {
    if (currentUser) {
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('main-app').classList.remove('hidden');
        document.getElementById('user-display').innerText = currentUser.name;
        
        const todayStr = new Date().toISOString().split('T')[0];
        document.getElementById('stat-date-picker').value = todayStr;
        document.getElementById('stat-month-picker').value = todayStr.substring(0, 7);
        document.getElementById('detail-date-picker').value = todayStr;
        document.getElementById('detail-month-picker').value = todayStr.substring(0, 7);
        
        renderRooms();
    }
    const rSelect = document.getElementById('bk-room-id');
    if (rSelect) {
        rSelect.innerHTML = "";
        for (let i = 1; i <= roomsCount; i++) rSelect.innerHTML += `<option value="R${i}">Phòng R${i}</option>`;
    }
}

// --- AUTH ---
function toggleAuthMode() {
    authMode = authMode === 'login' ? 'register' : 'login';
    document.getElementById('auth-title').innerText = authMode === 'login' ? 'Đăng nhập hệ thống' : 'Đăng ký tài khoản';
    document.getElementById('register-fields').classList.toggle('hidden', authMode === 'login');
    document.getElementById('auth-btn').innerText = authMode === 'login' ? 'ĐĂNG NHẬN' : 'ĐĂNG KÝ';
}
function handleAuth() {
    const phone = document.getElementById('auth-phone').value.trim();
    if (!phone) return showToast("Nhập SĐT!", "error");
    if (authMode === 'register') {
        const name = document.getElementById('auth-name').value.trim();
        if (!name) return showToast("Nhập tên!", "error");
        users.push({ phone, name });
        localStorage.setItem('homestay_users', JSON.stringify(users));
        showToast("Đăng ký thành công!"); toggleAuthMode();
    } else {
        const user = users.find(u => u.phone === phone);
        if (!user) return showToast("SĐT chưa đăng ký!", "error");
        currentUser = user;
        localStorage.setItem('homestay_current_user', JSON.stringify(user));
        init(); showToast(`Chào ${user.name}!`);
    }
}
function logout() { localStorage.removeItem('homestay_current_user'); location.reload(); }

// --- UI LOGIC ---
function switchTab(tab) {
    ['sec-booking', 'sec-rooms', 'sec-reports'].forEach(s => document.getElementById(s).classList.add('hidden'));
    ['btn-booking', 'btn-rooms', 'btn-reports'].forEach(b => document.getElementById(b).className = 'flex-1 py-4 text-center text-slate-500');
    document.getElementById(`sec-${tab}`).classList.remove('hidden');
    document.getElementById(`btn-${tab}`).className = 'flex-1 py-4 text-center tab-active';
    if (tab === 'rooms') renderRooms();
    if (tab === 'reports') renderReports();
}
function toggleStatPicker() {
    const p = document.getElementById('stat-period').value;
    document.getElementById('stat-date-picker').classList.toggle('hidden', p !== 'day' && p !== 'week');
    document.getElementById('stat-month-picker').classList.toggle('hidden', p !== 'month');
    renderReports();
}
function toggleDetailPicker() {
    const p = document.getElementById('detail-period').value;
    document.getElementById('detail-date-picker').classList.toggle('hidden', p !== 'day');
    document.getElementById('detail-month-picker').classList.toggle('hidden', p !== 'month');
    renderReports();
}

// --- BOOKING LOGIC ---
function autoCalculatePrice() {
    const cin = document.getElementById('bk-in').value, cout = document.getElementById('bk-out').value;
    if (cin && cout) {
        let total = 0, curr = new Date(cin);
        while (curr < new Date(cout)) {
            total += (curr.getDay() === 5 || curr.getDay() === 6) ? 1500000 : 1200000;
            curr.setDate(curr.getDate() + 1);
        }
        document.getElementById('bk-price').placeholder = `Tạm tính: ${total.toLocaleString()}đ`;
    }
}
function addBooking() {
    const name = document.getElementById('bk-name').value.trim(), phone = document.getElementById('bk-phone').value.trim();
    const cin = document.getElementById('bk-in').value, cout = document.getElementById('bk-out').value, rid = document.getElementById('bk-room-id').value;
    if (!name || !cin || !cout) return showToast("Điền đủ thông tin!", "error");
    if (new Date(cin) < new Date().setHours(0,0,0,0)) return showToast("Ngày quá khứ!", "error");
    if (new Date(cout) <= new Date(cin)) return showToast("Ngày trả không hợp lệ!", "error");
    if (bookings.some(b => b.roomId === rid && (new Date(cin) < new Date(b.checkOut) && new Date(cout) > new Date(b.checkIn)))) return showToast("Phòng trùng lịch!", "error");

    let price = parseInt(document.getElementById('bk-price').value);
    if (!price) {
        price = 0; let curr = new Date(cin);
        while (curr < new Date(cout)) { price += (curr.getDay() === 5 || curr.getDay() === 6) ? 1500000 : 1200000; curr.setDate(curr.getDate() + 1); }
    }
    bookings.push({ name, phone, roomId: rid, checkIn: cin, checkOut: cout, source: document.getElementById('bk-source').value, totalPrice: price, id: Date.now() });
    localStorage.setItem('homestay_db_v15', JSON.stringify(bookings));
    showToast(`Đã đặt ${rid}!`); switchTab('rooms');
}

// --- BÁO CÁO (FIXED LOGIC) ---
function renderReports() {
    renderWeeklyGrid();
    renderKPI();
    renderWarnings();
    renderDetailedReport();
}

function renderWeeklyGrid() {
    const table = document.getElementById('table-weekly-grid'), range = document.getElementById('weekly-grid-range');
    table.innerHTML = '';
    let mon = getMonday(new Date()); mon.setDate(mon.getDate() + (weeklyOffset * 7)); mon.setHours(0,0,0,0);
    const dates = []; const header = document.createElement('tr'); header.innerHTML = '<th>Phòng</th>';
    for (let i = 0; i < 7; i++) {
        let d = new Date(mon); d.setDate(mon.getDate() + i);
        const dStr = d.toISOString().split('T')[0]; dates.push(dStr);
        header.innerHTML += `<th>${d.toLocaleDateString('vi-VN', {weekday: 'short', day: '2-digit'})}</th>`;
    }
    table.appendChild(header);
    range.innerText = `${new Date(dates[0]).toLocaleDateString('vi-VN')} - ${new Date(dates[6]).toLocaleDateString('vi-VN')}`;
    for (let r = 1; r <= roomsCount; r++) {
        const rid = `R${r}`, row = document.createElement('tr'); row.innerHTML = `<td class="font-bold text-indigo-700">${rid}</td>`;
        dates.forEach(dt => {
            // FIX LOGIC: Dùng dateObj < b.checkOut để không hiện tên khách vào ngày họ trả phòng
            const b = bookings.find(bk => bk.roomId === rid && (dt >= bk.checkIn && dt < bk.checkOut));
            row.innerHTML += b ? `<td class="cell-booked">${b.name}</td>` : `<td>-</td>`;
        });
        table.appendChild(row);
    }
}

function renderKPI() {
    const period = document.getElementById('stat-period').value, date = document.getElementById('stat-date-picker').value, month = document.getElementById('stat-month-picker').value;
    let rev = 0, sold = 0, count = 0, cap = 10;
    if (period === 'day') {
        bookings.forEach(b => { if (date >= b.checkIn && date < b.checkOut) { sold++; rev += (b.totalPrice / calcNights(b.checkIn, b.checkOut)); } if (b.checkIn === date) count++; });
    } else if (period === 'week') {
        const m = getMonday(date), s = new Date(m); s.setDate(m.getDate() + 7);
        bookings.forEach(b => { 
            let c = new Date(b.checkIn); while(c < new Date(b.checkOut)) { if(c >= m && c < s) { sold++; rev += (b.totalPrice / calcNights(b.checkIn, b.checkOut)); } c.setDate(c.getDate()+1); }
            if(new Date(b.checkIn) >= m && new Date(b.checkIn) < s) count++;
        }); cap = 70;
    } else {
        const days = new Date(month.split('-')[0], month.split('-')[1], 0).getDate();
        bookings.forEach(b => {
            let c = new Date(b.checkIn); while(c < new Date(b.checkOut)) { if(c.toISOString().startsWith(month)) { sold++; rev += (b.totalPrice / calcNights(b.checkIn, b.checkOut)); } c.setDate(c.getDate()+1); }
            if(b.checkIn.startsWith(month)) count++;
        }); cap = days * 10;
    }
    document.getElementById('stat-revenue').innerText = Math.round(rev).toLocaleString() + 'đ';
    document.getElementById('stat-occupancy').innerText = Math.round((sold/cap)*100) + "%";
    document.getElementById('stat-booking-count').innerText = count;
}

function renderWarnings() {
    const today = new Date(); today.setHours(0,0,0,0); const next3 = new Date(today); next3.setDate(today.getDate() + 3);
    const list = document.getElementById('warning-list'); list.innerHTML = "";
    const warns = bookings.filter(b => { const cin = new Date(b.checkIn); return cin >= today && cin <= next3; }).sort((a,b) => a.checkIn.localeCompare(b.checkIn) || a.roomId.localeCompare(b.roomId));
    document.getElementById('section-warning').classList.toggle('hidden', warns.length === 0);
    warns.forEach(b => list.innerHTML += `<div class="bg-white p-3 rounded-xl border-l-4 border-red-500 shadow-sm text-xs font-bold text-red-700">[${b.checkIn}] ${b.roomId}: ${b.name}</div>`);
}

function renderDetailedReport() {
    const p = document.getElementById('detail-period').value, d = document.getElementById('detail-date-picker').value, m = document.getElementById('detail-month-picker').value;
    const body = document.getElementById('rpt-detail-body'); body.innerHTML = "";
    const filtered = bookings.filter(b => p === 'day' ? b.checkIn === d : b.checkIn.startsWith(m));
    filtered.forEach(b => {
        const n = calcNights(b.checkIn, b.checkOut);
        body.innerHTML += `<tr><td class="p-4 font-bold">${b.name}</td><td>${b.phone}</td><td class="text-center font-bold text-indigo-600">${b.roomId}</td><td class="text-center">${b.checkIn}</td><td class="text-center">${b.checkOut}</td><td class="text-center font-bold">${n}</td><td class="text-right p-4 font-bold text-indigo-700">${b.totalPrice.toLocaleString()}đ</td></tr>`;
    });
}

// --- SƠ ĐỒ ---
function renderRooms() {
    const gOcc = document.getElementById('grid-occupied'), gOut = document.getElementById('grid-checkout'), gIn = document.getElementById('grid-checkin');
    gOcc.innerHTML = ''; gOut.innerHTML = ''; gIn.innerHTML = '';
    const now = new Date(), today = now.toISOString().split('T')[0];
    for(let i=1; i<=roomsCount; i++) {
        const rid = `R${i}`;
        const active = bookings.find(b => rid === b.roomId && (today >= b.checkIn && today < b.checkOut));
        const incoming = bookings.find(b => rid === b.roomId && b.checkIn === today && !active);
        if (active) {
            gOcc.innerHTML += createCard(rid, active.name, 'border-red-500');
            if (active.checkOut === today) gOut.innerHTML += createCard(rid, active.name, 'border-orange-500');
        }
        if (incoming) gIn.innerHTML += createCard(rid, incoming.name, 'border-amber-500');
    }
}

// --- HELPERS ---
function calcNights(i, o) { return Math.max(1, Math.ceil((new Date(o) - new Date(i)) / 86400000)); }
function getMonday(d) { d = new Date(d); let day = d.getDay(); return new Date(d.setDate(d.getDate() - day + (day === 0 ? -6 : 1))); }
function createCard(r, n, c) { return `<div class="room-card ${c} p-4 shadow-sm animate-fade-in"><span class="text-xl font-black">${r}</span><p class="font-bold truncate mt-2 text-indigo-700 text-sm">${n}</p></div>`; }
function showToast(m, t='success') {
    const c = document.getElementById('toast-container'), toast = document.createElement('div');
    toast.className = `p-4 rounded-xl text-white shadow-lg bg-${t==='success'?'emerald':'rose'}-500`;
    toast.innerText = m; c.appendChild(toast); setTimeout(() => toast.remove(), 3000);
}
function moveWeeklyGrid(d) { weeklyOffset += d; renderWeeklyGrid(); }
function exportToExcel() {
    const table = document.getElementById('table-detail-export');
    const wb = XLSX.utils.table_to_book(table, {sheet: "BaoCaoLuuTru"});
    XLSX.writeFile(wb, `Homestay_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
}

setInterval(() => { if(document.getElementById('current-time')) document.getElementById('current-time').innerText = new Date().toLocaleString('vi-VN'); }, 1000);
init();