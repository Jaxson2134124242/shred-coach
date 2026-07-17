/* =====================================================================
   GUARDRAILS — the safety core of Shred Coach.
   Everything in this file is intentionally hard-coded and frozen.
   No other module may lower a floor, deepen a deficit, or silence a
   circuit-breaker. If you're editing this file to "unlock" something,
   stop: these limits exist because the user is 17, still developing,
   and the goal is the athletic look — not an ever-lower number.
   ===================================================================== */

const GUARDRAILS = Object.freeze({
  CALORIE_FLOOR: 1700,      // kcal/day. Never recommend below this. Ever.
  MAX_DEFICIT: 600,         // kcal/day. Deficit never larger than this.
  PROTEIN_TARGET: 145,      // g/day. Always 140–150. Never cut protein to cut calories.
  PROTEIN_MIN: 140,
  BF_HOLD: 10.0,            // % body fat: switch from "cut" to "hold / look full"
  BF_STOP: 8.0,             // % body fat: STOP all deficits. Maintenance only.
  MAX_LOSS_RATE: 1.0,       // lb/week: max recommended pace
  TOO_FAST: 1.5,            // lb/week: above this → EAT MORE (+150–200 kcal)
  RED_RECOVERY: 34,         // Whoop red zone → rest + eat at maintenance
  LOW_SLEEP_HRS: 7,
  LOW_SLEEP_DAYS: 3,        // consecutive short-sleep days that trigger override
  TREND_DAYS: 3,            // consecutive days for HRV-drop / RHR-rise triggers
  CB_LOW_INTAKE: 1500,      // kcal: a completed logged day under this is "very low"
  CB_LOW_DAYS: 3,           // very-low days within the last 5 → circuit breaker
  CB_FAST_LOSS: 2.0         // lb/week actual loss → circuit breaker
});

/* ---- Recovery override -------------------------------------------------
   checkins: newest-last array of {recovery, hrv, rhr, sleep}
   Returns {active, reasons[]}. Health signals beat the fat-loss plan. */
function recoveryOverride(checkins) {
  const reasons = [];
  const last = checkins[checkins.length - 1];
  if (last && last.recovery != null && last.recovery < GUARDRAILS.RED_RECOVERY)
    reasons.push('recovery is in the red (' + last.recovery + '%)');

  const lastN = (key, n) => checkins.slice(-n).map(c => c[key]).filter(v => v != null);

  const hrv = lastN('hrv', GUARDRAILS.TREND_DAYS + 1);
  if (hrv.length >= GUARDRAILS.TREND_DAYS + 1) {
    let dropping = true;
    for (let i = 1; i < hrv.length; i++) if (hrv[i] >= hrv[i - 1]) dropping = false;
    if (dropping && (hrv[0] - hrv[hrv.length - 1]) / hrv[0] >= 0.10)
      reasons.push('HRV has dropped ' + GUARDRAILS.TREND_DAYS + ' days straight');
  }
  const rhr = lastN('rhr', GUARDRAILS.TREND_DAYS + 1);
  if (rhr.length >= GUARDRAILS.TREND_DAYS + 1) {
    let rising = true;
    for (let i = 1; i < rhr.length; i++) if (rhr[i] <= rhr[i - 1]) rising = false;
    if (rising && rhr[rhr.length - 1] - rhr[0] >= 3)
      reasons.push('resting HR has climbed ' + GUARDRAILS.TREND_DAYS + ' days straight');
  }
  const sleep = lastN('sleep', GUARDRAILS.LOW_SLEEP_DAYS);
  if (sleep.length >= GUARDRAILS.LOW_SLEEP_DAYS &&
      sleep.every(s => s < GUARDRAILS.LOW_SLEEP_HRS))
    reasons.push('sleep has been under ' + GUARDRAILS.LOW_SLEEP_HRS + ' hrs ' + GUARDRAILS.LOW_SLEEP_DAYS + ' nights running');

  return { active: reasons.length > 0, reasons };
}

/* ---- Target clamp ------------------------------------------------------
   The ONLY function allowed to produce a final calorie target.
   ctx: {maintenance, estBodyFat, weeklyLoss (lb/wk, +=losing), override}
   Returns {target, protein, mode, notes[]} */
function applyGuardrails(ctx) {
  const G = GUARDRAILS, notes = [];
  const m = Math.round(ctx.maintenance);
  let target = m - 500;                       // base cut
  let mode = 'cut';

  // Recovery override: pause the deficit entirely, eat at least maintenance.
  if (ctx.override && ctx.override.active) {
    target = m; mode = 'recover';
    notes.push('Deficit paused — recovery comes first: ' + ctx.override.reasons.join('; ') + '.');
  }

  // Weight-trend overrides (only when not already in recover mode)
  if (mode === 'cut' && ctx.weeklyLoss != null) {
    if (ctx.weeklyLoss > G.TOO_FAST) {
      target += 200;
      notes.push('You’re losing faster than ' + G.TOO_FAST + ' lb/week. That costs muscle and energy — target raised. Eat more, not less.');
    } else if (ctx.weeklyLoss < 0.25 && ctx.weeklyLoss > -0.25) {
      target -= 150;
      notes.push('Trend is flat — small trim applied. Small, patient moves only.');
    }
  }

  // Leanness floor — protected, not targeted.
  if (ctx.estBodyFat != null) {
    if (ctx.estBodyFat <= G.BF_STOP) {
      target = m; mode = 'maintain';
      notes.push('You’re at ~' + G.BF_STOP + '% body fat. The cut is DONE. This is maintenance now — going lower costs hormones, sleep, immune function and bone at 17. Holding the line.');
    } else if (ctx.estBodyFat <= G.BF_HOLD && mode === 'cut') {
      mode = 'hold';
      notes.push('You’re in the shredded zone (≤' + G.BF_HOLD + '%). Messaging switches to hold / recomp / look full — chasing lower isn’t the goal anymore.');
    }
  }

  // Hard floors — never violated, no matter what the math above wanted.
  if (target < m - G.MAX_DEFICIT) target = m - G.MAX_DEFICIT;
  if (target < G.CALORIE_FLOOR) {
    target = G.CALORIE_FLOOR;
    notes.push('Calorie floor engaged: never below ' + G.CALORIE_FLOOR + ' kcal, regardless of the math.');
  }

  return { target: Math.round(target), protein: G.PROTEIN_TARGET, mode, notes };
}

/* ---- Disordered-pattern circuit breaker --------------------------------
   dayTotals: newest-last [{date, kcal, entries}] for COMPLETED days that
   have food logged. weeklyLoss in lb/wk. floorRequests: count of times the
   user asked to go below a floor. Returns {triggered, message}.          */
function circuitBreaker(dayTotals, weeklyLoss, floorRequests) {
  const G = GUARDRAILS;
  const recent = dayTotals.slice(-5).filter(d => d.entries >= 2);
  const lowDays = recent.filter(d => d.kcal < G.CB_LOW_INTAKE).length;
  const tooFast = weeklyLoss != null && weeklyLoss > G.CB_FAST_LOSS;
  const askedBelow = (floorRequests || 0) >= 2;

  if (lowDays >= G.CB_LOW_DAYS || tooFast || askedBelow) {
    let why = [];
    if (lowDays >= G.CB_LOW_DAYS) why.push('several very-low-intake days in a row');
    if (tooFast) why.push('weight coming off faster than ' + G.CB_FAST_LOSS + ' lb/week');
    if (askedBelow) why.push('repeated requests to go below the floors');
    return {
      triggered: true,
      message: 'Quick check-in — I’m seeing ' + why.join(' and ') + '. ' +
        'I’ve stopped optimizing for now. The goal has always been the athletic, strong look — not an ever-lower number. ' +
        'This pattern can sneak up on anyone who’s working hard. It’s worth mentioning to your doctor or a trusted adult, just to keep yourself covered. ' +
        'Today’s plan: eat at maintenance, train easy or rest, and we get right back to it. Nothing is lost.'
    };
  }
  return { triggered: false, message: '' };
}

/* ---- Below-floor request handler --------------------------------------- */
function explainFloor() {
  return 'Not going below the floors — here’s why, straight up: at 17 you’re still developing. ' +
    'Essential fat supports testosterone, sleep quality, immune function and bone growth. ' +
    'Dropping under ~8% body fat or under 1,700 kcal doesn’t make you look better — it makes you look flat, feel wrecked, and lose muscle. ' +
    'The shredded look you want lives at 8–10% with full muscles, and that’s exactly where this plan takes you.';
}
