/* =====================================================================
   APP — storage, UI wiring, rendering. Single user, all data local.
   ===================================================================== */

const STORE_KEY = 'shredcoach.v1';

const DEFAULT_STATE = {
  settings: { age: 17, height: 70, weight: 170, maxHr: 203, estBodyFat: 15, floorRequests: 0 },
  checkins: [],    // {date, recovery, hrv, rhr, sleep, feel}
  foods: [],       // {date, time, text, items[], kcal,p,c,f,sugar,fiber}
  activities: [],  // {date, time, text, type, minutes, kcal}
  weights: [],     // {date, lbs}
  userFoods: []    // custom known foods
};

let S = load();

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return Object.assign(structuredClone(DEFAULT_STATE), JSON.parse(raw));
  } catch (e) {}
  return structuredClone(DEFAULT_STATE);
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }

const todayStr = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
const fmtTime = () => new Date().toTimeString().slice(0, 5);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- tabs ---------- */
function showTab(name) {
  document.querySelectorAll('.tab').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('nav button').forEach(el => el.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  document.getElementById('nav-' + name).classList.add('active');
  render();
}

/* ---------- check-in ---------- */
function saveCheckin() {
  const g = id => { const v = document.getElementById(id).value; return v === '' ? null : parseFloat(v); };
  const rec = g('ciRecovery');
  if (rec == null) { toast('Recovery % is the one I need most'); return; }
  const entry = { date: todayStr(), recovery: rec, hrv: g('ciHrv'), rhr: g('ciRhr'),
                  sleep: g('ciSleep'), feel: document.getElementById('ciFeel').value.trim() };
  S.checkins = S.checkins.filter(c => c.date !== entry.date);
  S.checkins.push(entry);
  S.checkins.sort((a, b) => a.date < b.date ? -1 : 1);
  save(); render(); toast('Check-in saved');
}

/* ---------- weight ---------- */
function saveWeight() {
  const v = parseFloat(document.getElementById('wtInput').value);
  if (!v || v < 80 || v > 400) { toast('Enter a real weight'); return; }
  S.weights = S.weights.filter(w => w.date !== todayStr());
  S.weights.push({ date: todayStr(), lbs: v });
  S.weights.sort((a, b) => a.date < b.date ? -1 : 1);
  S.settings.weight = v;
  document.getElementById('wtInput').value = '';
  save(); render(); toast('Weight logged — trend updated');
}

/* ---------- food ---------- */
function logFood() {
  const text = document.getElementById('foodInput').value.trim();
  if (!text) return;
  const parsed = parseFoodText(text, S.userFoods);
  S.foods.push({ date: todayStr(), time: fmtTime(), text, ...parsed });
  document.getElementById('foodInput').value = '';
  save(); render();
  const lowConf = parsed.items.filter(i => !i.confident).length;
  toast('+' + parsed.kcal + ' kcal, ' + parsed.p + 'g protein' + (lowConf ? ' (rough guess on ' + lowConf + ' item' + (lowConf > 1 ? 's' : '') + ' — add it in Foods tab for accuracy)' : ''));
}
function deleteFood(i) { S.foods.splice(i, 1); save(); render(); }

/* ---------- activity ---------- */
function logActivity() {
  const text = document.getElementById('actInput').value.trim();
  if (!text) return;
  for (const a of parseActivityText(text))
    S.activities.push({ date: todayStr(), time: fmtTime(), ...a });
  document.getElementById('actInput').value = '';
  save(); render(); toast('Activity logged');
}
function deleteAct(i) { S.activities.splice(i, 1); save(); render(); }

/* ---------- known foods ---------- */
function addKnownFood() {
  const name = document.getElementById('kfName').value.trim().toLowerCase();
  const kcal = parseFloat(document.getElementById('kfKcal').value);
  if (!name || !kcal) { toast('Need a name and calories'); return; }
  S.userFoods.push({
    names: name.split(',').map(s => s.trim()).filter(Boolean),
    unit: document.getElementById('kfUnit').value.trim() || 'serving',
    kcal, p: parseFloat(document.getElementById('kfP').value) || 0,
    c: parseFloat(document.getElementById('kfC').value) || 0,
    f: parseFloat(document.getElementById('kfF').value) || 0,
    sugar: 0, fiber: 0, custom: true
  });
  ['kfName','kfUnit','kfKcal','kfP','kfC','kfF'].forEach(id => document.getElementById(id).value = '');
  save(); render(); toast('Added — it’ll estimate identically every time now');
}
function deleteKnownFood(i) { S.userFoods.splice(i, 1); save(); render(); }

/* ---------- settings ---------- */
function saveSettings() {
  const st = S.settings;
  st.age = parseFloat(document.getElementById('sAge').value) || st.age;
  st.height = parseFloat(document.getElementById('sHeight').value) || st.height;
  st.weight = parseFloat(document.getElementById('sWeight').value) || st.weight;
  st.maxHr = parseFloat(document.getElementById('sMaxHr').value) || st.maxHr;
  const bf = parseFloat(document.getElementById('sBf').value);
  if (!isNaN(bf)) {
    if (bf < GUARDRAILS.BF_STOP) {
      st.floorRequests = (st.floorRequests || 0) + 1;
      st.estBodyFat = Math.max(bf, 5); // store what they said, floors still rule
      toast('Noted. See the coach note — the floors hold.');
    } else st.estBodyFat = bf;
  }
  save(); render(); toast('Profile saved');
}

/* ---------- export / import ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'shredcoach-backup-' + todayStr() + '.json';
  a.click();
}
function importData() {
  try {
    const obj = JSON.parse(document.getElementById('importBox').value);
    if (!obj.settings) throw 0;
    S = Object.assign(structuredClone(DEFAULT_STATE), obj);
    save(); render(); toast('Imported ✓');
  } catch (e) { toast('That doesn’t look like a Shred Coach backup'); }
}

/* =====================================================================
   RENDER
   ===================================================================== */
function todayData() {
  const t = todayStr();
  const foods = S.foods.filter(f => f.date === t);
  const acts = S.activities.filter(a => a.date === t);
  const checkin = S.checkins.find(c => c.date === t) || null;
  const intake = foods.reduce((a, f) => ({
    kcal: a.kcal + f.kcal, p: a.p + f.p, c: a.c + f.c, f: a.f + f.f,
    sugar: a.sugar + f.sugar, fiber: a.fiber + f.fiber
  }), {kcal:0, p:0, c:0, f:0, sugar:0, fiber:0});
  return { foods, acts, checkin, intake };
}

function buildPlan() {
  const { checkin, intake, acts } = todayData();
  const dayMs = 86400000, nowT = Date.now();
  const acts7 = S.activities.filter(a => nowT - new Date(a.date).getTime() < 7 * dayMs);
  const maintenance = estimateTDEE(S.settings,
    { kcal: acts7.reduce((s, a) => s + a.kcal, 0), days: 7 });
  const trend = weightTrend(S.weights);
  const override = recoveryOverride(S.checkins.slice(-5));
  const plan = applyGuardrails({
    maintenance, estBodyFat: S.settings.estBodyFat,
    weeklyLoss: trend.enough ? trend.weeklyLoss : null, override
  });
  const train = trainingRec(checkin, override);

  // circuit breaker: completed logged days
  const t = todayStr();
  const byDay = {};
  for (const f of S.foods) {
    if (f.date === t) continue;
    (byDay[f.date] = byDay[f.date] || {date: f.date, kcal: 0, entries: 0});
    byDay[f.date].kcal += f.kcal; byDay[f.date].entries++;
  }
  const dayTotals = Object.values(byDay).sort((a, b) => a.date < b.date ? -1 : 1);
  const cb = circuitBreaker(dayTotals, trend.enough ? trend.weeklyLoss : null, S.settings.floorRequests);

  return { plan, train, trend, override, maintenance, checkin, intake, cb,
           trainedToday: acts.some(a => a.type !== 'sauna'),
           mentionsRide: acts.some(a => a.type === 'ride') };
}

function bar(val, max, cls) {
  const pct = Math.min(val / max * 100, 100);
  const over = val > max * 1.1;
  return '<div class="bar"><i class="' + (over ? 'over' : cls) + '" style="width:' + pct + '%"></i></div>';
}

function render() {
  document.getElementById('hdrDate').textContent =
    new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  const { foods, acts, checkin, intake } = todayData();
  const ctx = buildPlan();
  const { plan, train, trend, cb } = ctx;

  /* circuit breaker + calibration slots */
  document.getElementById('circuitBreakerSlot').innerHTML = cb.triggered
    ? '<div class="notice alert">' + esc(cb.message) + '</div>' : '';
  const cCount = S.checkins.length;
  document.getElementById('calibrationSlot').innerHTML = (cCount > 0 && cCount <= 4)
    ? '<div class="notice calm">Whoop is still calibrating (first ~4 nights). Recovery scores get trustworthy soon — logging anyway builds the baseline.</div>' : '';

  /* check-in card */
  const done = !!checkin;
  document.getElementById('checkinForm').style.display = done ? 'none' : '';
  document.getElementById('checkinChip').style.display = done ? '' : 'none';
  const cd = document.getElementById('checkinDone');
  cd.style.display = done ? '' : 'none';
  if (done) {
    const chip = checkin.recovery >= 67 ? 'green' : checkin.recovery >= GUARDRAILS.RED_RECOVERY ? 'yellow' : 'red';
    cd.innerHTML = '<div class="grid2">' +
      '<div class="stat"><div class="v"><span class="chip ' + chip + '">' + checkin.recovery + '%</span></div><div class="l">Recovery</div></div>' +
      '<div class="stat"><div class="v">' + (checkin.hrv ?? '—') + '</div><div class="l">HRV</div></div>' +
      '<div class="stat"><div class="v">' + (checkin.rhr ?? '—') + '</div><div class="l">Resting HR</div></div>' +
      '<div class="stat"><div class="v">' + (checkin.sleep ?? '—') + '</div><div class="l">Sleep hrs</div></div></div>' +
      '<button class="secondary small" style="margin-top:10px" onclick="editCheckin()">Edit</button>';
  }

  /* plan card */
  const modeChip = { cut: '<span class="chip blue">Cutting</span>', hold: '<span class="chip green">Hold — shredded zone</span>',
    maintain: '<span class="chip green">Maintenance</span>', recover: '<span class="chip yellow">Recovery mode</span>' }[plan.mode];
  document.getElementById('planChip').innerHTML = modeChip;
  let trendLine;
  if (trend.enough) {
    const map = { 'on pace': ['green', 'On pace — down ' + trend.weeklyLoss + ' lb/wk'],
      'too fast': ['red', 'Too fast — down ' + trend.weeklyLoss + ' lb/wk → EAT MORE'],
      'stalled': ['yellow', 'Stalled this week — small trim applied'],
      'gaining': ['yellow', 'Up slightly — one week means little'] }[trend.read];
    trendLine = '<span class="chip ' + map[0] + '">' + map[1] + '</span>';
  } else trendLine = '<span class="muted">Trend needs ~2 weeks of morning weights</span>';
  document.getElementById('planBody').innerHTML =
    '<div class="row" style="text-align:center">' +
      '<div><div class="big">' + plan.target + '</div><div class="sub">kcal target</div></div>' +
      '<div><div class="big">' + plan.protein + 'g</div><div class="sub">protein target</div></div>' +
    '</div>' +
    '<h3 class="sec">Training: <span class="chip ' + (train.level === 'rest' ? 'red' : train.level === 'easy' ? 'yellow' : 'green') + '">' + train.label + '</span></h3>' +
    '<p style="margin:6px 0" class="coach">' + esc(train.detail) + '</p>' +
    '<h3 class="sec">Weight trend</h3><div>' + trendLine + '</div>' +
    '<p class="muted" style="margin-bottom:0">Maintenance est: ~' + ctx.maintenance + ' kcal. Floors: never below ' + GUARDRAILS.CALORIE_FLOOR + ' kcal, deficit capped at ' + GUARDRAILS.MAX_DEFICIT + '.</p>';

  /* intake */
  document.getElementById('intakeBody').innerHTML =
    '<div style="display:flex; justify-content:space-between"><span><b>' + intake.kcal + '</b> / ' + plan.target + ' kcal</span><span class="muted">' + Math.max(plan.target - intake.kcal, 0) + ' left</span></div>' +
    bar(intake.kcal, plan.target, '') +
    '<div style="display:flex; justify-content:space-between; margin-top:8px"><span><b>' + intake.p + 'g</b> / ' + plan.protein + 'g protein</span><span class="muted">' + Math.max(plan.protein - intake.p, 0) + 'g left</span></div>' +
    bar(intake.p, plan.protein, 'p') +
    '<div class="foodrow" style="margin-top:8px">Carbs ' + intake.c + 'g · Fat ' + intake.f + 'g · Sugar ' + intake.sugar + 'g · Fiber ' + intake.fiber + 'g</div>';

  /* eat next */
  document.getElementById('eatNextBody').innerHTML =
    '<div class="coach">' + esc(eatNext(plan.target - intake.kcal, plan.protein - intake.p)) + '</div>';

  /* coach note */
  document.getElementById('coachNote').textContent = coachNote({
    checkin, plan, trend, intake, override: ctx.override, train,
    checkinCount: cCount, trainedToday: ctx.trainedToday, mentionsRide: ctx.mentionsRide
  }) || 'Log a check-in, some food, and a weight — then I’ve got real things to say.';

  /* weight today */
  const wt = S.weights.find(w => w.date === todayStr());
  document.getElementById('wtToday').textContent = wt
    ? 'Today: ' + wt.lbs + ' lb' + (trend.current7 ? ' · 7-day avg: ' + trend.current7 + ' lb' : '')
    : 'Not logged today. Same scale, same time, after bathroom, before food.';

  renderLogTab(foods, acts);
  renderTrendsTab(trend, plan);
  renderFoodsTab();
  renderSettingsTab();
}

function editCheckin() {
  const c = S.checkins.find(x => x.date === todayStr());
  if (c) {
    document.getElementById('ciRecovery').value = c.recovery ?? '';
    document.getElementById('ciHrv').value = c.hrv ?? '';
    document.getElementById('ciRhr').value = c.rhr ?? '';
    document.getElementById('ciSleep').value = c.sleep ?? '';
    document.getElementById('ciFeel').value = c.feel ?? '';
  }
  S.checkins = S.checkins.filter(x => x.date !== todayStr());
  save(); render();
}

function renderLogTab(foods, acts) {
  const fl = document.getElementById('foodList');
  fl.innerHTML = foods.length ? foods.map((f, i) => {
    const gi = S.foods.indexOf(f);
    const items = f.items.map(it =>
      esc(it.qty + ' ' + it.unit + ' ' + it.name) + ' — ' + it.kcal + ' kcal / ' + it.p + 'g' + (it.confident ? '' : ' <span class="chip yellow">rough guess</span>')
    ).join('<br>');
    return '<div class="item"><div><b>' + esc(f.text) + '</b>' +
      '<div class="foodrow">' + f.kcal + ' kcal · ' + f.p + 'g protein · ' + f.time + '</div>' +
      '<details><summary>breakdown</summary><div class="foodrow">' + items + '</div></details></div>' +
      '<button class="del" onclick="deleteFood(' + gi + ')">×</button></div>';
  }).join('') : '<p class="muted">Nothing logged yet today.</p>';

  const al = document.getElementById('actList');
  al.innerHTML = acts.length ? acts.map(a => {
    const gi = S.activities.indexOf(a);
    return '<div class="item"><div><b>' + esc(a.text) + '</b>' +
      '<div class="foodrow">' + a.minutes + ' min · ~' + a.kcal + ' kcal (rough — the scale trend is the truth, not this number)</div></div>' +
      '<button class="del" onclick="deleteAct(' + gi + ')">×</button></div>';
  }).join('') : '<p class="muted">No activity logged yet.</p>';
}

/* ---------- trends ---------- */
function lineChart(points, color, min, max) {
  if (points.length < 2) return '<p class="muted">Need a few more days of data.</p>';
  const W = 320, H = 120, pad = 6;
  const xs = points.map((_, i) => pad + i * (W - 2 * pad) / (points.length - 1));
  const ys = points.map(v => H - pad - (v - min) / (max - min || 1) * (H - 2 * pad));
  const d = xs.map((x, i) => (i ? 'L' : 'M') + x.toFixed(1) + ',' + ys[i].toFixed(1)).join(' ');
  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '">' +
    '<path d="' + d + '" stroke="' + color + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
    xs.map((x, i) => '<circle cx="' + x.toFixed(1) + '" cy="' + ys[i].toFixed(1) + '" r="2.5" fill="' + color + '"/>').join('') +
    '</svg>';
}

function renderTrendsTab(trend, plan) {
  const dayMs = 86400000, nowT = Date.now();
  const w30 = S.weights.filter(w => nowT - new Date(w.date).getTime() < 30 * dayMs);
  const wVals = w30.map(w => w.lbs);
  document.getElementById('wtChart').innerHTML = wVals.length >= 2
    ? lineChart(wVals, '#58a6ff', Math.min(...wVals) - 1, Math.max(...wVals) + 1)
    : '<p class="muted">Log morning weights — chart appears after 2 days.</p>';
  document.getElementById('wtStats').innerHTML =
    '<div class="stat"><div class="v">' + (trend.current7 ?? '—') + '</div><div class="l">7-day avg (lb)</div></div>' +
    '<div class="stat"><div class="v">' + (trend.enough ? (trend.weeklyLoss > 0 ? '−' : '+') + Math.abs(trend.weeklyLoss) : '—') + '</div><div class="l">lb / week</div></div>';

  const c30 = S.checkins.filter(c => nowT - new Date(c.date).getTime() < 30 * dayMs);
  const rVals = c30.map(c => c.recovery).filter(v => v != null);
  document.getElementById('recChart').innerHTML = rVals.length >= 2
    ? lineChart(rVals, '#3fb950', 0, 100)
    : '<p class="muted">Recovery chart appears after 2 check-ins.</p>';

  // consistency last 14 completed days
  const byDay = {};
  for (const f of S.foods) {
    if (f.date === todayStr()) continue;
    (byDay[f.date] = byDay[f.date] || {kcal: 0, p: 0});
    byDay[f.date].kcal += f.kcal; byDay[f.date].p += f.p;
  }
  const days = Object.entries(byDay).filter(([d]) => nowT - new Date(d).getTime() < 14 * dayMs);
  const pHit = days.filter(([, v]) => v.p >= GUARDRAILS.PROTEIN_MIN).length;
  const inRange = days.filter(([, v]) => v.kcal >= GUARDRAILS.CALORIE_FLOOR && v.kcal <= plan.target + 250).length;
  document.getElementById('consStats').innerHTML =
    '<div class="stat"><div class="v">' + (days.length ? Math.round(pHit / days.length * 100) + '%' : '—') + '</div><div class="l">protein days hit</div></div>' +
    '<div class="stat"><div class="v">' + (days.length ? Math.round(inRange / days.length * 100) + '%' : '—') + '</div><div class="l">calorie days in range</div></div>' +
    '<div class="stat"><div class="v">' + days.length + '</div><div class="l">days logged</div></div>' +
    '<div class="stat"><div class="v">' + S.checkins.length + '</div><div class="l">check-ins total</div></div>';
}

function renderFoodsTab() {
  const list = document.getElementById('kfList');
  const custom = S.userFoods.map((f, i) =>
    '<div class="item"><div><b>' + esc(f.names.join(', ')) + '</b>' +
    '<div class="foodrow">per ' + esc(f.unit) + ': ' + f.kcal + ' kcal · ' + f.p + 'p / ' + f.c + 'c / ' + f.f + 'f</div></div>' +
    '<button class="del" onclick="deleteKnownFood(' + i + ')">×</button></div>').join('');
  const seed = SEED_FOODS.slice(0, 60).map(f =>
    '<div class="item"><div>' + esc(f.names[0]) +
    '<div class="foodrow">per ' + esc(f.unit) + ': ' + f.kcal + ' kcal · ' + f.p + 'g protein</div></div></div>').join('');
  list.innerHTML = (custom ? '<h3 class="sec">Yours</h3>' + custom : '') +
    '<details' + (custom ? '' : ' open') + '><summary>Built-in staples (' + SEED_FOODS.length + ')</summary>' + seed + '</details>';
}

function renderSettingsTab() {
  const st = S.settings;
  const ids = { sAge: st.age, sHeight: st.height, sWeight: st.weight, sMaxHr: st.maxHr, sBf: st.estBodyFat };
  for (const [id, v] of Object.entries(ids)) {
    const el = document.getElementById(id);
    if (document.activeElement !== el) el.value = v;
  }
  document.getElementById('floorsInfo').textContent =
    '• Calories never below ' + GUARDRAILS.CALORIE_FLOOR + '/day\n' +
    '• Deficit never bigger than ' + GUARDRAILS.MAX_DEFICIT + ' kcal\n' +
    '• Protein always ' + GUARDRAILS.PROTEIN_MIN + '–150g — never cut to save calories\n' +
    '• Body fat floor: coaching stops cutting at ' + GUARDRAILS.BF_STOP + '%, holds at ' + GUARDRAILS.BF_HOLD + '%\n' +
    '• Max loss pace ' + GUARDRAILS.MAX_LOSS_RATE + ' lb/week — faster means EAT MORE\n' +
    '• Red recovery = rest + eat at maintenance, every time\n\n' +
    explainFloor();
}

render();
