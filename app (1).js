/**
 * Placement Prep Tracker — app.js
 * All data is persisted in localStorage under the key "pptracker".
 */

// ============================================================
// Page Metadata
// ============================================================
const PAGES = {
  dashboard: { title: 'Dashboard',  sub: 'Your placement preparation at a glance' },
  goals:     { title: 'Daily Goals', sub: 'Track what you want to accomplish today' },
  dsa:       { title: 'DSA Topics',  sub: 'Monitor your data structures & algorithms progress' },
  questions: { title: 'Questions',   sub: 'Log and track every problem you solve' },
  companies: { title: 'Companies',   sub: 'Track your job applications & status' },
  notes:     { title: 'Notes',       sub: 'Quick notes and important resources' },
};

// ============================================================
// Default State
// ============================================================
const DEFAULT_STATE = {
  questions:      [],
  goals:          [],
  companies:      [],
  notes:          '',
  weeklyActivity: [0, 0, 0, 0, 0, 0, 0],   // index = JS day (0=Sun)
  heatmapData:    {},                         // key = days-ago (0=today)
  streak:         0,
  lastActive:     null,
  dsaTopics: [
    { name: 'Array',         status: 'todo', solved: 0, total: 30 },
    { name: 'String',        status: 'todo', solved: 0, total: 20 },
    { name: 'Linked List',   status: 'todo', solved: 0, total: 15 },
    { name: 'Tree',          status: 'todo', solved: 0, total: 25 },
    { name: 'Graph',         status: 'todo', solved: 0, total: 25 },
    { name: 'DP',            status: 'todo', solved: 0, total: 40 },
    { name: 'Stack/Queue',   status: 'todo', solved: 0, total: 15 },
    { name: 'Heap',          status: 'todo', solved: 0, total: 10 },
    { name: 'Backtracking',  status: 'todo', solved: 0, total: 12 },
    { name: 'Greedy',        status: 'todo', solved: 0, total: 15 },
    { name: 'Binary Search', status: 'todo', solved: 0, total: 20 },
    { name: 'Sorting',       status: 'todo', solved: 0, total: 10 },
  ],
};

// ============================================================
// State Management
// ============================================================
let state = {};

function loadState() {
  try {
    const saved = localStorage.getItem('pptracker');
    state = saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(DEFAULT_STATE));
  } catch {
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  }
}

function saveState() {
  try { localStorage.setItem('pptracker', JSON.stringify(state)); } catch { /* quota full */ }
}

// ============================================================
// Utility Helpers
// ============================================================
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function el(id) { return document.getElementById(id); }

// ============================================================
// Navigation
// ============================================================
function navigate(page) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  // Deactivate all nav buttons
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));

  // Show target page
  const target = el('page-' + page);
  if (target) target.classList.add('active');

  // Activate sidebar button
  document.querySelectorAll('.nav-item').forEach(b => {
    if (b.getAttribute('onclick') && b.getAttribute('onclick').includes(`'${page}'`)) {
      b.classList.add('active');
    }
  });

  // Update topbar
  el('page-title').textContent = PAGES[page]?.title ?? page;
  el('page-sub').textContent   = PAGES[page]?.sub   ?? '';

  // Render page content
  const renders = {
    dashboard: renderDashboard,
    goals:     renderGoals,
    dsa:       renderDSA,
    questions: renderQTable,
    companies: renderCompanies,
    notes:     renderNotes,
  };
  if (renders[page]) renders[page]();
}

// ============================================================
// Activity Tracking (streak + heatmap + weekly bar)
// ============================================================
function recordActivity() {
  const today   = todayStr();
  const dayOfWeek = new Date().getDay();   // 0=Sun

  // Weekly bar chart
  if (!state.weeklyActivity) state.weeklyActivity = [0, 0, 0, 0, 0, 0, 0];
  state.weeklyActivity[dayOfWeek] = (state.weeklyActivity[dayOfWeek] || 0) + 1;

  // Heatmap: bucket 0 = today, shift older ones by 1 periodically
  if (!state.heatmapData) state.heatmapData = {};
  state.heatmapData['0'] = (state.heatmapData['0'] || 0) + 1;

  // Streak
  const last = state.lastActive;
  if (last !== today) {
    if (last) {
      const diffMs   = new Date(today) - new Date(last);
      const diffDays = Math.round(diffMs / 86400000);
      state.streak = diffDays === 1 ? (state.streak || 0) + 1 : 1;
    } else {
      state.streak = 1;
    }
    state.lastActive = today;
  }
}

// ============================================================
// Dashboard
// ============================================================
function renderDashboard() {
  // Solved questions
  const solved   = state.questions.filter(q => q.done).length;
  const totalQ   = state.questions.length;
  const solvedPct = totalQ > 0 ? Math.round((solved / totalQ) * 100) : 0;
  el('dash-solved').textContent          = solved;
  el('dash-solved-bar').style.width      = solvedPct + '%';

  // Today goals
  const todayGoals = state.goals.filter(g => g.date === todayStr());
  const doneGoals  = todayGoals.filter(g => g.done).length;
  el('dash-goals').textContent           = `${doneGoals}/${todayGoals.length}`;
  el('dash-goals-bar').style.width       = (todayGoals.length > 0 ? Math.round((doneGoals / todayGoals.length) * 100) : 0) + '%';

  // DSA topics
  const mastered  = state.dsaTopics.filter(t => t.status === 'done').length;
  el('dash-topics').textContent          = `${mastered}/12`;
  el('dash-topics-bar').style.width      = Math.round((mastered / 12) * 100) + '%';

  // Companies
  el('dash-applied').textContent         = state.companies.length;
  el('dash-applied-bar').style.width     = Math.min(state.companies.length * 10, 100) + '%';

  // Streak badge
  el('streak-label').textContent         = `🔥 ${state.streak || 0} day streak`;

  renderWeeklyChart();
  renderHeatmap();
  renderRecentQuestions();
}

// Weekly bar chart
function renderWeeklyChart() {
  const DAYS    = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today   = new Date().getDay();
  const data    = state.weeklyActivity || [0, 0, 0, 0, 0, 0, 0];
  const maxVal  = Math.max(...data, 1);
  const chart   = el('weekly-chart');
  chart.innerHTML = '';

  for (let i = 0; i < 7; i++) {
    const dayIdx = (today - 6 + i + 7) % 7;
    const val    = data[dayIdx] || 0;
    const h      = Math.max(6, Math.round((val / maxVal) * 72));

    const col  = document.createElement('div');
    col.className = 'bar-col';
    col.innerHTML = `
      <div class="bar ${val > 0 ? 'filled' : ''}" style="height:${h}px;">
        ${val > 0 ? `<span class="bar-val">${val}</span>` : ''}
      </div>
      <span class="bar-label">${DAYS[dayIdx]}</span>`;
    chart.appendChild(col);
  }
}

// Activity heatmap (91 cells = ~13 weeks)
function renderHeatmap() {
  const hm   = el('heatmap');
  const data = state.heatmapData || {};
  hm.innerHTML = '';

  for (let i = 90; i >= 0; i--) {
    const activity = data[String(i)] || 0;
    const cls = activity >= 4 ? 'hm-4'
              : activity >= 3 ? 'hm-3'
              : activity >= 1 ? 'hm-2'
              : activity > 0  ? 'hm-1'
              : '';
    const cell = document.createElement('div');
    cell.className = 'hm-cell ' + cls;
    cell.title     = activity > 0 ? `${activity} problem(s) solved` : 'No activity';
    hm.appendChild(cell);
  }
}

// Recent questions preview
function renderRecentQuestions() {
  const wrap   = el('recent-q-table');
  const recent = [...state.questions].reverse().slice(0, 5);

  if (!recent.length) {
    wrap.innerHTML = '<div class="empty-state"><i class="ti ti-code-off"></i>No questions yet. Add some!</div>';
    return;
  }

  wrap.innerHTML = `
    <table class="q-table">
      <thead>
        <tr>
          <th></th><th>Problem</th><th>Topic</th><th>Difficulty</th><th>Platform</th>
        </tr>
      </thead>
      <tbody>
        ${recent.map(q => `
          <tr>
            <td>
              <button class="check-btn ${q.done ? 'done' : ''}" onclick="toggleQuestion('${q.id}')">
                <i class="ti ti-check"></i>
              </button>
            </td>
            <td style="font-weight:600;">
              ${q.url
                ? `<a class="q-link" href="${q.url}" target="_blank" rel="noopener">${q.name}</a>`
                : q.name}
            </td>
            <td class="date-tag">${q.topic}</td>
            <td><span class="diff diff-${q.diff.toLowerCase()}">${q.diff}</span></td>
            <td class="platform-tag">${q.platform}</td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

// ============================================================
// Daily Goals
// ============================================================
function addGoal() {
  const input = el('new-goal-input');
  const text  = input.value.trim();
  if (!text) return;

  state.goals.push({
    id:   uid(),
    text,
    done: false,
    date: todayStr(),
    cat:  el('new-goal-cat').value,
  });

  input.value = '';
  saveState();
  renderGoals();
}

function toggleGoal(id) {
  const goal = state.goals.find(g => g.id === id);
  if (goal) { goal.done = !goal.done; saveState(); renderGoals(); }
}

function renderGoals() {
  const list       = el('goal-list');
  const statsDiv   = el('goal-stats-display');
  const todayGoals = state.goals.filter(g => g.date === todayStr());
  const doneCount  = todayGoals.filter(g => g.done).length;
  const pct        = todayGoals.length > 0 ? Math.round((doneCount / todayGoals.length) * 100) : 0;

  el('goals-count-label').textContent = `${doneCount}/${todayGoals.length} done`;

  // Goal list
  if (!todayGoals.length) {
    list.innerHTML = '<div class="empty-state"><i class="ti ti-checkbox"></i>Add a goal below</div>';
  } else {
    list.innerHTML = todayGoals.map(g => `
      <div class="goal-item ${g.done ? 'done-goal' : ''}" onclick="toggleGoal('${g.id}')">
        <div class="goal-check"><i class="ti ti-check"></i></div>
        <span class="goal-text">${escapeHtml(g.text)}</span>
        <span class="goal-cat">${g.cat}</span>
      </div>`).join('');
  }

  // Stats panel
  const catCounts = {};
  todayGoals.forEach(g => { catCounts[g.cat] = (catCounts[g.cat] || 0) + 1; });

  statsDiv.innerHTML = `
    <div style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
        <span>Today's completion</span>
        <span style="font-weight:700;color:var(--teal);">${pct}%</span>
      </div>
      <div class="prog-bar"><div class="prog-fill fill-teal" style="width:${pct}%;"></div></div>
    </div>
    ${Object.entries(catCounts).map(([k, v]) => `
      <div class="goal-stat-row">
        <span class="goal-stat-key">${k}</span>
        <span class="goal-stat-value">${v} task${v > 1 ? 's' : ''}</span>
      </div>`).join('')}
    <div style="font-size:12px;color:var(--text-hint);margin-top:10px;">Total goals today: ${todayGoals.length}</div>`;
}

// ============================================================
// DSA Topics
// ============================================================
function topicSolve(index, delta) {
  const t  = state.dsaTopics[index];
  t.solved = Math.max(0, Math.min(t.total, (t.solved || 0) + delta));

  const pct = t.solved / t.total;
  t.status  = pct >= 0.8 ? 'done'
            : pct > 0    ? 'in-progress'
            : 'todo';

  if (delta > 0) recordActivity();
  saveState();
  renderDSA();
}

function recalcTopicFromQuestions(topicName) {
  const t = state.dsaTopics.find(t => t.name === topicName);
  if (!t) return;
  t.solved      = state.questions.filter(q => q.topic === topicName && q.done).length;
  const pct     = t.total > 0 ? t.solved / t.total : 0;
  t.status      = pct >= 0.8 ? 'done' : pct > 0 ? 'in-progress' : 'todo';
}

function renderDSA() {
  const grid     = el('topic-grid');
  const mastered = state.dsaTopics.filter(t => t.status === 'done').length;
  el('dsa-progress-label').textContent = `${mastered}/12 mastered`;

  const statusMap = {
    done:         ['badge-done', 'Mastered'],
    'in-progress':['badge-prog', 'In Progress'],
    todo:         ['badge-todo', 'Not Started'],
  };

  grid.innerHTML = state.dsaTopics.map((t, i) => {
    const pct         = Math.round((t.solved / t.total) * 100);
    const [cls, label] = statusMap[t.status] ?? statusMap.todo;
    return `
      <div class="topic-item">
        <div class="topic-top">
          <span class="topic-name">${t.name}</span>
          <span class="badge ${cls}">${label}</span>
        </div>
        <div class="topic-count">${t.solved} / ${t.total} problems</div>
        <div class="prog-bar">
          <div class="prog-fill fill-teal" style="width:${pct}%;"></div>
        </div>
        <div class="topic-btns">
          <button class="topic-btn" onclick="topicSolve(${i}, 1)">+1</button>
          <button class="topic-btn" onclick="topicSolve(${i}, 5)">+5</button>
          <button class="topic-btn" onclick="topicSolve(${i}, -1)">−1</button>
        </div>
      </div>`;
  }).join('');
}

// ============================================================
// Questions
// ============================================================
function addQuestion() {
  const name = el('q-name').value.trim();
  if (!name) { alert('Please enter a problem name.'); return; }

  const q = {
    id:       uid(),
    name,
    done:     false,
    platform: el('q-platform').value,
    topic:    el('q-topic').value,
    diff:     el('q-diff').value,
    url:      el('q-url').value.trim(),
    date:     todayStr(),
  };

  state.questions.push(q);
  recalcTopicFromQuestions(q.topic);
  recordActivity();
  saveState();
  renderQTable();

  // Reset fields
  el('q-name').value = '';
  el('q-url').value  = '';
}

function toggleQuestion(id) {
  const q = state.questions.find(q => q.id === id);
  if (!q) return;
  q.done = !q.done;
  recalcTopicFromQuestions(q.topic);
  saveState();
  renderQTable();
  renderDashboard();
}

function deleteQuestion(id) {
  const q = state.questions.find(q => q.id === id);
  state.questions = state.questions.filter(q => q.id !== id);
  if (q) recalcTopicFromQuestions(q.topic);
  saveState();
  renderQTable();
}

function renderQTable() {
  const wrap  = el('q-table-wrap');
  const fd    = el('filter-diff').value;
  const ft    = el('filter-topic').value;

  let qs = [...state.questions].reverse();
  if (fd) qs = qs.filter(q => q.diff  === fd);
  if (ft) qs = qs.filter(q => q.topic === ft);

  if (!qs.length) {
    wrap.innerHTML = '<div class="empty-state"><i class="ti ti-code-off"></i>No questions match the selected filters</div>';
    return;
  }

  wrap.innerHTML = `
    <table class="q-table">
      <thead>
        <tr>
          <th></th><th>Problem</th><th>Topic</th><th>Difficulty</th>
          <th>Platform</th><th>Date</th><th></th>
        </tr>
      </thead>
      <tbody>
        ${qs.map(q => `
          <tr>
            <td>
              <button class="check-btn ${q.done ? 'done' : ''}" onclick="toggleQuestion('${q.id}')">
                <i class="ti ti-check"></i>
              </button>
            </td>
            <td style="font-weight:600;">
              ${q.url
                ? `<a class="q-link" href="${q.url}" target="_blank" rel="noopener">
                     ${escapeHtml(q.name)} <i class="ti ti-external-link" style="font-size:11px;"></i>
                   </a>`
                : escapeHtml(q.name)}
            </td>
            <td class="date-tag">${q.topic}</td>
            <td><span class="diff diff-${q.diff.toLowerCase()}">${q.diff}</span></td>
            <td class="platform-tag">${q.platform}</td>
            <td class="date-tag">${q.date}</td>
            <td>
              <button class="btn-icon" onclick="deleteQuestion('${q.id}')" title="Delete">
                <i class="ti ti-trash"></i>
              </button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

// ============================================================
// Companies
// ============================================================
const STATUS_CLASS = {
  'Applied':    's-applied',
  'OA Pending': 's-oa',
  'Interview':  's-interview',
  'Rejected':   's-rejected',
  'Offer':      's-offer',
};

function addCompany() {
  const name = el('c-name').value.trim();
  if (!name) { alert('Please enter a company name.'); return; }

  state.companies.push({
    id:     uid(),
    name,
    role:   el('c-role').value.trim(),
    status: el('c-status').value,
    date:   el('c-date').value,
    notes:  el('c-notes').value.trim(),
  });

  saveState();
  renderCompanies();

  el('c-name').value  = '';
  el('c-role').value  = '';
  el('c-notes').value = '';
}

function deleteCompany(id) {
  state.companies = state.companies.filter(c => c.id !== id);
  saveState();
  renderCompanies();
}

function renderCompanies() {
  const wrap = el('company-table-wrap');

  if (!state.companies.length) {
    wrap.innerHTML = '<div class="empty-state"><i class="ti ti-building-off"></i>No companies tracked yet</div>';
    return;
  }

  wrap.innerHTML = `
    <table class="company-table">
      <thead>
        <tr>
          <th>Company</th><th>Role</th><th>Status</th><th>Date</th><th>Notes</th><th></th>
        </tr>
      </thead>
      <tbody>
        ${[...state.companies].reverse().map(c => `
          <tr>
            <td style="font-weight:600;">${escapeHtml(c.name)}</td>
            <td class="date-tag">${escapeHtml(c.role) || '—'}</td>
            <td><span class="status-pill ${STATUS_CLASS[c.status] || 's-applied'}">${c.status}</span></td>
            <td class="date-tag">${c.date || '—'}</td>
            <td class="date-tag">${escapeHtml(c.notes) || '—'}</td>
            <td>
              <button class="btn-icon" onclick="deleteCompany('${c.id}')" title="Delete">
                <i class="ti ti-trash"></i>
              </button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

// ============================================================
// Notes
// ============================================================
function saveNotes() {
  state.notes = el('notes-content').value;
  saveState();
}

function renderNotes() {
  el('notes-content').value = state.notes || '';
}

// ============================================================
// Misc Utilities
// ============================================================
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================
// Init
// ============================================================
function init() {
  loadState();

  // Today's date
  el('today-date').textContent = new Date().toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  // Default date for company form
  el('c-date').value = todayStr();

  // Initial render
  renderDashboard();
}

document.addEventListener('DOMContentLoaded', init);
