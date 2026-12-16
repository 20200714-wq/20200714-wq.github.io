const STORAGE_KEY = 'studyflow_data_v3';
const COLORS = {
  '국어': '#3977f6',
  '영어': '#25b88b',
  '수학': '#9b75f5'
};
const EXAM_DATE = new Date('2027-11-18T00:00:00');

// 단계별 이미지 매핑
const STAGE_IMAGES = {
  miss3: 'assets/state_miss_3.png',       // 3일 이상 연속 미달성
  miss1: 'assets/state_miss_1.jpg',       // 1~2일 미달성
  normal: 'assets/state_normal.png',      // 1~2일 목표 달성
  achieve3: 'assets/state_achieve_3.png', // 3~6일 연속 달성
  achieve7: 'assets/state_achieve_7.png'  // 7일 이상 연속 달성
};

let state = loadData();
let subjectPieInstance = null;
let calendarViewDate = new Date();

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

function formatHours(num) {
  const val = Number(num) || 0;
  return Number.isInteger(val) ? `${val}` : `${Number(val.toFixed(2))}`;
}

function loadData() {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('studyflow_data_v2') ||
      localStorage.getItem('studyflow_data_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        records: parsed.records || {},
        goal: typeof parsed.goal === 'number' && parsed.goal > 0 ? parsed.goal : 5.0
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
  return list.reduce((acc, item) => acc + (parseFloat(item.hours) || 0), 0);
}

// 오늘을 기준으로 연속 달성일수 / 연속 미달성일수 계산
function calculateStatus() {
  const todayISO = getTodayISO();
  const today = parseISODate(todayISO);
  const todayTotal = getDayTotal(todayISO);
  const todayAchieved = todayTotal >= state.goal;

  if (todayAchieved) {
    let streakDays = 0;
    for (let i = 0; i < 366; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      if (getDayTotal(formatDateISO(d)) >= state.goal) {
        streakDays += 1;
      } else {
        break;
      }
    }
    return { achieved: true, streakDays, todayTotal };
  } else {
    let missDays = 1;
    for (let i = 1; i < 366; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      if (getDayTotal(formatDateISO(d)) < state.goal) {
        missDays += 1;
      } else {
        break;
      }
    }
    return { achieved: false, missDays, todayTotal };
  }
}

function updateCharacter() {
  const status = calculateStatus();
  const imgEl = document.getElementById('mascot-image');
  const badgeEl = document.getElementById('mascot-badge');
  const labelEl = document.getElementById('mascot-label');
  const noteEl = document.getElementById('mascot-note');

  badgeEl.className = 'status-badge';

  if (status.achieved) {
    if (status.streakDays >= 7) {
      imgEl.src = STAGE_IMAGES.achieve7;
      badgeEl.classList.add('badge-legend');
      badgeEl.textContent = `🔥 ${status.streakDays}일 연속 달성`;
      labelEl.textContent = `목표 ${status.streakDays}일 연속 달성 완료!`;
      noteEl.textContent = '7일 이상 연속 목표 달성 이미지로 변경되었습니다.';
    } else if (status.streakDays >= 3) {
      imgEl.src = STAGE_IMAGES.achieve3;
      badgeEl.classList.add('badge-great');
      badgeEl.textContent = `✨ ${status.streakDays}일 연속 달성`;
      labelEl.textContent = `목표 ${status.streakDays}일 연속 달성 중!`;
      noteEl.textContent = `3일 이상 연속 달성 이미지입니다. (${7 - status.streakDays}일 더 달성 시 다음 단계)`;
    } else {
      imgEl.src = STAGE_IMAGES.normal;
      badgeEl.classList.add('badge-good');
      badgeEl.textContent = `✅ ${status.streakDays}일 연속 달성`;
      labelEl.textContent = `오늘 목표 달성! (${status.streakDays}일째)`;
      noteEl.textContent = `3일 연속 달성까지 ${3 - status.streakDays}일 남았습니다.`;
    }
  } else {
    if (status.missDays >= 3) {
      imgEl.src = STAGE_IMAGES.miss3;
      badgeEl.classList.add('badge-sad');
      badgeEl.textContent = `🚨 ${status.missDays}일 연속 미달성`;
      labelEl.textContent = `목표 ${status.missDays}일 연속 미달성 상태`;
      noteEl.textContent = '3일 이상 연속 미달성 이미지입니다. 오늘 목표를 채우면 회복됩니다!';
    } else {
      imgEl.src = STAGE_IMAGES.miss1;
      badgeEl.classList.add('badge-neutral');
      badgeEl.textContent = `⏳ 목표 미달 (${status.missDays}일째)`;
      labelEl.textContent = '오늘 목표 공부 시간 미달';
      noteEl.textContent = `목표(${formatHours(state.goal)}시간)까지 ${formatHours(Math.max(0, state.goal - status.todayTotal))}시간 더 필요합니다.`;
    }
  }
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

  document.getElementById('metric-today').textContent = `${formatHours(todayTotal)}시간`;
  document.getElementById('metric-today-sub').textContent = `목표 ${formatHours(goal)}시간 · ${pct}% 달성`;
  document.getElementById('metric-goal').textContent = `${formatHours(goal)}시간`;
  document.getElementById('metric-dday').textContent = dday > 0 ? `D-${dday}` : 'D-DAY';

  document.getElementById('progress-text').textContent = `오늘 목표 달성률 ${pct}%`;
  document.getElementById('progress-fill').style.width = `${pct}%`;

  updateCharacter();
  renderChosenDateRecords();
  renderMonthlyCalendar();
}

function renderChosenDateRecords() {
  const dateInput = document.getElementById('record-date');
  const chosenISO = dateInput.value || getTodayISO();
  const rows = state.records[chosenISO] || [];
  const total = getDayTotal(chosenISO);

  document.getElementById('chosen-date-total').textContent = `${chosenISO} 합계: ${formatHours(total)}시간`;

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
          <th style="width: 44px;"></th>
        </tr>
      </thead>
      <tbody>
  `;

  rows.forEach((r, idx) => {
    tableHTML += `
      <tr>
        <td>${escapeHTML(r.subject)}</td>
        <td>${formatHours(r.hours)}시간</td>
        <td>${escapeHTML(r.description || '-')}</td>
        <td><button type="button" class="btn-del-row" data-idx="${idx}" title="삭제">✕</button></td>
      </tr>
    `;
  });

  tableHTML += `
      </tbody>
    </table>
    <button type="button" id="delete-day-records-btn" class="btn">이 날짜 기록 전체 삭제</button>
  `;

  wrapper.innerHTML = tableHTML;

  wrapper.querySelectorAll('.btn-del-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      state.records[chosenISO].splice(idx, 1);
      if (state.records[chosenISO].length === 0) {
        delete state.records[chosenISO];
      }
      saveData();
      renderHome();
    });
  });

  document.getElementById('delete-day-records-btn').addEventListener('click', () => {
    delete state.records[chosenISO];
    saveData();
    renderHome();
  });
}

// 한 달 공부 시간 달력 렌더링
function renderMonthlyCalendar() {
  const year = calendarViewDate.getFullYear();
  const month = calendarViewDate.getMonth();
  const todayISO = getTodayISO();
  const selectedISO = document.getElementById('record-date').value || todayISO;

  document.getElementById('calendar-title').textContent = `🗓️ ${year}년 ${month + 1}월 공부 시간 달력`;

  const firstDayOfMonth = new Date(year, month, 1);
  const startDayOfWeek = firstDayOfMonth.getDay();
  const startDate = new Date(year, month, 1 - startDayOfWeek);

  const gridEl = document.getElementById('monthly-calendar-grid');
  let html = '';

  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(startDate);
    cellDate.setDate(startDate.getDate() + i);

    const cellISO = formatDateISO(cellDate);
    const isCurrentMonth = cellDate.getMonth() === month;
    const isToday = cellISO === todayISO;
    const isSelected = cellISO === selectedISO;
    const dayTotal = getDayTotal(cellISO);

    let statusClass = '';
    if (dayTotal >= state.goal) {
      statusClass = 'goal-achieved';
    } else if (dayTotal > 0) {
      statusClass = 'has-study';
    }

    const classes = [
      'cal-cell',
      !isCurrentMonth ? 'other-month' : '',
      isToday ? 'today' : '',
      isSelected ? 'selected' : '',
      statusClass
    ].filter(Boolean).join(' ');

    html += `
      <div class="${classes}" data-date="${cellISO}">
        <div class="cal-date-top">
          <span>${cellDate.getDate()}</span>
          ${isToday ? '<span class="cal-today-badge">오늘</span>' : ''}
        </div>
        <div class="cal-hours ${dayTotal === 0 ? 'none' : ''}">
          ${dayTotal > 0 ? `${formatHours(dayTotal)}시간` : '-'}
        </div>
      </div>
    `;
  }

  gridEl.innerHTML = html;

  gridEl.querySelectorAll('.cal-cell').forEach((cell) => {
    cell.addEventListener('click', () => {
      const clickedISO = cell.dataset.date;
      document.getElementById('record-date').value = clickedISO;
      const clickedObj = parseISODate(clickedISO);
      if (clickedObj.getMonth() !== month || clickedObj.getFullYear() !== year) {
        calendarViewDate = new Date(clickedObj.getFullYear(), clickedObj.getMonth(), 1);
      }
      renderChosenDateRecords();
      renderMonthlyCalendar();
    });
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
        hours: parseFloat(item.hours) || 0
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
        <div class="metric-value">${formatHours(totalH)}시간</div>
      </div>
      <div class="card">
        <div class="metric-label">하루 평균</div>
        <div class="metric-value">${formatHours(avgH)}시간</div>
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
        ${agg.map((row) => `<tr><td>${escapeHTML(row.subject)}</td><td>${formatHours(row.hours)}시간</td></tr>`).join('')}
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

  document.getElementById('record-date').addEventListener('change', (e) => {
    if (e.target.value) {
      const d = parseISODate(e.target.value);
      calendarViewDate = new Date(d.getFullYear(), d.getMonth(), 1);
    }
    renderChosenDateRecords();
    renderMonthlyCalendar();
  });

  document.getElementById('cal-prev-btn').addEventListener('click', () => {
    calendarViewDate.setMonth(calendarViewDate.getMonth() - 1);
    renderMonthlyCalendar();
  });

  document.getElementById('cal-today-btn').addEventListener('click', () => {
    const t = parseISODate(getTodayISO());
    calendarViewDate = new Date(t.getFullYear(), t.getMonth(), 1);
    document.getElementById('record-date').value = getTodayISO();
    renderChosenDateRecords();
    renderMonthlyCalendar();
  });

  document.getElementById('cal-next-btn').addEventListener('click', () => {
    calendarViewDate.setMonth(calendarViewDate.getMonth() + 1);
    renderMonthlyCalendar();
  });

  document.getElementById('record-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const dateKey = document.getElementById('record-date').value || getTodayISO();
    const subject = document.getElementById('record-subject').value;
    const hours = parseFloat(document.getElementById('record-hours').value);
    const description = document.getElementById('record-desc').value.trim();

    if (isNaN(hours) || hours <= 0 || hours > 24) {
      alert('공부 시간은 0보다 크고 24 이하의 숫자로 입력해 주세요.');
      return;
    }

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

  document.querySelectorAll('input[name="stat-period"]').forEach((radio) => {
    radio.addEventListener('change', renderStats);
  });
  document.getElementById('stat-date').addEventListener('change', renderStats);

  document.getElementById('save-goal-btn').addEventListener('click', () => {
    const val = parseFloat(document.getElementById('setting-goal').value);
    if (!isNaN(val) && val > 0 && val <= 24.0) {
      state.goal = val;
      saveData();
      showToast('goal-toast');
      renderHome();
    }
  });

  renderHome();
});
