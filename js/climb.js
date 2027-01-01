// Climbing: one system for giant trees and cliffs. A surface has two directions: u goes across
// (an angle round a trunk, or metres along a rock face) and v goes up from its foot.
const CPMAX = 1300, climbK = () => G ? clamp((G.cp || 0) / CPMAX, 0, 1) ** .6 : 0, cpFor = k => CPMAX * clamp(k, 0, 1) ** (1 / .6);
const trunkR = (t, v) => lerp(.95, .5, clamp(v, 0, 15) / 15) * t.s * .97, topOf = t => 9.7 * t.s, surfH = q => q.t ? topOf(q.t) : q.c.h;
// The rock exactly as it is drawn: the same grid and triangles as cliffMesh up close, so hands meet what you see.
function faceD(c, l, v) { const L = c.w / 2 + WING, nl = Math.max(5, Math.ceil(2 * L / 1.05)), nv = Math.max(4, Math.ceil((c.h + 2.2) / 1.05)), a = clamp((l + L) / (2 * L) * nl, 0, nl - .001), b = clamp((v + 2.2) / (c.h + 2.2) * nv, 0, nv - .001), i = Math.floor(a), j = Math.floor(b), s = a - i, t = b - j, f = (p, q) => faceN(c, -L + 2 * L * p / nl, Math.min(c.h, lerp(-2.2, c.h, q / nv))); return s + t <= 1 ? f(i, j) * (1 - s - t) + f(i + 1, j) * s + f(i, j + 1) * t : f(i + 1, j + 1) * (s + t - 1) + f(i + 1, j) * (1 - t) + f(i, j + 1) * (1 - s); }
const surfDiff = (q, v) => (q.t ? .08 + .012 * v : q.c.diff * (.85 + .15 * clamp(v / q.c.h, 0, 1))) + slipK(q), climbKey = q => q.t ? 't' + q.t.i : 'c' + CLIFFS.indexOf(q.c);
// A point on the surface, standing off from it by off metres.
function surfAt(q, u, v, off = 0, out = V()) { if (q.t) { const r = trunkR(q.t, v) + off; return out.set(q.t.x + Math.sin(u) * r, q.t.y + v, q.t.z + Math.cos(u) * r); } const [x, z] = cliffWorld(q.c, u, faceD(q.c, u, clamp(v, 0, q.c.h)) + off); return out.set(x, q.c.yb + v, z); }
const surfYaw = q => q.t ? q.u : q.c.a, uPerM = q => q.t ? 1 / (trunkR(q.t, q.v) + .28) : 1, uLim = c => c.w / 2 - .7;
const ledgeNear = (c, u, v, a, b) => c.ledges.find(g => Math.abs(u - g.l) < g.w / 2 + .1 && v > g.v + a && v < g.v + b);
function bodyOff(q) { // far enough out that chest, knees and head all clear the rock
  if (q.t) return .29; const c = q.c, f = v => faceD(c, q.u, clamp(v, 0, c.h)), n = f(q.v); let o = Math.max(f(q.v + .3), f(q.v + .8), f(q.v + 1.3)) - n + .3; const g = ledgeNear(c, q.u, q.v, -2.3, -.02); if (g) o = Math.max(o, faceN(c, g.l, g.v) + 1.3 - n); return o;
}
function toughness(q) { const h = surfH(q), d = q.t ? .12 : q.c.diff, m = d + h / 70 - climbK() * 1.05; return m > .72 ? 'looks beyond you' : m > .46 ? 'looks tough for you' : m > .25 ? 'looks manageable' : 'looks easy'; }

// --- getting on and off
function startClimb(q, u, v) { P.branch = P.ledge = null; P.air = P.leapt = false; P.vy = P.vx = P.vz = 0; P.atk = null; P.climb = { ...q, u, v, hi: v, lo: v, from: P.pos.clone(), bl: 0, limbs: null, grace: 1.5, off: .4, gain: 0, down: false }; P.climb.off = bodyOff(P.climb); P.yaw = turnTo(P.yaw, surfYaw(P.climb), 1); P.crouch = false; sfx('pick'); if (P.speedo !== 1) P.speed = 0; }
function endClimb() { const q = P.climb; if (!q) return; const reach = (q.hi - q.lo) / surfH(q); if (reach > .55) { const k = climbKey(q), r = G.cl[k] || [0, G.day]; G.cl[k] = [Math.max(0, r[0] - (G.day - r[1]) * .5) + 1, G.day]; if (q.t) { if (G.clt?.[1] !== G.day) G.clt = [0, G.day]; G.clt[0]++; } } P.climb = null; }
function mantle(to, then) { P.climb.mant = { from: P.pos.clone(), to, t: 0, then }; sfx('swish'); }
function fallOff(msg, push = 1.2) { const q = P.climb, a = q ? surfYaw(q) : 0; if (q) { P.pos.x += Math.sin(a) * .25; P.pos.z += Math.cos(a) * .25; P.vx = Math.sin(a) * push; P.vz = Math.cos(a) * push; } endClimb(); P.ledge = P.branch = null; P.air = true; P.vy = 0; P.fallFrom = P.pos.y; if (msg) toast(msg, 3); }
function letGo() { if (P.climb) fallOff(null, 2); }
function topOut() { // over the edge, or settled in the crown
  const q = P.climb, h = surfH(q), k = climbKey(q), first = !G.tops[k]; if (first) { G.tops[k] = 1; const b = h * (.25 + 2 * surfDiff(q, h) ** 1.3) * .35; G.cp = Math.min(CPMAX, G.cp + b); addXp(4 + h * surfDiff(q, h) * 2.2); if (q.c) toast('You reached the top. Climbing is now ' + Math.round(climbK() * 100) + '%.', 3.5); } if (h > 14 && q.c) done('cliff'); if (q.c) done('rock'); if (q.t && spotReady('p' + q.t.i)) { useSpot('p' + q.t.i, 6); give({ plume: 2 }); }
  if (!G.done.lookout && (q.t || h > 12)) { done('lookout'); addXp(15); toast('From up here you can see four lights far off in the forest. A spirit animal waits at each one.', 7); sfx('spirit'); }
}
function standTop(c, u) { const [x, z] = cliffWorld(c, clamp(u, -c.w / 2 + .5, c.w / 2 - .5), faceN(c, u, c.h) - 1.15); return V(x, ground(x, z), z); }
function branchCliff(q) { // a cliff within reach of the end of this branch
  if (q.d < q.b.len - 2.6) return null; const [x, y, z] = [P.pos.x, P.pos.y, P.pos.z], reach = lerp(3.45, 4.4, climbK()); for (const c of featsAt(chunkOf(x), chunkOf(z)).cliffs) { const [l, n] = cliffLocal(c, x, z); if (Math.abs(l) > c.w / 2 - .5 || y < c.yb + 1.5) continue; const top = y > c.yt - 1.3, v = Math.min(c.h - 1.2, y - c.yb - .6), gap = n - faceN(c, l, clamp(y - c.yb, 0, c.h)); if (gap > -.5 && gap < reach) return { c, l, v, top }; } return null;
}
function crossToCliff(r) { P.branch = null; startClimb({ c: r.c }, r.l, r.v); P.climb.hop = .5; G.stam = Math.max(6, G.stam - lerp(9, 4, climbK())); done('cross'); if (r.top) mantle(standTop(r.c, r.l), 'top'); }
// What E would do while climbing or on a perch, and beside something climbable.
function climbUse() {
  if (P.ledge) return { label: 'Climb on', act: () => offLedge(1) };
  if (P.branch) { const r = branchCliff(P.branch); if (r) return { label: r.top ? 'Step across to the cliff top' : 'Step across to the rock', act: () => crossToCliff(r) }; if (P.branch.d < 2) return { label: 'Back to the trunk', act: () => { const { t, b } = P.branch; startClimb({ t }, b.a + t.rot, Math.max(.5, b.y * t.s - .9)); } }; return null; }
  const q = P.climb; if (!q || q.mant || q.leap) return null; if (q.t) { const b = nearBranch(q); if (b) return { label: 'Pull up onto the branch', act: () => ontoBranch(q, b) }; } if (q.v < 1.5) return { label: 'Step off', act: () => stepOff() }; return { label: q.down ? 'Hold on' : 'Climb down', act: () => { q.down = !q.down; } };
}
const nearBranch = q => { const b = BRANCHES.map(b => ({ b, d: Math.abs(b.y * q.t.s - q.v - .6) + Math.abs(Math.sin((b.a + q.t.rot - q.u) / 2)) * .5 })).sort((a, b) => a.d - b.d)[0]; return b.d < 1.15 ? b.b : null; };
function ontoBranch(q, b) { mantle(V(...branchAt(q.t, b, 1.15)), () => { P.branch = { t: q.t, b, d: 1.15 }; P.yaw = b.a + q.t.rot + Math.PI; P.pitch = .25; done('branch'); }); }
function stepOff() { const q = P.climb, a = surfYaw(q), p = surfAt(q, q.u, 0, q.t ? .5 : .75); endClimb(); P.pos.set(p.x, 0, p.z); P.pos.y = ground(p.x, p.z); P.face = a + Math.PI; }
function offLedge(dir) { const { c, g, l } = P.ledge; P.ledge = null; startClimb({ c }, l, dir > 0 ? Math.min(c.h - 1.5, g.v + .3) : g.v - 2.1); }
function ontoLedge(c, g, u, quick) { const l = clamp(u, g.l - g.w / 2 + .4, g.l + g.w / 2 - .4), [x, z] = cliffWorld(c, l, faceN(c, g.l, g.v) + .5), f = () => { P.ledge = { c, g, l, hold: 0 }; }; if (quick) { endClimb(); P.pos.set(x, c.yb + g.v, z); f(); } else mantle(V(x, c.yb + g.v, z), f); }
function climbSpots(x, z, add) { // things to grab, for someone standing here
  nearTrees(x, z, t => { if (t.type === 'great') add(dist2(x, z, t.x, t.z) - t.r, 1.3, 'Climb the tree (' + toughness({ t }) + ')', () => startClimb({ t }, Math.atan2(x - t.x, z - t.z), .35), 1); });
  for (const c of featsAt(chunkOf(x), chunkOf(z)).cliffs) { const [l, n] = cliffLocal(c, x, z); if (Math.abs(l) > c.w / 2 - .2 || n > 5 || n < -4) continue; const fb = faceN(c, l, 0), ft = faceN(c, l, c.h); if (P.pos.y < c.yb + 1.6 && n > fb - .4) add(n - fb, 1.7, 'Climb the rock (' + toughness({ c }) + ')', () => startClimb({ c }, clamp(l, -uLim(c), uLim(c)), .3), 1); else if (P.pos.y > c.yt - 1 && n > ft - 1.7) add(ft - n, 1.7, 'Climb down the cliff', () => { startClimb({ c }, clamp(l, -uLim(c), uLim(c)), c.h - 1.95); P.climb.hop = .7; }, .6); }
}

// --- each frame on a surface
function tire(n) { const low = G.stam > 25; G.stam = Math.max(0, G.stam - n * (1 - .04 * at('fit')) * (1 - .1 * sk('hardy')) * (sk('climber') ? .67 : 1)); if (low && G.stam <= 25) { toast('Your arms are tiring. Find somewhere to rest, or climb down.', 4); sfx('hurt'); } }
const recover = dt => { G.stam = Math.min(100, G.stam + dt * (13 + 16 * climbK())); };
function learn(q, dm, v) { // practice: harder and higher counts for more, repeats for less
  const d = surfDiff(q, v), k = climbK(), r = G.cl[climbKey(q)], n = r ? Math.max(0, r[0] - (G.day - r[1]) * .5) : 0, many = q.t && G.clt?.[1] === G.day ? G.clt[0] : 0, g = dm * (.25 + 2 * d ** 1.3) * (1 + v / 24) / (1 + 2.6 * n) / (1 + .18 * many) * clamp(1.15 + (d + .1 - k) * 1.1, .15, 1.45); G.cp = Math.min(CPMAX, G.cp + g); q.gain += g; grow('fit', dm * .16); grow('dex', dm * .05);
}
function updateClimb(dt, mx, mz, human, look0) {
  const q = P.climb, k = climbK(), h = surfH(q), rain = weather.rain * (1 - caveK), d = surfDiff(q, q.v), scoutK = G.char.skill === 'Scout' ? 1.18 : 1; q.grace -= dt; human.climb = true; human.speed = P.speed || 0; human.ik = true; human.act = 0; P.speed = 0;
  if (q.mant) { const m = q.mant; m.t += dt / .7; const t = Math.min(1, m.t), up = smooth(0, .62, t), on = smooth(.38, 1, t); P.pos.set(lerp(m.from.x, m.to.x, on), lerp(m.from.y, m.to.y, up), lerp(m.from.z, m.to.z, on)); P.face = turnTo(P.face, Math.atan2(m.to.x - m.from.x, m.to.z - m.from.z), dt * 8); human.ik = t < .45; human.mantle = t; if (t >= 1) { const f = m.then; if (f === 'top') { topOut(); endClimb(); } else { endClimb(); f(); } P.pos.copy(m.to); P.fallFrom = P.pos.y; } return; }
  if (q.leap) { const l = q.leap; l.t += dt / .42; const t = Math.min(1, l.t); q.u = lerp(l.u0, l.u1, smooth(0, 1, t)); q.v = lerp(l.v0, l.v1, smooth(0, 1, t)); q.hop = Math.sin(t * Math.PI) * .5; human.ik = t > .82; if (t >= 1) { q.leap = null; q.limbs = null; q.hop = 0; sfx('thud'); if (q.v > q.hi) { learn(q, q.v - q.hi, q.v); q.hi = q.v; } if (l.risk && R() < l.risk) slipClimb(q, d, 'You missed the hold.'); } }
  else if (q.slip > 0) { q.slip -= dt; q.v = Math.max(.1, q.v - dt * 2.6); }
  else {
    if (q.down) { if (mz > .1) q.down = false; else mz = -1; } if (q.t && q.v >= h - .03 && mz > 0) mz = 0; const l = Math.hypot(mx, mz); let sp = lerp(.95, 2.55, k) * (1 - .5 * d * (1 - .5 * k)) * scoutK * (spiritOn('deer') ? 1.4 : 1) * (G.stam < 25 ? .72 : 1) * (1 - rain * (q.t ? .08 : .25) * (1 - .6 * k)); if (look0) sp *= .4; const held = q.t ? 1 : q.limbs ? (q.limbs[0].hold + q.limbs[1].hold) / 2 : 1, rest = q.t && q.v >= h - .05;
    q.u += mx * sp * .85 * uPerM(q) * dt; q.v += mz * sp * (mz < 0 ? 1.25 : 1) * dt; if (q.c) { q.u = clamp(q.u, -uLim(q.c), uLim(q.c)); if (q.fall !== 0 && q.c.fall && Math.abs(q.u) < 3.2 && !q.wetd) { q.wetd = 1; toast('The rock beside the falls is slick with spray.', 3); } } if (q.t) q.v = Math.min(h, q.v); P.speed = l * sp;
    if (look0 && q.t) q.u = turnTo(q.u, Math.atan2(Math.cos(P.yaw), -Math.sin(P.yaw)), dt * 7);
    const wetK = Math.max(rain, q.c?.fall && Math.abs(q.u) < 3.2 ? .8 : 0), grip = q.t ? 1 : lerp(1.4, .68, held), wetS = 1 + wetK * (q.t ? .22 : .9) * (1 - .65 * k); if (rest) recover(dt * .8); else tire(dt * (l > .05 ? (2.4 + 11.5 * d) * (mz < 0 ? .55 : 1) * (.45 + .55 * Math.min(1, l)) : (.7 + 1.9 * d) * (look0 ? 1.5 : 1)) * lerp(1, .36, k) * grip * wetS);
    if (q.v > q.hi) { learn(q, q.v - q.hi, q.v); q.hi = q.v; } q.lo = Math.min(q.lo, q.v);
    const risk = (q.t ? .003 : .014 + .12 * d * d) * (1 - .86 * k) * (q.t ? 1 : lerp(1.5, .3, held)) * (1 + wetK * (q.t ? 2 : 5.5) * (1 - .7 * k)) * (l > .05 ? 1 : .1); if (q.grace < 0 && !rest && R() < risk * dt) slipClimb(q, d, wetK > .3 ? 'The wet ' + (q.t ? 'bark' : 'rock') + ' gives way under your hand.' : 'Your grip slips.');
    if (I.jump) { if (mx || mz > 0) leapTo(q, mx, mz, k, d); else { letGo(); return; } }
    if (q.v < .12 && (mz < 0 || q.down)) { stepOff(); return; }
    if (q.c && mz > 0) { const g = ledgeNear(q.c, q.u, q.v, -1.45, -.6); if (g) { ontoLedge(q.c, g, q.u); return; } if (q.v > h - 1.3) { mantle(standTop(q.c, q.u), 'top'); return; } } if (q.c && mz < 0) { const g = ledgeNear(q.c, q.u, q.v, -.1, .3); if (g) { ontoLedge(q.c, g, q.u, true); return; } } if (q.t && q.v >= h - .05 && !q.topped) { q.topped = 1; topOut(); }
  }
  if (G.stam <= 0) { fallOff('Your strength gives out.'); return; }
  q.off += (bodyOff(q) - q.off) * Math.min(1, dt * 9); q.hop = Math.max(0, (q.hop || 0) - (q.leap ? 0 : dt * 1.6)); q.bl = Math.min(1, q.bl + dt / .32); const p = surfAt(q, q.u, q.v, q.off + (q.leap ? q.hop : 0)); P.pos.copy(q.from).lerp(p, smooth(0, 1, q.bl)); P.face = turnTo(P.face, look0 ? P.yaw + Math.PI : surfYaw(q) + Math.PI, Math.min(1, dt * 12)); gait(q, dt, mx, mz, q.leap || q.slip > 0);
}
function slipClimb(q, d, msg) { q.slip = .3; q.grace = 3.2; tire(lerp(13, 6, climbK()) * (1 + d * .4)); sfx('step'); sfx('swish'); toast(msg, 1.8); }
function leapTo(q, mx, mz, k, d) { // spring to the best hold that way
  const cost = lerp(15, 6.5, k) * (1 + d * .6); if (G.stam < cost * .8) { toast('Too tired to leap.', 1.6); return; } const L = lerp(1.35, 3.3, k) * (q.t ? .8 : 1), l = Math.hypot(mx, mz), ux = mx / l, uz = mz / l, per = uPerM(q); let u1 = q.u + ux * L * per, v1 = q.v + uz * L * .9, risk = 0; if (q.c) { let best = null, bs = 1e9; for (const [a, b] of q.c.holds) { const du = a - q.u, dv = b - 1.55 - q.v, m = Math.hypot(du, dv), f = (du * ux + dv * uz) / (m || 1); if (m < .5 || m > L * 1.12 || f < .72) continue; const s = Math.abs(m - L * .92) + (1 - f) * 2; if (s < bs) { bs = s; best = [a, b - 1.55]; } } if (best) { [u1, v1] = best; risk = .03 + .22 * d * (1 - k); } else risk = .25 + .5 * d * (1 - k); u1 = clamp(u1, -uLim(q.c), uLim(q.c)); risk *= 1 + weather.rain; } else v1 = Math.min(v1, surfH(q));
  tire(cost); sfx('swish'); v1 = Math.max(.1, v1); if (q.c) v1 = Math.min(v1, q.c.h - 1.25); q.leap = { t: 0, u0: q.u, v0: q.v, u1, v1, risk }; q.limbs = null; q.down = false; done('leap');
}
function updateLedge(dt, mx, mz, human, look0) { // standing on a shelf of rock, getting your breath back
  const s = P.ledge, { c, g } = s; recover(dt * 1.15); s.l = clamp(s.l + mx * 1.6 * dt, g.l - g.w / 2 + .3, g.l + g.w / 2 - .3); const [x, z] = cliffWorld(c, s.l, faceN(c, g.l, g.v) + .5); P.pos.set(x, c.yb + g.v, z); P.speed = Math.abs(mx) * 1.6; human.speed = P.speed; P.face = turnTo(P.face, look0 ? P.yaw + Math.PI : Math.abs(mx) > .1 ? c.a + Math.sign(mx) * Math.PI / 2 : c.a + Math.PI, Math.min(1, dt * 9)); s.hold = Math.abs(mz) > .4 && !look0 ? s.hold + dt * Math.sign(mz) : 0; if (!s.told) { s.told = 1; done('ledge'); } if (s.hold > .28) offLedge(1); else if (s.hold < -.28) { if (g.v > 2.6) offLedge(-1); else { P.ledge = null; startClimb({ c }, s.l, .4); } } else if (I.jump) { P.ledge = null; P.air = P.leapt = true; P.vy = 4.4; P.fallFrom = P.pos.y; P.vx = Math.sin(c.a) * 2; P.vz = Math.cos(c.a) * 2; }
}
function airGrab(y0, wx, wz) { // catch a branch, a ledge, a trunk or the rock itself while falling past
  const x = P.pos.x, z = P.pos.z, y = P.pos.y; for (const c of featsAt(chunkOf(x), chunkOf(z)).cliffs) { const [l, n] = cliffLocal(c, x, z); if (Math.abs(l) > c.w / 2 - .3 || n > 6 || n < -1) continue; for (const g of c.ledges) { const gy = c.yb + g.v, gn = n - faceN(c, g.l, g.v); if (P.vy < 0 && Math.abs(l - g.l) < g.w / 2 && gn > -.4 && gn < 1.05 && y0 >= gy - .05 && y <= gy) { const drop = P.fallFrom - gy; P.air = P.leapt = false; P.vy = 0; P.ledge = { c, g, l, hold: 0 }; sfx('thud'); if (drop > 4) fallHurt(drop); return true; } }
    const v = y - c.yb; if (P.leapt && v > .3 && v < c.h - .1 && P.vy < 2 && n - faceN(c, l, v) < .85 && wx * Math.sin(c.a) + wz * Math.cos(c.a) < -.1 && G.stam > 5) { const f = Math.max(0, -P.vy - 4); tire(5 + f * 3); startClimb({ c }, clamp(l, -uLim(c), uLim(c)), Math.max(.2, v - .1)); if (v > c.h - 1.4) mantle(standTop(c, l), 'top'); return true; } }
  if (P.leapt && P.vy < 1) { let got = false; nearTrees(x, z, t => { const v = y - t.y, dx = t.x - x, dz = t.z - z; if (!got && t.type === 'great' && v > .3 && v < topOf(t) && Math.hypot(dx, dz) < trunkR(t, v) + .7 && dx * wx + dz * wz > 0 && G.stam > 5) { got = true; tire(5 + Math.max(0, -P.vy - 4) * 3); startClimb({ t }, Math.atan2(x - t.x, z - t.z), v); } }); if (got) return true; } return false;
}
const safeDrop = () => 4.5 + 2.6 * climbK(); // Falls hurt by height. Roam goes easy on you, and never kills.
function fallHurt(drop) { const n = (drop - safeDrop() + .5) * 5.4; if (n <= 0) return; if (G.mode === 'roam') { G.hp = Math.max(Math.min(G.hp, 15), G.hp - n * .35); P.hurt = 1; sfx('hurt'); } else hurt(n); }

// --- hands and feet: each one keeps hold of a spot, then moves to the next as the body leaves it behind
function gait(q, dt, mx, mz, loose) {
  const per = uPerM(q), hw = q.t ? .52 : .3 , ideal = i => i < 2 ? [q.u + (i ? 1 : -1) * hw * (q.t ? 1 : 1) + mx * .16 * per, q.v + (q.t ? 1.5 : 1.62 - clamp((q.off - .36) * 1.5, 0, .34)) + mz * .2 + (i ? .07 : -.07)] : [q.u + (i === 3 ? 1 : -1) * (q.t ? .3 : .19) + mx * .1 * per, q.v + .27 + mz * .12 + (i === 3 ? -.08 : .08)];
  const over = (i, u, v) => { const dv = v - q.v - (i < 2 ? 1.42 : .88), du = (u - q.u) / per - (i % 2 ? 1 : -1) * (i < 2 ? .18 : .085), o = q.t ? .22 : q.off - (i < 2 ? .1 : .16); return Math.hypot(du, dv, o) - (i < 2 ? .56 : .83); }; // how far past arm's or leg's length a spot is
  const find = i => { let [u, v] = ideal(i); for (let n = 0; n < 4 && over(i, u, v) > 0; n++) { u = lerp(u, q.u + (i % 2 ? 1 : -1) * .18 * per, .3); v = lerp(v, q.v + (i < 2 ? 1.42 : .5), .3); } if (q.c) { let b = null, bd = i < 2 ? .52 : .4; for (const h of q.c.holds) { const e = Math.hypot(h[0] - u, h[1] - v); if (e < bd && over(i, h[0], h[1]) < .02) { bd = e; b = h; } } if (b) return { u: b[0], v: b[1], hold: 1 }; } return { u, v: q.c ? Math.min(v, q.c.h + .1) : v, hold: q.t ? 1 : 0 }; };
  if (!q.limbs) q.limbs = [0, 1, 2, 3].map(i => { const f = find(i); return { ...f, t: 1, p: surfAt(q, f.u, f.v, i < 2 ? .07 : .15), a: null }; }); let worst = -1, wd = loose ? .1 : mx || mz ? .3 : .24; const moving = q.limbs.filter(l => l.t < 1).length; q.limbs.forEach((l, i) => { if (l.t < 1) return; const [u, v] = ideal(i), e = Math.hypot((l.u - u) / per, l.v - v) + Math.max(0, over(i, l.u, l.v)) * 3; if (e > wd) { wd = e; worst = i; } }); if (worst >= 0 && moving < (P.speed > 1.6 || wd > .5 ? 2 : 1)) { const l = q.limbs[worst], f = find(worst); if (Math.hypot((f.u - l.u) / per, f.v - l.v) > .05) { l.a = l.p.clone(); Object.assign(l, f, { t: 0 }); if (worst < 2) sfx('step'); } }
  q.limbs.forEach((l, i) => { const to = surfAt(q, l.u, l.v, i < 2 ? .07 : .15); if (l.t < 1) { l.t = Math.min(1, l.t + dt / clamp(.24 - P.speed * .05, .1, .22)); const s = smooth(0, 1, l.t), a = surfYaw(q), o = Math.sin(l.t * Math.PI) * .13; l.p.copy(l.a).lerp(to, s); l.p.x += Math.sin(a) * o; l.p.z += Math.cos(a) * o; } else l.p.lerp(to, Math.min(1, dt * 14)); });
}
const IKv = V(), IKa = V(), IKq = new THREE.Quaternion(), IKt = new THREE.Quaternion();
function reachLimb(h, limb, joint, world, a, b, bend, twist) { // two-bone reach: upper length a, lower length b
  IKv.copy(world); h.body.worldToLocal(IKv).sub(limb.position); const L = clamp(IKv.length(), Math.abs(a - b) + .04, a + b - .012), E = Math.acos(clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1)), t = (Math.PI - E) * bend; joint.rotation.set(t, 0, 0); IKa.set(0, -a - b * Math.cos(t), -b * Math.sin(t)).normalize(); IKv.normalize(); IKq.setFromUnitVectors(IKa, IKv); IKt.setFromAxisAngle(IKv, twist); limb.quaternion.copy(IKt.multiply(IKq));
}
function poseLimbs(h, q) { if (!q.limbs) return; h.root.updateMatrixWorld(true); const [hl, hr, fl, fr] = q.limbs; reachLimb(h, h.aR, h.aR.fore, hr.p, .27, .31, -1, q.t ? 1.1 : .75); reachLimb(h, h.aL, h.aL.fore, hl.p, .27, .31, -1, q.t ? -1.1 : -.75); reachLimb(h, h.lR, h.lR.shin, fr.p, .42, .43, 1, q.t ? .75 : .55); reachLimb(h, h.lL, h.lL.shin, fl.p, .42, .43, 1, q.t ? -.75 : -.55); }
