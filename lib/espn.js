// Live scorecard from ESPN's public score feed: no key, no cost. It is unofficial, so everything still works if it stops.
const URL_ = process.env.SCORE_URL || 'https://site.web.api.espn.com/apis/site/v2/sports/cricket/24270/summary?event=1528713&lang=en&region=au';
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
    innings.push({ period, team, runs: n(l.runs), wickets: n(l.wickets), overs: overs(b), batting: clean(batting), bowling: clean(bowling) });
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
  if (t - tried < 15e3) return fresh(t);
  tried = t;
  try {
    // The address changes every 20 seconds, so we are not handed a copy that is minutes old.
    const r = await fetch(`${URL_}&t=${Math.floor(t / 20e3)}`, { cache: 'no-store', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error('answered ' + r.status);
    const s = parse(await r.json());
    if (s) good = { ...s, at: Date.now() };
  } catch (e) { console.log('Score feed: ' + e.message); }
  return fresh(t);
}
const fresh = t => good && t - good.at < 4 * 60e3 ? good : null;
