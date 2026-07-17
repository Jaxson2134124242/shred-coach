/* =====================================================================
   COACH — TDEE estimate, weight trend, daily plan, eat-next, coach note.
   All calorie targets MUST pass through applyGuardrails() (guardrails.js).
   Data-source note: "where the number came from" (manual Whoop entry) is
   kept separate from "what we do with it" — a v2 Whoop API integration
   only needs to replace getCheckins() feeds, not this logic.
   ===================================================================== */

/* Mifflin-St Jeor + activity from logged sessions (last 7 days avg).
   Deliberately conservative: wearable burn numbers run 20–40% high, so we
   estimate from logged minutes at modest rates and let the SCALE TREND
   correct us over time. */
function estimateTDEE(profile, activities7d) {
  const kg = (profile.weight || 170) * 0.4536;
  const cm = (profile.height || 70) * 2.54;
  const age = profile.age || 17;
  const bmr = 10 * kg + 6.25 * cm - 5 * age + 5;      // male
  const neat = bmr * 0.35;                             // school, walking around
  const days = Math.max(activities7d.days || 7, 1);
  const exercise = (activities7d.kcal || 0) / days;    // avg daily logged burn
  return Math.round(bmr + neat + Math.min(exercise, 900));
}

/* 7-day trend: compare this week's avg weight to last week's.
   Returns {current7, weeklyLoss, read, enough} — daily noise is ignored. */
function weightTrend(weights) {
  // weights: [{date:'YYYY-MM-DD', lbs}] sorted ascending
  if (!weights.length) return {enough: false};
  const now = weights[weights.length - 1];
  const avg = arr => arr.reduce((a, w) => a + w.lbs, 0) / arr.length;
  const dayMs = 86400000, nowT = new Date(now.date).getTime();
  const thisWk = weights.filter(w => nowT - new Date(w.date).getTime() < 7 * dayMs);
  const lastWk = weights.filter(w => {
    const d = nowT - new Date(w.date).getTime();
    return d >= 7 * dayMs && d < 14 * dayMs;
  });
  const current7 = avg(thisWk);
  if (thisWk.length < 3 || lastWk.length < 3)
    return {enough: false, current7: Math.round(current7 * 10) / 10};
  const weeklyLoss = avg(lastWk) - current7;   // positive = losing
  let read;
  if (weeklyLoss > GUARDRAILS.TOO_FAST) read = 'too fast';
  else if (weeklyLoss >= 0.25) read = 'on pace';
  else if (weeklyLoss > -0.25) read = 'stalled';
  else read = 'gaining';
  return {enough: true, current7: Math.round(current7 * 10) / 10,
          weeklyLoss: Math.round(weeklyLoss * 100) / 100, read};
}

/* Training recommendation, driven by recovery. */
function trainingRec(checkin, override) {
  if (!checkin || checkin.recovery == null)
    return {level: 'normal', label: 'Normal Zone 2', detail: 'No check-in yet — default 45-min Zone 2 (120–140 bpm).'};
  const r = checkin.recovery;
  if (override.active && r < 25)
    return {level: 'rest', label: 'REST DAY', detail: 'Body is asking for a day off. Sauna + walk fine. The ride will still be there tomorrow.'};
  if (override.active)
    return {level: 'easy', label: 'Easy only', detail: 'Recovery override is on: easy spin or incline walk max, keep HR under 130. No hero work today.'};
  if (r < GUARDRAILS.RED_RECOVERY)
    return {level: 'easy', label: 'Easy only', detail: 'Red recovery — easy spin or walk, nothing more.'};
  if (r < 67)
    return {level: 'normal', label: 'Normal Zone 2', detail: 'Standard 45-min Zone 2 ride, 120–140 bpm. Core is fine.'};
  return {level: 'hard', label: 'Green light', detail: 'Recovery is high — normal Zone 2, and if you feel good the last 10 min can push toward 140. Core + incline walk all good.'};
}

/* What to eat next: protein-first fill from his staples. */
function eatNext(remainingKcal, remainingP) {
  if (remainingKcal <= 50 && remainingP <= 10)
    return 'You’ve landed the day. Nothing more needed — water, and the Creami counts if it’s already logged.';
  const picks = [];
  let p = remainingP, k = remainingKcal;
  const opts = [
    {txt: 'loaded Creami (410 kcal / 55g protein)', k: 410, p: 55},
    {txt: '6 oz chicken + 1 cup rice (485 kcal / 57g)', k: 485, p: 57},
    {txt: 'cottage cheese, 1 cup (190 kcal / 24g)', k: 190, p: 24},
    {txt: 'Greek yogurt + berries (220 kcal / 21g)', k: 220, p: 21},
    {txt: 'Fairlife chocolate milk, 1 cup (140 kcal / 13g)', k: 140, p: 13},
    {txt: '3 eggs (215 kcal / 19g)', k: 215, p: 19},
    {txt: 'protein shake (120 kcal / 24g)', k: 120, p: 24},
  ];
  for (const o of opts) {
    if (p <= 5) break;
    if (o.k <= k + 100) { picks.push(o.txt); p -= o.p; k -= o.k; }
    if (picks.length >= 3) break;
  }
  let s = 'You need about ' + Math.max(remainingKcal, 0) + ' kcal and ' +
          Math.max(remainingP, 0) + 'g protein the rest of today. Protein first: ';
  s += picks.length ? picks.join(' → ') + '.' : 'any staple protein works.';
  if (p > 5 && k < 150) s += ' Protein’s the priority even if calories land a bit over — never skip protein to save calories.';
  if (remainingKcal > 900) s += ' That’s a lot left — don’t bank it all for one giant meal; spread it out so you actually hit it.';
  return s;
}

/* The AI-style coach note: rule-based, warm, direct, honest. */
function coachNote(ctx) {
  const L = [];
  const {checkin, plan, trend, intake, override, train, checkinCount} = ctx;

  // Whoop honesty notes
  if (checkinCount > 0 && checkinCount <= 4)
    L.push('Heads up: Whoop’s first ~4 nights are calibration. Don’t read much into these early recovery scores — I’m not.');

  if (override.active) {
    L.push('Today the plan is simple: ' + override.reasons.join(', ') + '. So we REST and EAT. Target is maintenance (' + plan.target + ' kcal) — the deficit is paused, not broken. Recovering hard IS the plan today. Health signals beat the fat-loss math every single time.');
  } else if (checkin && checkin.recovery != null) {
    if (checkin.recovery >= 67) L.push('Recovery ' + checkin.recovery + '% — green. Body’s absorbing the work. ' + train.detail);
    else if (checkin.recovery >= GUARDRAILS.RED_RECOVERY) L.push('Recovery ' + checkin.recovery + '% — yellow. Normal Zone 2 is right; don’t chase extra credit today.');
    else L.push('Recovery ' + checkin.recovery + '% — red. ' + train.detail);
  }

  if (trend.enough) {
    if (trend.read === 'on pace') L.push('Scale trend: down ' + trend.weeklyLoss + ' lb/week — exactly the pace we want (0.5–1). Muscle stays, fat goes. Keep doing what you’re doing.');
    else if (trend.read === 'too fast') L.push('Scale trend: down ' + trend.weeklyLoss + ' lb/week — that’s TOO fast. I’ve raised your target. Eat more today, seriously. Fast loss at 17 costs muscle and the look you’re actually after.');
    else if (trend.read === 'stalled') L.push('Trend is flat this week. Normal — bodies stall. I trimmed the target slightly. No drama, no skipped meals, just a nudge.');
    else L.push('Trend ticked up a bit. One week means little — water, sodium, carbs all swing it. We stay the course and watch next week.');
  } else {
    L.push('Keep logging morning weight daily — I coach off the 7-day trend, never a single day. A few more days and the trend line goes live.');
  }

  if (plan.mode === 'hold') L.push('You’re in the shredded zone. The job now is HOLD and look full: protein high, train well, sleep. Chasing lower isn’t the goal — it never was.');
  if (plan.mode === 'maintain') L.push('Cut’s over — you made it. Maintenance from here. This is the hard, impressive part: keeping it while feeling strong.');

  // Intake reads
  const hr = new Date().getHours();
  if (intake.kcal > 0) {
    const pct = intake.kcal / plan.target;
    if (hr >= 19 && pct < 0.6 && ctx.trainedToday)
      L.push('⚠ You’ve only logged ' + intake.kcal + ' kcal and you trained today. That’s under-fueling — it stalls fat loss, wrecks tomorrow’s ride, and eats muscle. Get a real meal in tonight. Under-eating is a problem here, same as over-eating.');
    else if (intake.kcal > plan.target + 400)
      L.push('Today ran high. Fine. One high day changes nothing — the week decides, not the day. Log it honestly (you did), hydrate, normal day tomorrow. Zero guilt, that’s not how this works.');
    if (intake.p >= plan.protein) L.push('Protein: ' + intake.p + 'g — target hit. That’s the single most important number on the screen. ✓');
  }

  for (const n of plan.notes) if (!L.some(x => x.includes(n.slice(0, 20)))) L.push(n);

  // Zone honesty
  if (ctx.mentionsRide)
    L.push('Reminder: your 120–140 bpm rides show up mostly as Whoop “Zone 1.” That’s Whoop’s zones running hot — your training Zone 2 is correct. You are not undertraining.');

  return L.join('\n\n');
}
