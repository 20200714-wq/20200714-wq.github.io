const STORAGE_KEY = 'studyflow_data_v2';
const COLORS = {
  '국어': '#3977f6',
  '영어': '#25b88b',
  '수학': '#9b75f5'
};
const EXAM_DATE = new Date('2027-11-18T00:00:00');

let state = loadData();
let subjectPieInstance = null;
let calendarViewDate = new Date(); // 현재 달력에 표시 중인 연/월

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
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('studyflow_data_v1');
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

// 연속 달성 및 미달성 계산 (선택한 날짜가 오늘인 경우 오늘 기준, 혹은 오늘 기준 실시간 반영)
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
    // 오늘 아직 미달인 경우: 어제까지 연속 달성 중이었는지, 아니면 며칠 연속 미달인지 확인
    let missDays = 1; // 오늘 포함 미달 일수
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

// 남자 캐릭터 체형 & 표정 SVG 생성기
// level:
//   -2: 3일 이상 연속 미달 (많이 통통한 체형 + 지치고 시무룩한 표정 + 다크서클)
//   -1: 목표 미달 1~2일 (살짝 통통한 체형 + 아쉽고 시무룩한 표정)
//    0: 목표 달성 1~2일 (균형 잡힌 보통 체형 + 기분 좋은 미소)
//    1: 3~6일 연속 달성 (탄탄한 체형 + 훈훈하고 자신감 있는 미소)
//    2: 7일 이상 연속 달성 (넓은 어깨와 선명한 복근의 근육남 + 환하게 웃는 잘생긴 얼굴 + 반짝임)
function renderCharacterSVG(level) {
  // 단계별 파라미터 설정
  const configs = {
    '-2': {
      shoulderW: 112,
      waistW: 126,
      chestW: 118,
      armW: 26,
      faceRx: 46,
      faceRy: 44,
      jawPath: 'M 104 92 Q 100 132 150 136 Q 200 132 196 92', // 통통한 볼살과 이중턱
      doubleChin: true,
      hairStyle: 'messy',
      brows: '<path d="M124 84 Q134 77 143 85" stroke="#2c221e" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M176 84 Q166 77 157 85" stroke="#2c221e" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
      eyes: '<circle cx="134" cy="94" r="4.5" fill="#222"/><circle cx="166" cy="94" r="4.5" fill="#222"/><path d="M126 101 Q134 105 142 101" stroke="#8d7b99" stroke-width="2" fill="none"/><path d="M158 101 Q166 105 174 101" stroke="#8d7b99" stroke-width="2" fill="none"/>',
      mouth: '<path d="M137 119 Q150 109 163 119" stroke="#7a3b3b" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
      blush: '',
      shirtColor: '#94a3b8',
      muscles: false,
      belly: true,
      sparkles: false,
      sweat: true
    },
    '-1': {
      shoulderW: 116,
      waistW: 112,
      chestW: 114,
      armW: 23,
      faceRx: 43,
      faceRy: 44,
      jawPath: 'M 107 90 Q 106 130 150 134 Q 194 130 193 90',
      doubleChin: false,
      hairStyle: 'normal',
      brows: '<path d="M124 83 Q134 79 143 84" stroke="#2c221e" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M176 83 Q166 79 157 84" stroke="#2c221e" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
      eyes: '<circle cx="134" cy="93" r="4.5" fill="#222"/><circle cx="166" cy="93" r="4.5" fill="#222"/><circle cx="135.5" cy="91.5" r="1.5" fill="#fff"/><circle cx="167.5" cy="91.5" r="1.5" fill="#fff"/>',
      mouth: '<path d="M139 116 Q150 111 161 116" stroke="#7a3b3b" stroke-width="3.2" fill="none" stroke-linecap="round"/>',
      blush: '',
      shirtColor: '#64748b',
      muscles: false,
      belly: true,
      sparkles: false,
      sweat: false
    },
    '0': {
      shoulderW: 124,
      waistW: 86,
      chestW: 106,
      armW: 20,
      faceRx: 39,
      faceRy: 44,
      jawPath: 'M 111 88 Q 113 127 150 133 Q 187 127 189 88',
      doubleChin: false,
      hairStyle: 'styled',
      brows: '<path d="M123 82 Q134 79 143 82" stroke="#2c221e" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M177 82 Q166 79 157 82" stroke="#2c221e" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
      eyes: '<circle cx="134" cy="92" r="4.8" fill="#1e293b"/><circle cx="166" cy="92" r="4.8" fill="#1e293b"/><circle cx="135.5" cy="90.5" r="1.7" fill="#fff"/><circle cx="167.5" cy="90.5" r="1.7" fill="#fff"/>',
      mouth: '<path d="M138 112 Q150 122 162 112" stroke="#b94a48" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
      blush: '<ellipse cx="123" cy="103" rx="5" ry="2.5" fill="#fca5a5" opacity="0.5"/><ellipse cx="177" cy="103" rx="5" ry="2.5" fill="#fca5a5" opacity="0.5"/>',
      shirtColor: '#3977f6',
      muscles: false,
      belly: false,
      sparkles: false,
      sweat: false
    },
    '1': {
      shoulderW: 140,
      waistW: 80,
      chestW: 118,
      armW: 25,
      faceRx: 37,
      faceRy: 44,
      jawPath: 'M 113 86 L 118 116 L 150 133 L 182 116 L 187 86', // 날렵한 V라인 턱선
      doubleChin: false,
      hairStyle: 'handsome',
      brows: '<path d="M122 82 L143 79" stroke="#1e293b" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M178 82 L157 79" stroke="#1e293b" stroke-width="4" fill="none" stroke-linecap="round"/>',
      eyes: '<circle cx="134" cy="92" r="5" fill="#1e293b"/><circle cx="166" cy="92" r="5" fill="#1e293b"/><circle cx="136" cy="90" r="2" fill="#fff"/><circle cx="168" cy="90" r="2" fill="#fff"/>',
      mouth: '<path d="M136 111 Q150 125 164 111 Z" fill="#ffffff" stroke="#b94a48" stroke-width="2.5" stroke-linejoin="round"/>',
      blush: '<ellipse cx="122" cy="103" rx="5" ry="2.5" fill="#fca5a5" opacity="0.6"/><ellipse cx="178" cy="103" rx="5" ry="2.5" fill="#fca5a5" opacity="0.6"/>',
      shirtColor: '#2563eb',
      muscles: true,
      belly: false,
      sparkles: false,
      sweat: false
    },
    '2': {
      shoulderW: 158,
      waistW: 76,
      chestW: 132,
      armW: 31,
      faceRx: 36,
      faceRy: 44,
      jawPath: 'M 114 86 L 119 116 L 150 134 L 181 116 L 186 86', // 조각 같은 턱선
      doubleChin: false,
      hairStyle: 'handsome',
      brows: '<path d="M121 82 L143 78" stroke="#0f172a" stroke-width="4.2" fill="none" stroke-linecap="round"/><path d="M179 82 L157 78" stroke="#0f172a" stroke-width="4.2" fill="none" stroke-linecap="round"/>',
      eyes: '<path d="M127 93 Q134 86 141 93" stroke="#0f172a" stroke-width="3.8" fill="none" stroke-linecap="round"/><path d="M159 93 Q166 86 173 93" stroke="#0f172a" stroke-width="3.8" fill="none" stroke-linecap="round"/>', // 활짝 웃는 눈웃음
      mouth: '<path d="M134 110 Q150 129 166 110 Z" fill="#ffffff" stroke="#b94a48" stroke-width="2.5" stroke-linejoin="round"/>', // 활짝 웃는 미소
      blush: '<ellipse cx="122" cy="103" rx="6" ry="3" fill="#f87171" opacity="0.55"/><ellipse cx="178" cy="103" rx="6" ry="3" fill="#f87171" opacity="0.55"/>',
      shirtColor: 'tanktop',
      muscles: true,
      belly: false,
      sparkles: true,
      sweat: false
    }
  };

  const c = configs[String(level)] || configs['0'];
  const skin = '#fed7aa';
  const skinShadow = '#fdba74';

  // 상체 좌표 계산
  const leftShoulder = 150 - c.shoulderW / 2;
  const rightShoulder = 150 + c.shoulderW / 2;
  const leftWaist = 150 - c.waistW / 2;
  const rightWaist = 150 + c.waistW / 2;

  // 헤어스타일 SVG
  let hairSVG = '';
  if (c.hairStyle === 'messy') {
    hairSVG = `
      <path d="M104 92 C100 50, 125 34, 150 34 C175 34, 200 50, 196 92 C192 68, 175 62, 150 64 C125 62, 108 68, 104 92 Z" fill="#2c221e"/>
      <path d="M138 35 L133 22 L146 34 L154 20 L160 35" stroke="#2c221e" stroke-width="3" fill="none" stroke-linecap="round"/>
    `;
  } else if (c.hairStyle === 'normal') {
    hairSVG = `
      <path d="M107 90 C104 48, 126 34, 150 34 C174 34, 196 48, 193 90 C188 66, 170 60, 150 62 C130 60, 112 66, 107 90 Z" fill="#2c221e"/>
    `;
  } else if (c.hairStyle === 'styled') {
    hairSVG = `
      <path d="M110 88 C106 44, 128 30, 150 30 C172 30, 194 44, 190 88 C186 64, 168 56, 152 62 L145 54 L138 63 C124 58, 114 66, 110 88 Z" fill="#1e293b"/>
    `;
  } else {
    // 훈남/근육남 세련된 투블럭 가르마 스타일
    hairSVG = `
      <path d="M112 86 C108 40, 130 26, 154 27 C178 28, 192 44, 188 86 C185 60, 172 52, 156 58 L148 46 L140 60 C126 54, 115 62, 112 86 Z" fill="#0f172a"/>
      <path d="M148 28 Q155 42 148 56" stroke="#334155" stroke-width="2" fill="none"/>
    `;
  }

  // 몸통 & 근육 표현
  let torsoSVG = '';
  if (c.shirtColor === 'tanktop') {
    // 7일 연속 달성 근육남: 나시티 + 이두박근 + 가슴근육 + 식스팩 복근
    torsoSVG = `
      <!-- 팔 (이두박근 강조) -->
      <path d="M ${leftShoulder} 152 Q ${leftShoulder - 28} 180 ${leftShoulder - 16} 225 Q ${leftShoulder - 8} 248 ${leftShoulder + 2} 258" stroke="${skin}" stroke-width="${c.armW}" fill="none" stroke-linecap="round"/>
      <path d="M ${rightShoulder} 152 Q ${rightShoulder + 28} 180 ${rightShoulder + 16} 225 Q ${rightShoulder + 8} 248 ${rightShoulder - 2} 258" stroke="${skin}" stroke-width="${c.armW}" fill="none" stroke-linecap="round"/>
      <!-- 상체 피부 -->
      <path d="M ${leftShoulder} 146 L ${rightShoulder} 146 L ${rightWaist} 255 L ${leftWaist} 255 Z" fill="${skin}"/>
      <!-- 스포츠 민소매 탱크톱 -->
      <path d="M 122 146 L 134 146 Q 150 170 166 146 L 178 146 L ${rightWaist + 2} 255 L ${leftWaist - 2} 255 Z" fill="#1e293b"/>
      <!-- 대흉근(가슴근육) 라인 -->
      <path d="M 118 175 Q 134 188 150 178 Q 166 188 182 175" stroke="#475569" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <!-- 식스팩 복근 라인 -->
      <line x1="150" y1="184" x2="150" y2="242" stroke="#475569" stroke-width="2"/>
      <path d="M 134 196 Q 150 199 166 196" stroke="#475569" stroke-width="2" fill="none"/>
      <path d="M 135 212 Q 150 215 165 212" stroke="#475569" stroke-width="2" fill="none"/>
      <path d="M 136 228 Q 150 231 164 228" stroke="#475569" stroke-width="2" fill="none"/>
    `;
  } else {
    torsoSVG = `
      <!-- 팔 -->
      <path d="M ${leftShoulder + 6} 154 Q ${leftShoulder - 18} 195 ${leftShoulder - 10} 252" stroke="${skin}" stroke-width="${c.armW}" fill="none" stroke-linecap="round"/>
      <path d="M ${rightShoulder - 6} 154 Q ${rightShoulder + 18} 195 ${rightShoulder + 10} 252" stroke="${skin}" stroke-width="${c.armW}" fill="none" stroke-linecap="round"/>
      <!-- 상의 티셔츠 -->
      <path d="M ${leftShoulder} 146 L ${rightShoulder} 146 Q ${rightWaist + 8} 200 ${rightWaist} 255 L ${leftWaist} 255 Q ${leftWaist - 8} 200 ${leftShoulder} 146 Z" fill="${c.shirtColor}"/>
      <!-- 반팔 소매 -->
      <path d="M ${leftShoulder + 8} 146 L ${leftShoulder - 14} 182 L ${leftShoulder + 6} 192 L ${leftShoulder + 16} 165 Z" fill="${c.shirtColor}"/>
      <path d="M ${rightShoulder - 8} 146 L ${rightShoulder + 14} 182 L ${rightShoulder - 6} 192 L ${rightShoulder - 16} 165 Z" fill="${c.shirtColor}"/>
      <!-- 넥라인 -->
      <path d="M 134 146 Q 150 162 166 146" fill="${skin}"/>
      ${c.belly ? `<path d="M 124 218 Q 150 234 176 218" stroke="rgba(0,0,0,0.14)" stroke-width="3" fill="none" stroke-linecap="round"/>` : ''}
      ${c.muscles ? `<path d="M 120 176 Q 135 186 150 178 Q 165 186 180 176" stroke="rgba(255,255,255,0.28)" stroke-width="2.5" fill="none" stroke-linecap="round"/>` : ''}
    `;
  }

  // 반짝임 효과 (근육남 진화 시)
  const sparkleSVG = c.sparkles ? `
    <g fill="#f59e0b">
      <path d="M 55 65 L 58 75 L 68 78 L 58 81 L 55 91 L 52 81 L 42 78 L 52 75 Z"/>
      <path d="M 245 55 L 247 63 L 255 65 L 247 67 L 245 75 L 243 67 L 235 65 L 243 63 Z"/>
      <path d="M 238 155 L 240 161 L 246 163 L 240 165 L 238 171 L 236 165 L 230 163 L 236 161 Z"/>
    </g>
  ` : '';

  // 땀방울 효과 (3일 연속 미달 시)
  const sweatSVG = c.sweat ? `
    <path d="M 192 78 Q 197 86 192 90 Q 187 86 192 78 Z" fill="#38bdf8"/>
  ` : '';

  return `
    <svg viewBox="0 0 300 295" xmlns="http://www.w3.org/2000/svg">
      <!-- 배경 원형 오라 -->
      <circle cx="150" cy="152" r="128" fill="${level >= 1 ? '#dbeafe' : level < 0 ? '#f1f5f9' : '#e0e7ff'}" opacity="0.65"/>
      ${sparkleSVG}

      <!-- 하체 바지 -->
      <rect x="${leftWaist + 4}" y="250" width="${c.waistW - 8}" height="34" rx="6" fill="#334155"/>
      <line x1="150" y1="258" x2="150" y2="284" stroke="#1e293b" stroke-width="3"/>

      <!-- 상체 & 팔 -->
      ${torsoSVG}

      <!-- 목 -->
      <rect x="${level <= -1 ? 132 : 137}" y="124" width="${level <= -1 ? 36 : 26}" height="26" rx="8" fill="${skinShadow}"/>

      <!-- 귀 -->
      <circle cx="${150 - c.faceRx}" cy="96" r="7" fill="${skinShadow}"/>
      <circle cx="${150 + c.faceRx}" cy="96" r="7" fill="${skinShadow}"/>

      <!-- 얼굴 베이스 -->
      <ellipse cx="150" cy="84" rx="${c.faceRx}" ry="${c.faceRy}" fill="${skin}"/>
      <path d="${c.jawPath}" fill="${skin}"/>
      ${c.doubleChin ? '<path d="M 132 126 Q 150 133 168 126" stroke="#e5a972" stroke-width="2.5" fill="none" stroke-linecap="round"/>' : ''}

      <!-- 헤어 -->
      ${hairSVG}

      <!-- 표정 (눈썹, 눈, 볼터치, 입) -->
      ${c.brows}
      ${c.eyes}
      ${c.blush}
      ${c.mouth}
      ${sweatSVG}
    </svg>
  `;
}

function updateCharacter() {
  const status = calculateStatus();
  let level = 0;
  let label = '';
  let note = '';

  if (status.achieved) {
    if (status.streakDays >= 7) {
      level = 2;
      label = `🔥 근육남 진화 완료! (${status.streakDays}일 연속 달성)`;
      note = '완벽한 자기관리로 최고의 체형과 미소를 얻었습니다!';
    } else if (status.streakDays >= 3) {
      level = 1;
      label = `💪 탄탄한 훈남 성장 중 (${status.streakDays}일 연속 달성)`;
      note = `7일 연속 달성까지 ${7 - status.streakDays}일 남았어요!`;
    } else {
      level = 0;
      label = `😊 오늘 목표 달성! (${status.streakDays}일 연속)`;
      note = '3일 연속 달성하면 탄탄한 체형으로 성장합니다.';
    }
  } else {
    if (status.missDays >= 3) {
      level = -2;
      label = `😥 통통해진 상태 (목표 ${status.missDays}일 연속 미달)`;
      note = '오늘 목표 공부 시간을 채우면 바로 슬림하고 밝은 모습으로 회복됩니다!';
    } else {
      level = -1;
      label = `😅 살짝 통통해졌어요 (오늘 목표 미달)`;
      note = `목표(${formatHours(state.goal)}시간)까지 ${formatHours(Math.max(0, state.goal - status.todayTotal))}시간 더 공부해 보세요!`;
    }
  }

  document.getElementById('character-stage').innerHTML = renderCharacterSVG(level);
  document.getElementById('mascot-label').textContent = label;
  document.getElementById('mascot-note').textContent = note;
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

  // 개별 항목 삭제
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

  // 전체 삭제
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
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0(일) ~ 6(토)
  const startDate = new Date(year, month, 1 - startDayOfWeek);

  const gridEl = document.getElementById('monthly-calendar-grid');
  let html = '';

  // 6주(42일) 그리드 생성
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

  // 날짜 칸 클릭 시 해당 날짜 선택 및 기록 표시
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
  document.getElementById('record-date').addEventListener('change', (e) => {
    if (e.target.value) {
      const d = parseISODate(e.target.value);
      calendarViewDate = new Date(d.getFullYear(), d.getMonth(), 1);
    }
    renderChosenDateRecords();
    renderMonthlyCalendar();
  });

  // 달력 이전/이번달/다음달 버튼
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

  // 공부 기록 추가 (임의의 소수점 시간 모두 허용)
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

  // 통계 필터 변경
  document.querySelectorAll('input[name="stat-period"]').forEach((radio) => {
    radio.addEventListener('change', renderStats);
  });
  document.getElementById('stat-date').addEventListener('change', renderStats);

  // 목표 저장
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
