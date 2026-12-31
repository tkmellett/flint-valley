// The shape of the land, as plain maths. Nothing here draws. It is modelled on the Mohawk Valley:
// the river runs west to east, with flats, then terraces, then high hills. North is +x and east is +z.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = Math.random, rand = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const turnTo = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const fbm = (x, z) => noise(x, z) * .6 + noise(x * 2.1, z * 2.1) * .27 + noise(x * 4.3, z * 4.3) * .13;

const TREE0 = [-300, -300];
// The land runs from -LIMIT to LIMN north, and from -LIMIT to LIMZ east. Mirror Lake opens off the north end of the great river.
const LIMIT = 695, LIMN = 885, LIMZ = 745, CELL = 2.5, CN = 30, CHUNK = CELL * CN, VILLAGE = { x: 62, z: 10, y: 15 };
const riverX = z => Math.sin(z * .018) * 35 + Math.sin(z * .041) * 10, eastZ = x => 612 + Math.sin(x * .011) * 20, riverDist = (x, z) => Math.abs(x - riverX(z)) + Math.max(0, z - eastZ(x)) * 3; // it ends where it meets
const eastDist = (x, z) => Math.abs(z - eastZ(x)); // the wide river at the east end
const LAKE = { x: 778, z: 640, rx: 94, rz: 100, ix: 792, iz: 654, ir: 17 }, lakeQ = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz), lakeIn = (x, z) => Math.min((1 - lakeQ(x, z)) * 96, dist2(x, z, LAKE.ix, LAKE.iz) - LAKE.ir); // metres of water between here and the nearest shore
const waterDist = (x, z) => Math.min(riverDist(x, z), Math.max(0, eastDist(x, z) - 26), Math.max(0, lakeQ(x, z) - 1) * 96);
// The five landmarks. Two are grown out of cliffs that were already here.
const LM = { falls: { x: 0, z: 0, r: 46 }, lake: { x: LAKE.x, z: LAKE.z, r: 105 }, tooth: { x: 0, z: 0, r: 60 }, marsh: { x: -100, z: 300, r: 74 }, tree: { x: TREE0[0], z: TREE0[1], r: 34 } }, FALL = LAY.cliffs[0], TOOTH = LAY.cliffs.find(c => Math.abs(c.x - 552.8) < 1 && Math.abs(c.z + 84.1) < 1);
{ const drop = 13.5; FALL.yb -= drop; FALL.w = 27; const lv = FALL.yb; for (const p of LAY.streams[0]) if (p[0] < 331) p[2] = Math.min(p[2], lv - .05 - (331 - p[0]) * .004); Object.assign(TOOTH, { yb: 91, yt: 141, w: 30, diff: .82, B: 40 }); }
LAY.caves.push({ x: -1200, z: -900, a: .6, name: 'Old Stonehide\u2019s den', den: 1 }); LM.den = LAY.caves[LAY.caves.length - 1]; // reached only from behind the falls
const FORDS = [-62, -262, 205, 415], EFORD = 70, MARSH = { x: -100, z: 300, rx: 48, rz: 78 };
const marshQ = (x, z) => Math.hypot((x - MARSH.x) / MARSH.rx, (z - MARSH.z) / MARSH.rz);
const REGIONS = { north: 'the northern foothills, below Thunder Ridge', east: 'the great river, where Long Reed fish', west: 'the deep western forest, home of Quiet Pines', south: 'the southern hills, home of Copper Hollow', home: 'the home valley' };
const regionOf = (x, z) => z > 480 ? 'east' : z < -330 ? 'west' : x > 235 ? 'north' : x < -235 ? 'south' : 'home';

function natural(x, z) { // the land before cliffs, streams and camps are cut into it
  const d = riverDist(x, z), n = x > riverX(z) ? 1 : -1, east = 1 - .6 * smooth(300, 560, z);
  const F = 44 + 24 * noise(z * .007 + n * 5 + 20, 3.3), T1 = 8 + 5 * noise(z * .005 + n * 9 + 20, 7.7), F2 = F + 70 + 30 * noise(z * .006 + 9, n * 3 + 8), T2 = 9 + 8 * noise(z * .006 + 3, n * 4 + 9);
  let h = 2.6 + smooth(F, F + 26, d) * T1 * east + smooth(F2, F2 + 34, d) * T2 * east + (fbm(x * .015 + 9, z * .015 + 4) * 8 - 1) * smooth(24, 95, d) * lerp(.6, 1, east);
  const hi = smooth(150, 600, d); if (hi > 0) { h += hi * (n > 0 ? 80 : 60) * east * (.25 + 1.02 * (noise(x * .0058 + 20, z * .0058 + 7) * .78 + noise(x * .013 + 3, z * .013 + 40) * .22)); if (n > 0) h += smooth(260, 520, x) * 9 * Math.abs(noise(x * .024 + 5, z * .024) - .5) * 2; }
  h += smooth(650, 790, Math.abs(x)) * 34 + smooth(660, 790, -z) * 26 * smooth(30, 90, d);
  const px = Math.max(0, Math.abs(x - 91) - 45), pz = Math.max(0, Math.abs(z - 8) - 50); h = lerp(h, VILLAGE.y, 1 - smooth(0, 36, Math.hypot(px, pz)));
  const mq = marshQ(x, z); if (mq < 1.35) h = lerp(-.62 + 1.55 * noise(x * .1, z * .1), h, smooth(.72, 1.3, mq));
  h = lerp(3, h, smooth(14, 34, d)); let ford = 0; for (const f of FORDS) ford = Math.max(ford, 1 - smooth(3.5, 10, Math.abs(z - f))); h = lerp(lerp(-2.3, -.55, ford), h, smooth(5, 23, d));
  const ed = eastDist(x, z); if (ed < 110) { h = lerp(h, lerp(2.8, h, smooth(46, 105, ed)), smooth(16, 34, d)); h = lerp(lerp(-2.6, -.55, 1 - smooth(5, 13, Math.abs(x - EFORD))), h, smooth(26, 46, ed)); }
  const lq = lakeQ(x, z); if (lq < 1.7) { h = lerp(-3.4, lerp(Math.min(2.2, h), h, smooth(1.02, 1.7, lq)), smooth(.86, 1.02, lq)); const id = dist2(x, z, LAKE.ix, LAKE.iz); if (id < LAKE.ir + 12) h = Math.max(h, lerp(6.5, -3.4, smooth(2, LAKE.ir + 10, id))); }
  const td = dist2(x, z, ...TREE0); if (td < 44 && LM.tree.y !== undefined) h = lerp(h, LM.tree.y, 1 - smooth(20, 44, td));
  return h;
}
LM.tree.y = natural(...TREE0);

// Caves and raider camps, spread across the valley.
const CAVE_R = 13.6, CAVES = LAY.caves, CAMPS = LAY.camps;
// The four neighbouring peoples each have a village on levelled ground, with a path to the nearest footpath.
const TOWNS = [{ k: 'copper', x: -381, z: -71 }, { k: 'pines', x: -148, z: -457 }, { k: 'reed', x: 41, z: 547 }, { k: 'ridge', x: 596, z: 255 }], TOWNR = 27;
for (const t of TOWNS) { let b = null, bd = 1e9; for (const p of LAY.paths) for (const q of p) { const d = dist2(q[0], q[1], t.x, t.z); if (d < bd) { bd = d; b = q; } } if (b) LAY.paths.push([[t.x, t.z], [lerp(t.x, b[0], .5), lerp(t.z, b[1], .5)], [b[0], b[1]]]); }
const farFrom = (x, z, d) => TOWNS.every(c => dist2(x, z, c.x, c.z) > TOWNR + d) && CAVES.every(c => dist2(x, z, c.x, c.z) > 16 + d) && CAMPS.every(c => dist2(x, z, c.x, c.z) > 17 + d);
const caveLocal = (c, x, z) => [(x - c.x) * c.dx + (z - c.z) * c.dz, (x - c.x) * c.dz - (z - c.z) * c.dx];
const caveS = (c, x, z) => { const [a, b] = caveLocal(c, x, z); return Math.max(8.2 - Math.hypot(a + 1.5, b), 4 - Math.hypot(a + 5.5, b - 5), a > 0 && a < 17 ? 2.5 - Math.abs(b + Math.sin(a * .5) * .5) : -9); };
const caveCeil = s => s <= 0 ? 0 : 5 * Math.sqrt(Math.min(1, s / 4));
const caveTop = (c, x, z) => { const q = dist2(x, z, c.x, c.z) / CAVE_R; return q >= 1 ? 0 : 7.8 * (1 - q ** 4) * (.88 + .24 * noise(x * .35, z * .35)); };
const inCave = (x, z) => CAVES.find(c => dist2(x, z, c.x, c.z) < 11.5 && caveS(c, x, z) > 0);
function cavePush(x, z, m = .45) { for (const c of CAVES) { const d = dist2(x, z, c.x, c.z); if (d >= CAVE_R) continue; const s = caveS(c, x, z); if (s >= m) continue; if (s > -1.4) { const e = .1, gx = caveS(c, x + e, z) - caveS(c, x - e, z), gz = caveS(c, x, z + e) - caveS(c, x, z - e), l = Math.hypot(gx, gz) || 1; x += gx / l * (m - s); z += gz / l * (m - s); } else { x = c.x + (x - c.x) / d * CAVE_R; z = c.z + (z - c.z) / d * CAVE_R; } } return [x, z]; }

// --- cliffs. Each is a rock face w wide and h high. Its outward direction is angle a. l runs along it, n out of it, v up it.
const WING = 4.5, CLIFFS = LAY.cliffs;
const cliffLocal = (c, x, z) => { const s = Math.sin(c.a), k = Math.cos(c.a); return [(x - c.x) * k - (z - c.z) * s, (x - c.x) * s + (z - c.z) * k]; };
const cliffWorld = (c, l, n) => { const s = Math.sin(c.a), k = Math.cos(c.a); return [c.x + l * k + n * s, c.z - l * s + n * k]; };
const cliffTop = (c, l) => { const e = Math.max(0, Math.abs(l) - c.w / 2) / WING; return c.h * (1 - .82 * e * e); };
const faceN = (c, l, v) => .35 + c.lean * clamp(1 - v / c.h, 0, 1.2) + .62 * noise(l * .3 + c.seed, v * .33 + c.seed) + .75 * noise(l * .1 + c.seed + 40, v * .09 + 5);
function cliffPrep(c) { // work out the parts of a face from its few numbers
  if (c.S) return c; c.h = c.yt - c.yb; c.lean = lerp(1.7, .15, c.diff); c.S = Math.max(14, c.h * 1.9); c.D = 13 + c.h * .35; c.R = Math.max(c.w / 2 + c.S, c.D + c.B) + 6; const r = rng(Math.round(c.seed * 97) + 7); c.ledges = []; c.holds = [];
  const L = c.w / 2 - 1.2, routes = c.w > 15 ? 3 : 2; const starts = [...Array(routes)].map((_, i) => lerp(-L, L, (i + .5) / routes) + (r() - .5) * 1.6), dv = lerp(.85, 1.35, c.diff), dl = lerp(.7, 1.7, c.diff);
  if (c.h > 9.5) { const n = Math.max(1, Math.round(c.h / 7.6) - 1); for (let i = 1; i <= n; i++) c.ledges.push({ v: c.h * i / (n + 1), l: clamp(starts[(i + (r() * 2 | 0)) % routes], -L + 1.6, L - 1.6), w: 3.4 }); }
  for (const s of starts) { let l = s, v = 1.1; while (v < c.h - .35) { c.holds.push([l, v]); if (r() < .75) c.holds.push([clamp(l + (r() < .5 ? -1 : 1) * (.45 + r() * .4), -L, L), v + (r() - .5) * .5]); const near = c.ledges.find(q => q.v > v && q.v - v < 4.5); l = clamp(l + (r() - .5) * 2 * dl + (near ? (near.l - l) * .3 : 0), -L, L); v += dv * (.75 + r() * .5); } c.holds.push([l, c.h - .35]); }
  for (let i = 0; i < c.w * c.h * .07 * (1.25 - c.diff); i++) c.holds.push([lerp(-L, L, r()), lerp(1, c.h - .4, r())]);
  return c;
}
// The step of the ground behind a face. It stays out of sight behind the rock, and eases into a walkable slope at each side.
function cliffStamp(c, x, z, h) {
  const [l, n] = cliffLocal(c, x, z); if (Math.abs(l) > c.w / 2 + c.S || n > 30 || n < -(c.D + c.B)) return h; const e = Math.max(0, Math.abs(l) - c.w / 2), lat = 1 - smooth(0, c.S, e), M = lat * smooth(-(c.D + c.B), -c.D, n) * (1 - smooth(9, 30, n)); if (M <= 0) return h;
  return lerp(h, lerp(c.yt, c.yb, smooth(-5 - e * .35, -2.6 + e * 1.9, n)), M);
}
// Height of the rock itself at a spot, or null where there is none.
function cliffGround(c, x, z, H) { const [l, n] = cliffLocal(c, x, z); if (n < -6.5 || n > 4 || Math.abs(l) > c.w / 2 + WING) return null; const fb = faceN(c, l, 0), top = c.yb + cliffTop(c, l); if (n >= fb) return null; const ft = faceN(c, l, c.h); if (n > ft) return Math.max(H, lerp(top, c.yb, (n - ft) / (fb - ft + .001))); const [bx, bz] = cliffWorld(c, l, -6.6); return Math.max(H, lerp(top, gridAt(bx, bz), smooth(ft, -6.5, n))); }

// --- streams: a line of [x, z, water level], falling from the hills to the river
const STREAMS = LAY.streams, STW = 2.3;
function segNear(ax, az, bx, bz, x, z) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return [Math.hypot(x - ax - dx * t, z - az - dz * t), t]; }
const feats = new Map(), chunkOf = v => Math.floor(v / CHUNK), ckey = (i, j) => (i + 50) * 100 + j + 50;
function featsAt(i, j) { // what cuts into, or runs through, one section of the map
  const k = ckey(i, j); let f = feats.get(k); if (f) return f; const x0 = i * CHUNK, z0 = j * CHUNK, cx = x0 + CHUNK / 2, cz = z0 + CHUNK / 2, far = 56; f = { cliffs: CLIFFS.filter(c => dist2(cliffPrep(c).x, c.z, cx, cz) < c.R + far), st: [], paths: [], caves: CAVES.filter(c => dist2(c.x, c.z, cx, cz) < 34 + far), camps: CAMPS.filter(c => dist2(c.x, c.z, cx, cz) < 38 + far), towns: TOWNS.filter(c => dist2(c.x, c.z, cx, cz) < 50 + far) };
  for (const s of STREAMS) for (let q = 1; q < s.length; q++) if (segNear(s[q - 1][0], s[q - 1][1], s[q][0], s[q][1], cx, cz)[0] < 30 + far) f.st.push([s[q - 1], s[q]]);
  for (const p of LAY.paths) for (let q = 1; q < p.length; q++) if (segNear(p[q - 1][0], p[q - 1][1], p[q][0], p[q][1], cx, cz)[0] < 14 + far) f.paths.push([p[q - 1], p[q]]);
  feats.set(k, f); return f;
}
const streamAt = (x, z, f = featsAt(chunkOf(x), chunkOf(z))) => { let bd = 99, lv = 0; for (const [a, b] of f.st) { const [d, t] = segNear(a[0], a[1], b[0], b[1], x, z); if (d < bd) { bd = d; lv = lerp(a[2], b[2], t); } } if (bd < 40) { const c = CLIFFS[0], [l, n] = cliffLocal(c, x, z); if (Math.abs(l) < 30 && n > -26 && n < 26) lv = n > .6 ? Math.min(lv, c.yb) : Math.max(lv, c.yt); } return [bd, lv]; };
const pathDist = (x, z) => { let bd = 99; for (const [a, b] of featsAt(chunkOf(x), chunkOf(z)).paths) bd = Math.min(bd, segNear(a[0], a[1], b[0], b[1], x, z)[0]); return bd; };
// Animal trails: one along each bank and one across the valley, as well as the footpaths people use.
const trailDist = (x, z) => Math.min(Math.abs(x - riverX(z) - 25 - Math.sin(z * .05) * 6), Math.abs(x - riverX(z) + 27 + Math.sin(z * .06) * 6), Math.abs(x) < 330 ? Math.abs(z + 62 - 26 * Math.sin(x * .025)) : 99, pathDist(x, z));
for (const c of [...CAVES, ...CAMPS, ...TOWNS]) c.y = natural(c.x, c.z);
for (const c of CAVES) { const a = c.a ?? Math.atan2(riverX(c.z) - c.x, 24); c.dx = Math.sin(a); c.dz = Math.cos(a); }
function rawHeight(x, z, f = featsAt(chunkOf(x), chunkOf(z))) {
  let h = natural(x, z); for (const c of f.caves) h = lerp(h, c.y, 1 - smooth(17, 34, dist2(x, z, c.x, c.z))); for (const c of f.camps) h = lerp(h, c.y, 1 - smooth(19, 38, dist2(x, z, c.x, c.z))); for (const c of f.towns) h = lerp(h, c.y, 1 - smooth(27, 47, dist2(x, z, c.x, c.z))); for (const c of f.cliffs) h = cliffStamp(c, x, z, h);
  if (f.st.length) { const [d, lv] = streamAt(x, z, f); if (d < 30) { const out = clamp(5 + (h - lv) * 1.7, 7, 28); const rv = smooth(16, 27, riverDist(x, z)), h0 = h; h = Math.max(h, lerp(lv + .4, h, smooth(7, 20, d))); h = lerp(lv - .5, h, smooth(1.9, out, d)); h = lerp(Math.min(h0, h), h, rv); } }
  { const [a, n] = cliffLocal(FALL, x, z), d = Math.hypot(a / 13, (n - 13) / 12); if (d < 1.5 && n > 1.5) h = lerp(Math.min(h, FALL.yb - .62 - .5 * (1 - smooth(.2, .75, d))), h, smooth(.86, 1.5, d)); } // the pool under the falls
  return h;
}
[LM.falls.x, LM.falls.z] = cliffWorld(FALL, 0, 14); [LM.tooth.x, LM.tooth.z] = cliffWorld(TOOTH, 0, 4); const lmZone = (x, z) => dist2(x, z, LM.falls.x, LM.falls.z) < 17 || dist2(x, z, LM.tree.x, LM.tree.z) < 17 || dist2(x, z, LM.tooth.x - 24, LM.tooth.z) < 30;

// --- heights are worked out one section at a time, the first time anything needs them
const HM = new Map(); let HC = null, HK = -1;
function heights(i, j) { const k = ckey(i, j); if (k === HK) return HC; let a = HM.get(k); if (!a) { a = new Float32Array((CN + 1) ** 2); const f = featsAt(i, j), x0 = i * CHUNK, z0 = j * CHUNK; for (let q = 0; q <= CN; q++) for (let p = 0; p <= CN; p++) a[q * (CN + 1) + p] = rawHeight(x0 + p * CELL, z0 + q * CELL, f); HM.set(k, a); } HK = k; return HC = a; }
function gridAt(x, z) { // the same triangles as the mesh, so feet sit on the ground you see
  const ci = Math.floor(x / CHUNK), cj = Math.floor(z / CHUNK), a = heights(ci, cj), gx = (x - ci * CHUNK) / CELL, gz = (z - cj * CHUNK) / CELL, i = Math.min(CN - 1, gx | 0), j = Math.min(CN - 1, gz | 0), u = gx - i, v = gz - j, W = CN + 1, p = a[j * W + i], q = a[j * W + i + 1], r = a[(j + 1) * W + i], s = a[(j + 1) * W + i + 1];
  return u + v < 1 ? p + (q - p) * u + (r - p) * v : s + (r - s) * (1 - u) + (q - s) * (1 - v);
}
function ground(x, z) { const h = gridAt(x, z), f = featsAt(Math.floor(x / CHUNK), Math.floor(z / CHUNK)); for (const c of f.cliffs) { const g = cliffGround(c, x, z, h); if (g !== null) return g; } return h; }
const slope = (x, z) => Math.hypot(ground(x + 1, z) - ground(x - 1, z), ground(x, z + 1) - ground(x, z - 1)) / 2;
const nearCliff = (x, z, m = 0) => featsAt(chunkOf(x), chunkOf(z)).cliffs.find(c => { const [l, n] = cliffLocal(c, x, z); return Math.abs(l) < c.w / 2 + WING + m && n > -7 - m && n < 3.2 + m; });
const wet = (x, z) => { const [d, lv] = streamAt(x, z); return d < STW ? lv : marshQ(x, z) < 1.2 ? .1 : 0; }; // water level at a spot
// Is this point inside the ground or a cliff? Used to keep the camera out of the rock.
function inRock(x, y, z, m = .24) { if (y < gridAt(x, z) + m) return true; for (const c of featsAt(Math.floor(x / CHUNK), Math.floor(z / CHUNK)).cliffs) { const [l, n] = cliffLocal(c, x, z); if (n < -6.6 || n > 4.5 || Math.abs(l) > c.w / 2 + WING) continue; const v = y - c.yb; if (v > c.h + m) continue; if (n > -.5 && c.ledges.some(g => Math.abs(l - g.l) < g.w / 2 + m && v > g.v - .8 && v < g.v + m && n < faceN(c, g.l, g.v) + .95 + m)) return true; if (n < 0 ? y < cliffGround(c, x, z, -99) + m : v < cliffTop(c, l) + m && n < faceN(c, l, Math.max(0, v)) + m) return true; } return false; }
