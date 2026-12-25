// Swipe and run: a close-up batting view, then a top-down view where you choose the runs.
// All timing lives in update(dt), so the game can be stepped without a screen.
(() => {
const W = 340, H = 440, C = { x: 170, y: 220, rx: 160, ry: 208 };
const BAT = { x: 170, y: 262 }, BOW = { x: 170, y: 184 };           // the two ends
const RUN = 1.12, FS = 42, THROW = 175, GRAB = .42, DRAG = .85;       // seconds and pixels a second
const SPOTS = [[92, 146], [250, 134], [58, 238], [286, 226], [104, 340], [238, 346], [66, 96], [300, 306], [186, 46]];
const rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const inside = (x, y) => ((x - C.x) / C.rx) ** 2 + ((y - C.y) / C.ry) ** 2 < 1;

class Game {
  // o: spots (fielders), runner (decides runs), choose (you pick the throw), sharp (close catchers react), lead (head start for the non-striker)
  constructor(on, o = {}) { this.on = on; this.o = o; this.balls = 0; this.runs = 0; this.wk = 0; this.over = []; this.view = 'ready'; this.t = 0; this.msg = ''; this.swing = null; }
  bowl() {
    this.view = 'close'; this.t = -.75; this.dur = rnd(.78, 1.2); this.line = rnd(-1, 1); this.bounce = rnd(.5, .68); this.curve = rnd(-.5, .5);
    this.swing = null; this.hit = null; this.hit0 = 0; this.done = 0; this.leg = null; this.msg = ''; this.got = 0; this.on.change(this);
  }
  // dx, dy: swipe direction on screen. speed: pixels a millisecond.
  swipe(dx, dy, speed) {
    if (this.view !== 'close' || this.swing || this.t < 0) return;
    const e = this.t - this.dur, a = Math.abs(e);
    this.swing = { t: 0, ang: Math.atan2(dy, dx), e };
    if (a > .2) { this.miss = e < 0 ? 'Too early' : 'Too late'; return; }
    const q = a < .055 ? 1 : a < .11 ? .82 : .5, p = cl((speed - .25) / 1.5, .12, 1) * q;
    this.hit = { ang: this.swing.ang + (q === 1 ? 0 : (e < 0 ? -1 : 1) * rnd(.08, q > .6 ? .28 : .8)), p, q, loft: speed > 1.35 && q > .6 && p > .72 };
    this.hit0 = Math.max(0, e);
  }
  field() {
    const h = this.hit, v = 66 + h.p * 262;
    this.pick = null; this.view = 'top'; this.t = 0; this.b = { x: BAT.x, y: BAT.y, vx: Math.cos(h.ang) * v, vy: Math.sin(h.ang) * v, air: h.edge ? .42 : h.loft ? .95 : 0, z: 0, st: 'hit' }; this.b.a0 = this.b.air || 1; this.b.h = h.edge ? .3 : 1;
    const j = this.o.spots ? 2 : 9; this.f = (this.o.spots || SPOTS).map(([x, y]) => ({ x: x + rnd(-j, j), y: y + rnd(-j, j), r: rnd(.2, .45) }));
    this.f.push({ x: 170, y: 292, r: .2, k: 1 }, { x: 158, y: 172, r: .4 });
    this.leg = null; this.done = 0; this.on.change(this);
  }
  run() { if (this.view === 'top' && !this.leg && this.b.st !== 'dead' && !this.end) { this.leg = { t: 0 }; this.on.change(this); } }
  finish(msg, sub, o = {}) {
    if (this.end) return;
    const r = o.runs ?? this.done; this.balls++; this.runs += r; if (o.out) this.wk++;
    this.over.push(o.out ? 'W' : r ? String(r) : '•'); this.got = r; this.msg = msg; this.sub = sub; this.end = 1.5; this.on.change(this);
  }
  nearest() { const b = this.b; return hyp(b.x - BAT.x, b.y - BAT.y) < hyp(b.x - BOW.x, b.y - BOW.y) ? BAT : BOW; }
  throwTo(e) { const b = this.b; if (b.st !== 'held' && b.st !== 'choose') return; b.st = 'throw'; b.to = e; b.d = hyp(e.x - b.x, e.y - b.y); b.sx = b.x; b.sy = b.y; b.g = 0; this.on.change(this); }
  // seconds the runner heading for this end has been going. The non-striker gets the head start.
  going(e) { return this.leg.t + (((e === BOW) === !(this.done % 2)) ? 0 : this.o.lead || 0); }
  chaser() { // whoever can reach the ball's path soonest
    const b = this.b; let best = null, bt = 1e9;
    for (const f of this.f) for (let s = 0; s < 5; s += .1) {
      const g = (1 - Math.exp(-DRAG * s)) / DRAG, x = b.x + b.vx * g, y = b.y + b.vy * g;
      if (hyp(f.x - x, f.y - y) <= Math.max(0, s - Math.max(0, f.r - this.t)) * FS + 5) { if (s < bt) { bt = s; best = { f, x, y }; } break; }
    }
    return best || { f: this.f.reduce((a, c) => hyp(c.x - b.x, c.y - b.y) < hyp(a.x - b.x, a.y - b.y) ? c : a), x: b.x, y: b.y };
  }
  update(dt) {
    this.t += dt;
    if (this.swing) this.swing.t += dt;
    if (this.end) { this.end -= dt; if (this.end <= 0) { this.end = 0; if (this.balls >= 12 || this.wk >= 3) { this.view = 'over'; this.on.over(this); } else this.bowl(); return; } }
    if (this.view === 'close') {
      if (this.hit && this.t >= this.dur + this.hit0 + .1) return this.field();
      if (!this.hit && !this.end && this.t > this.dur + .22) {
        const why = this.swing ? this.miss + '. ' : 'No shot. ';
        if (Math.abs(this.line) < .42 && Math.random() < .8) this.finish('BOWLED', why + 'It hit the stumps.', { out: true });
        else this.finish(this.swing ? 'MISSED' : 'LEFT IT', why + 'No run.');
      }
      return;
    }
    if (this.view !== 'top') return;
    const b = this.b;
    if (this.leg && !(this.end && this.b.st === 'dead')) { this.leg.t += dt; if (this.leg.t >= RUN) { this.leg = null; this.done++; this.on.change(this); } }
    if (this.end) return;
    if (this.o.runner && !this.leg && b.st !== 'dead' && this.o.runner(this)) this.run();
    if (b.st === 'hit') {
      const k = Math.exp(-DRAG * dt); b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= k; b.vy *= k;
      const up = b.air > 0; if (up) { b.air -= dt; b.z = Math.sin(Math.PI * cl(b.air / b.a0, 0, 1)) * b.h; } else b.z = 0;
      if (!inside(b.x, b.y)) { b.st = 'dead'; this.leg = null; return this.finish(up ? 'SIX' : 'FOUR', up ? 'Over the rope on the full.' : 'All the way to the rope.', { runs: up ? 6 : 4 }); }
      const c = this.chaser();
      for (const f of this.f) {
        if (this.t < f.r && !(this.o.sharp && hyp(f.x - b.x, f.y - b.y) < 9)) continue;
        const main = f === c.f, tx = main ? c.x : f.x + (b.x - f.x) * .25, ty = main ? c.y : f.y + (b.y - f.y) * .25, d = hyp(tx - f.x, ty - f.y), s = (main ? FS : 16) * dt;
        if (d > 2) { f.x += (tx - f.x) / d * Math.min(s, d); f.y += (ty - f.y) / d * Math.min(s, d); }
        if (hyp(f.x - b.x, f.y - b.y) < 9 && b.z < .35) {
          if (up) { b.st = 'dead'; this.leg = null; return this.finish('CAUGHT', 'Straight down a fielder’s throat.', { out: true, runs: 0 }); }
          if (hyp(b.vx, b.vy) > 230 && Math.random() < .4) continue; // too hot to handle
          b.st = 'held'; b.by = f; b.wait = GRAB; b.x = f.x; b.y = f.y; break;
        }
      }
    } else if (b.st === 'held') {
      b.wait -= dt;
      if (b.wait <= 0) { if (this.o.choose && this.leg && !this.pick) { b.st = 'choose'; b.wait = 1.1; this.on.change(this); } else this.throwTo(this.pick || this.nearest()); }
    } else if (b.st === 'choose') {
      b.wait -= dt; if (b.wait <= 0) this.throwTo(this.nearest());
    } else if (b.st === 'throw') {
      b.g += dt * THROW; const p = b.d ? cl(b.g / b.d, 0, 1) : 1; b.x = b.sx + (b.to.x - b.sx) * p; b.y = b.sy + (b.to.y - b.sy) * p; b.z = Math.sin(p * Math.PI) * .5;
      if (p >= 1) {
        b.st = 'dead';
        if (this.leg && this.going(b.to) < RUN * .97) { const short = this.going(b.to) / RUN; this.leg.stop = 1; return this.finish('RUN OUT', short > .8 ? 'So close. Just short of the line.' : 'Caught in the middle of the pitch.', { out: true }); }
        if (this.leg) { this.done++; this.leg = null; }
        const n = this.done; this.finish(n ? (n === 1 ? '1 RUN' : n + ' RUNS') : 'NO RUN', n ? 'Safely home.' : 'You stayed put.');
      }
    }
  }
}

/* drawing */
const oval = (c, x, y, rx, ry, f) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = f; c.fill(); };
const poly = (c, p, f) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = f; c.fill(); };
const limb = (c, p, w, s) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = s; c.stroke(); };
const type = (c, s, x, y, z) => { c.font = `700 ${z}px "Barlow Condensed",Impact,sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = z / 6; c.strokeStyle = '#08261b'; c.strokeText(s, x, y); c.fillStyle = '#fff'; c.fillText(s, x, y); };
function crowd(c, h) { c.fillStyle = '#17503a'; c.fillRect(0, 0, W, h); const k = ['#f0c9a4', '#d9a77e', '#f3c63f', '#fbfaf3', '#d3222f']; for (let y = 6, r = 0; y < h - 2; y += 9, r++) for (let x = (r % 2) * 5; x < W; x += 10) { c.fillStyle = k[(x * 7 + r * 13) % 5 | 0]; c.fillRect(x, y, 5, 5); } }
function close(c, g, bowler) {
  crowd(c, 92); c.fillStyle = '#0c3325'; c.fillRect(0, 88, W, 8);
  for (let i = 0; i < 9; i++) { const a = 96 + (344 * i * i) / 81, b = 96 + (344 * (i + 1) ** 2) / 81; c.fillStyle = i % 2 ? '#459a41' : '#4fa548'; c.fillRect(0, a, W, b - a); }
  poly(c, [[148, 118], [192, 118], [292, H], [48, H]], '#d9c48a'); poly(c, [[192, 118], [180, 118], [240, H], [292, H]], '#cdb679');
  limb(c, [[143, 132], [197, 132]], 2, '#fff'); limb(c, [[58, 372], [282, 372]], 4, '#fff');
  const p = cl(g.t / g.dur, 0, 1.25), going = g.view === 'close' && g.t >= 0, run = g.view === 'close' ? cl(1 + g.t / .75, 0, 1) : 0;
  if (bowler.complete) c.drawImage(bowler, 132, 74 - (1 - run) * 10 + Math.abs(Math.sin(run * 12)) * -3, 46, 58);
  [[163], [170], [177]].forEach(([x]) => limb(c, [[x, 110], [x, 127]], 2, '#7a4a1c'));
  if (going) {
    const struck = g.hit && g.t > g.dur + (g.hit0 || 0), s = struck ? (g.t - g.dur - (g.hit0 || 0)) / .1 : 0;
    let q = p * p * .55 + p * .45, x = 170 + (g.line * 58 + Math.sin(p * Math.PI) * g.curve * 26) * q, gy = 126 + 246 * q, u = p < g.bounce ? 1 - (p / g.bounce) ** 2 : Math.sin(Math.min(1, (p - g.bounce) / (1.15 - g.bounce)) * Math.PI * .8) * .55, z = 34 * u * (.5 + q), r = 2.5 + 8 * q;
    if (struck) { x += Math.cos(g.hit.ang) * 150 * s; z -= Math.sin(g.hit.ang) * 150 * s; r *= 1 - s * .5; } else oval(c, x, gy, r * 1.1, r * .4, '#0c332555');
    if (p < 1.2) { oval(c, x, gy - z, r, r, '#d3222f'); c.save(); c.translate(x, gy - z); c.rotate(g.t * 14); limb(c, [[-r * .15, -r * .8], [-r * .15, r * .8]], Math.max(.8, r * .16), '#fff'); c.restore(); oval(c, x - r * .3, gy - z - r * .35, r * .25, r * .2, '#ff8b90'); }
    const near = 1 - cl(Math.abs(g.t - g.dur) / .2, 0, 1); if (!g.swing && near > 0) { c.globalAlpha = near; c.beginPath(); c.ellipse(170, 352, 74, 26, 0, 0, 7); c.lineWidth = 4; c.strokeStyle = '#f3c63f'; c.stroke(); c.globalAlpha = 1; }
  }
  [156, 170, 184].forEach(x => limb(c, [[x, 396], [x, 436]], 6, '#b0702a')); limb(c, [[154, 394], [186, 394]], 4, '#7a4a1c');
  // the batter, seen from behind
  const sw = g.swing ? cl(g.swing.t / .16, 0, 1) : 0, dir = g.swing ? g.swing.ang : 0, X = 92;
  oval(c, X + 4, 424, 44, 8, '#0c332566'); limb(c, [[X - 13, 366], [X - 15, 414]], 23, '#fff'); limb(c, [[X + 15, 366], [X + 18, 414]], 23, '#e3e4da');
  [378, 394, 410].forEach(y => { limb(c, [[X - 24, y], [X - 5, y]], 2, '#9aa79f'); limb(c, [[X + 7, y], [X + 27, y]], 2, '#9aa79f'); });
  poly(c, [[X - 30, 296], [X + 30, 296], [X + 27, 372], [X - 27, 372]], '#fbfaf3'); poly(c, [[X + 14, 296], [X + 30, 296], [X + 27, 372], [X + 14, 372]], '#dcdccf');
  const rest = 1.95, aim = dir, ang = g.swing ? rest + (aim - rest) * sw : rest + Math.sin(g.t * 5) * .06, hx = X + 44 + sw * 14, hy = 338 - sw * 6;
  c.save(); c.translate(hx, hy); c.rotate(ang); poly(c, [[0, -4], [20, -4], [20, 4], [0, 4]], '#7a4a1c'); c.fillStyle = '#d9ab62'; c.beginPath(); c.roundRect(18, -9, 62, 18, 6); c.fill(); c.strokeStyle = '#94682c'; c.lineWidth = 1.5; c.stroke(); c.restore();
  limb(c, [[X - 24, 306], [X + 10, 332], [hx - 4, hy]], 14, '#fbfaf3'); limb(c, [[X + 26, 304], [X + 42, 322], [hx, hy]], 14, '#eeeee4'); oval(c, hx - 2, hy, 10, 9, '#fff'); oval(c, hx + 6, hy + 2, 9, 9, '#dfe3dc');
  oval(c, X, 270, 23, 26, '#0b4a2c'); c.fillStyle = '#0a3d25'; c.beginPath(); c.roundRect(X - 24, 270, 48, 12, 5); c.fill(); limb(c, [[X - 14, 288], [X + 14, 288]], 8, '#efbf97'); oval(c, X, 246, 3, 3, '#f3c63f');
}
function man(c, X, Y, cap, o = {}) { const x = 0, y = 0; c.save(); c.translate(X, Y); c.scale(1.35, 1.35); oval(c, x + 1, y + 4, 8, 4, '#0c332566'); oval(c, x, y, 7.5, 4.6, '#fbfaf3'); if (o.bat) limb(c, [[x + 6, y], [x + 11, y - 6]], 3, '#d9ab62'); oval(c, x, y - 2, 4.2, 4.2, cap); if (o.ring) { c.beginPath(); c.arc(x, y - 1, 12, 0, 7); c.lineWidth = 2.5; c.strokeStyle = '#f3c63f'; c.stroke(); } c.restore(); }
function top(c, g) {
  crowd(c, H); oval(c, C.x, C.y, C.rx + 8, C.ry + 8, '#0c3325'); oval(c, C.x, C.y, C.rx + 4, C.ry + 4, '#4fa548');
  c.save(); c.beginPath(); c.ellipse(C.x, C.y, C.rx + 4, C.ry + 4, 0, 0, 7); c.clip(); c.fillStyle = '#459a41'; for (let y = 0; y < H; y += 48) c.fillRect(0, y, W, 24); c.restore();
  c.beginPath(); c.ellipse(C.x, C.y, C.rx, C.ry, 0, 0, 7); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
  c.fillStyle = '#d9c48a'; c.fillRect(158, 172, 24, 102); limb(c, [[154, BAT.y], [186, BAT.y]], 2, '#fff'); limb(c, [[154, BOW.y], [186, BOW.y]], 2, '#fff');
  [270, 176].forEach(y => { [-4, 0, 4].forEach(d => limb(c, [[170 + d, y - 2], [170 + d, y + 3]], 2, '#7a4a1c')); });
  const p = g.leg ? cl(g.leg.t / RUN, 0, 1) : 0, flip = g.done % 2, y1 = BAT.y + (BOW.y - BAT.y) * (flip ? 1 - p : p), P2 = g.leg ? cl((g.leg.t + (g.o.lead || 0)) / RUN, 0, 1) : 0, y2 = BAT.y + (BOW.y - BAT.y) * (flip ? P2 : 1 - P2), j = g.leg ? Math.sin(g.t * 22) * 1.2 : 0;
  g.f.forEach(f => man(c, f.x, f.y, f === g.b.by ? '#d3222f' : '#141414')); man(c, 158 + j, y1, '#0b6b3d', { bat: 1, ring: 1 }); man(c, 182 - j, y2, '#0b6b3d', { bat: 1 });
  const b = g.b, z = b.z * 34; if (z > 1) oval(c, b.x, b.y, 4, 2.4, '#08261b88'); oval(c, b.x, b.y - z, 4.6 + b.z * 3, 4.6 + b.z * 3, '#fff'); oval(c, b.x, b.y - z, 3.7 + b.z * 3, 3.7 + b.z * 3, '#d3222f');
  if (b.st === 'throw' && g.leg) { limb(c, [[b.x, b.y - z], [b.to.x, b.to.y]], 1.5, '#ffffff88'); }
}

window.swipeGame = (box, { av, best, save, again }) => {
  box.innerHTML = `<style>.sw{display:grid;gap:10px;justify-items:center}.sw canvas{width:min(100%,calc(56vh*.773));aspect-ratio:340/440;border-radius:14px;touch-action:none;display:block;user-select:none;-webkit-user-select:none}.sw #rn{width:100%;min-height:60px;font:700 26px "Barlow Condensed",sans-serif;background:#c4242f;border-color:#c4242f;color:#fff}.sw #rn:disabled{background:#d9ddd6;border-color:#d9ddd6;color:#66776d;opacity:1}.sw p{width:100%;min-height:2.9em}</style><div class="sw"><p class="sm" style="min-height:0" id="sh"></p><canvas id="sc" tabindex="0" role="img" aria-label="Batting game. Swipe to hit, or use the arrow keys. Press R or the run button to run."></canvas><button id="rn" disabled></button><p id="sm" aria-live="polite"></p></div>`;
  const q = i => box.querySelector('#' + i), cv = q('sc'), c = cv.getContext('2d'), d = Math.min(3, window.devicePixelRatio || 1); cv.width = W * d; cv.height = H * d;
  const bowler = new Image(); bowler.src = 'data:image/svg+xml,' + encodeURIComponent(av({ t: 'NZ', skin: '#efbf97', hair: '#5b3a20', beard: 0 }, 'bowl').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="228" '));
  let raf = 0, last = 0, start = null, tip = 0;
  const change = g => {
    q('sh').textContent = `${g.wk}/${g.runs} after ${g.balls} of 12 balls   ${g.over.slice(-6).join(' ')}`;
    const top = g.view === 'top' && !g.end, b = q('rn'); b.disabled = !top || !!g.leg; b.textContent = top ? g.leg ? 'Running…' : g.done ? `Run again (${g.done} so far)` : 'RUN' : 'Run';
    q('sm').textContent = g.end ? g.sub : top ? (tip < 3 ? 'Run if you think you’ll reach the other end before the throw. Do nothing to stay put.' : 'Run or stay?') : g.view === 'close' ? (tip < 3 ? 'Swipe the way you want to hit it, just as the ball reaches the yellow ring. A quick flick goes in the air.' : 'Watch the ball.') : 'Tap the picture to start.';
    if (g.end) tip++;
  };
  const game = cv.game = new Game({ change, over(g) { cancelAnimationFrame(raf); const old = best(), rec = g.runs > old; if (rec) save(g.runs); box.innerHTML = `<p class="big">${g.runs} ${g.runs === 1 ? 'run' : 'runs'}</p><p>${g.wk} out from ${g.balls} balls. ${rec ? 'A new personal best!' : 'Your best is ' + old + '.'}</p><p class="sm">Ball by ball: ${g.over.join(' ')}</p><button class="go" id="ga">Play again</button>`; q('ga').onclick = again; } });
  const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H, t: performance.now() }; };
  const flick = e => { const p = at(e), dx = p.x - start.x, dy = p.y - start.y, n = hyp(dx, dy); if (n < 26) return false; game.swipe(dx, dy, n / Math.max(16, p.t - start.t)); start = null; return true; };
  cv.onpointerdown = e => { e.preventDefault(); if (game.view === 'ready') { game.bowl(); return; } start = at(e); cv.setPointerCapture(e.pointerId); };
  // The shot is played once the finger has moved far enough, so timing is judged on the flick, not on lifting off.
  cv.onpointermove = e => { if (!start || game.view !== 'close') return; const p = at(e); if (p.t - start.t > 220) { start = p; return; } if (hyp(p.x - start.x, p.y - start.y) > 46) flick(e); };
  cv.onpointerup = e => { if (start) flick(e); start = null; }; cv.onpointercancel = () => start = null;
  q('rn').onclick = () => game.run();
  cv.onkeydown = e => { const k = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (k) { e.preventDefault(); game.view === 'ready' ? game.bowl() : game.swipe(k[0] + rnd(-.35, .35), k[1] + rnd(-.35, .35), rnd(.7, 1.6)); } else if ((e.key === 'r' || e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); game.view === 'ready' ? game.bowl() : game.run(); } };
  const draw = () => {
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); if (game.view === 'top') top(c, game); else close(c, game, bowler);
    if (game.view === 'ready') { type(c, 'TAP TO START', 170, 210, 44); }
    if (game.end) type(c, game.msg, 170, game.view === 'top' ? 120 : 200, 58);
  };
  const loop = now => { if (!cv.isConnected) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; if (!cv.paused) game.update(dt); if (!cv.isConnected) return; draw(); raf = requestAnimationFrame(loop); };
  change(game); raf = requestAnimationFrame(loop); cv.redraw = draw;
};
window.swipeGame.Game = Game; window.swipeGame.RUN = RUN;
window.swipeGame.kit = { W, H, C, BAT, BOW, RUN, FS, THROW, GRAB, SPOTS, rnd, hyp, cl, inside, oval, poly, limb, type, crowd, top, man };
})();
