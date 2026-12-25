// Live scorecard from ESPN's public score feed: no key, no cost. It is unofficial, so everything still works if it stops.
// Its addresses refresh at different moments, so ask two and use whichever is further into the match.
const PATH = '/apis/site/v2/sports/cricket/24270/summary?event=1528713';
const FROM = process.env.SCORE_URL ? [() => process.env.SCORE_URL] : [t => `https://site.api.espn.com${PATH}&_=${t.toString(36)}`, () => `https://site.web.api.espn.com${PATH}&lang=en&region=nz`];
const TEAM = { 2: 'AUS', 5: 'NZ' };
const n = v => Math.max(0, Math.floor(Number(v) || 0));
const overs = b => Math.floor(b / 6) + '.' + b % 6;
const stats = x => Object.fromEntries((x?.statistics?.categories || []).flatMap(c => c.stats || []).map(s => [s.name, s.value]));
const text = v => String(v ?? '').replace(/<[^>]*>|&\w+;/g, ' ').replace(/†/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);

export function parse(j) {
  const comp = j?.header?.competitions?.[0], innings = [];
  if (!comp) return null;
  const men = (j.rosters || []).flatMap(t => (t.roster || []).map(p => ({ team: TEAM[t.team?.id], name: p.athlete?.displayName || '', now: p.activeName, lines: p.linescores || [] })));
  const line = (p, period) => p.lines.filter(l => Number(l.period) === period).flatMap(l => l.linescores || []);
  for (const c of comp.competitors || []) for (const l of c.linescores || []) {
    const team = TEAM[c.team?.id]; if (!team || !l.isBatting) continue;
    const period = Number(l.period), batting = [], bowling = [];
    for (const p of men) for (const x of line(p, period)) {
      const s = stats(x);
      if (p.team === team && n(s.batted)) {
        const how = text(x.statistics?.batting?.outDetails?.shortText || s.dismissalCard);
        batting.push({ name: p.name, runs: n(s.runs), balls: n(s.ballsFaced), fours: n(s.fours), sixes: n(s.sixes), out: n(s.outs) > 0, how, o: n(s.battingPosition) });
      } else if (p.team !== team && (n(s.balls) || n(s.bowled))) bowling.push({ name: p.name, overs: overs(n(s.balls)), maidens: n(s.maidens), runs: n(s.conceded), wickets: n(s.wickets), o: n(s.bowlingPosition) });
    }
    const clean = a => a.sort((x, y) => x.o - y.o).map(({ o, ...x }) => x);
    const b = n(stats(l).balls) || (n(l.overs) * 6 + Math.round((Number(l.overs) % 1) * 10));
    // Player figures move a few seconds before the team total, so let them carry it forward.
    const sum = (a, f) => a.reduce((t, x) => t + f(x), 0), made = sum(batting, x => x.runs), sent = sum(bowling, x => Math.floor(x.overs) * 6 + Number(x.overs.split('.')[1]));
    const ahead = (v, w, gap) => w > v && w - v <= gap ? w : v;
    innings.push({ period, team, runs: ahead(n(l.runs), made, 12), wickets: ahead(n(l.wickets), sum(batting, x => x.out ? 1 : 0), 1), overs: overs(ahead(b, sent, 2)), batting: clean(batting), bowling: clean(bowling) });
  }
  innings.sort((a, b) => a.period - b.period);
  if (!innings.length || innings.length > 4) return null;
  if (innings.some(i => i.runs > 1200 || i.wickets > 10 || i.batting.reduce((t, b) => t + b.runs, 0) > i.runs)) return null;
  const last = innings.at(-1).team, who = (k, bat) => men.find(p => p.now === k && (p.team === last) === bat)?.name || '';
  const xi = (j.rosters || []).find(t => TEAM[t.team?.id] === 'NZ')?.roster?.filter(p => p.starter).map(p => p.athlete?.displayName) || [];
  const ball = Math.max(0, ...Object.values(comp.commentaries || j.header.commentaries || {}).map(c => Number(c?.bbbTimestamp) || 0));
  return {
    ball, status: text(comp.status?.summary).slice(0, 60), innings: innings.map(({ period, ...i }) => i),
    striker: who('striker', true), nonStriker: who('non-striker', true), bowler: who('current bowler', false),
    ...(xi.length === 11 ? { nzXI: xi } : {})
  };
}

let good = null, tried = 0;
export async function score() {
  const t = Date.now();
  if (t - tried < 8e3) return fresh(t);
  tried = t;
  const got = (await Promise.all(FROM.map(async f => {
    try {
      const r = await fetch(f(t), { cache: 'no-store', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
      if (!r.ok) throw new Error('answered ' + r.status);
      return parse(await r.json());
    } catch (e) { console.log('Score feed: ' + e.message); }
  }))).filter(Boolean).sort((a, b) => far(b) - far(a))[0];
  if (got) good = { ...got, at: Date.now() };
  return fresh(t);
}
const fresh = t => good && t - good.at < 4 * 60e3 ? good : null;
// How far into the match a scorecard is: innings, then balls, then runs.
const far = s => { const i = s.innings.at(-1), [o, b] = i.overs.split('.'); return s.innings.length * 1e8 + (o * 6 + +b) * 1e4 + i.runs; };
