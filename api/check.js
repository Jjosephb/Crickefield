// Temporary: compares how fresh each score address is.
const W = 'https://site.web.api.espn.com/apis/site/v2/sports/cricket/24270', A = 'https://site.api.espn.com/apis';
export default async function handler(req, res) {
  const t = Date.now(), x = Math.random().toString(36).slice(2, 7);
  const list = {
    now: `${W}/summary?event=1528713&lang=en&region=au&t=${t}`,
    plain: `${W}/summary?event=1528713`,
    regionUS: `${W}/summary?event=1528713&lang=en&region=us`,
    regionIN: `${W}/summary?event=1528713&lang=en&region=in`,
    regionNZ: `${W}/summary?event=1528713&lang=en&region=nz`,
    siteApi: `${A}/site/v2/sports/cricket/24270/summary?event=1528713&_=${x}`,
    board: `${A}/site/v2/sports/cricket/24270/scoreboard?_=${x}`,
    header: `${A}/personalized/v2/scoreboard/header?sport=cricket&region=au&lang=en&_=${x}`,
    headerWeb: `https://site.web.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket&region=nz&lang=en&_=${x}`,
    plays: `${W}/playbyplay?contentorigin=espn&event=1528713&page=1&section=cricinfo&_=${x}`,
    core: `https://sports.core.api.espn.com/v2/sports/cricket/leagues/24270/events/1528713/competitions/1528713/competitors/2/linescores/1/1?_=${x}`
  };
  const out = await Promise.all(Object.entries(list).map(async ([k, u]) => {
    try {
      const r = await fetch(u, { cache: 'no-store', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(7000) }), s = await r.text();
      const balls = [...s.matchAll(/"bbbTimestamp":(\d{13})/g)].map(m => +m[1]);
      return [k, r.status, s.length, (s.match(/"score":"[^"]*ov[^"]*"/g) || []).filter(v => !/T20/.test(v)).slice(0, 3), s.match(/"title":"(AUS [^"]*)"/)?.[1], s.match(/"presentLocalTime":"10:[^"]*"/)?.[0], balls.length ? Math.round((t - Math.max(...balls)) / 1e3) + 's old' : '', k === 'core' ? s.slice(0, 300) : '', ['age', 'cache-control', 'x-cache', 'via'].map(h => h + '=' + r.headers.get(h)).join(' ')];
    } catch (e) { return [k, String(e.message)]; }
  }));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ at: new Date(t + 396e5).toISOString().slice(11, 19), out });
}
