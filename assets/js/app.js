let allLogs = [];
let userProfile = {};
let charts = {};

const moodEmojiMap = {
    'Energized': '😄',
    'Good': '🙂',
    'Tired': '😐',
    'Exhausted': '😫',
    'No Data': '😶'
};

function getActiveUserId() {
    return localStorage.getItem('lifesync_active_user') || sessionStorage.getItem('lifesync_active_user');
}

document.addEventListener('DOMContentLoaded', () => {
    const userId = getActiveUserId();
    if (!userId) {
        window.location.href = 'index.html';
        return;
    }

    lucide.createIcons();
    initTheme();
    initNavigation();

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('monthSelector').value = today.slice(0, 7);
    document.getElementById('dailyDateInput').value = today;

    loadAllData();

    document.getElementById('monthSelector').addEventListener('change', renderAllViews);
    document.getElementById('prevMonthBtn').addEventListener('click', () => shiftMonth(-1));
    document.getElementById('nextMonthBtn').addEventListener('click', () => shiftMonth(1));

    document.getElementById('dailyDateInput').addEventListener('change', (e) => {
        populateDailyForm(e.target.value);
    });

    document.getElementById('dailyLogForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const date = document.getElementById('dailyDateInput').value;
        const sleepTime = document.getElementById('sleepTime').value;
        const wakeTime = document.getElementById('wakeTime').value;
        const [sleepHours, sleepScore, moodLabel] = evaluateSleep(sleepTime, wakeTime);

        const weightVal = document.getElementById('weightKg').value;
        const entry = {
            log_date: date,
            sleep_time: sleepTime,
            wake_time: wakeTime,
            sleep_hours: sleepHours,
            sleep_score: sleepScore,
            mood_label: moodLabel,
            weight_kg: weightVal !== '' ? Number(weightVal) : null,
            workout_type: document.getElementById('workoutType').value,
            income_amount: Number(document.getElementById('incomeAmount').value || 0),
            expense_amount: Number(document.getElementById('expenseAmount').value || 0),
            expense_category: document.getElementById('expenseCategory').value,
            cigarettes: Number(document.getElementById('cigarettes').value || 0),
            beers: Number(document.getElementById('beers').value || 0),
            notes: document.getElementById('notes').value.trim()
        };

        const idx = allLogs.findIndex(l => l.log_date === date);
        if (idx >= 0) allLogs[idx] = entry;
        else allLogs.push(entry);

        allLogs.sort((a, b) => a.log_date.localeCompare(b.log_date));
        localStorage.setItem(`lifesync_logs_${userProfile.id}`, JSON.stringify(allLogs));
        renderAllViews();
    });

    document.getElementById('goalsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const users = JSON.parse(localStorage.getItem('lifesync_users') || '[]');
        const idx = users.findIndex(u => u.id === userProfile.id);
        if (idx >= 0) {
            users[idx].height_cm = Number(document.getElementById('goalHeight').value || 170);
            users[idx].target_weight = Number(document.getElementById('goalWeight').value || 65);
            localStorage.setItem('lifesync_users', JSON.stringify(users));
            loadAllData();
        }
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('lifesync_active_user');
        sessionStorage.removeItem('lifesync_active_user');
        window.location.href = 'index.html';
    });
});

function evaluateSleep(sleepTime, wakeTime) {
    if (!sleepTime || !wakeTime) return [0, 0, 'No Data'];
    const [sh, sm] = sleepTime.split(':').map(Number);
    const [wh, wm] = wakeTime.split(':').map(Number);
    let sMins = sh * 60 + sm;
    let wMins = wh * 60 + wm;
    if (wMins <= sMins) wMins += 1440;

    const hours = Number(((wMins - sMins) / 60).toFixed(2));
    const durationScore = Math.max(0, Math.min(80, 80 - Math.abs(hours - 8.0) * 16));
    const bedtimeBonus = (sh >= 21 && sh <= 23) ? 20 : (sh === 0 ? 12 : 5);
    const score = Math.min(100, Math.round(durationScore + bedtimeBonus));

    let mood = 'Exhausted';
    if (score >= 88) mood = 'Energized';
    else if (score >= 72) mood = 'Good';
    else if (score >= 55) mood = 'Tired';

    return [hours, score, mood];
}

function formatAccountAge(createdAt) {
    const start = new Date(createdAt);
    const now = new Date();
    const totalDays = Math.floor((now - start) / (1000 * 60 * 60 * 24));

    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    let days = now.getDate() - start.getDate();

    if (days < 0) {
        months--;
        days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    }
    if (months < 0) {
        years--;
        months += 12;
    }

    const parts = [];
    if (years > 0) parts.push(`${years} ${years === 1 ? 'Year' : 'Years'}`);
    if (months > 0) parts.push(`${months} ${months === 1 ? 'Month' : 'Months'}`);
    parts.push(`${days} ${days === 1 ? 'Day' : 'Days'}`);

    return { formatted: parts.join(', '), total_days: totalDays };
}

function loadAllData() {
    const userId = getActiveUserId();
    const users = JSON.parse(localStorage.getItem('lifesync_users') || '[]');
    const user = users.find(u => u.id === userId);
    if (!user) {
        localStorage.removeItem('lifesync_active_user');
        window.location.href = 'index.html';
        return;
    }

    const age = formatAccountAge(user.created_at);
    userProfile = {
        ...user,
        joined_date: new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        account_age: age.formatted,
        total_days: age.total_days
    };

    allLogs = JSON.parse(localStorage.getItem(`lifesync_logs_${user.id}`) || '[]');
    renderAllViews();
}

function initTheme() {
    const saved = localStorage.getItem('lifesync_theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    updateThemeIcon(saved);

    document.getElementById('themeToggle').addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'light' ? 'night' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('lifesync_theme', next);
        updateThemeIcon(next);
        renderAllViews();
    });
}

function updateThemeIcon(theme) {
    const btn = document.getElementById('themeToggle');
    btn.innerHTML = theme === 'light' ? '<i data-lucide="moon"></i>' : '<i data-lucide="sun"></i>';
    lucide.createIcons();
}

function initNavigation() {
    const pills = document.querySelectorAll('.nav-pill');
    const views = document.querySelectorAll('.view-section');
    pills.forEach(pill => {
        pill.addEventListener('click', () => {
            pills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            views.forEach(v => v.classList.add('hidden'));
            document.getElementById(pill.dataset.view).classList.remove('hidden');
            renderAllViews();
        });
    });
}

function shiftMonth(delta) {
    const input = document.getElementById('monthSelector');
    const [y, m] = input.value.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    input.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    renderAllViews();
}

function renderAllViews() {
    const selectedMonth = document.getElementById('monthSelector').value;
    const monthLogs = allLogs.filter(l => l.log_date.startsWith(selectedMonth));

    renderMonthlyOverview(monthLogs);
    populateDailyForm(document.getElementById('dailyDateInput').value);
    renderCalendar(selectedMonth, monthLogs);
    renderMonthlyTable();
    renderProfilePage();
    lucide.createIcons();
}

function getChartTextColor() {
    return document.documentElement.getAttribute('data-theme') === 'night' ? '#cbd5e1' : '#334155';
}

function destroyChart(key) {
    if (charts[key]) charts[key].destroy();
}

function renderMonthlyOverview(logs) {
    const totalIncome = logs.reduce((s, l) => s + Number(l.income_amount), 0);
    const totalExpense = logs.reduce((s, l) => s + Number(l.expense_amount), 0);
    const balance = totalIncome - totalExpense;
    const totalCigs = logs.reduce((s, l) => s + Number(l.cigarettes), 0);
    const totalBeers = logs.reduce((s, l) => s + Number(l.beers), 0);
    const workouts = logs.filter(l => l.workout_type && l.workout_type !== 'Rest').length;

    const sleepLogs = logs.filter(l => Number(l.sleep_score) > 0);
    const avgSleepScore = sleepLogs.length ? Math.round(sleepLogs.reduce((s, l) => s + Number(l.sleep_score), 0) / sleepLogs.length) : 0;
    const avgSleepHrs = sleepLogs.length ? (sleepLogs.reduce((s, l) => s + Number(l.sleep_hours), 0) / sleepLogs.length).toFixed(1) : '0.0';

    const weights = logs.filter(l => l.weight_kg !== null);
    const latestWeight = weights.length ? `${weights[weights.length - 1].weight_kg} kg` : 'N/A';

    document.getElementById('monthlyKpiGrid').innerHTML = `
        <div class="kpi-card">
            <div class="kpi-title"><i data-lucide="moon"></i> Avg Sleep & Mood Score</div>
            <div class="kpi-value">${avgSleepScore}%</div>
            <div class="kpi-sub">Avg ${avgSleepHrs} hrs / night</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-title"><i data-lucide="scale"></i> Current Weight & Fitness</div>
            <div class="kpi-value">${latestWeight}</div>
            <div class="kpi-sub">${workouts} Workout Days Logged</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-title"><i data-lucide="wallet"></i> Pocket Money Balance</div>
            <div class="kpi-value">${balance.toLocaleString()}</div>
            <div class="kpi-sub">In: ${totalIncome.toLocaleString()} | Out: ${totalExpense.toLocaleString()}</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-title"><i data-lucide="cigarette"></i> Monthly Habits</div>
            <div class="kpi-value">${totalCigs} Cigs / ${totalBeers} Beers</div>
            <div class="kpi-sub">${logs.length} Days Tracked This Month</div>
        </div>
    `;

    const textColor = getChartTextColor();

    const moodCounts = { Energized: 0, Good: 0, Tired: 0, Exhausted: 0 };
    sleepLogs.forEach(l => { if (moodCounts[l.mood_label] !== undefined) moodCounts[l.mood_label]++; });

    destroyChart('moodCircle');
    charts.moodCircle = new Chart(document.getElementById('moodCircleChart'), {
        type: 'doughnut',
        data: {
            labels: ['Energized', 'Good', 'Tired', 'Exhausted'],
            datasets: [{ data: Object.values(moodCounts), backgroundColor: ['#16a34a', '#2481cc', '#d97706', '#dc2626'] }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } } }
    });

    destroyChart('budgetCircle');
    charts.budgetCircle = new Chart(document.getElementById('budgetCircleChart'), {
        type: 'doughnut',
        data: {
            labels: ['Spent', 'Remaining Balance'],
            datasets: [{ data: [totalExpense, Math.max(0, balance)], backgroundColor: ['#f97316', '#2481cc'] }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } } }
    });

    const habitDays = logs.filter(l => Number(l.cigarettes) > 0 || Number(l.beers) > 0).length;
    const cleanDays = Math.max(0, logs.length - habitDays);

    destroyChart('habitCircle');
    charts.habitCircle = new Chart(document.getElementById('habitCircleChart'), {
        type: 'doughnut',
        data: {
            labels: ['Clean Days', 'Smoke/Beer Days'],
            datasets: [{ data: [cleanDays, habitDays], backgroundColor: ['#16a34a', '#dc2626'] }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } } }
    });

    destroyChart('trendLine');
    charts.trendLine = new Chart(document.getElementById('trendLineChart'), {
        type: 'line',
        data: {
            labels: logs.map(l => l.log_date.slice(5)),
            datasets: [
                { label: 'Sleep Quality %', data: logs.map(l => l.sleep_score), borderColor: '#2481cc', tension: 0.3 },
                { label: 'Weight (kg)', data: logs.map(l => l.weight_kg), borderColor: '#16a34a', tension: 0.3 }
            ]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } }, scales: { x: { ticks: { color: textColor } }, y: { ticks: { color: textColor } } } }
    });

    destroyChart('habitBar');
    charts.habitBar = new Chart(document.getElementById('habitBarChart'), {
        type: 'bar',
        data: {
            labels: logs.map(l => l.log_date.slice(5)),
            datasets: [
                { label: 'Cigarettes', data: logs.map(l => l.cigarettes), backgroundColor: '#64748b' },
                { label: 'Beers', data: logs.map(l => l.beers), backgroundColor: '#d97706' }
            ]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } }, scales: { x: { ticks: { color: textColor } }, y: { ticks: { color: textColor } } } }
    });
}

function populateDailyForm(dateStr) {
    const log = allLogs.find(l => l.log_date === dateStr);
    document.getElementById('sleepTime').value = log?.sleep_time ? log.sleep_time.slice(0, 5) : '23:00';
    document.getElementById('wakeTime').value = log?.wake_time ? log.wake_time.slice(0, 5) : '06:30';
    document.getElementById('weightKg').value = log?.weight_kg ?? '';
    document.getElementById('workoutType').value = log?.workout_type ?? 'Rest';
    document.getElementById('incomeAmount').value = log?.income_amount ?? 0;
    document.getElementById('expenseAmount').value = log?.expense_amount ?? 0;
    document.getElementById('expenseCategory').value = log?.expense_category ?? 'Food';
    document.getElementById('cigarettes').value = log?.cigarettes ?? 0;
    document.getElementById('beers').value = log?.beers ?? 0;
    document.getElementById('notes').value = log?.notes ?? '';

    const mood = log?.mood_label || 'No Data';
    const score = log?.sleep_score ?? 0;
    const hrs = log?.sleep_hours ?? 0;

    document.getElementById('dailyResultCard').innerHTML = `
        <h3><i data-lucide="sparkles"></i> Daily Measurement Result (${dateStr})</h3>
        <div class="mood-showcase">
            <span class="mood-emoji">${moodEmojiMap[mood] || '😶'}</span>
            <h2>${mood}</h2>
            <div class="mood-score-pill">Sleep & Recovery Score: ${score}% (${hrs} hrs)</div>
        </div>
        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-title">Weight & Workout</div>
                <div class="kpi-value">${log?.weight_kg ? log.weight_kg + ' kg' : '-'}</div>
                <div class="kpi-sub">${log?.workout_type || 'Not logged'}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-title">Net Daily Cashflow</div>
                <div class="kpi-value">${((log?.income_amount || 0) - (log?.expense_amount || 0)).toLocaleString()}</div>
                <div class="kpi-sub">Spent: ${Number(log?.expense_amount || 0).toLocaleString()}</div>
            </div>
        </div>
    `;
}

function renderCalendar(monthStr, monthLogs) {
    const [year, month] = monthStr.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const grid = document.getElementById('calendarGrid');
    grid.innerHTML = '';

    for (let i = 0; i < firstDay; i++) {
        grid.innerHTML += `<div class="cal-day empty"></div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${monthStr}-${String(d).padStart(2, '0')}`;
        const log = monthLogs.find(l => l.log_date === dateStr);
        const emoji = log ? (moodEmojiMap[log.mood_label] || '') : '';

        grid.innerHTML += `
            <div class="cal-day" onclick="openDateInDaily('${dateStr}')">
                <div class="cal-num"><span>${d}</span> <span>${emoji}</span></div>
                ${log ? `
                    <span class="cal-tag" style="background:var(--accent-soft);color:var(--accent);">Sleep ${log.sleep_score}%</span>
                    ${log.weight_kg ? `<span class="cal-tag" style="background:rgba(22,163,74,0.12);color:var(--success);">${log.weight_kg} kg</span>` : ''}
                    ${Number(log.expense_amount) > 0 ? `<span class="cal-tag" style="background:rgba(217,119,6,0.12);color:var(--warning);">-${Number(log.expense_amount).toLocaleString()}</span>` : ''}
                ` : ''}
            </div>
        `;
    }
}

window.openDateInDaily = function(dateStr) {
    document.getElementById('dailyDateInput').value = dateStr;
    document.querySelector('[data-view="dailyView"]').click();
};

function renderMonthlyTable() {
    const grouped = {};
    allLogs.forEach(l => {
        const m = l.log_date.slice(0, 7);
        if (!grouped[m]) grouped[m] = [];
        grouped[m].push(l);
    });

    const tbody = document.getElementById('monthlyTableBody');
    tbody.innerHTML = Object.keys(grouped).sort().reverse().map(m => {
        const list = grouped[m];
        const avgScore = Math.round(list.reduce((s, l) => s + Number(l.sleep_score), 0) / list.length);
        const weights = list.filter(l => l.weight_kg !== null);
        const wDelta = weights.length >= 2 ? (weights[weights.length - 1].weight_kg - weights[0].weight_kg).toFixed(1) + ' kg' : (weights[0]?.weight_kg ? weights[0].weight_kg + ' kg' : '-');
        const workouts = list.filter(l => l.workout_type !== 'Rest').length;
        const inc = list.reduce((s, l) => s + Number(l.income_amount), 0);
        const exp = list.reduce((s, l) => s + Number(l.expense_amount), 0);
        const cigs = list.reduce((s, l) => s + Number(l.cigarettes), 0);
        const beers = list.reduce((s, l) => s + Number(l.beers), 0);

        return `
            <tr>
                <td><strong>${m}</strong></td>
                <td>${avgScore}%</td>
                <td>${wDelta}</td>
                <td>${workouts} days</td>
                <td>${inc.toLocaleString()}</td>
                <td>${exp.toLocaleString()}</td>
                <td><strong>${(inc - exp).toLocaleString()}</strong></td>
                <td>${cigs}</td>
                <td>${beers}</td>
            </tr>
        `;
    }).join('');
}

function renderProfilePage() {
    if (!userProfile.full_name) return;
    document.getElementById('profileAvatar').textContent = userProfile.full_name.charAt(0).toUpperCase();
    document.getElementById('profileFullName').textContent = userProfile.full_name;
    document.getElementById('profileUsername').textContent = userProfile.username;
    document.getElementById('profileEmail').textContent = userProfile.email;
    document.getElementById('profileAccountAge').textContent = userProfile.account_age;
    document.getElementById('profileJoinedDate').textContent = userProfile.joined_date;
    document.getElementById('goalHeight').value = userProfile.height_cm;
    document.getElementById('goalWeight').value = userProfile.target_weight;

    const lifetimeScore = allLogs.length ? Math.round(allLogs.reduce((s, l) => s + Number(l.sleep_score), 0) / allLogs.length) : 0;
    const totalWorkouts = allLogs.filter(l => l.workout_type !== 'Rest').length;
    const totalSaved = allLogs.reduce((s, l) => s + (Number(l.income_amount) - Number(l.expense_amount)), 0);

    document.getElementById('lifetimeKpiGrid').innerHTML = `
        <div class="kpi-card">
            <div class="kpi-title"><i data-lucide="calendar-days"></i> Account Tenure</div>
            <div class="kpi-value">${userProfile.account_age}</div>
            <div class="kpi-sub">${userProfile.total_days} total days since registration</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-title"><i data-lucide="smile"></i> Lifetime Avg Mood Score</div>
            <div class="kpi-value">${lifetimeScore}%</div>
            <div class="kpi-sub">Across ${allLogs.length} recorded days</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-title"><i data-lucide="dumbbell"></i> Lifetime Workouts</div>
            <div class="kpi-value">${totalWorkouts} Sessions</div>
            <div class="kpi-sub">Target Weight: ${userProfile.target_weight} kg</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-title"><i data-lucide="piggy-bank"></i> Lifetime Net Savings</div>
            <div class="kpi-value">${totalSaved.toLocaleString()}</div>
            <div class="kpi-sub">Cumulative pocket money balance</div>
        </div>
    `;

    const textColor = getChartTextColor();

    destroyChart('lifetimeMoodLine');
    charts.lifetimeMoodLine = new Chart(document.getElementById('lifetimeMoodLineChart'), {
        type: 'line',
        data: {
            labels: allLogs.map(l => l.log_date),
            datasets: [{
                label: 'Lifetime Sleep & Mood Score (%)',
                data: allLogs.map(l => l.sleep_score),
                borderColor: '#2481cc',
                backgroundColor: 'rgba(36, 129, 204, 0.15)',
                fill: true,
                tension: 0.35
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: textColor } } },
            scales: { x: { ticks: { color: textColor } }, y: { min: 0, max: 100, ticks: { color: textColor } } }
        }
    });

    const lifeMoods = { Energized: 0, Good: 0, Tired: 0, Exhausted: 0 };
    allLogs.forEach(l => { if (lifeMoods[l.mood_label] !== undefined) lifeMoods[l.mood_label]++; });

    destroyChart('lifetimeMoodDoughnut');
    charts.lifetimeMoodDoughnut = new Chart(document.getElementById('lifetimeMoodDoughnutChart'), {
        type: 'doughnut',
        data: {
            labels: ['Energized 😄', 'Good 🙂', 'Tired 😐', 'Exhausted 😫'],
            datasets: [{ data: Object.values(lifeMoods), backgroundColor: ['#16a34a', '#2481cc', '#d97706', '#dc2626'] }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textColor } } } }
    });
}