// Two games built on the engine in swipe.js: you bowl, and you set the field.
(() => {
const { Game, kit: K } = window.swipeGame, { W, H, C, BAT, BOW, RUN, rnd, hyp, cl, inside, oval, poly, limb, type, crowd, top, man } = K;
const FS = K.FS, THROW = K.THROW, GRAB = K.GRAB;
const silent = { change() {}, over() {} };

/* Batters run when they think they'll make it. nerve is how badly they can misjudge it. */
const runner = nerve => g => {
  const b = g.b; if (g.guess === undefined || g.guessN !== g.done) { g.guess = rnd(-nerve, nerve * .45); g.guessN = g.done; }
  const mid = (x, y) => Math.max(0, hyp(x - 170, y - 223) - 39) / THROW;
  let time;
  if (b.st === 'throw' || b.st === 'choose') return false;
  if (b.st === 'held') time = b.wait + mid(b.x, b.y); else { const c = g.chaser(); time = hyp(c.x - c.f.x, c.y - c.f.y) / FS + GRAB + mid(c.x, c.y); }
  return time > RUN + .1 + g.guess;
};
/* Play one shot without drawing it. */
function quick(hit, spots) {
  const g = new Game(silent, { spots, sharp: 1, runner: runner(.12) }); g.hit = hit; g.end = 0; g.field();
  for (let i = 0; i < 400 && !g.end; i++) g.update(1 / 25);
  return { runs: g.got || 0, out: g.wk > 0, msg: g.msg };
}
const shell = (box, label, extra) => {
  box.innerHTML = `<style>.sw{display:grid;gap:10px;justify-items:center}.sw canvas{width:min(100%,calc(54vh*.773));aspect-ratio:340/440;border-radius:14px;touch-action:none;display:block;user-select:none;-webkit-user-select:none}.sw p{width:100%}.sw .two{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%}.sw .two button{min-height:56px;font:700 21px "Barlow Condensed",sans-serif;background:#c4242f;border-color:#c4242f;color:#fff;padding:0 6px}.sw button:disabled{background:#d9ddd6!important;border-color:#d9ddd6!important;color:#66776d!important;opacity:1}</style><div class="sw"><p class="sm" id="sh"></p><canvas id="sc" tabindex="0" role="img" aria-label="${label}"></canvas>${extra}<p id="sm" aria-live="polite" style="min-height:2.9em"></p></div>`;
  const cv = box.querySelector('#sc'), c = cv.getContext('2d'), d = Math.min(3, window.devicePixelRatio || 1); cv.width = W * d; cv.height = H * d;
  const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H, t: performance.now() }; };
  const loop = (step, draw) => { let last = 0; const f = now => { if (!cv.isConnected) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; if (!cv.paused) step(dt); if (!cv.isConnected) return; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); draw(c); requestAnimationFrame(f); }; requestAnimationFrame(f); };
  return { cv, at, loop, q: i => box.querySelector('#' + i) };
};
const picture = svg => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="228" ')); return i; };

/* ---------- You're the bowler ---------- */
const ATTACK = [[196, 298], [213, 307], [92, 146], [250, 134], [58, 238], [286, 226], [104, 340], [66, 96], [186, 46]];
const HAND = { x: 150, y: 415 }, FAR = 150; // the ball leaves your hand low on the screen and reaches the batter at FAR
// Works out what a delivery does. pit: where it bounces. pace 0 to 1. bend: how much the swipe curved. seen: earlier balls.
function deliver({ x, y, pace, bend }, seen) {
  const len = cl((y - 168) / 232, 0, 1);                                   // 0 at the batter's toes, 1 halfway down
  const half = 28 + (y - 130) * .387, end = 170 + (x - 170) * 28 / half + bend * 13; // straight down the pitch, in perspective, plus swing
  const s = (end - 170) / 9.5;                                             // stump widths. Minus is outside off
  const onStumps = Math.abs(s) < 1.15, channel = s <= -1.15 && s > -3.2, wide = s < -4.6 || s > 3.4;
  const name = len < .1 ? 'yorker' : len < .27 ? 'full ball' : len < .5 ? 'good length ball' : len < .68 ? 'back of a length ball' : 'short ball';
  let t = { yorker: .62, 'full ball': .3, 'good length ball': .58, 'back of a length ball': .4, 'short ball': pace > .7 ? .42 : .2 }[name];
  t *= onStumps || channel ? 1 : s < 0 ? .6 : .4; t += Math.min(1, Math.abs(bend)) * .12 + pace * .1;
  const like = seen.slice(-2).filter(p => Math.abs(p.len - len) < .1 && Math.abs(p.s - s) < 1.2 && Math.abs(p.pace - pace) < .22).length;
  t += like ? -.17 * like : seen.length ? .05 : 0; t = cl(t, .06, .85);
  const b = { len, s, pace, name, end, like, t, wide, x, y, bend };
  const r = Math.random(), w = t * .3;
  if (wide) b.kind = 'wide';
  else if (r < w && onStumps && len < .6) b.kind = 'bowled';
  else if (r < w && (channel || onStumps)) { b.kind = 'hit'; b.edge = 1; b.hit = { ang: rnd(.7, 1.32), p: rnd(.2, .42), q: .5, edge: 1 }; }
  else if (r < w + .13 + t * .5) b.kind = 'dot';
  else {
    const p = cl(.2 + (1 - t) * rnd(.25, 1), .15, 1), leg = s > .6 || (len > .68 && Math.random() < .6);
    const ang = len < .14 ? rnd(-2.1, -1) : leg ? rnd(2.4, 3.9) : channel || s < -1 ? rnd(-1.25, .35) : rnd(-2.4, -.7);
    b.kind = 'hit'; b.hit = { ang, p, q: 1, loft: p > .55 && Math.random() < .34 };
  }
  return b;
}
window.bowlGame = (box, { av, best, save, again }) => {
  const { cv, at, loop, q } = shell(box, 'Bowling game. Swipe up the pitch to bowl, or press the arrow up key.', '<div class="two"><button id="tb" disabled>Throw to batter’s end</button><button id="tw" disabled>Throw to bowler’s end</button></div>');
  const bat = picture(av({ t: 'AUS', skin: '#efbf97', hair: '#6b4423', beard: 0 }, 'bat')), keep = picture(av({ t: 'NZ', skin: '#dda57c', hair: '#17100b', beard: 0 }, 'keep'));
  const G = cv.game = { view: 'aim', t: 0, balls: 0, runs: 0, wk: 0, over: [], seen: [], path: [], msg: '', sub: '' }; let start = null, tips = 0, played = 0;
  const say = s => q('sm').textContent = s, head = () => q('sh').textContent = `${G.wk} for ${G.runs} from ${G.balls} of 12 balls   ${G.over.slice(-6).join(' ')}`;
  const throwing = () => { const g = G.g, on = G.view === 'top' && !!g.leg && !g.end && ['hit', 'held', 'choose'].includes(g.b.st); q('tb').disabled = q('tw').disabled = !on; q('tb').style.outline = g.pick === BAT ? '4px solid #f3c63f' : ''; q('tw').style.outline = g.pick === BOW ? '4px solid #f3c63f' : ''; if (on) say(g.b.st === 'choose' ? 'Throw it! Quick!' : 'They’re running! Pick an end now so the throw goes in straight away.'); };
  const pick = e => { const g = G.g; if (!g?.leg) return; if (g.b.st === 'choose') g.throwTo(e); else { g.pick = e; throwing(); } };
  const aim = () => { G.view = 'aim'; G.path = []; G.msg = ''; head(); q('tb').disabled = q('tw').disabled = true; say(tips < 3 ? 'Swipe up the pitch. The ball bounces where your swipe ends. Swipe faster for pace, and curve it for swing.' : G.seen.length > 1 && G.seen.at(-1).like ? 'He’s getting used to that one. Mix it up.' : 'Your next ball.'); };
  const result = (msg, sub, o = {}) => { if (!o.wide) { G.balls++; tips++; } G.runs += o.runs || 0; if (o.out) G.wk++; G.over.push(o.out ? 'W' : o.wide ? 'wd' : o.runs ? String(o.runs) : '•'); G.msg = msg; G.sub = sub; G.view = G.view === 'top' ? 'topend' : 'end'; G.t = 0; head(); say(sub); q('tb').disabled = q('tw').disabled = true; };
  const why = b => { const w = b.s < -3.2 ? 'wide of off stump' : b.s < -1.15 ? 'just outside off' : b.s <= 1.15 ? 'at the stumps' : 'down the leg side'; return `${b.pace > .66 ? 'Quick' : b.pace > .33 ? 'Medium-pace' : 'Slow'} ${b.name}, ${w}. `; };
  G.bowl = d => { if (G.view !== 'aim') return; G.b = deliver(d, G.seen); G.seen.push(G.b); G.view = 'fly'; G.t = 0; G.dur = 1.02 - d.pace * .45; say(''); };
  const land = () => {
    const b = G.b;
    if (b.kind === 'wide') return result('WIDE', why(b) + 'One run, and you have to bowl it again.', { runs: 1, wide: 1 });
    if (b.kind === 'bowled') return result('BOWLED', why(b) + 'Through the gate!', { out: 1 });
    if (b.kind === 'dot') return result('DOT BALL', why(b) + (b.t > .5 ? 'He couldn’t get near it.' : 'Straight back down the pitch.'));
    const g = G.g = new Game({ change: throwing, over() {} }, { spots: ATTACK, sharp: 1, runner: runner(.62), choose: 1, lead: .16 }); g.hit = b.hit; G.view = 'top'; g.end = 0; g.field(); q('tb').style.outline = q('tw').style.outline = ''; say(b.edge ? 'Edged!' : 'He’s hit it. If they run, get ready to throw.');
  };
  q('tb').onclick = () => pick(BAT); q('tw').onclick = () => pick(BOW);
  cv.onpointerdown = e => { e.preventDefault(); if (G.view !== 'aim') return; start = at(e); G.path = [start]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (start) G.path.push(at(e)); };
  cv.onpointerup = e => {
    if (!start) return; const p = at(e), dy = start.y - p.y, P = G.path.concat(p); start = null;
    if (dy < 40) { G.path = []; return say('Swipe up the pitch, towards the batter.'); }
    const a = P[0], m = P[P.length >> 1], n = hyp(p.x - a.x, p.y - a.y), off = ((p.x - a.x) * (m.y - a.y) - (p.y - a.y) * (m.x - a.x)) / n;
    G.bowl({ x: cl(p.x, 70, 270), y: cl(p.y, 168, 380), pace: cl((n / Math.max(30, p.t - a.t) - .35) / 1.9, 0, 1), bend: Math.abs(off) < 5 ? 0 : cl(off / 26, -1.3, 1.3) });
  };
  cv.onpointercancel = () => { start = null; G.path = []; };
  cv.onkeydown = e => { if (e.key === 'ArrowUp') { e.preventDefault(); G.bowl({ x: rnd(150, 172), y: rnd(180, 330), pace: rnd(.2, 1), bend: rnd(-.6, .6) }); } };
  const done = () => { const pts = G.wk * 100 - G.runs, old = best(), rec = !old || pts > old.pts; if (rec) save({ pts, txt: G.wk + ' for ' + G.runs }); box.innerHTML = `<p class="big">${G.wk} for ${G.runs}</p><p>${G.wk ? G.wk + (G.wk === 1 ? ' wicket' : ' wickets') : 'No wickets'} for ${G.runs} runs from two overs. ${rec ? 'Your best figures yet!' : 'Your best is ' + old.txt + '.'}</p><p class="sm">Ball by ball: ${G.over.join(' ')}</p><button class="go" id="ga">Bowl again</button>`; box.querySelector('#ga').onclick = again; };
  G.step = dt => {
    G.t += dt;
    if (G.view === 'fly' && G.t >= G.dur) land();
    else if (G.view === 'top') { const g = G.g; g.update(dt); if (g.end) { const out = g.wk > 0; result(out ? g.msg : g.msg, out ? (g.msg === 'RUN OUT' ? 'Run out! What a throw.' : G.b.edge ? 'Edged and caught!' : 'Caught in the field!') : why(G.b) + (g.got ? `They get ${g.got}.` : 'No run.'), { runs: g.got, out }); } }
    else if ((G.view === 'end' || G.view === 'topend') && G.t > 1.9) { if (G.balls >= 12) { G.view = 'over'; done(); } else aim(); }
  };
  G.draw = c => {
    if (G.view === 'top' || G.view === 'topend') { c.save(); c.translate(W, H); c.rotate(Math.PI); top(c, G.g); c.restore(); if (G.view === 'topend') type(c, G.msg, 170, 330, 56); return; }
    crowd(c, 88); c.fillStyle = '#0c3325'; c.fillRect(0, 84, W, 8); for (let i = 0; i < 9; i++) { const a = 92 + 348 * i * i / 81, b = 92 + 348 * (i + 1) ** 2 / 81; c.fillStyle = i % 2 ? '#459a41' : '#4fa548'; c.fillRect(0, a, W, b - a); }
    poly(c, [[142, 130], [198, 130], [318, H], [22, H]], '#d9c48a'); limb(c, [[134, 164], [206, 164]], 2.5, '#fff'); limb(c, [[42, 420], [298, 420]], 4, '#fff');
    if (keep.complete) c.drawImage(keep, 183, 84, 38, 48);
    const gone = G.b?.kind === 'bowled' && G.view === 'end'; [-9.5, 0, 9.5].forEach((d, i) => limb(c, gone ? [[170 + d, 152], [170 + d * 2.4 + (i - 1) * 4, 132 + i * 3]] : [[170 + d, 126], [170 + d, 152]], 3.4, '#b0702a')); if (!gone) limb(c, [[159, 125], [181, 125]], 2.4, '#7a4a1c');
    if (bat.complete) c.drawImage(bat, 118, 92, 62, 78);
    if (G.view === 'aim') {
      poly(c, [[121, 214], [219, 214], [230, 276], [110, 276]], '#f3c63f55'); c.font = '600 14px Barlow,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#5b3318'; c.fillText('good length', 170, 250);
      if (G.path.length > 1) limb(c, G.path.map(p => [p.x, p.y]), 5, '#ffffffcc'); oval(c, HAND.x, HAND.y, 11, 11, '#d3222f'); limb(c, [[HAND.x - 2, HAND.y - 9], [HAND.x - 2, HAND.y + 9]], 1.8, '#fff');
      if (!G.balls && !G.path.length) type(c, 'SWIPE UP', 170, 350, 40);
    } else {
      const b = G.b, p = cl(G.t / G.dur, 0, 1), split = .62; let x, y, z;
      if (G.view === 'fly') { if (p < split) { const u = p / split; x = HAND.x + (b.x - HAND.x) * u - Math.sin(u * Math.PI) * b.bend * 20; y = HAND.y + (b.y - HAND.y) * u; z = 60 * (1 - u * u); } else { const u = (p - split) / (1 - split); x = b.x + (b.end - b.x) * u; y = b.y + (FAR - b.y) * u; z = Math.sin(Math.min(1, u * .7 + .1) * Math.PI) * (6 + b.len * 26); } const r = 4 + 8 * (y - FAR) / 270; oval(c, x, y, r, r * .4, '#0c332566'); oval(c, x, y - z, r, r, '#d3222f'); }
      oval(c, b.x, b.y, 7, 3, G.t / G.dur > split || G.view === 'end' ? '#8a5a30aa' : '#0000');
    }
    if (G.view === 'end') type(c, G.msg, 170, 320, 54);
  };
  aim(); loop(G.step, G.draw);
};
window.bowlGame.deliver = deliver; window.bowlGame.ATTACK = ATTACK;

/* ---------- Captain's challenge ---------- */
// z: favourite shots as [angle, spread, how often, power]. Right-handers, seen from above with the batter at the bottom end.
const STYLES = [
  { n: 'The cover driver', d: 'loves driving through the off side in front of the wicket', z: [[-.62, .24, .62, .52], [-1.35, .2, .2, .45], [2.9, .3, .18, .35]], loft: .08, edge: .13 },
  { n: 'The slogger', d: 'swings hard to the leg-side boundary, often in the air', z: [[-2.62, .24, .66, .86], [-1.7, .25, .22, .8], [2.9, .2, .12, .5]], loft: .62, edge: .07 },
  { n: 'The nudger', d: 'works the ball into gaps for ones and twos on the leg side', z: [[2.72, .25, .5, .33], [-2.95, .25, .32, .34], [-.3, .3, .18, .32]], loft: .02, edge: .07 },
  { n: 'The nervous starter', d: 'pushes at balls outside off stump and edges plenty behind', z: [[-.5, .35, .55, .4], [-1.4, .3, .25, .35], [2.8, .3, .2, .3]], loft: .06, edge: .36 },
  { n: 'The straight hitter', d: 'lifts the ball back over the bowler’s head', z: [[-1.86, .15, .68, .84], [-1.1, .2, .18, .55], [-2.5, .3, .14, .5]], loft: .46, edge: .08 },
  { n: 'The cutter', d: 'waits on the back foot and cuts square through point', z: [[.02, .2, .62, .58], [-.7, .25, .2, .45], [-2.9, .3, .18, .5]], loft: .1, edge: .16 }];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
function shot(b) {
  if (Math.random() < b.edge) return { ang: rnd(.7, 1.32), p: rnd(.2, .42), q: .5, edge: 1 };
  let r = Math.random(), z = b.z[0]; for (const k of b.z) { if (r < k[2]) { z = k; break; } r -= k[2]; }
  return { ang: z[0] + gauss() * z[1], p: cl(z[3] + gauss() * .2, .14, 1), q: 1, loft: Math.random() < b.loft };
}
// Show an over that is fair to the batter's habits: three of the main shot, then a mix.
const sample = b => { const m = b.z[0], main = () => ({ ang: m[0] + gauss() * m[1], p: cl(m[3] + gauss() * .16, .14, 1), q: 1, loft: Math.random() < b.loft }), a = [main(), main(), main(), shot(b), shot(b), b.edge > .2 ? { ang: rnd(.8, 1.2), p: .3, q: .5, edge: 1 } : shot(b)]; return a.sort(() => Math.random() - .5); };
function rate(b, spots, overs = 45) { let r = 0, w = 0; for (let i = 0; i < overs * 6; i++) { const o = quick(shot(b), spots); r += o.runs; if (o.out) w++; } return { runs: r / overs, wk: w / overs }; }
const worth = x => x.runs - x.wk * 9;
window.captainGame = (box, { best, save, again }) => {
  const { cv, at, loop, q } = shell(box, 'Captain’s challenge. Watch an over, then drag your fielders into place.', '<button class="go" id="go" style="width:100%;min-height:54px" disabled>Watching…</button>');
  const b = STYLES[Math.floor(Math.random() * STYLES.length)], S = cv.game = { b, phase: 'watch', n: 0, trails: [], runs: 0, wk: 0, over: [], first: { runs: 0, wk: 0 }, spots: K.SPOTS.map(p => [...p]), wait: .6, g: null }; let drag = -1;
  const shots = sample(b), say = s => q('sm').textContent = s, go = q('go');
  const head = () => q('sh').textContent = (S.phase === 'watch' ? 'Over one: watch where he hits it' : S.phase === 'set' ? `Over one: ${S.wk ? S.wk + ' out, ' : ''}${S.runs} runs. Now set your field` : 'Your over') + (S.over.length ? '   ' + S.over.join(' ') : '');
  const next = () => { const hit = S.phase === 'watch' ? shots[S.n] : shot(b), g = S.g = new Game(silent, { spots: S.spots, sharp: 1, runner: runner(.12) }); g.hit = hit; g.end = 0; g.field(); S.trail = [[g.b.x, g.b.y]]; };
  const ballDone = () => {
    const g = S.g, r = g.got || 0; S.runs += r; if (g.wk) S.wk++; S.over.push(g.wk ? 'W' : r ? String(r) : '•'); S.trails.push({ p: S.trail, k: g.wk ? 'W' : r >= 6 ? 6 : r >= 4 ? 4 : r ? 1 : 0, w: S.phase }); S.msg = g.msg; S.n++; S.wait = 1; head();
    say(g.hit.edge ? (g.wk ? 'Edged, and taken!' : 'Edged behind.') : g.msg === 'NO RUN' ? 'Fielded. No run.' : g.wk ? g.sub : g.msg === 'FOUR' || g.msg === 'SIX' ? g.sub : `They take ${r}.`);
  };
  const setField = () => { S.phase = 'set'; S.g = null; S.first = { runs: S.runs, wk: S.wk }; go.disabled = false; go.textContent = 'Bowl the over'; head(); say('The lines show where he hit it. Drag your nine fielders to stop the runs or take a catch. White is runs, gold is a four and red is a six or a wicket.'); };
  const finish = () => {
    S.phase = 'done'; const mine = rate(b, S.spots), std = rate(b, K.SPOTS), gain = worth(std) - worth(mine), stars = gain > 9 ? 5 : gain > 5.5 ? 4 : gain > 2.5 ? 3 : gain > -1.5 ? 2 : 1, old = best(), f = x => x.toFixed(1); if (stars > old) save(stars);
    const st = `<svg viewBox="0 0 130 26" width="170" height="34" role="img" aria-label="${stars} out of 5 stars">${[0, 1, 2, 3, 4].map(i => `<path transform="translate(${i * 26 + 1} 1)" d="M12 0l3.500 8 8.500.8-6.500 5.700 2 8.500L12 18.500 4.500 23l2-8.500L0 8.800 8.500 8z" fill="${i < stars ? '#e0a80c' : '#d9ddd6'}"/>`).join('')}</svg>`;
    box.innerHTML = `${st}<p class="q">${stars > 3 ? 'Brilliant captaincy.' : stars === 3 ? 'Good thinking.' : stars === 2 ? 'About the same as a standard field.' : 'He found the gaps.'}</p><p>Your over: <b>${S.wk ? S.wk + ' out for ' : ''}${S.runs} ${S.runs === 1 ? 'run' : 'runs'}</b>. The first over went for ${S.first.wk ? S.first.wk + ' out and ' : ''}${S.first.runs}.</p><p>This was <b>${b.n.toLowerCase()}</b>, who ${b.d}.</p><p class="sm">One over can be lucky, so your stars come from playing your field 45 times. It gave away ${f(mine.runs)} runs and took ${f(mine.wk)} wickets an over. A standard field gave ${f(std.runs)} and took ${f(std.wk)}.</p><button class="go" id="ga">New batter</button>`; box.querySelector('#ga').onclick = again;
  };
  go.onclick = () => { if (S.phase !== 'set') return; S.phase = 'play'; S.n = 0; S.runs = S.wk = 0; S.over = []; S.trails = []; S.wait = .3; go.disabled = true; go.textContent = 'Your field, your over'; S.msg = ''; head(); say('Here we go.'); };
  const ok = (x, y) => { let dx = x - C.x, dy = y - C.y, n = Math.sqrt((dx / (C.rx - 7)) ** 2 + (dy / (C.ry - 7)) ** 2); if (n > 1) { dx /= n; dy /= n; } x = C.x + dx; y = C.y + dy; if (x > 148 && x < 192 && y > 160 && y < 284) x = x < 170 ? 148 : 192; return [x, y]; };
  cv.onpointerdown = e => { e.preventDefault(); if (S.phase !== 'set') return; const p = at(e); let bd = 34; drag = -1; S.spots.forEach(([x, y], i) => { const n = hyp(x - p.x, y - p.y); if (n < bd) { bd = n; drag = i; } }); if (drag >= 0) cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (drag < 0) return; const p = at(e); S.spots[drag] = ok(p.x, p.y); };
  cv.onpointerup = cv.onpointercancel = () => drag = -1;
  S.step = dt => {
    if (S.phase === 'set' || S.phase === 'done') return;
    if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) { S.msg = ''; if (S.n >= 6) return S.phase === 'watch' ? setField() : finish(); next(); } return; }
    S.g.update(dt); if (S.g.b.st === 'hit' || S.trail.length < 2) S.trail.push([S.g.b.x, S.g.b.y]); if (S.g.end) ballDone();
  };
  const idle = () => ({ f: [...S.spots.map(([x, y]) => ({ x, y })), { x: 170, y: 292 }, { x: 158, y: 172 }], b: { x: -20, y: -20, z: 0 }, done: 0, t: 0, o: {}, leg: null });
  S.draw = c => {
    top(c, S.g || idle());
    if (S.phase === 'set') { S.trails.forEach(t => limb(c, t.p, t.k === 0 ? 1.5 : 3, { 0: '#ffffff88', 1: '#ffffff', 4: '#f3c63f', 6: '#ff4b57', W: '#ff4b57' }[t.k])); S.spots.forEach(([x, y], i) => { man(c, x, y, '#141414'); c.beginPath(); c.arc(x, y - 1, 15, 0, 7); c.lineWidth = i === drag ? 4 : 2; c.strokeStyle = i === drag ? '#f3c63f' : '#ffffffaa'; c.stroke(); }); }
    if (S.msg && S.wait > 0) type(c, S.msg, 170, 120, 54);
  };
  head(); say('Six balls. Watch for his favourite shot.'); loop(S.step, S.draw);
};
Object.assign(window.captainGame, { STYLES, rate, worth, shot });
})();
