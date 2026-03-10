// ===== CONSTANTS & GLOBAL VARS =====
var TRANSACTIONS = [];

const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const CAT_LABELS = { pos: 'POS/Alışveriş', atm: 'ATM', transfer: 'Havale/EFT', yatirim: 'Yatırım', doviz: 'Döviz', fatura: 'Fatura/Komisyon', maas: 'Maaş', gelir: 'Gelir', diger: 'Diğer', onakira: 'Onakira (Yusuf)', harclik: 'Harçlık' };
const CAT_COLORS = { pos: '#ff6b6b', atm: '#ffd93d', transfer: '#6c9bff', yatirim: '#a855f7', doviz: '#fb923c', fatura: '#ec4899', maas: '#34d399', gelir: '#00d4aa', diger: '#8888a8', onakira: '#facc15', harclik: '#818cf8' };
const EXCLUDED_CATS = ['yatirim', 'doviz']; // excluded from main "Genel" view
const PER_PAGE = 25;

// ===== STATE =====
let currentTab = 'genel';
let currentMonth = 'all';
let currentPage = 1;
let searchQuery = '';
let monthlyChartInstance = null;
let categoryChartInstance = null;
let incomeCategoryChartInstance = null;
let subChartInstance = null;

// ===== HELPERS =====
// Türk sayı formatını parse et: 24.000,00 → 24000.00
function parseTurkishNumber(str) {
    let s = str.trim();
    // Binlik ayırıcı noktaları kaldır, ondalık virgülü noktaya çevir
    s = s.replace(/\./g, '').replace(',', '.').replace(/[^\-\d.]/g, '');
    return s;
}
function fmt(n) {
    return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(n));
}
function parseDate(d) { const [day, mon, yr] = d.split('.'); return new Date(yr, mon - 1, day); }
function getMonthKey(d) { const dt = parseDate(d); return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0'); }
function getMonthLabel(key) { const [y, m] = key.split('-'); return MONTHS_TR[parseInt(m) - 1] + ' ' + y; }

// Get transactions for "Genel" tab (EXCLUDING yatırım & döviz)
function getGenelData() {
    return TRANSACTIONS.filter(t => !EXCLUDED_CATS.includes(t.category));
}

function getFiltered() {
    let data = currentTab === 'genel' ? getGenelData() :
        TRANSACTIONS.filter(t => t.category === currentTab);
    if (currentMonth !== 'all') data = data.filter(t => getMonthKey(t.date) === currentMonth);
    if (searchQuery) {
        const q = searchQuery.toLowerCase();
        data = data.filter(t => t.description.toLowerCase().includes(q) || t.date.includes(q) || String(t.amount).includes(q));
    }
    return data;
}

// ===== TAB SWITCHING =====
function switchTab(tab) {
    currentTab = tab;
    currentMonth = 'all';
    currentPage = 1;
    searchQuery = '';
    const searchBox = document.getElementById('searchBox');
    if (searchBox) searchBox.value = '';

    document.querySelectorAll('.main-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.main-tab').forEach(b => {
        if ((tab === 'genel' && b.textContent.includes('Genel')) ||
            (tab === 'yatirim' && b.textContent.includes('Yatırım')) ||
            (tab === 'doviz' && b.textContent.includes('Döviz'))) b.classList.add('active');
    });

    document.getElementById('tabGenel').style.display = tab === 'genel' ? '' : 'none';
    document.getElementById('tabYatirim').style.display = tab === 'yatirim' ? '' : 'none';
    document.getElementById('tabDoviz').style.display = tab === 'doviz' ? '' : 'none';

    buildMonthFilter();
    render();
}

// ===== MONTH FILTER =====
function buildMonthFilter() {
    const base = currentTab === 'genel' ? getGenelData() : TRANSACTIONS.filter(t => t.category === currentTab);
    const months = [...new Set(base.map(t => getMonthKey(t.date)))].sort();
    const el = document.getElementById('monthFilter');
    let html = '<button class="filter-tab active" onclick="setMonth(\'all\',event)">Tümü</button>';
    months.forEach(m => {
        const [y, mo] = m.split('-');
        const label = MONTHS_TR[parseInt(mo) - 1].substring(0, 3) + ' ' + y.substring(2);
        html += `<button class="filter-tab" onclick="setMonth('${m}',event)">${label}</button>`;
    });
    el.innerHTML = html;
}

function setMonth(m, e) {
    currentMonth = m;
    currentPage = 1;
    document.querySelectorAll('#monthFilter .filter-tab').forEach(b => b.classList.remove('active'));
    if (e && e.target) e.target.classList.add('active');
    render();
}


// ===== GLOBAL OVERVIEW =====
function renderGlobalOverview() {
    const all = TRANSACTIONS.filter(t => t.category !== 'doviz');
    if (TRANSACTIONS.length === 0) {
        document.getElementById('globalOverview').style.display = 'none';
        return;
    }

    const income = all.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const expense = all.filter(t => t.amount < 0).reduce((s, t) => s + t.amount, 0);
    const net = income + expense;
    // En güncel bakiye = tüm işlemlerden (döviz dahil) en yeni işlemin bakiyesi
    const balance = TRANSACTIONS[0].balance;

    document.getElementById('globalIncome').textContent = '+' + fmt(income) + ' ₺';
    document.getElementById('globalExpense').textContent = '-' + fmt(expense) + ' ₺';

    const netEl = document.getElementById('globalNet');
    netEl.textContent = (net >= 0 ? '+' : '') + fmt(net) + ' ₺';
    netEl.style.color = net >= 0 ? 'var(--accent)' : 'var(--danger)';

    document.getElementById('globalBalance').textContent = fmt(balance) + ' ₺';
    document.getElementById('globalOverview').style.display = 'grid';
}

// ===== SUMMARY CARDS =====
function renderSummary(data, targetId) {
    const income = data.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const expense = data.filter(t => t.amount < 0).reduce((s, t) => s + t.amount, 0);
    const net = income + expense;
    const el = document.getElementById(targetId);

    if (currentTab === 'genel') {
        const balance = data.length > 0 ? data[0].balance : 0;
        el.innerHTML = `
      <div class="summary-card income">
        <div class="label">Toplam Gelir</div>
        <div class="value">+${fmt(income)} ₺</div>
        <div class="sub">${data.filter(t => t.amount > 0).length} gelen işlem</div>
      </div>
      <div class="summary-card expense">
        <div class="label">Toplam Gider</div>
        <div class="value">-${fmt(expense)} ₺</div>
        <div class="sub">${data.filter(t => t.amount < 0).length} giden işlem</div>
      </div>
      <div class="summary-card net">
        <div class="label">Net</div>
        <div class="value" style="color:${net >= 0 ? 'var(--accent)' : 'var(--danger)'}">${net >= 0 ? '+' : ''}${fmt(net)} ₺</div>
        <div class="sub">${data.length} toplam işlem</div>
      </div>
      <div class="summary-card balance">
        <div class="label">Güncel Bakiye</div>
        <div class="value">${fmt(balance)} ₺</div>
        <div class="sub">Son bakiye</div>
      </div>`;
    } else {
        const label = currentTab === 'yatirim' ? 'Yatırım' : 'Döviz';
        el.innerHTML = `
      <div class="summary-card expense">
        <div class="label">${label} Hesabına Giden</div>
        <div class="value">-${fmt(expense)} ₺</div>
        <div class="sub">${data.filter(t => t.amount < 0).length} giden işlem</div>
      </div>
      <div class="summary-card income">
        <div class="label">${label} Hesabından Gelen</div>
        <div class="value">+${fmt(income)} ₺</div>
        <div class="sub">${data.filter(t => t.amount > 0).length} gelen işlem</div>
      </div>
      <div class="summary-card net">
        <div class="label">Net ${label}</div>
        <div class="value" style="color:${net >= 0 ? 'var(--accent)' : 'var(--danger)'}">${net >= 0 ? '+' : ''}${fmt(net)} ₺</div>
        <div class="sub">${data.length} toplam işlem</div>
      </div>`;
    }
}

// ===== CHARTS =====
function renderMonthlyChart() {
    const base = getGenelData();
    const months = {};
    const src = currentMonth === 'all' ? base : base.filter(t => getMonthKey(t.date) === currentMonth);
    base.forEach(t => {
        const k = getMonthKey(t.date);
        if (!months[k]) months[k] = { income: 0, expense: 0 };
        if (t.amount > 0) months[k].income += t.amount;
        else months[k].expense += Math.abs(t.amount);
    });
    const keys = Object.keys(months).sort();
    const ctx = document.getElementById('monthlyChart').getContext('2d');
    if (monthlyChartInstance) monthlyChartInstance.destroy();
    monthlyChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: keys.map(getMonthLabel), datasets: [
                { label: 'Gelir', data: keys.map(k => months[k].income), backgroundColor: 'rgba(0,212,170,0.7)', borderRadius: 6 },
                { label: 'Gider', data: keys.map(k => months[k].expense), backgroundColor: 'rgba(255,107,107,0.7)', borderRadius: 6 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#8888a8', font: { family: 'Inter' } } }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fmt(c.raw) + ' ₺' } } },
            scales: { x: { ticks: { color: '#555577', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.04)' } }, y: { ticks: { color: '#555577', callback: v => (v / 1000) + 'K' }, grid: { color: 'rgba(255,255,255,0.04)' } } }
        }
    });
}

function renderCategoryChart() {
    const cats = {};
    let data = getGenelData();
    if (currentMonth !== 'all') data = data.filter(t => getMonthKey(t.date) === currentMonth);
    data.filter(t => t.amount < 0).forEach(t => { cats[t.category] = (cats[t.category] || 0) + Math.abs(t.amount); });
    const entries = Object.entries(cats).sort((a, b) => b[1] - a[1]);
    const ctx = document.getElementById('categoryChart').getContext('2d');
    if (categoryChartInstance) categoryChartInstance.destroy();
    categoryChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: entries.map(e => CAT_LABELS[e[0]] || e[0]),
            datasets: [{ data: entries.map(e => e[1]), backgroundColor: entries.map(e => CAT_COLORS[e[0]] || '#555'), borderWidth: 0, hoverOffset: 8 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '65%',
            plugins: {
                legend: { position: 'right', labels: { color: '#8888a8', font: { family: 'Inter', size: 12 }, padding: 12, usePointStyle: true } },
                tooltip: { callbacks: { label: c => c.label + ': ' + fmt(c.raw) + ' ₺' } }
            }
        }
    });
}

function renderIncomeCategoryChart() {
    const cats = {};
    let data = getGenelData();
    if (currentMonth !== 'all') data = data.filter(t => getMonthKey(t.date) === currentMonth);
    data.filter(t => t.amount > 0).forEach(t => { cats[t.category] = (cats[t.category] || 0) + t.amount; });
    const entries = Object.entries(cats).sort((a, b) => b[1] - a[1]);
    const chartEl = document.getElementById('incomeCategoryChart');
    if (!chartEl) return;
    const ctx = chartEl.getContext('2d');
    if (incomeCategoryChartInstance) incomeCategoryChartInstance.destroy();
    incomeCategoryChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: entries.map(e => CAT_LABELS[e[0]] || e[0]),
            datasets: [{ data: entries.map(e => e[1]), backgroundColor: entries.map(e => CAT_COLORS[e[0]] || '#555'), borderWidth: 0, hoverOffset: 8 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '65%',
            plugins: {
                legend: { position: 'right', labels: { color: '#8888a8', font: { family: 'Inter', size: 12 }, padding: 12, usePointStyle: true } },
                tooltip: { callbacks: { label: c => c.label + ': ' + fmt(c.raw) + ' ₺' } }
            }
        }
    });
}


function renderSubChart(cat, canvasId) {
    const data = TRANSACTIONS.filter(t => t.category === cat);
    const months = {};
    data.forEach(t => {
        const k = getMonthKey(t.date);
        if (!months[k]) months[k] = { income: 0, expense: 0 };
        if (t.amount > 0) months[k].income += t.amount;
        else months[k].expense += Math.abs(t.amount);
    });
    const keys = Object.keys(months).sort();
    const color = cat === 'yatirim' ? { in: 'rgba(168,85,247,0.7)', out: 'rgba(255,107,107,0.7)' } : { in: 'rgba(251,146,60,0.7)', out: 'rgba(255,107,107,0.7)' };
    const ctx = document.getElementById(canvasId).getContext('2d');
    if (subChartInstance) subChartInstance.destroy();
    subChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: keys.map(getMonthLabel), datasets: [
                { label: 'Gelen', data: keys.map(k => months[k].income), backgroundColor: color.in, borderRadius: 6 },
                { label: 'Giden', data: keys.map(k => months[k].expense), backgroundColor: color.out, borderRadius: 6 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#8888a8', font: { family: 'Inter' } } }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fmt(c.raw) + ' ₺' } } },
            scales: { x: { ticks: { color: '#555577', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.04)' } }, y: { ticks: { color: '#555577', callback: v => (v / 1000) + 'K' }, grid: { color: 'rgba(255,255,255,0.04)' } } }
        }
    });
}

// ===== MONTHLY TABLE =====
function renderMonthlyTable() {
    const base = getGenelData();
    const months = {};
    base.forEach(t => {
        const k = getMonthKey(t.date);
        if (!months[k]) months[k] = { income: 0, expense: 0, count: 0 };
        if (t.amount > 0) months[k].income += t.amount;
        else months[k].expense += t.amount;
        months[k].count++;
    });
    const keys = Object.keys(months).sort().reverse();
    const maxIncome = Math.max(...keys.map(k => months[k].income));
    let html = '';
    keys.forEach(k => {
        const m = months[k];
        const net = m.income + m.expense;
        const pct = (m.income / maxIncome * 100).toFixed(0);
        html += `<tr onclick="setMonth('${k}')">
      <td style="font-weight:600">${getMonthLabel(k)}</td>
      <td style="color:var(--accent)">+${fmt(m.income)} ₺</td>
      <td style="color:var(--danger)">-${fmt(m.expense)} ₺</td>
      <td style="color:${net >= 0 ? 'var(--accent)' : 'var(--danger)'}; font-weight:600">${net >= 0 ? '+' : ''}${fmt(net)} ₺</td>
      <td>${m.count}</td>
      <td style="min-width:120px">
        <div class="month-bar"><div class="month-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--accent),var(--info))"></div></div>
      </td></tr>`;
    });
    document.getElementById('monthlyTableBody').innerHTML = html;
}

// ===== TRANSACTIONS TABLE =====
function renderTransactions(data, bodyId, countId, pagId) {
    const total = data.length;
    const pages = Math.ceil(total / PER_PAGE);
    const start = (currentPage - 1) * PER_PAGE;
    const slice = data.slice(start, start + PER_PAGE);

    const countEl = document.getElementById(countId);
    if (countEl) countEl.textContent = `${total} işlem gösteriliyor`;

    let html = '';
    slice.forEach(t => {
        const catClass = 'cat-' + t.category;
        const amtClass = t.amount >= 0 ? 'tx-amount-pos' : 'tx-amount-neg';
        if (currentTab === 'genel') {
            html += `<tr>
        <td class="tx-date">${t.date}</td>
        <td class="tx-desc">${t.description}</td>
        <td><span class="category-badge ${catClass}">${CAT_LABELS[t.category] || t.category}</span></td>
        <td class="${amtClass}" style="text-align:right;white-space:nowrap">${t.amount >= 0 ? '+' : '-'}${fmt(t.amount)} ₺</td>
        <td style="text-align:right;color:var(--text-secondary);white-space:nowrap">${fmt(t.balance)} ₺</td></tr>`;
        } else {
            html += `<tr>
        <td class="tx-date">${t.date}</td>
        <td class="tx-desc">${t.description}</td>
        <td class="${amtClass}" style="text-align:right;white-space:nowrap">${t.amount >= 0 ? '+' : '-'}${fmt(t.amount)} ₺</td>
        <td style="text-align:right;color:var(--text-secondary);white-space:nowrap">${fmt(t.balance)} ₺</td></tr>`;
        }
    });
    document.getElementById(bodyId).innerHTML = html;

    // Pagination
    if (!pagId) return;
    let pagHtml = '';
    if (pages > 1) {
        if (currentPage > 1) pagHtml += `<button class="page-btn" onclick="goPage(${currentPage - 1})">‹</button>`;
        for (let i = 1; i <= pages; i++) {
            if (i === 1 || i === pages || Math.abs(i - currentPage) <= 2)
                pagHtml += `<button class="page-btn${i === currentPage ? ' active' : ''}" onclick="goPage(${i})">${i}</button>`;
            else if (Math.abs(i - currentPage) === 3)
                pagHtml += `<span style="color:var(--text-muted);padding:8px">...</span>`;
        }
        if (currentPage < pages) pagHtml += `<button class="page-btn" onclick="goPage(${currentPage + 1})">›</button>`;
    }
    document.getElementById(pagId).innerHTML = pagHtml;
}

function goPage(p) { currentPage = p; render(); }

// ===== MAIN RENDER =====
function render() {
    renderGlobalOverview();
    const data = getFiltered();

    if (currentTab === 'genel') {
        renderSummary(data, 'summaryCards');
        renderMonthlyChart();
        renderCategoryChart();
        renderIncomeCategoryChart();
        renderMonthlyTable();
        renderTransactions(data, 'txTableBody', 'txCount', 'pagination');
    } else if (currentTab === 'yatirim') {
        renderSummary(data, 'yatirimSummary');
        renderSubChart('yatirim', 'yatirimChart');
        renderTransactions(data, 'yatirimTableBody', 'yatirimTxCount', null);
    } else if (currentTab === 'doviz') {
        renderSummary(data, 'dovizSummary');
        renderSubChart('doviz', 'dovizChart');
        renderTransactions(data, 'dovizTableBody', 'dovizTxCount', null);
    }
}

// ===== MODAL & FILE UPLOAD LOGIC =====
function showUploadModal() {
    console.log("Açılış modal tetiklendi!");
    document.getElementById('uploadModal').style.display = 'flex';
    document.getElementById('uploadStatus').style.display = 'none';
    const fInput = document.getElementById('fileInput');
    if (fInput) fInput.value = '';
}

function hideUploadModal() {
    if (TRANSACTIONS.length > 0) {
        document.getElementById('uploadModal').style.display = 'none';
    } else {
        showStatus('⚠️ Lütfen devam etmek için bir Excel dosyası yükleyin.', 'error');
    }
}

function showStatus(msg, type) {
    const el = document.getElementById('uploadStatus');
    el.textContent = msg;
    el.className = 'upload-status ' + type;
    el.style.display = 'block';
}

function fixTurkish(text) {
    if (!text) return text;
    let res = text;
    const replacements = {
        'ALIÌVER¦Ì': 'ALIŞVERİŞ', 'YURT¦Ã¦': 'YURTİÇİ', 'YURTDIÌI': 'YURTDIŞI',
        '¦ÌYER¦': 'İŞYERİ', '¦■LEM': 'İŞLEM', 'i■lemi': 'işlemi', 'i■lem': 'işlem',
        'Ì': 'Ş', '▄': 'Ü', '²': 'ı', '¦': 'İ', '■': 'ş', '÷': 'ö', '³': 'ü', 'Ã': 'Ç', '­': 'ğ', 'Ä': 'ç'
    };
    for (const [old, nw] of Object.entries(replacements)) {
        res = res.split(old).join(nw);
    }
    return res;
}

function categorizeTx(desc, amount) {
    const d = (desc || '').toUpperCase();
    if (d.includes('YATIRIM') || d.includes('PORTFÖY') || d.includes('HALKA ARZ')) return 'yatirim';
    if (d.includes('DÖVİZ') || d.includes('USD') || d.includes('DOLAR') || d.includes('EUR')) return 'doviz';
    if (d.includes('ATM') && (d.includes('PARA ÇEKME') || d.includes('ÇEK') || d.includes('PARA ÃEKME'))) return 'atm';
    if (d.includes('EFT') || d.includes('FAST') || d.includes('HAVALE') || d.includes('VİRMAN') || d.includes('VIRMAN')) return 'transfer';
    if (d.includes('POS') || d.includes('ALIŞVERİŞ') || d.includes('ALIÌVERÌŞ')) return 'pos';
    if (d.includes('FATURA') || d.includes('AİDAT') || d.includes('BSMV') || d.includes('KOMİSYON') || d.includes('KOMISYON') || d.includes('MESAJ')) return 'fatura';

    if (amount > 0) {
        if (d.includes('YUSUF ÇETİNDAĞ') || d.includes('YUSUF CETINDAG')) return 'onakira';
        if (d.includes('MUSTAFA KARAKUŞ') || d.includes('MUSTAFA KARAKUS')) return 'maas';
        if (d.includes('MAAŞ') || d.includes('MAAS') || d.includes('ÜCRET')) return 'maas';
        if (d.includes('INANDI') || d.includes('İNANDI') || d.includes('TÜRKOĞLU') || d.includes('TURKOGLU') || d.includes('KARAKUŞ') || d.includes('KARAKUS')) return 'harclik';
        return 'gelir';
    } else {
        if (d.includes('MAAŞ') || d.includes('MAAS') || d.includes('ÜCRET')) return 'maas';
    }

    return 'diger';
}

function parseExcelDate(excelDate) {
    // Handling Excel serial dates or string dates
    if (typeof excelDate === 'number') {
        const d = new Date(Math.round((excelDate - 25569) * 86400 * 1000));
        return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
    }
    if (typeof excelDate === 'string') {
        if (excelDate.match(/^\d{2}\.\d{2}\.\d{4}$/)) return excelDate;
        // fallback parsing if needed, but usually ziraat uses dd.mm.yyyy strings in excel exports
        const parts = excelDate.split(/[-/.]/);
        if (parts.length === 3) {
            return `${parts[0].padStart(2, '0')}.${parts[1].padStart(2, '0')}.${parts[2].length === 2 ? '20' + parts[2] : parts[2]}`;
        }
    }
    return '';
}

function processExcelData(data) {
    const workbook = XLSX.read(data, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: true });

    let parsedTxs = [];
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length < 5) continue;

        // Tarih: string "dd.mm.yyyy" veya Excel serial number olabilir
        let dateStr = '';
        const rawDate = row[0];
        if (typeof rawDate === 'number') {
            dateStr = parseExcelDate(rawDate);
        } else {
            dateStr = String(rawDate || '').trim();
        }

        if (!dateStr.match(/^\d{2}\.\d{2}\.\d{4}$/)) continue;

        const descStr = String(row[2] || '').trim();

        // Tutar ve bakiye: raw=true ile number gelir, string gelirse Türk formatı parse et
        let amount, balance;
        if (typeof row[3] === 'number') {
            amount = row[3];
        } else {
            amount = parseFloat(parseTurkishNumber(String(row[3] || '')));
        }
        if (isNaN(amount)) continue;

        if (typeof row[4] === 'number') {
            balance = row[4];
        } else {
            balance = parseFloat(parseTurkishNumber(String(row[4] || ''))) || 0;
        }

        const description = fixTurkish(descStr);
        const category = categorizeTx(description, amount);

        parsedTxs.push({
            date: dateStr,
            fisNo: String(row[1] || ''),
            description: description,
            amount: Math.round(amount * 100) / 100,
            balance: Math.round(balance * 100) / 100,
            category: category
        });
    }

    if (parsedTxs.length === 0) return null;

    parsedTxs.sort((a, b) => {
        const da = a.date.split('.').reverse().join('-');
        const db = b.date.split('.').reverse().join('-');
        return db.localeCompare(da);
    });
    return parsedTxs;
}

function loadTransactions(txs) {
    TRANSACTIONS = txs;
    updateSubtitle();
    document.getElementById('uploadModal').style.display = 'none';
    document.getElementById('mainTabs').style.display = '';
    currentTab = 'genel';
    currentMonth = 'all';
    currentPage = 1;
    buildMonthFilter();
    render();
}

function updateSubtitle() {
    if (TRANSACTIONS.length === 0) return;
    const dates = TRANSACTIONS.map(t => t.date);
    const sorted = dates.slice().sort((a, b) => {
        const da = a.split('.').reverse().join('-');
        const db = b.split('.').reverse().join('-');
        return da.localeCompare(db);
    });
    const sub = document.querySelector('.subtitle');
    if (sub) sub.textContent = 'Ziraat Bankası • ' + sorted[0] + ' - ' + sorted[sorted.length - 1];
}

function handleFileUpload(e) {
    const file = e.target.files ? e.target.files[0] : e;
    if (!file) return;

    showStatus('Dosya okunuyor...', 'success');

    const reader = new FileReader();
    reader.onload = function (evt) {
        try {
            const data = new Uint8Array(evt.target.result);
            const parsedTxs = processExcelData(data);

            if (!parsedTxs) {
                showStatus('Geçerli hesap hareketi bulunamadı. Lütfen Ziraat Bankası excel formatı yüklediğinizden emin olun.', 'error');
                return;
            }

            showStatus(parsedTxs.length + ' işlem başarıyla yüklendi!', 'success');
            setTimeout(() => loadTransactions(parsedTxs), 600);
        } catch (err) {
            console.error("Hata:", err);
            showStatus('Dosya işlenirken hata: ' + err.message, 'error');
        }
    };
    reader.readAsArrayBuffer(file);
}

// Check initial data load — her zaman Excel dosyasını önce oku
async function initApp() {
    // Wire up file input
    const fileInput = document.getElementById('fileInput');
    if (fileInput) {
        fileInput.addEventListener('change', handleFileUpload);
    }

    // Wire up drag & drop
    const uploadZone = document.getElementById('uploadZone');
    if (uploadZone) {
        uploadZone.addEventListener('dragover', function (e) {
            e.preventDefault();
            uploadZone.classList.add('dragover');
        });
        uploadZone.addEventListener('dragleave', function () {
            uploadZone.classList.remove('dragover');
        });
        uploadZone.addEventListener('drop', function (e) {
            e.preventDefault();
            uploadZone.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file && (file.name.endsWith('.xlsx') || file.name.endsWith('.xls'))) {
                handleFileUpload({ target: { files: [file] } });
            } else {
                showStatus('Lütfen .xlsx veya .xls formatında dosya yükleyin.', 'error');
            }
        });
    }

    // Wire up search
    const searchBox = document.getElementById('searchBox');
    if (searchBox) {
        searchBox.addEventListener('input', function () {
            searchQuery = this.value;
            currentPage = 1;
            render();
        });
    }

    // Kök dizindeki Excel dosyasını fetch ile yüklemeyi dene
    let hasData = false;
    try {
        // Dizindeki olası xlsx dosyalarını dene
        const response = await fetch('Hesap_Hareketleri_09032026.xlsx');
        if (response.ok) {
            const buffer = await response.arrayBuffer();
            const data = new Uint8Array(buffer);
            const parsedTxs = processExcelData(data);
            if (parsedTxs && parsedTxs.length > 0) {
                TRANSACTIONS = parsedTxs;
                hasData = true;
                console.log("Excel dosyası otomatik yüklendi: " + parsedTxs.length + " işlem");
            }
        }
    } catch (err) {
        console.log("Excel otomatik yüklenemedi (file:// protokolünde normal), upload gerekli.");
    }

    if (hasData) {
        document.getElementById('uploadModal').style.display = 'none';
        updateSubtitle();
        buildMonthFilter();
        render();
    } else {
        document.getElementById('mainTabs').style.display = 'none';
        showUploadModal();
    }
}

document.addEventListener('DOMContentLoaded', initApp);
