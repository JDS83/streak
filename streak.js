// Streak metrics — pure functions shared by index.html and test.html.
// `data` maps "YYYY-MM-DD" -> "good" | "bad"; `today` is local midnight.

const MILESTONES = [
  {n:3,   name:"3 days"},
  {n:7,   name:"1 week"},
  {n:14,  name:"2 weeks"},
  {n:30,  name:"1 month"},
  {n:60,  name:"2 months"},
  {n:90,  name:"3 months"},
  {n:120, name:"4 months"},
  {n:150, name:"5 months"},
  {n:180, name:"6 months"},
  {n:270, name:"9 months"},
  {n:365, name:"1 year"},
];

// ---- date helpers (local time) ----
const fmt = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const parse = k => new Date(k+"T00:00:00");
function startOfToday(){ const d=new Date(); d.setHours(0,0,0,0); return d; }
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x; }

// ---- metrics ----
// Consecutive "good" days starting at d and stepping by step (-1 = back).
function goodRun(data, d, step){
  let s = 0;
  while(data[fmt(d)] === "good"){ s++; d = addDays(d,step); }
  return s;
}
// Most recent day up to yesterday that has a value (today isn't editable
// until it passes), or null if there is none. Empty days after it are days
// the user hasn't filled in yet, not breaks in the streak.
function lastSetDay(data, today){
  const yest = fmt(addDays(today, -1));
  let last = null;
  for(const k in data) if(k <= yest && (last === null || k > last)) last = k;
  return last;
}
// Consecutive "good" days ending at the most recent day that has a value.
// Trailing empty days are skipped, so a new day doesn't reset the streak
// before it has been filled in. A bad or empty day inside the run ends it.
function currentStreak(data, today){
  const last = lastSetDay(data, today);
  return last ? goodRun(data, parse(last), -1) : 0;
}
function bestStreak(data){
  const goods = Object.keys(data).filter(k=>data[k]==="good").sort();
  let best=0, run=0, prev=null;
  for(const k of goods){
    // Compare calendar dates, not milliseconds: DST days are 23h/25h long.
    if(prev && fmt(addDays(parse(prev),1))===k) run++; else run=1;
    best = Math.max(best, run); prev = k;
  }
  return best;
}

// Milestone to celebrate after `key` was set (data already updated), or null.
// When a day becomes good it joins the good runs on either side of it into
// one run. The longer of those neighbouring runs already reached its
// milestones, so only the ones above it count as new (e.g. 12-15 good,
// marking 16 good: 4 -> 5, nothing new; filling a gap between two 2-day
// runs: 2 -> 5, "3 days"). We only celebrate when the joined run is the
// current streak, ending at the most recent day that has a value.
function newMilestone(data, key, today){
  if(data[key] !== "good") return null;
  const day = parse(key);
  const back = goodRun(data, addDays(day,-1), -1), fwd = goodRun(data, addDays(day,1), 1);
  if(fmt(addDays(day, fwd)) !== lastSetDay(data, today)) return null;
  const before = Math.max(back, fwd), after = back + 1 + fwd;
  // Celebrate the highest milestone newly crossed by this change.
  const crossed = MILESTONES.filter(m => before < m.n && m.n <= after);
  return crossed.length ? crossed[crossed.length-1] : null;
}

// True if `obj` looks like a backup: a plain object whose keys are all real
// "YYYY-MM-DD" dates and whose values are all "good" or "bad". Anything
// else (some other JSON file, a corrupted backup) is rejected as a whole.
function isValidBackup(obj){
  if(obj === null || typeof obj !== "object" || Array.isArray(obj)) return false;
  return Object.entries(obj).every(([k,v]) =>
    /^\d{4}-\d{2}-\d{2}$/.test(k) && fmt(parse(k)) === k && (v === "good" || v === "bad"));
}

// Progress toward the next milestone, or null once all are reached.
function goalProgress(cur){
  const next = MILESTONES.find(m=>m.n>cur);
  if(!next) return null;
  const prev = [...MILESTONES].reverse().find(m=>m.n<=cur)?.n || 0;
  return { next, left: next.n-cur, pct: Math.round(((cur-prev)/(next.n-prev))*100) };
}
