/* =====================================================================
   FOODS — known-foods table + plain-English parser.
   Seeded with Jaxson's staples so repeat meals estimate IDENTICALLY.
   Macros per 1 unit. User-added foods are stored alongside these.
   ===================================================================== */

const SEED_FOODS = [
  // --- His signature items (locked estimates from the spec) ---
  {names:['loaded creami','creami loaded','ninja creami loaded','my creami'], unit:'creami', kcal:410, p:55, c:30, f:8, sugar:12, fiber:2},
  {names:['creami','ninja creami','protein ice cream'], unit:'creami', kcal:410, p:55, c:30, f:8, sugar:12, fiber:2},
  {names:['sourdough protein pizza','protein pizza'], unit:'pizza', kcal:475, p:34, c:55, f:14, sugar:5, fiber:3},
  // --- Proteins ---
  {names:['egg','eggs'], unit:'egg', kcal:72, p:6.3, c:0.4, f:5, sugar:0.2, fiber:0},
  {names:['egg white','egg whites'], unit:'white', kcal:17, p:3.6, c:0.2, f:0, sugar:0.2, fiber:0},
  {names:['bacon','bacon slice','bacon slices','strips of bacon','strip of bacon'], unit:'slice', kcal:43, p:3, c:0.1, f:3.3, sugar:0, fiber:0},
  {names:['chicken','chicken breast','grilled chicken'], unit:'oz', kcal:47, p:8.8, c:0, f:1, sugar:0, fiber:0, defaultQty:6},
  {names:['chicken thigh','chicken thighs'], unit:'oz', kcal:53, p:7, c:0, f:2.7, sugar:0, fiber:0, defaultQty:6},
  {names:['ground beef','beef bowl','burger meat'], unit:'oz', kcal:61, p:6.1, c:0, f:4, sugar:0, fiber:0, defaultQty:6},
  {names:['steak','sirloin','ribeye','filet'], unit:'oz', kcal:62, p:7.8, c:0, f:3.2, sugar:0, fiber:0, defaultQty:8},
  {names:['roast beef','deli roast beef'], unit:'slice', kcal:35, p:5.5, c:0.6, f:1, sugar:0.3, fiber:0, defaultQty:4},
  {names:['ground turkey','turkey'], unit:'oz', kcal:47, p:6.5, c:0, f:2.2, sugar:0, fiber:0, defaultQty:6},
  {names:['salmon'], unit:'oz', kcal:58, p:5.7, c:0, f:3.7, sugar:0, fiber:0, defaultQty:6},
  {names:['burger','cheeseburger'], unit:'burger', kcal:550, p:30, c:40, f:29, sugar:7, fiber:2},
  // --- Dairy / his staples ---
  {names:['fairlife chocolate milk','fairlife','chocolate milk'], unit:'cup', kcal:140, p:13, c:13, f:4.5, sugar:12, fiber:0},
  {names:['core power','core power shake'], unit:'bottle', kcal:170, p:26, c:9, f:3.5, sugar:7, fiber:0},
  {names:['cottage cheese'], unit:'cup', kcal:190, p:24, c:8, f:5, sugar:8, fiber:0},
  {names:['greek yogurt','yogurt'], unit:'cup', kcal:150, p:20, c:9, f:4, sugar:7, fiber:0},
  {names:['protein shake','whey','protein scoop','scoop of protein'], unit:'scoop', kcal:120, p:24, c:3, f:1.5, sugar:2, fiber:0},
  {names:['milk','whole milk'], unit:'cup', kcal:150, p:8, c:12, f:8, sugar:12, fiber:0},
  {names:['cheese','cheese slice','slice of cheese'], unit:'slice', kcal:110, p:6.5, c:0.5, f:9, sugar:0, fiber:0},
  {names:['string cheese'], unit:'stick', kcal:80, p:7, c:1, f:6, sugar:0, fiber:0},
  // --- Carbs ---
  {names:['rice','white rice','jasmine rice'], unit:'cup', kcal:205, p:4.3, c:45, f:0.4, sugar:0, fiber:0.6},
  {names:['pasta','spaghetti','penne','noodles'], unit:'cup', kcal:220, p:8, c:43, f:1.3, sugar:1, fiber:2.5},
  {names:['toast','bread','slice of bread','white bread'], unit:'slice', kcal:80, p:3, c:15, f:1, sugar:2, fiber:1},
  {names:['sourdough','sourdough toast','sourdough slice'], unit:'slice', kcal:120, p:4, c:24, f:0.8, sugar:1, fiber:1},
  {names:['bagel'], unit:'bagel', kcal:280, p:11, c:56, f:1.5, sugar:6, fiber:2},
  {names:['tortilla','wrap'], unit:'tortilla', kcal:140, p:4, c:24, f:3.5, sugar:1, fiber:1},
  {names:['oatmeal','oats'], unit:'cup', kcal:160, p:6, c:27, f:3.5, sugar:1, fiber:4},
  {names:['rice cake','rice cakes'], unit:'cake', kcal:35, p:0.7, c:7.5, f:0.3, sugar:0, fiber:0.3},
  {names:['potato','baked potato'], unit:'potato', kcal:160, p:4.3, c:37, f:0.2, sugar:2, fiber:4},
  {names:['fries','french fries'], unit:'serving', kcal:365, p:4, c:48, f:17, sugar:0.5, fiber:4},
  {names:['pancake','pancakes'], unit:'pancake', kcal:90, p:2.5, c:15, f:2.5, sugar:3, fiber:0.5},
  {names:['cereal'], unit:'cup', kcal:150, p:3, c:32, f:1.5, sugar:12, fiber:2},
  // --- Fruit (he eats these heavily) ---
  {names:['berries','mixed berries','blueberries','strawberries','raspberries'], unit:'cup', kcal:70, p:1, c:17, f:0.4, sugar:10, fiber:4},
  {names:['banana'], unit:'banana', kcal:105, p:1.3, c:27, f:0.4, sugar:14, fiber:3},
  {names:['watermelon'], unit:'cup', kcal:46, p:0.9, c:11.5, f:0.2, sugar:9, fiber:0.6},
  {names:['apple'], unit:'apple', kcal:95, p:0.5, c:25, f:0.3, sugar:19, fiber:4},
  {names:['orange'], unit:'orange', kcal:62, p:1.2, c:15, f:0.2, sugar:12, fiber:3},
  {names:['grapes'], unit:'cup', kcal:62, p:0.6, c:16, f:0.3, sugar:15, fiber:0.8},
  {names:['mango'], unit:'cup', kcal:99, p:1.4, c:25, f:0.6, sugar:23, fiber:2.6},
  {names:['pineapple'], unit:'cup', kcal:82, p:0.9, c:22, f:0.2, sugar:16, fiber:2.3},
  // --- Fats / snacks / extras ---
  {names:['peanut butter','pb'], unit:'tbsp', kcal:95, p:4, c:3.5, f:8, sugar:1.5, fiber:1, defaultQty:2},
  {names:['almonds','nuts'], unit:'handful', kcal:160, p:6, c:6, f:14, sugar:1, fiber:3.5},
  {names:['avocado'], unit:'half', kcal:120, p:1.5, c:6, f:11, sugar:0.3, fiber:5},
  {names:['butter'], unit:'tbsp', kcal:100, p:0.1, c:0, f:11, sugar:0, fiber:0},
  {names:['olive oil','oil'], unit:'tbsp', kcal:120, p:0, c:0, f:14, sugar:0, fiber:0},
  {names:['ketchup'], unit:'tbsp', kcal:17, p:0.2, c:4.5, f:0, sugar:3.7, fiber:0},
  {names:['protein bar'], unit:'bar', kcal:200, p:20, c:22, f:7, sugar:5, fiber:3},
  {names:['granola bar'], unit:'bar', kcal:140, p:3, c:24, f:4, sugar:9, fiber:2},
  {names:['chips'], unit:'serving', kcal:150, p:2, c:15, f:10, sugar:0.5, fiber:1},
  {names:['cookie','cookies'], unit:'cookie', kcal:160, p:2, c:22, f:8, sugar:12, fiber:0.5},
  {names:['ice cream'], unit:'cup', kcal:270, p:4.6, c:31, f:14, sugar:28, fiber:0.7},
  {names:['pizza','pizza slice','slice of pizza'], unit:'slice', kcal:285, p:12, c:36, f:10, sugar:4, fiber:2.5},
  {names:['quesadilla'], unit:'quesadilla', kcal:520, p:24, c:40, f:28, sugar:2, fiber:3},
  {names:['sandwich','sub'], unit:'sandwich', kcal:450, p:25, c:45, f:18, sugar:6, fiber:3},
  {names:['gatorade','sports drink'], unit:'bottle', kcal:140, p:0, c:36, f:0, sugar:34, fiber:0},
  {names:['soda','coke'], unit:'can', kcal:140, p:0, c:39, f:0, sugar:39, fiber:0},
];

/* Number words + fraction handling */
const NUM_WORDS = {a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6,
  seven:7, eight:8, nine:9, ten:10, dozen:12, half:0.5, quarter:0.25, couple:2, few:3};

function parseQty(str) {
  str = str.trim();
  let m = str.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+)/);          // "1/2"
  if (m) return {qty: parseInt(m[1]) / parseInt(m[2]), rest: str.slice(m[0].length)};
  m = str.match(/^(\d+(?:\.\d+)?)/);                            // "6", "1.5"
  if (m) return {qty: parseFloat(m[1]), rest: str.slice(m[0].length)};
  m = str.match(/^([a-z]+)\s+/i);                               // "two ", "half "
  if (m && NUM_WORDS[m[1].toLowerCase()] != null)
    return {qty: NUM_WORDS[m[1].toLowerCase()], rest: str.slice(m[0].length)};
  return {qty: null, rest: str};
}

function normalizePart(s) {
  return s.toLowerCase()
    .replace(/\b(of|the|some|my|with|plain|cooked|grilled|large|big|small)\b/g, ' ')
    .replace(/[^a-z0-9\s/.]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

/* Match a text fragment against the food DB (seed + user foods).
   Longest-alias match wins so "loaded creami" beats "creami". */
function matchFood(fragment, db) {
  let best = null, bestLen = 0;
  const frag = ' ' + fragment + ' ';
  for (const food of db) {
    for (const name of food.names) {
      const n = ' ' + name + ' ';
      if (frag.includes(n) || frag.includes(' ' + name.replace(/s$/, '') + ' ')) {
        if (name.length > bestLen) { best = food; bestLen = name.length; }
      }
    }
  }
  return best;
}

/* Main entry: "6 eggs, 2 bacon, slice of toast" → parsed items */
function parseFoodText(text, userFoods) {
  const db = (userFoods || []).concat(SEED_FOODS);
  const parts = text.split(/,|\n| and | \+ |;/i).map(p => p.trim()).filter(Boolean);
  const items = [];
  for (const rawPart of parts) {
    const q = parseQty(rawPart);
    let qty = q.qty;
    const norm = normalizePart(q.rest || rawPart);
    // unit hints: "slice of", "cup of", "oz", "scoop", "tbsp", "bowl"
    let unitHint = null;
    const um = norm.match(/\b(slices?|cups?|oz|ounces?|scoops?|tbsps?|tablespoons?|bowls?|cans?|bottles?|servings?|pieces?|sticks?|handfuls?)\b/);
    if (um) unitHint = um[1];
    const food = matchFood(norm, db);
    if (food) {
      if (qty == null) qty = food.defaultQty || 1;
      // "bowl of rice" ≈ 1.5 cups; "big bowl" handled loosely
      if (unitHint && /bowl/.test(unitHint) && /cup/.test(food.unit)) qty *= 1.5;
      items.push({
        name: food.names[0], qty, unit: food.unit,
        kcal: Math.round(food.kcal * qty),
        p: Math.round(food.p * qty), c: Math.round(food.c * qty),
        f: Math.round(food.f * qty),
        sugar: Math.round((food.sugar || 0) * qty),
        fiber: Math.round((food.fiber || 0) * qty),
        confident: true
      });
    } else {
      // Unknown food: honest rough guess, clearly flagged.
      items.push({
        name: rawPart.trim(), qty: qty || 1, unit: 'serving',
        kcal: 250, p: 10, c: 25, f: 10, sugar: 5, fiber: 1,
        confident: false
      });
    }
  }
  const tot = items.reduce((a, i) => ({
    kcal: a.kcal + i.kcal, p: a.p + i.p, c: a.c + i.c, f: a.f + i.f,
    sugar: a.sugar + i.sugar, fiber: a.fiber + i.fiber
  }), {kcal:0, p:0, c:0, f:0, sugar:0, fiber:0});
  return { items, ...tot };
}

/* ---- Activity parser ----------------------------------------------------
   "45 min zone 2 ride, core, 20 min sauna" → typed entries.
   NOTE (honesty rule): these burn numbers inform the TDEE estimate loosely.
   We never tell him to "eat back" burned calories — intake + the scale
   trend are the truth. Wearable burn numbers run 20–40% high. */
const ACTIVITY_TYPES = [
  {names:['ride','peloton','bike','cycling','zone 2','z2'], type:'ride', kcalMin:8, defMin:45},
  {names:['walk','incline walk','treadmill','hike'], type:'walk', kcalMin:5, defMin:30},
  {names:['core','abs','ab workout'], type:'core', kcalMin:5, defMin:15},
  {names:['sauna'], type:'sauna', kcalMin:1.5, defMin:20},
  {names:['lift','weights','lifting','gym','strength'], type:'lift', kcalMin:6, defMin:45},
  {names:['run','jog'], type:'run', kcalMin:11, defMin:30},
  {names:['swim'], type:'swim', kcalMin:9, defMin:30},
  {names:['basketball','hoops','pickup'], type:'sport', kcalMin:8, defMin:60},
];

function parseActivityText(text) {
  const parts = text.split(/,|\n| and |;/i).map(p => p.trim()).filter(Boolean);
  const out = [];
  for (const part of parts) {
    const low = part.toLowerCase();
    const mm = low.match(/(\d+)\s*(min|minutes|mins|m\b)/);
    const hm = low.match(/(\d+(?:\.\d+)?)\s*(hr|hour|hours|h\b)/);
    let minutes = mm ? parseInt(mm[1]) : (hm ? Math.round(parseFloat(hm[1]) * 60) : null);
    let matched = null;
    for (const a of ACTIVITY_TYPES)
      if (a.names.some(n => low.includes(n))) { matched = a; break; }
    if (matched) {
      if (minutes == null) minutes = matched.defMin;
      out.push({text: part, type: matched.type, minutes,
                kcal: Math.round(matched.kcalMin * minutes)});
    } else {
      out.push({text: part, type: 'other', minutes: minutes || 30,
                kcal: Math.round(5 * (minutes || 30))});
    }
  }
  return out;
}
