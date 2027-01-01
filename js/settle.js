// Where you live: any ground that will hold a house, on your own or on somebody's land. And the rules for what can stand where.
const homeAt = () => G?.home ? { x: G.home[0], z: G.home[1] } : { x: VILLAGE.x, z: VILLAGE.z };
const isWall = k => k === 'wall' || k === 'gate', footOf = k => { const B = BUILD[k]; return B.box && B.r > .9 ? B.box : isWall(k) ? [2, .3] : [B.r * .78, B.r * .78]; };
// do two standing rectangles overlap?
function clash(a, b, gap) {
  const A = footOf(a.k), B = footOf(b.k), dx = b.x - a.x, dz = b.z - a.z, ax = q => [[Math.cos(q), -Math.sin(q)], [Math.sin(q), Math.cos(q)]], X = ax(a.rot), Y = ax(b.rot);
  for (const u of [...X, ...Y]) { const d = Math.abs(dx * u[0] + dz * u[1]), e = (F, M) => F[0] * Math.abs(M[0][0] * u[0] + M[0][1] * u[1]) + F[1] * Math.abs(M[1][0] * u[0] + M[1][1] * u[1]); if (d > e(A, X) + e(B, Y) + gap) return false; } return true;
}
// Why something cannot stand here, in a few words. Nothing means it can.
function whyNot(k, x, z, rot, others, skip) {
  const D = BUILD[k], r = D.r, y = ground(x, z); if (!inBounds(x, z)) return 'Too far out'; if (y < .7) return 'Too close to the water'; if (D.boat && !nearWater(x, z, 15)) return 'Build canoes right at the riverbank'; if (D.near === 'river' && waterDist(x, z) > 34) return 'Build this near the river';
  if (D.one && others.some(b => b.k === k && b !== skip)) return 'There can only be one'; for (const t of TOWNS) if (dist2(x, z, t.x, t.z) < TOWNR + 6) return 'This is ' + TRIBES[t.k].name + '\u2019s own village'; if (lmNo(x, z, r) || !farFrom(x, z, 2) || streamAt(x, z)[0] < r * .8 + 2) return 'Nothing can stand here'; if (marshQ(x, z) < 1.05) return 'The ground is too wet'; if (nearCliff(x, z, r * .7 + 1)) return 'Too close to the cliff';
  const [lo, hi] = footY(x, z, r * .75); if (hi - lo > (D.flat ? r > 3 ? 2.6 : 1.8 : isWall(k) ? 3 : r > 5 ? 4.2 : 2.8)) return 'Too steep'; let bad = ''; treesIn(x, z, 2, t => { if (t.type === 'great' && dist2(x, z, t.x, t.z) < r * .85 + t.r) bad = 'A giant tree is in the way'; }); if (bad) return bad;
  const me = { k, x, z, rot }; for (const b of others) { if (b === skip || b.moving) continue; if (isWall(k) && isWall(b.k) ? dist2(x, z, b.x, b.z) < 1.9 : dist2(x, z, b.x, b.z) < r + BUILD[b.k].r + 2 && clash(me, b, isWall(k) || isWall(b.k) ? .15 : .7)) return 'Too close to another building'; } return '';
}
const treesUnder = (k, x, z) => { const L = [], r = BUILD[k].r; treesIn(x, z, 2, t => { if (t.type !== 'great' && dist2(x, z, t.x, t.z) < r * .85 + t.r) L.push(t); }); return L; };
function clearTrees(L) { for (const t of L) { setTree(t, false, 1e9); if (NET.on) netDo('c', t.i, 1e9); } }
// On a slope a building stands on a bank of packed earth, so the floor is level.
function footing(b, lo, hi) { if (b.pad) { b.g.remove(b.pad); b.pad.geometry.dispose(); b.pad = null; } if (b.B.flat || isWall(b.k) || b.k === 'fire' || b.B.boat || hi - lo < 1.15) return lerp(lo, hi, .3); const y = lerp(lo, hi, .78), f = footOf(b.k), h = y - lo + .9, m = new THREE.Mesh(bake([part(box(f[0] * 2 + 1, h, f[1] * 2 + 1.2), '#6f5a3e', [0, -h / 2 + .03, 0]), part(box(f[0] * 2 + .7, .1, f[1] * 2 + .9), '#8a7350', [0, .02, 0]), ...[...Array(9)].map((_, i) => part(ball(.3, 0), i % 2 ? '#77737f' : '#5e5a63', [(i % 2 ? 1 : -1) * (f[0] + .5), -.35 - (i % 3) * .3, (i / 8 - .5) * f[1] * 2], [i, i, 0]))]), GMAT); m.castShadow = m.receiveShadow = true; b.pad = m; b.g.add(m); return y; }

// --- is this a place to live?
function homeBad(x, z) {
  if (!inBounds(x, z) || Math.abs(x) > 860) return 'That is beyond the edge of the valley.'; if (ground(x, z) < .8 || riverDist(x, z) < 15) return 'That is in the water. Try a little further back.'; const t = TOWNS.find(t => dist2(x, z, t.x, t.z) < TOWNR + 30); if (t) return `That is ${TRIBES[t.k].name}\u2019s own village. Leave them a little room.`; if (CAMPS.some(c => dist2(x, z, c.x, c.z) < 45)) return 'Outlaws are camped there.'; if (CAVES.some(c => dist2(x, z, c.x, c.z) < 30) || lmNo(x, z, 14)) return 'Something else is there already.'; if (marshQ(x, z) < 1.15) return 'That is marsh. Nothing would stand up.';
  const [lo, hi] = footY(x, z, 9); return nearCliff(x, z, 8) || hi - lo > 6.5 ? 'That is too steep to build on.' : '';
}
// the good ground nearest to where you put your finger
function homeSpot(x, z) { let w = homeBad(x, z); if (!w) return { x, z }; for (let r = 5; r < 62; r += 6) for (let a = 0; a < 6.28; a += 5 / r) { const u = x + Math.sin(a) * r, v = z + Math.cos(a) * r; if (!homeBad(u, v)) return { x: u, z: v }; } return { x, z, bad: w }; }
const REGWORD = { home: 'The middle of the valley', north: 'The northern foothills', south: 'The southern hills', west: 'The western forest', east: 'The great river' };
function homeWords(x, z) { // what it would be like to live there
  const near = { wood: 0, stone: 0, fibre: 0, berries: 0 }, R0 = Math.ceil(95 / CHUNK); let trees = 0; for (let i = -R0; i <= R0; i++) for (let j = -R0; j <= R0; j++) { const c = chunkAt(chunkOf(x) + i, chunkOf(z) + j); chunkData(c); for (const o of c.nodes) if (near[o.type] !== undefined && dist2(x, z, o.x, o.z) < 95) near[o.type]++; for (const t of c.trees) if (dist2(x, z, t.x, t.z) < 60) trees++; }
  const w = Math.round(waterDist(x, z)), good = [], poor = []; (near.wood > 9 ? good : near.wood < 5 ? poor : []).push('fallen wood'); (near.stone > 5 ? good : near.stone < 3 ? poor : []).push('flint'); (near.fibre > 5 ? good : near.fibre < 2 ? poor : []).push('hemp'); (near.berries > 5 ? good : []).push('berries'); (trees > 45 ? good : trees < 12 ? poor : []).push('trees');
  return `${w < 60 ? 'Close to water' : w < 200 ? 'A walk from water' : 'Far from water'}${ground(x, z) > 30 ? ', and high' : ''}.${good.length ? ' Plenty of ' + listAnd(good) + '.' : ''}${poor.length ? ' Little ' + listAnd(poor) + ' nearby.' : ''}`;
}
const listAnd = L => L.length < 2 ? L[0] || '' : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
const claimWords = k => `This is ${TRIBES[k].name} land, and nobody asked you to live here. They start angrier with you, and it grows each day until they are friends or give you leave.`;

// --- picking it, on the full map, before the first morning or when you move
function pickHome(fresh) { G = upgradeSave(fresh); MV.pick = { fresh }; openPicker(); }
function movingHome() { closePanel(); MV.pick = { move: 1 }; openPicker(); }
function openPicker() { MV.sel = null; MV.find = null; MV.list = ''; $('creator').hidden = $('cviews').hidden = true; $('mapv').hidden = false; panelTab = 'Map'; if (MV.pick.move) { panelOpen = true; $('panel').hidden = true; dropKeys(); } paintBase(); const h = homeB(); MV.s = innerWidth / MPW; if (MV.pick.move) mapTo(h.x, h.z, .9); else { MV.s *= .72; mapTo(VILLAGE.x - 20, VILLAGE.z); } mapBar(); drawMap(); }
function pickBack() { const q = MV.pick; MV.pick = null; $('mapv').hidden = true; if (q.move) { closePanel(); return; } G = null; scr = 'create'; showScreen(); }
function homePicked(x, z) {
  const q = MV.pick; if (!q) return; const s = homeSpot(x, z); if (s.bad) return; MV.pick = null; $('mapv').hidden = true; panelOpen = false; if (q.move) { moveVillage(s.x, s.z); return; }
  const g = q.fresh; G = null; g.home = [Math.round(s.x), Math.round(s.z)]; g.pos = wakeNear(...g.home); startGame(g); const k = landOf(...g.home); if (k && !(x === VILLAGE.x && z === VILLAGE.z)) { bond('t:' + k).v = Math.max(G.mode === 'survival' ? 22 : 26, trustOf('t:' + k) - 10); G.bonds['t:' + k].log.unshift({ d: G.day, n: -10, w: 'you settled on their land without asking' }); } saveNow(true); grab();
}
function wakeNear(x, z) { if (dist2(x, z, VILLAGE.x, VILLAGE.z) < 4) return wakeAt(); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) chunkData(chunkAt(chunkOf(x) + i, chunkOf(z) + j)); for (let r = 0; r < 40; r += 1.5) for (let a = 0; a < 6.28; a += r ? 1.6 / r : 9) { const u = x + Math.sin(a) * r, v = z + Math.cos(a) * r; let ok = ground(u, v) > .6 && slope(u, v) < .8 && farFrom(u, v, 2) && !lmNo(u, v) && !nearCliff(u, v, 2) && marshQ(u, v) > 1.05; if (ok) treesIn(u, v, 1, t => { if (dist2(u, v, t.x, t.z) < t.r + 1.3) ok = false; }); if (ok) return [u, v]; } return [x, z]; }
// Everyone packs up and goes: each building keeps its place in the village, or the nearest place that will hold it.
function moveVillage(X, Z) {
  const c = homeB(), L = [...buildings].sort((a, b) => isWall(a.k) - isWall(b.k) || b.B.r - a.B.r), done1 = [], lost = []; for (const b of L) b.moving = true; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) chunkData(chunkAt(chunkOf(X) + i, chunkOf(Z) + j));
  for (const b of L) { const x0 = X + b.x - c.x, z0 = Z + b.z - c.z, far = b.B.near || b.B.boat ? 190 : 80; let p = null; for (let r = 0; r < far && !p; r += r < 20 ? 1.5 : 4) for (let a = 0; a < 6.28 && !p; a += r ? Math.max(.12, 2 / r) : 9) { const x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r; if (!whyNot(b.k, x, z, b.rot, done1)) p = [x, z]; } if (!p) { lost.push(b); continue; } b.x = p[0]; b.z = p[1]; b.moving = false; done1.push(b); clearTrees(treesUnder(b.k, b.x, b.z)); setBuilding(b); }
  for (const b of lost) { b.moving = false; give(Object.fromEntries(Object.entries(costOf(b.B.cost)).filter(q => ITEMS.includes(q[0]))), true); dropBuilding(b); } const home = homeB(); for (const v of villagers) { const a = R() * 6.28; [v.x, v.z] = pushOut(home.x + Math.sin(a) * 8, home.z + Math.cos(a) * 8, .5); }
  G.home = [Math.round(X), Math.round(Z)]; if (P.ride) dismount(); const [x, z] = pushOut(...wakeNear(home.x + 7, home.z + 7), .6); P.climb = P.branch = P.ledge = null; P.pos.set(x, ground(x, z), z); loadAround(x, z); for (const b of beasts) if (mine(b)) { const a = R() * 6.28; [b.x, b.z] = pushOut(x + Math.sin(a) * 5, z + Math.cos(a) * 5, .6); } G.time = Math.min(.7, G.time + .25); G.mood -= 3; fade(); sfx('spirit'); P.region = regionOf(x, z); G.buildings = snapshot().buildings; const k = landOf(X, Z); toast(`The whole village has moved, and everyone carried something.${lost.length ? ` ${listAnd(lost.map(b => b.B.name.toLowerCase()))} would not fit, so you have the materials back.` : ''}`, 8, 'up'); if (k) claimLand(k); saveNow(true);
}
function dropBuilding(b) { scene.remove(b.g); const i = buildings.indexOf(b); if (i >= 0) buildings.splice(i, 1); G.buildings = G.buildings.filter(o => o.x !== b.x || o.z !== b.z); vilT = 0; }

// --- living on someone's land
const onLandOf = k => buildings.filter(b => !b.B.boat && landOf(b.x, b.z) === k).length, hasLeave = k => !!G.tr[k].leave || trustOf('t:' + k) >= 60;
function claimLand(k) { if (!k || hasLeave(k) || G.tr[k].claim) return; G.tr[k].claim = G.day; if (!metT(k)) meet(k); tribeTrust(k, -8, 'you are building on their land', { harm: .5 }); toast(`You are building on ${TRIBES[k].name} land. They will not like it. You can carry on, or go to their village and ask leave to live here.`, 8, 'down'); note(`You began building on ${TRIBES[k].name} land.`); }
function claimDawn() { for (const k of TK) { const n = onLandOf(k); if (!n) { G.tr[k].claim = 0; continue; } if (hasLeave(k)) continue; claimLand(k); if (tb(k).war) continue; tribeTrust(k, -(2 + Math.min(4, n * .25)), 'you are living on their land', { flat: 1, harm: .2 }); } }
const leaveCost = k => ({ [TRIBES[k].like]: 8, dried: 6 });
function leaveCard(body, k) { const n = onLandOf(k); if (!n || hasLeave(k)) return; const c = leaveCost(k), ok = trustOf('t:' + k) >= 25 || G.mode !== 'survival'; body.append(el('h2', { textContent: 'Your home is on their land' }), el('div', { className: 'make' }, el('button', { disabled: !ok || !hasT(c), onclick: () => { spendT(c); G.tr[k].leave = G.day; tribeTrust(k, 8, 'you asked leave to live on their land', { flat: 1 }); note(`${TRIBES[k].name} gave you leave to live on their land.`); toast(`${TRIBES[k].name} give you leave to stay. Your home will not anger them any more.`, 6, 'up'); sfx('spirit'); saveSoon(); drawPanel(); } }, el('b', { textContent: 'Ask leave to live here' }), el('span', { textContent: ok ? 'They stop losing trust in you over it, for good.' : 'They are too angry to listen. Bring trust up to 25 first.' }), costTiles(c)))); }
