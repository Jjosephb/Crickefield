// Prediction polls. Made and settled from the scorecard alone, no AI.
const TEAM = { AUS: 'Australia', NZ: 'New Zealand' };
const balls = o => { const [a, b] = String(o).split('.'); return (Number(a) || 0) * 6 + Math.min(5, Number(b) || 0); };
const last = n => String(n || '').trim().split(/\s+/).pop();
const same = (a, b) => last(a).toLowerCase() === last(b).toLowerCase();
const overs = b => Math.floor(b / 6) + (b % 6 ? '.' + b % 6 : '');
const bucket = (v, marks) => { const i = marks.findIndex(m => v < m); return i < 0 ? marks.length : i; };
const labels = m => [`Under ${m[0]}`, ...m.slice(1).map((x, i) => `${m[i]} to ${x - 1}`), `${m.at(-1)} or more`];
const VOTE_BALLS = 24, SPELL = 90; // voting stays open 4 overs, spell polls run 15 overs

export function polls(r, prev, t) {
  const out = (prev || []).map(p => ({ ...p })), k = r.innings.length - 1, now = r.innings[k];
  const id = kind => `${kind}-${t.toString(36)}`;
  const live = kind => out.find(p => p.kind === kind && !p.done);
  const settle = (p, answer, result) => Object.assign(p, { done: true, open: false, answer, result, at: t });

  if (!out.some(p => p.kind === 'win')) out.push({ id: id('win'), kind: 'win', q: 'Who will win this Test?', options: ['Australia', 'New Zealand', 'Draw'], open: true });
  const win = live('win'), s = r.status || '';
  if (win) {
    if (/australia[^.]*\bwon by/i.test(s) && !/new zealand[^.]*\bwon by/i.test(s)) settle(win, 0, s);
    else if (/new zealand[^.]*\bwon by/i.test(s)) settle(win, 1, s);
    else if (/match drawn|ended in a draw/i.test(s)) settle(win, 2, s);
  }
  if (!win && out.some(p => p.kind === 'win') || win?.done) return tidy(out.filter(p => p.done)); // match over
  if (!now) return tidy(out);

  for (const p of out) {
    if (p.done || p.kind === 'win') continue;
    const inn = r.innings[p.inn]; if (!inn) continue;
    const b = balls(inn.overs), over = k > p.inn || inn.wickets >= 10;
    if (b - p.from >= VOTE_BALLS) p.open = false;
    if (p.kind === 'bat') {
      const x = inn.batting.find(y => same(y.name, p.who));
      if (x && (x.out || over)) settle(p, bucket(x.runs, p.marks), `${last(p.who)} ${x.out ? 'was out for' : 'finished on'} ${x.runs}.`);
    } else if (b - p.from >= SPELL || over) {
      const v = p.kind === 'runs' ? inn.runs - p.start : inn.wickets - p.start, n = Math.max(0, v);
      settle(p, bucket(n, p.marks), p.kind === 'runs' ? `${n} runs in ${overs(b - p.from)} overs.` : `${n === 0 ? 'No wickets' : n === 1 ? '1 wicket' : n + ' wickets'} in ${overs(b - p.from)} overs.`);
    }
  }
  const from = balls(now.overs);
  if (now.wickets < 10) {
    const base = { inn: k, from, open: true }, tm = TEAM[now.team];
    if (!live('runs')) out.push({ ...base, id: id('runs'), kind: 'runs', start: now.runs, marks: [30, 45, 60], q: `How many runs will ${tm} add in the next 15 overs or so?`, options: labels([30, 45, 60]) });
    if (!live('wkts')) out.push({ ...base, id: id('wkts'), kind: 'wkts', start: now.wickets, marks: [1, 2, 3], q: `How many ${tm} wickets will fall in the next 15 overs or so?`, options: ['None', 'One', 'Two', 'Three or more'] });
    if (!live('bat')) {
      // the newer of the two batters in the middle
      const x = now.batting.filter(y => !y.out && y.name && (y.balls || y.runs)).sort((a, b) => a.balls - b.balls)[0];
      if (x) { const m = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400].filter(v => v > x.runs).slice(0, 3); out.push({ ...base, id: id('bat'), kind: 'bat', who: x.name, marks: m, q: `How many runs will ${last(x.name)} finish with?`, note: `On ${x.runs} when this opened.`, options: labels(m) }); }
    }
  }
  return tidy(out);
}
// everything still running, plus the four latest results
const tidy = a => [...a.filter(p => !p.done), ...a.filter(p => p.done).sort((x, y) => y.at - x.at).slice(0, 4)];
