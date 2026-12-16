const STORAGE_KEY = 'studyflow_data_v1';
const SUBJECTS = ['국어', '영어', '수학'];
const COLORS = {
  '국어': '#3977f6',
  '영어': '#25b88b',
  '수학': '#9b75f5'
};
const EXAM_DATE = new Date('2027-11-18T00:00:00');

let state = loadData();
let weeklyChartInstance = null;
let subjectPieInstance = null;

function getTodayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().split('T')[0];
}

function parseISODate(isoStr) {
  const [y, m, d] = isoStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatDateISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        records: parsed.records || {},
        goal: typeof parsed.goal === 'number' ? parsed.goal : 5.0
      };
    }
  } catch (e) {
    console.error('데이터 로드 오류:', e);
  }
  return { records: {}, goal: 5.0 };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getDayTotal(isoDate) {
  const list = state.records[isoDate] || [];
  return list.reduce((acc, item) => acc + parseFloat(item.hours || 0), 0);
}

function calculateStreak() {
  const today = parseISODate(getTodayISO());
  const achieved = getDayTotal(formatDateISO(today)) >= state.goal;
  let n = 0;

  for (let i = 0; i < 366; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dayAchieved = getDayTotal(formatDateISO(d)) >= state.goal;
    if (dayAchieved !== achieved) break;
    n += 1;
  }
  return { achieved, n };
}

function updateMascot() {
  const { achieved, n } = calculateStreak();
  let mood = 'neutral';
  let label = achieved ? '목표 달성 중' : '오늘도 다시 도전해요';
  let curve = 340;

  if (achieved && n >= 3) {
    mood = 'happy';
    label = `목표 ${n}일 연속 달성`;
    curve = Math.min(430, 390 + n * 3);
  } else if (!achieved && n >= 3) {
    mood = 'sad';
    label = `목표 ${n}일 연속 미달성`;
    curve = 275;
  }

  const browsEl = document.getElementById('mascot-brows');
  const mouthEl = document.getElementById('mascot-mouth');
  const labelEl = document.getElementById('mascot-label');

  if (mood === 'sad') {
    browsEl.innerHTML = '<path d="M165 195 Q195 160 226 190 M328 190 Q359 160 389 195" />';
  } else {
    browsEl.innerHTML = '<path d="M165 190 Q195 184 226 190 M328 190 Q359 184 389 190" />';
  }

  mouthEl.setAttribute('d', `M160 326 Q277 ${curve} 394 326`);
  labelEl.textContent = label;
}

function showToast(id) {
  const el = document.getElementById(id);
  el.classList.remove('hidden');
  setTimeout(() => {
    el.classList.add('hidden');
  }, 2500);
}

function renderHome() {
  const todayISO = getTodayISO();
  const todayTotal = getDayTotal(todayISO);
  const goal = state.goal;
  const pct = Math.min(100, Math.floor((todayTotal / Math.max(goal, 0.1)) * 100));

  const todayDateObj = parseISODate(todayISO);
  const diffTime = EXAM_DATE.getTime() - todayDateObj.getTime();
  const dday = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  document.getElementById('metric-today').textContent = `${todayTotal.toFixed(1)}시간`;
  document.getElementById('metric-today-sub').textContent = `목표 ${goal}시간 · ${pct}% 달성`;
  document.getElementById('metric-goal').textContent = `${goal}시간`;
  document.getElementById('metric-dday').textContent = dday > 0 ? `D-${dday}` : 'D-DAY';

  document.getElementById('progress-text').textContent = `오늘 목표 달성률 ${pct}%`;
  document.getElementById('progress-fill').style.width = `${pct}%`;

  updateMascot();
  renderChosenDateRecords();
  renderWeeklyChart();
}

function renderChosenDateRecords() {
  const dateInput = document.getElementById('record-date');
  const chosenISO = dateInput.value || getTodayISO();
  const rows = state.records[chosenISO] || [];
  const total = getDayTotal(chosenISO);

  document.getElementById('chosen-date-total').textContent = `${chosenISO} 합계: ${total.toFixed(1)}시간`;

  const wrapper = document.getElementById('records-table-wrapper');
  if (rows.length === 0) {
    wrapper.innerHTML = '<p class="caption">아직 기록이 없어요.</p>';
    return;
  }

  let tableHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>과목</th>
          <th>시간</th>
          <th>공부 내용</th>
        </tr>
      </thead>
      <tbody>
  `;

  rows.forEach((r) => {
    tableHTML += `
      <tr>
        <td>${escapeHTML(r.subject)}</td>
        <td>${Number(r.hours).toFixed(1)}시간</td>
        <td>${escapeHTML(r.description || '-')}</td>
      </tr>
    `;
  });

  tableHTML += `
      </tbody>
    </table>
    <button type="button" id="delete-day-records-btn" class="btn">이 날짜 기록 전체 삭제</button>
  `;

  wrapper.innerHTML = tableHTML;

  document.getElementById('delete-day-records-btn').addEventListener('click', () => {
    delete state.records[chosenISO];
    saveData();
    renderHome();
  });
}

function renderWeeklyChart() {
  const ctx = document.getElementById('weeklyChart').getContext('2d');
  const today = parseISODate(getTodayISO());
  const labels = [];
  const values = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    labels.push(`${m}/${day}`);
    values.push(getDayTotal(formatDateISO(d)));
  }

  if (weeklyChartInstance) {
    weeklyChartInstance.destroy();
  }

  weeklyChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: '공부 시간',
        data: values,
        backgroundColor: '#3977f6',
        borderRadius: 6,
        maxBarThickness: 48
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: '#eef2f8' }
        },
        x: {
          grid: { display: false }
        }
      }
    }
  });
}

function renderStats() {
  const period = document.querySelector('input[name="stat-period"]:checked').value;
  const selectedISO = document.getElementById('stat-date').value || getTodayISO();
  const selectedDate = parseISODate(selectedISO);
  const container = document.getElementById('stats-content');

  const allEntries = [];
  Object.entries(state.records).forEach(([dateKey, items]) => {
    items.forEach((item) => {
      allEntries.push({
        dateStr: dateKey,
        dateObj: parseISODate(dateKey),
        subject: item.subject,
        hours: parseFloat(item.hours)
      });
    });
  });

  if (allEntries.length === 0) {
    container.innerHTML = '<div class="alert alert-info">공부 기록을 추가하면 통계가 표시됩니다.</div>';
    return;
  }

  let filtered = allEntries;
  if (period === '하루') {
    filtered = allEntries.filter((e) => e.dateStr === selectedISO);
  } else if (period === '주간') {
    const dayOfWeek = selectedDate.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const start = new Date(selectedDate);
    start.setDate(selectedDate.getDate() + diffToMonday);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    filtered = allEntries.filter((e) => e.dateObj >= start && e.dateObj <= end);
  } else if (period === '월간') {
    filtered = allEntries.filter(
      (e) =>
        e.dateObj.getFullYear() === selectedDate.getFullYear() &&
        e.dateObj.getMonth() === selectedDate.getMonth()
    );
  }

  const totalH = filtered.reduce((sum, e) => sum + e.hours, 0);
  const uniqueDays = new Set(filtered.map((e) => e.dateStr)).size;
  const avgH = uniqueDays > 0 ? totalH / uniqueDays : 0;

  let html = `
    <div class="metrics-grid">
      <div class="card">
        <div class="metric-label">총 공부 시간</div>
        <div class="metric-value">${totalH.toFixed(1)}시간</div>
      </div>
      <div class="card">
        <div class="metric-label">하루 평균</div>
        <div class="metric-value">${avgH.toFixed(1)}시간</div>
      </div>
      <div class="card">
        <div class="metric-label">기록 날짜</div>
        <div class="metric-value">${uniqueDays}일</div>
      </div>
    </div>
  `;

  if (filtered.length === 0) {
    html += '<div class="alert alert-info">선택한 기간에 기록이 없습니다.</div>';
    container.innerHTML = html;
    return;
  }

  const subjectTotals = {};
  filtered.forEach((e) => {
    subjectTotals[e.subject] = (subjectTotals[e.subject] || 0) + e.hours;
  });

  const agg = Object.entries(subjectTotals).map(([subject, hours]) => ({ subject, hours }));

  html += `
    <div class="pie-chart-box">
      <canvas id="subjectPieChart"></canvas>
    </div>
    <table class="data-table">
      <thead>
        <tr>
          <th>과목</th>
          <th>시간</th>
        </tr>
      </thead>
      <tbody>
        ${agg.map((row) => `<tr><td>${escapeHTML(row.subject)}</td><td>${row.hours.toFixed(1)}시간</td></tr>`).join('')}
      </tbody>
    </table>
  `;

  container.innerHTML = html;

  const pieCtx = document.getElementById('subjectPieChart').getContext('2d');
  if (subjectPieInstance) {
    subjectPieInstance.destroy();
  }

  subjectPieInstance = new Chart(pieCtx, {
    type: 'doughnut',
    data: {
      labels: agg.map((a) => a.subject),
      datasets: [{
        data: agg.map((a) => a.hours),
        backgroundColor: agg.map((a) => COLORS[a.subject] || '#3977f6'),
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '55%',
      plugins: {
        legend: {
          position: 'bottom'
        }
      }
    }
  });
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 초기화 및 이벤트 바인딩
document.addEventListener('DOMContentLoaded', () => {
  const todayISO = getTodayISO();
  document.getElementById('record-date').value = todayISO;
  document.getElementById('stat-date').value = todayISO;
  document.getElementById('setting-goal').value = state.goal;

  // 네비게이션 전환
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      const target = btn.dataset.page;
      document.querySelectorAll('.page-view').forEach((v) => v.classList.remove('active'));
      document.getElementById(`page-${target}`).classList.add('active');

      if (target === 'home') renderHome();
      if (target === 'stats') renderStats();
      if (target === 'settings') {
        document.getElementById('setting-goal').value = state.goal;
      }
    });
  });

  // 날짜 변경
  document.getElementById('record-date').addEventListener('change', renderChosenDateRecords);

  // 공부 기록 추가
  document.getElementById('record-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const dateKey = document.getElementById('record-date').value || getTodayISO();
    const subject = document.getElementById('record-subject').value;
    const hours = parseFloat(document.getElementById('record-hours').value);
    const description = document.getElementById('record-desc').value.trim();

    if (!state.records[dateKey]) {
      state.records[dateKey] = [];
    }
    state.records[dateKey].push({ subject, hours, description });
    saveData();

    document.getElementById('record-desc').value = '';
    document.getElementById('record-hours').value = '1.0';
    showToast('save-toast');
    renderHome();
  });

  // 통계 필터 변경
  document.querySelectorAll('input[name="stat-period"]').forEach((radio) => {
    radio.addEventListener('change', renderStats);
  });
  document.getElementById('stat-date').addEventListener('change', renderStats);

  // 목표 저장
  document.getElementById('save-goal-btn').addEventListener('click', () => {
    const val = parseFloat(document.getElementById('setting-goal').value);
    if (!isNaN(val) && val >= 0.5 && val <= 24.0) {
      state.goal = val;
      saveData();
      showToast('goal-toast');
      renderHome();
    }
  });

  renderHome();
});
