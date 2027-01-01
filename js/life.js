// Living things and what people make: animals, fish, arrows, traps, buildings, villagers, spirit guides.
let G = null; // the saved game
const P = { pos: V(VILLAGE.x, 9, VILLAGE.z + 7), vy: 0, yaw: 0, pitch: .12, face: 0, speed: 0, crouch: false, climb: null, air: false, swim: false, draw: 0, act: 0, atk: null, combo: 0, h: null, power: 0, cool: 0, hurt: 0, fallFrom: 0, branch: null, tree: null, high: 0, zm: 0, seen: 0, cave: null, vx: 0, vz: 0 };
const NAMES = { wood: 'Wood', bark: 'Bark', stone: 'Flint', fibre: 'Hemp fibre', hide: 'Hides', feather: 'Feathers', arrows: 'Flint arrows', broad: 'Broadheads', fire: 'Fire arrows', berries: 'Berries', meat: 'Meat', fish: 'Fish', corn: 'Corn', dried: 'Dried food', beans: 'Beans', squash: 'Squash', herb: 'Healing herbs', quartz: 'Quartz' };
const give = (o, quiet) => { const t = []; for (const k in o) if (o[k]) { G.inv[k] = (G.inv[k] || 0) + o[k]; t.push('+' + o[k] + ' ' + NAMES[k].toLowerCase().replace(/(hide|feather|arrow|broadhead)s$/, o[k] === 1 ? '$1' : '$1s')); } if (!quiet && t.length) toast(t.join(', ')); firstFind(o); };
const costOf = c => { const o = {}, k = (G.char.skill === 'Builder' ? .75 : 1) * Math.max(.55, 1 - .05 * at('int')) * (1 - .07 * sk('thrifty')); for (const q in c) o[q] = Math.max(1, Math.round(c[q] * k)); return o; };
const canPay = c => Object.entries(costOf(c)).every(([k, n]) => (G.inv[k] || 0) >= n);
const pay = c => { const o = costOf(c); for (const k in o) G.inv[k] -= o[k]; };
const done = k => { if (!G.done[k]) { G.done[k] = 1; goalChanged(); } };
const spiritOn = k => G.spirit === k && P.power > 0;

// --- animals
const animals = [];
const inBounds = (x, z) => x > -LIMIT + 6 && x < LIMN - 6 && z > -LIMIT + 6 && z < LIMZ - 6;
function addAnimal(kind, x, z) { const m = makeAnimal(kind), a = { kind, A: ANIMALS[kind], m, x, z, y: ground(x, z), face: R() * 6.28, hp: ANIMALS[kind].hp, st: 'graze', t: rand(1, 5), tx: x, tz: z, aw: 0, sp: 0, bite: 0, dead: 0, gone: 0, kx: 0, kz: 0, step: 0, burn: 0 }; m.root.position.set(x, a.y, z); scene.add(m.root); animals.push(a); return a; }
const removeAnimal = a => { scene.remove(a.m.root); animals.splice(animals.indexOf(a), 1); };
let spawnT = 0;
function spawnAnimals(first) {
  for (const kind in ANIMALS) {
    if (!seaHere(kind)) continue; const A = ANIMALS[kind], reg = regionOf(P.pos.x, P.pos.z), wetland = marshQ(P.pos.x, P.pos.z) < 2.4; // each part of the valley has its own game
    if (R() < ({ north: { cougar: .5, moose: .05, rabbit: .5 }, west: { cougar: .35, moose: .55 }, south: { cougar: .7, moose: .8, bear: .4 }, east: { cougar: .9, moose: .7, wolf: .5, bear: .6 }, home: { cougar: .75, moose: .75, bear: .3 } }[reg][kind] || 0)) continue; const cap = A.max + ({ north: { deer: 3, moose: 1, bear: 1 }, west: { wolf: 3 }, south: { deer: 3, turkey: 3 }, east: { turkey: 2, deer: 3 } }[reg]?.[kind] || 0) + (wetland && /beaver|turkey/.test(kind) ? 3 : 0) + seaCap(kind); if (!A.max || animals.filter(a => a.kind === kind && !a.dead && dist2(a.x, a.z, P.pos.x, P.pos.z) < 140).length > cap * (1 - scarce(kind, reg)) - A.group) continue;
    for (let k = 0; k < 14; k++) {
      const an = R() * 6.28, d = first ? rand(28, 90) : rand(60, 100); let x = P.pos.x + Math.sin(an) * d, z = P.pos.z + Math.cos(an) * d; if (A.river) { if (wetland) { x = MARSH.x + rand(-40, 40); z = MARSH.z + rand(-65, 65); } else x = riverX(z) + pick([-1, 1]) * rand(13, 16); }
      if (!inBounds(x, z) || ground(x, z) < (A.river ? .02 : 1.2) || nearCliff(x, z, 3) || streamAt(x, z)[0] < 4 || !farFrom(x, z, 3) || slope(x, z) > .9 || dist2(x, z, homeB().x, homeB().z) < (A.hunter ? 70 : 38) || dist2(x, z, P.pos.x, P.pos.z) < (A.hunter ? 45 : 22) || !seaPlace(kind, x, z)) continue;
      for (let i = 0; i < seaGroup(kind, A.group); i++) { const a = addAnimal(kind, x + rand(-3, 3), z + rand(-3, 3)); if (i || A.group < 2) maybeYoung(a); } break;
    }
  }
}
// How far off you can be noticed. Animals mostly smell and hear, people mostly look ahead.
function stealth() { if (NET.as) return num(NET.as.s[14], 1, .05, 4); let n = P.crouch ? .42 : P.speed > 7.8 && !P.ride ? 2.2 : P.speed > 4.6 ? 1.75 : P.speed > .4 ? 1 : .62; if (P.tree && P.high > 3.5) n *= hideK(); if (G.char.skill === 'Scout') n *= .82; n *= 1 - Math.min(60, gearSum('quiet') + 7 * wornMagic('owl')) / 100; n *= clamp(2 - (curW().qui || 1), .75, 1.2) ** .5; n *= (1 - .14 * sk('light')) * stealthK() * (1 - .03 * at('per')) * (1 - weather.rain * .35) * (1 - weather.mist * .4); if (spiritOn('deer')) n *= .2; if (P.bush) n *= winterly() ? .75 : .4; if (P.boat) n *= P.boat.k === 'bark' ? .45 : .9; if (P.ride) n *= 1.25; return n; }
function noticeRange(a) {
  const dx = a.x - P.pos.x, dz = a.z - P.pos.z, d = Math.hypot(dx, dz) || 1, ahead = (-dx * Math.sin(a.face) - dz * Math.cos(a.face)) / d; let n = stealth();
  if (a.kind === 'raider') return 25 * n * (ahead > .35 ? 1.25 : ahead > -.2 ? .7 : .3) * (1 - night * .4);
  n *= 1 + (.25 + .5 * wind.s) * (1 - weather.rain * .6) * (dx * Math.sin(wind.a) + dz * Math.cos(wind.a)) / d; if (ahead < -.2) n *= .8; return a.A.sense * n;
}
const nearFire = (x, z, r) => allBuildings().some(b => b.k === 'fire' && b.prog >= 1 && dist2(x, z, b.x, b.z) < r);
function steer(a, tx, tz, speed, dt) {
  let want = Math.atan2(tx - a.x, tz - a.z); a.face = turnTo(a.face, want, Math.min(1, dt * (speed > 4 ? 5 : 2.6))); a.sp += (speed - a.sp) * Math.min(1, dt * 4);
  if (a.hp < a.A.hp && a.st === 'flee') a.sp = Math.min(a.sp, a.A.run * (.42 + .55 * a.hp / a.A.hp));
  if (a.slow > 0) a.sp *= 1 - Math.min(.5, a.slowK * dt * 6);
  let x = a.x + Math.sin(a.face) * a.sp * dt, z = a.z + Math.cos(a.face) * a.sp * dt; nearTrees(x, z, t => { const d = dist2(x, z, t.x, t.z), m = t.r + a.A.r * .5; if (d < m) { x = t.x + (x - t.x) / d * m; z = t.z + (z - t.z) / d * m; } });
  if (!inBounds(x, z) || ground(x, z) < (a.A.river ? -.9 : -.5) || Math.abs(ground(x, z) - ground(a.x, a.z)) > 1.5 * dist2(x, z, a.x, a.z) + .06) { a.tx = a.x - Math.sin(a.face) * 14 + rand(-8, 8); a.tz = a.z - Math.cos(a.face) * 14 + rand(-8, 8); a.face += dt * 6; return; }
  [x, z] = pushOut(x, z, a.A.r * .5); a.x = x; a.z = z;
}
const newGoal = a => { for (let i = 0; i < 6; i++) { const an = R() * 6.28, d = rand(5, 17); a.tx = a.x + Math.sin(an) * d; a.tz = a.z + Math.cos(an) * d; if (a.A.river) { if (riverDist(a.tx, a.tz) < 17 || marshQ(a.tx, a.tz) < 1) break; } else if (trailDist(a.tx, a.tz) < 4 || i > 3) break; } };
function scare(x, z, r) { for (const a of animals) if (!a.dead && !a.A.hunter && dist2(x, z, a.x, a.z) < r) a.aw = Math.max(a.aw, 2); }
function restDead(a) { const t = Math.min(1, a.dead * 3), g = a.m.root, geo = a.m.body.geometry; geo.boundingBox || geo.computeBoundingBox(); const s = g.scale.x, half = a.flank ??= Math.min(geo.boundingBox.max.x, a.kind === 'moose' ? .42 : 9) * s, y0 = Math.max(ground(a.x, a.z), a.A.river ? -.12 : -.5); a.y = y0; g.rotation.order = 'YXZ'; g.position.set(a.x, y0 + half * .92 * t, a.z); if (!a.lm || a.lm !== 'queen') { const S = Math.sin(a.face), C = Math.cos(a.face), L = Math.max(.5, a.A.r), f = ground(a.x + S * L, a.z + C * L), q = ground(a.x - S * L, a.z - C * L); g.rotation.x = Math.abs(f - q) < L * 2 ? Math.atan2(q - f, L * 2) * t : 0; } g.rotation.z = 1.5 * t; a.m.legs.forEach((l, i) => { l.rotation.x = lerp(l.rotation.x, i < 2 ? -.35 : .35, .12); }); a.m.body.rotation.x = 0; }
function updateAnimals(dt, night) {
  if (netGuest()) { netFollow(dt); return; } if ((spawnT -= dt) < 0) { spawnT = 4; if (NET.host) netSpawn(); else spawnAnimals(); }
  for (const a of [...animals]) {
    netNear(a); const d = dist2(a.x, a.z, P.pos.x, P.pos.z);
    if (a.dead) { a.dead += dt; restDead(a); if (a.dead > 180 || a.gone && !NET.on) removeAnimal(a); continue; }
    if (a.lm) { a.shown = a.shown || 0; lmBeast(a, dt, d); continue; } if (a.stun > 0) { a.stun -= dt; a.sp = 0; poseAnimal(a.m, dt, 0); continue; }
    a.x += a.kx * dt; a.z += a.kz * dt; a.kx *= 1 - Math.min(1, dt * 5); a.kz *= 1 - Math.min(1, dt * 5); if (a.y < -.2 && !a.A.river) { const f = flowAt(a.x, a.z); a.x += f[0] * dt; a.z += f[1] * dt; }
    if (a.burn > 0) { a.burn -= dt; a.aw = 3; a.hp -= dt * 5; if (a.hp <= 0) { a.hp = 1; } }
    if ((a.step += a.sp * dt) > (a.hp < a.A.hp ? 1.1 : 1.7) && d < 70) { a.step = 0; addTrack(a.x, a.z, a.face, a.hp < a.A.hp); }
    if (d > 135) { removeAnimal(a); continue; }
    const hunts = a.A.hunter && G.mode === 'survival' && !(P.calm > 0) && !(P.vanish > 0) && !(a.kind === 'wolf' && lmSpared('wolf') && !a.angry), safe = P.tree && P.high > (a.kind === 'cougar' ? 6.5 : 1.6) || a.kind !== 'bear' && a.kind !== 'moose' && nearFire(P.pos.x, P.pos.z, 10) || P.pos.y < -.6, rng = noticeRange(a);
    if (d < rng) a.aw += dt * clamp(rng / d, .5, 4) * .8; else a.aw = Math.max(0, a.aw - dt * .35);
    if (hunts) {
      const reach = { wolf: wolfReach(), cougar: night > .4 ? 30 : 19, moose: 9, bear: 13 }[a.kind];
      if (a.st !== 'hunt' && !safe && (a.angry || d < reach && a.aw > .8)) { a.st = 'hunt'; a.t = 14; if (!a.told) { a.told = 1; toast({ wolf: 'Wolves have your scent. Reach a fire or climb.', bear: 'A bear is charging. Climb or fight.', cougar: 'A cougar is stalking you. It can climb low branches.', moose: 'You came too close to a moose. Get behind a tree.' }[a.kind]); sfx('growl'); } }
      if (a.st === 'hunt') {
        a.t -= dt; if (safe) { const an = Math.atan2(a.x - P.pos.x, a.z - P.pos.z) + .5; steer(a, P.pos.x + Math.sin(an) * 13, P.pos.z + Math.cos(an) * 13, 2.4, dt); a.t -= dt; } else if (d > a.A.r + .9) steer(a, P.pos.x, P.pos.z, a.A.run, dt); else { a.sp *= .8; if (a.bite <= 0) { if (!a.rear) { a.rear = 1; a.bite = .42; } else { a.rear = 0; a.bite = .95; hurt(a.A.bite, a); } } }
        a.bite -= dt; if (a.t < 0 || d > 48) { a.st = 'flee'; a.t = 7; a.angry = 0; a.aw = 0; a.told = 0; }
      }
    } else if (a.A.hunter && a.st === 'hunt') a.st = 'graze';
    if (a.st !== 'hunt') {
      if (a.aw > 1.5 && a.st !== 'flee' && !(hunts && !a.angry && d > 8)) { a.st = 'flee'; a.t = rand(4, 7); for (const b of animals) if (b.kind === a.kind && b !== a && dist2(a.x, a.z, b.x, b.z) < 14) b.aw = 2; }
      a.t -= dt;
      if (a.st === 'flee') { const an = Math.atan2(a.x - P.pos.x, a.z - P.pos.z) + Math.sin(uT.value * 1.3 + a.m.phase * .01) * .4; steer(a, a.x + Math.sin(an) * 12, a.z + Math.cos(an) * 12, a.A.hunter && G.mode === 'roam' ? 3 : a.A.run, dt); if (a.t < 0) { a.st = 'graze'; a.t = 2; a.aw = .3; } }
      else if (a.aw > .55) { a.sp *= .85; a.face = turnTo(a.face, Math.atan2(P.pos.x - a.x, P.pos.z - a.z), dt * 3); }
      else if (a.st === 'walk') { steer(a, a.tx, a.tz, a.A.walk, dt); if (a.t < 0 || dist2(a.x, a.z, a.tx, a.tz) < 1) { a.st = 'graze'; a.t = rand(2, 8); } }
      else { a.sp *= .9; if (a.t < 0) { a.st = 'walk'; a.t = 14; newGoal(a); } }
    }
    a.y = lerp(a.y, Math.max(ground(a.x, a.z), a.A.river ? -.12 : -.5), Math.min(1, dt * 12)); a.m.root.position.set(a.x, a.y, a.z); a.m.root.rotation.y = a.face; poseAnimal(a.m, dt, a.sp);
    const graze = a.st === 'graze' && a.aw < .4 && a.kind === 'deer'; a.m.body.rotation.x = lerp(a.m.body.rotation.x, graze ? .22 : 0, dt * 3);
    for (const t of traps) if (t.k === 'snare' && !t.full && (a.kind === 'rabbit' || a.kind === 'turkey') && dist2(a.x, a.z, t.x, t.z) < .8) { catchTrap(t, a.kind); removeAnimal(a); break; }
  }
  netNear(null);
}
// Nothing falls to one arrow: a single hit never takes more than 60% of full health.
const targets = () => animals.concat(raiders);
function hitThing(e, dmg, o = {}) {
  if (e.dead) return; if (netGuest() && e.nid) { netHit(e, dmg, o); return; } if (e.lm) { lmStruck(e, dmg, o); return; } if (o.ft) { dmg *= featK(e, o.ft); featHit(e, o.ft, dmg); } if (e.kind === 'raider') { hitRaider(e, dmg, o); return; } if (o.arrow) dmg = Math.min(dmg, e.A.hp * .6); if (o.sneak) dmg = Math.max(dmg, e.A.hp * .7);
  if (o.mine) callPack(e); e.hp -= dmg; e.shown = 6; sfx('hit'); e.angry = 1; e.aw = 3; e.wounds = (e.wounds || 0) + 1; if (o.vital) e.vital = 1; if (o.fire) e.burnt = 1; if (o.dir) { const k = (o.knock || 1.5) / (.5 + e.A.r); e.kx += o.dir[0] * k; e.kz += o.dir[1] * k; } if (o.fire) e.burn = 4; if (o.mg) magicHit(e, o.mg); if (o.mine && o.vital) toast(o.sneak ? 'Silent strike.' : 'Vital hit.', 1.4);
  if (e.hp > 0) { if (e.A.hunter && G.mode === 'survival') { e.st = 'hunt'; e.t = 16; } else { e.st = 'flee'; e.t = rand(4, 6); } return; }
  e.dead = .01; e.sp = 0; tookGame(e); if (e.great) greatDown(); if (NET.host) netDo('d', e.kind, o.by ? o.by.id : NET.me, e.nid); toast((o.by ? o.by.n + ' brought' : o.mine ? 'You brought' : 'Your people brought') + ' down a ' + e.kind + '.'); if (o.mine) { G.hunts++; weaponKill(e); huntedOn(e.x, e.z); done('hunt'); grow('per', 2); addXp(8 + e.A.hp * .16); } scare(e.x, e.z, 16);
}

// --- tracks, which fade slowly in dry weather and wash away in rain
const TRACKN = 160, MYN = 70, trackMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .7, depthWrite: false }), TRACKN + MYN), tracks = []; let trackI = 0; trackMesh.frustumCulled = false; for (let i = 0; i < TRACKN + MYN; i++) { trackMesh.setMatrixAt(i, M4.makeScale(0, 0, 0)); trackMesh.setColorAt(i, col.set('#3b2a1c')); } scene.add(trackMesh);
function addTrack(x, z, face, hurtOne) { if (ground(x, z) < .3) return; tracks[trackI] = { x, z, face, t: (hurtOne ? 90 : 55) * (1 + .15 * at('per')) * (1 + 2.2 * snowK()), full: 60, side: trackI % 2 ? .13 : -.13, i: trackI, red: hurtOne }; trackMesh.setColorAt(trackI, col.set(hurtOne ? '#8a1f18' : snowK() > .3 ? '#5f7390' : '#33241a')); trackMesh.instanceColor.needsUpdate = true; trackI = (trackI + 1) % TRACKN; }
let myI = 0; function myTrack() { const i = TRACKN + myI; if (P.pos.y < .3 && !onIce(P.pos.x, P.pos.z)) return; tracks[i] = { x: P.pos.x, z: P.pos.z, face: P.face, t: 150, full: 60, side: myI % 2 ? .11 : -.11, i }; trackMesh.setColorAt(i, col.set('#64789a')); trackMesh.instanceColor.needsUpdate = true; myI = (myI + 1) % MYN; }
let trackT = 0; function updateTracks(dt) { if ((trackT += dt) < .15) return; for (const t of tracks) if (t && t.t > -1) { t.t -= trackT * (1 + weather.rain * (isCold() ? 4 : 14)); const k = clamp(t.t / 12, 0, 1), x = t.x + Math.cos(t.face) * t.side, z = t.z - Math.sin(t.face) * t.side; trackMesh.setMatrixAt(t.i, M4.compose(V(x, landY(x, z) + .035, z), Q.setFromAxisAngle(UP, t.face), V(.075 * k, 1, (t.red ? .09 : .13) * k))); } trackT = 0; trackMesh.instanceMatrix.needsUpdate = true; }
// The river's pull, strongest in the deep middle and after rain.
const flowAt = (x, z) => { const q = curve(YR.flow, yearT()), f = flowRaw(x, z); return [f[0] * q, f[1] * q]; }, flowRaw = (x, z) => { if (lakeQ(x, z) < .97) return [0, 0]; const ed = eastDist(x, z); if (ed < 40) return [-(1 - ed / 42) * (1.5 + weather.rain), 0]; const d = riverDist(x, z), k = Math.max(0, 1 - d / 13) * (1.9 + weather.rain * 1.5), sx = (riverX(z + 1) - riverX(z - 1)) / 2, l = Math.hypot(sx, 1); return [sx / l * k, k / l]; };

// --- arrows
const arrows = [], arrowGeo = TOOLGEO.arrow().geometry;
function shoot(from, dir, power, o = {}) { const m = new THREE.Mesh(arrowGeo, MAT); m.position.copy(from); scene.add(m); if (o.type === 'fire') { const f = new THREE.Mesh(cone(.07, .3, 5), flameMat); f.position.z = .42; m.add(f); } arrows.push({ m, v: dir.clone().multiplyScalar((20 + power * 32) * (o.fast || 1)), power, t: 0, stuck: false, dmg: 12 + 22 * power, ...o }); if (o.mine && NET.on) { const v = arrows[arrows.length - 1].v; netDo('w', r2(from.x), r2(from.y), r2(from.z), r2(v.x), r2(v.y), r2(v.z), o.type); } }
function updateArrows(dt) {
  const wx = Math.sin(wind.a) * wind.s * 5.5, wz = Math.cos(wind.a) * wind.s * 5.5;
  for (const r of [...arrows]) {
    r.t += dt; const p = r.m.position, off = () => { scene.remove(r.m); arrows.splice(arrows.indexOf(r), 1); };
    if (r.stuck) { if (r.t > (r.mine ? 90 : 12)) off(); else if (r.mine && r.type !== 'fire' && p.distanceTo(P.pos) < 1.7) { G.inv[r.type]++; off(); } continue; }
    r.v.y -= 7 * dt; { const wk = r.mg?.k === 'flight' ? 1 - .3 * r.mg.r : 1; r.v.x += wx * wk * dt; r.v.z += wz * wk * dt; } const step = r.v.clone().multiplyScalar(dt), len = step.length(), dir = step.clone().normalize(); r.m.lookAt(p.clone().add(step)); let hit = null, hd = len, near = 1;
    const test = (e, h, rad) => { const c = V(e.x, e.y + h, e.z).sub(p), al = clamp(c.dot(dir), 0, len), q = c.addScaledVector(dir, -al).length(); if (q < rad && al <= hd) { hit = e; hd = al; near = q / rad; } };
    if (r.ghost) { } else if (r.foe) { test(P.body, P.crouch ? .7 : 1.05, .5); for (const v of villagers) if (!v.down) test(v, 1, .45); } else for (const a of targets()) if (!a.dead && !(friendly(a) && (!r.mine || a.ally || a.visit || a.lost))) test(a, a.A.h, a.A.r * 1.05);
    if (hit) { if (hit === P.body) hurt(r.dmg, { x: p.x - r.v.x, z: p.z - r.v.z }, { arrow: 1 }); else if (r.foe) downVillager(hit); else { const vital = r.mine && near < .42, unseen = hit.aw < .6; hitThing(hit, r.dmg * (vital ? 1.35 + .25 * sk('vital') : 1) * (unseen ? (1.25 + .35 * sk('ambush')) * (sk('ghost') && P.hid > 0 && r.mine ? 2 : 1) : 1), { arrow: 1, vital, mine: r.mine, dir: [dir.x, dir.z], fire: r.type === 'fire', mg: r.mg, ft: r.ft }); if (r.mine) { arrowHit(hit, { vital, unseen }); grow('dex', 1.5); addXp(2); if (R() < .5 + (r.save || 0) && r.type !== 'fire') G.inv[r.type]++; } } off(); continue; }
    p.add(step); if (p.y <= ground(p.x, p.z) + .04) { r.stuck = true; const gy = ground(p.x, p.z); if (gy - p.y < 1.2) p.y = gy + .16; if (r.mine) { scare(p.x, p.z, r.type === 'fire' ? 16 : 7 / (r.hush || 1) ** 2); alarm(p.x, p.z, 9 / (r.hush || 1) ** 2); } sfx('thud'); if (p.y < wet(p.x, p.z)) off(); continue; }
    for (const b of allBuildings()) if (!r.stuck && b.B.box && Math.abs(p.x - b.x) < 9 && Math.abs(p.z - b.z) < 9 && p.y < b.g.position.y + (b.B.h ?? 2.9)) { if (b.k === 'gate' && b.open > .5) continue; const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx * c - dz * s) < b.B.box[0] && Math.abs(dx * s + dz * c) < b.B.box[1]) { r.stuck = true; sfx('thud'); } }
    for (const c of CAVES) if (!r.stuck && dist2(p.x, p.z, c.x, c.z) < CAVE_R && caveS(c, p.x, p.z) <= 0 && p.y < c.y + caveTop(c, p.x, p.z)) { r.stuck = true; sfx('thud'); }
    nearTrees(p.x, p.z, t => { if (!r.stuck && dist2(p.x, p.z, t.x, t.z) < t.r * .85 && p.y < t.y + 5 * t.s && P.tree !== t) { r.stuck = true; sfx('thud'); if (p.y > 3 + ground(p.x, p.z)) r.t = Math.max(r.t, 80); } }); if (r.t > 6 && !r.stuck) off();
  }
}

// --- fish
const FISHG = bake([part(ball(.12), '#7d9a9a', [0, 0, 0], [0, 0, 0], [.55, .8, 2.1]), part(cone(.12, .2, 3), '#a8604a', [0, 0, -.3], [1.57, 0, 0], [.4, 1, 1])]), fishes = [];
for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(FISHG, MAT); scene.add(m); fishes.push({ m, z: rand(-60, 60), o: rand(-9, 9), v: rand(.4, 1), d: pick([-1, 1]), t: 0 }); }
function updateFish(dt) { for (const f of fishes) { if (Math.abs(f.z - P.pos.z) > 50) { f.z = P.pos.z + rand(-45, 45); f.o = rand(-10, 10); f.t = 0; } if ((f.t -= dt) > 0) { f.m.visible = false; continue; } f.m.visible = true; const x = riverX(f.z) + f.o, near = dist2(x, f.z, P.pos.x, P.pos.z), k = near < 5 && P.speed > 3 ? 5 : 1; f.z += f.d * f.v * k * dt; f.o = clamp(f.o + Math.sin(uT.value * .5 + f.v * 20) * dt * .5, -10, 10); const y = Math.max(ground(x, f.z) + .16, -.38); f.m.position.set(x, y, f.z); f.m.rotation.y = (f.d > 0 ? 0 : Math.PI) + Math.sin(uT.value * 6 * k + f.v * 9) * .2; } }

// --- traps
const traps = [], trapGeo = {};
const trapTile = k => trapGeo[k] ??= bake(TRAPS[k].parts());
function addTrap(o) { const m = new THREE.Mesh(trapTile(o.k), MAT); m.castShadow = true; m.position.set(o.x, o.k === 'weir' ? 0 : ground(o.x, o.z), o.z); m.rotation.y = o.rot; scene.add(m); const t = { t: 0, full: null, ...o, m }; traps.push(t); return t; }
function catchTrap(t, what) { t.full = what; t.n = (t.n || 0) + 1; toast(what === 'fish' ? 'Your fish weir is filling up.' : 'A trap has caught a ' + what + '.'); }
function updateTraps(dt) { for (const t of traps) { t.t += dt; t.m.scale.y = t.k === 'deadfall' && t.full ? .45 : 1; if (t.t < 14) continue; t.t = 0; const away = dist2(t.x, t.z, P.pos.x, P.pos.z) > 14; if (t.k === 'weir') { if ((t.n || 0) < 6 && R() < .4 * fishK()) { if (!t.n) catchTrap(t, 'fish'); else t.n++; } } else if (!t.full && R() < (away ? .1 : .03) * (1 + .35 * sk('trapper')) * (trailDist(t.x, t.z) < 5 ? 2.6 : 1)) catchTrap(t, t.k === 'snare' ? pick(['rabbit', 'rabbit', 'turkey']) : waterDist(t.x, t.z) < 32 || marshQ(t.x, t.z) < 1.5 ? pick(['beaver', 'rabbit']) : pick(['rabbit', 'turkey'])); } }
function emptyTrap(t) { if (t.k === 'weir') give({ fish: t.n }); else { t.box ??= lootBox({ ...ANIMALS[t.full].loot, ...EXTRA[t.full], ...trapFur(t) }); openLoot(t.box, t.full, () => { t.box = null; trapDone(t); }); return; } trapDone(t); }
function trapDone(t) { t.full = null; t.n = 0; t.t = 0; done('trap'); sfx('pick'); addXp(8); grow('dex', 1); }

// --- buildings
const buildings = [], campB = [], allBuildings = () => campB.length ? buildings.concat(campB) : buildings, bGeo = {}, flameMat = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
const bTile = (k, w) => bGeo[k + w] ??= bake(BUILD[k][w]());
const footY = (x, z, r) => { let lo = 99, hi = -99; for (let a = 0; a < 8; a++) { const y = ground(x + Math.sin(a * .785) * r, z + Math.cos(a * .785) * r); lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi]; };
const setBuilding = b => { const [lo, hi] = footY(b.x, b.z, b.B.box ? b.B.box[1] * .7 : .6); b.g.position.set(b.x, b.B.flat ? ground(b.x, b.z) : footing(b, lo, hi), b.z); b.g.rotation.y = b.rot; };
function addBuilding(o, list = buildings) {
  const g = new THREE.Group(), frame = new THREE.Mesh(bTile(o.k, 'frame'), GMAT), cover = new THREE.Mesh(bTile(o.k, 'cover'), GMAT), b = { prog: 0, ...o, g, cover, B: BUILD[o.k] }; for (const m of [frame, cover]) { m.castShadow = m.receiveShadow = true; g.add(m); } setBuilding(b);
  if (o.k === 'fire') { b.flames = [0, 1, 2].map(i => { const f = new THREE.Mesh(cone(.26 - i * .05, .9 + i * .1, 5), flameMat); f.position.set(Math.sin(i * 2.1) * .14, .55, Math.cos(i * 2.1) * .14); g.add(f); return f; }); }
  if (b.B.sign && !o.camp) { const s = signMesh(), q = b.B.sign; s.position.set(q[0], q[1], q[2]); s.scale.setScalar(q[3]); b.sign = s; g.add(s); }
  if (o.k === 'rack') { b.meat = new THREE.Mesh(bake([-.8, -.4, 0, .4, .8].map((x, i) => part(box(.24, .5 + i % 2 * .1, .05), i % 2 ? '#8c3a2a' : '#a2503a', [x, 1.25, i % 3 * .3 - .3]))), MAT); g.add(b.meat); }
  if (o.k === 'gate') { b.open = 0; b.leaves = [-1, 1].map(q => { const m = new THREE.Mesh(bGeo['leaf' + q] ??= bake(gateLeaf(-q)), MAT); m.castShadow = true; m.position.x = q * 1.72; g.add(m); return m; }); }
  if (b.B.flame) { b.torch = b.B.flame.map(q => { const f = new THREE.Mesh(cone(.17, .55, 5), flameMat); f.position.set(...q); g.add(f); return f; }); } b.lvl ||= 1; showLevel(b);
  scene.add(g); list.push(b); if (G.id) decorate(b); showProgress(b); return b;
}
function showProgress(b) { b.cover.visible = b.prog > .3; b.cover.scale.set(1, clamp((b.prog - .2) / .8, .05, 1), 1); if (b.sign) b.sign.visible = b.prog >= 1; if (b.deco) b.deco.visible = b.prog >= 1; if (b.flames) b.flames.forEach(f => f.visible = b.prog >= 1); if (b.meat) b.meat.visible = !!b.hung; if (b.leaves) b.leaves.forEach(l => l.visible = b.prog >= 1); if (b.torch) b.torch.forEach(f => f.visible = b.prog >= 1); cropShow(b); }
function workOn(b, by = 1) { if (b.prog >= 1) return; if (netGuest()) { sfx('chop'); netDo('g', r2(b.x), r2(b.z)); return; } b.prog = Math.min(1, b.prog + by * (1 + .5 * sk('builder')) / b.B.hits + .001); showProgress(b); sfx('chop'); if (b.prog >= 1 && b.B.boat) { finishBoat(b); return; } if (b.prog >= 1) { const rec = G.buildings.find(o => o.x === b.x && o.z === b.z); if (rec) rec.prog = 1; vilT = 0; toast(b.B.name + ' finished.'); sfx('good'); done(b.k); addXp(10 + b.B.hits * 5); grow('int', 3 + b.B.hits); cropShow(b); saveSoon(); } }
function pushOut(x, z, r) { // keep walkers outside solid buildings and rock
  for (const b of allBuildings()) if (b.moving) continue; else if (b.B.box) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) + Math.abs(dz) > 14) continue; const c = Math.cos(b.rot), s = Math.sin(b.rot), lx = dx * c - dz * s, lz = dx * s + dz * c, w = b.B.box[0] + r, l = b.B.box[1] + r; if (b.k === 'gate' && (b.open > .5 || b.prog < 1) && Math.abs(lx) < 1.35) continue; if (Math.abs(lx) < w && Math.abs(lz) < l) { let nx = lx, nz = lz; if (w - Math.abs(lx) < l - Math.abs(lz)) nx = Math.sign(lx || 1) * w; else nz = Math.sign(lz || 1) * l; x = b.x + nx * c + nz * s; z = b.z - nx * s + nz * c; } } else if (b.k === 'fire') { const d = dist2(x, z, b.x, b.z); if (d < .8 + r && d > .01) { x = b.x + (x - b.x) / d * (.8 + r); z = b.z + (z - b.z) / d * (.8 + r); } }
  [x, z] = lmPush(x, z, r); return cavePush(x, z, r + .15);
}
// A path round the palisade: if a wall is in the way, go through the best gate.
const barriers = () => allBuildings().filter(b => b.k === 'wall' || b.k === 'gate' && b.prog >= 1), crosses = (ax, az, bx, bz, b) => { const c = Math.cos(b.rot) * 2, s = -Math.sin(b.rot) * 2, x1 = b.x - c, z1 = b.z - s, x2 = b.x + c, z2 = b.z + s, o = (px, pz, qx, qz, rx, rz) => Math.sign((qx - px) * (rz - pz) - (qz - pz) * (rx - px)); return o(ax, az, bx, bz, x1, z1) !== o(ax, az, bx, bz, x2, z2) && o(x1, z1, x2, z2, ax, az) !== o(x1, z1, x2, z2, bx, bz); };
function route(ax, az, bx, bz) { const list = barriers(); if (!list.some(b => b.k === 'wall' && crosses(ax, az, bx, bz, b))) return []; let best = null; for (const g of list) if (g.k === 'gate') { const nx = Math.sin(g.rot) * 2.2, nz = Math.cos(g.rot) * 2.2, q = Math.sign((ax - g.x) * nx + (az - g.z) * nz) || 1, d = dist2(ax, az, g.x, g.z) + dist2(bx, bz, g.x, g.z); if (!best || d < best.d) best = { d, way: [[g.x + nx * q, g.z + nz * q], [g.x - nx * q, g.z - nz * q]] }; } return best ? best.way : []; }
const fireLights = [0, 1].map(() => { const l = new THREE.PointLight('#ff9a45', 0, 20, 1.6); scene.add(l); return l; });
function updateBuildings(dt, night) {
  const fires = []; for (const b of allBuildings()) { if (b.leaves && b.prog >= 1) { const near = !b.camp && (dist2(b.x, b.z, P.pos.x, P.pos.z) < 3.4 || villagers.some(v => dist2(b.x, b.z, v.x, v.z) < 2.6)); b.open = clamp(b.open + (near ? dt * 2.6 : -dt * 1.6), 0, 1); const a = smooth(0, 1, b.open) * 1.75; b.leaves[0].rotation.y = a; b.leaves[1].rotation.y = -a; } if (b.flames && b.prog >= 1) { b.flames.forEach((f, i) => { f.scale.set(1, .8 + .3 * Math.sin(uT.value * 9 + i * 2) + .15 * Math.sin(uT.value * 23 + i), 1); f.rotation.y += dt * 3; }); fires.push(b); } if (b.torch && b.prog >= 1) b.torch.forEach((q, i) => q.scale.y = .85 + .25 * Math.sin(uT.value * 11 + i * 2 + b.x)); if (b.k === 'garden' && b.prog >= 1) b.cover.scale.y = lerp(b.cover.scale.y, b.ripe <= G.day ? 1 : .45, dt); if (b.hung && !b.hung.ready && (b.hung.t -= dt) < 0) { b.hung.ready = 1; toast('The food on the drying rack is ready.'); } }
  fires.sort((a, b) => dist2(a.x, a.z, P.pos.x, P.pos.z) - dist2(b.x, b.z, P.pos.x, P.pos.z)); fireLights.forEach((l, i) => { const b = fires[i]; l.intensity = b ? (12 + 42 * night) * (1 - weather.rain * .35) * (.9 + .1 * Math.sin(uT.value * 13 + i)) : 0; if (b) l.position.set(b.x, b.g.position.y + 1.3, b.z); });
}
const beds = () => Math.min(18, buildings.reduce((n, b) => n + (b.prog >= 1 && b.B.beds ? b.B.beds + ((b.lvl || 1) - 1) * Math.ceil(b.B.beds / 3) : 0), 0));

// --- villagers, who have a job, a level and can be trained
const villagers = [], JOBS = { gatherer: 'Brings wood, bark, hemp and berries.', fisher: 'Brings fish.', hunter: 'Brings meat, hides and feathers.', gardener: 'Plants, tends and harvests the gardens. Fetches wood in winter.', builder: 'Finishes anything you mark out, quickly.', guard: 'Patrols and fights raiders and wolves.' }, FIRST = ['gatherer', 'fisher', 'hunter', 'builder', 'guard', 'gardener']; let arriveT = 25;
const FOODS = ['berries', 'fish', 'meat', 'squash', 'corn', 'beans', 'dried'], foodCount = () => FOODS.reduce((n, k) => n + (G.inv[k] || 0), 0), trainCost = r => Math.max(2, Math.round((2 + r.lvl * 3) * (1 - .06 * at('led')))), trainTime = r => (14 + r.lvl * 8) * (1 - .25 * sk('teacher')), followMax = () => 1 + (at('led') / 2 | 0) + sk('leader') + (hasStation('council') ? 1 : 0);
const payFood = n => { for (const k of FOODS) while (n > 0 && G.inv[k] > 0) { G.inv[k]--; n--; } };
const homeB = () => buildings.find(b => b.B.beds && b.prog >= 1) || buildings.find(b => b.k === 'fire') || homeAt();
function addVillager(rec, far) {
  if (!rec.look) { rec.look = { ...randomLook(), hairColour: pick(['#17120f', '#33231a', '#8b8582']), paint: 0, over: pick([0, 0, 0, 1, 3]) }; rec.look.outfit = rec.look.body ? pick([0, 2]) : 1; if (rec.look.head === 3) rec.look.head = 1; rec.lvl = 1; rec.xp = 0; rec.name = ''; rec.id = G.nextV++; G.villagers.push(rec); } vBond(rec);
  const home = homeB(), an = R() * 6.28, d = far ? 34 : 9, v = { rec, h: patchOn(makeHuman(styled(rec.look, rec))), x: home.x + Math.sin(an) * d, z: home.z + Math.cos(an) * d, y: 0, st: 'home', t: rand(1, 5), sp: 0, face: 0, act: 0, home, cd: 0, down: 0 }; [v.x, v.z] = pushOut(v.x, v.z, .4); v.tx = home.x + rand(-5, 5); v.tz = home.z + rand(-5, 5); scene.add(v.h.root); villagers.push(v); return v;
}
function walkTo(v, tx, tz, sp, dt) {
  const key = Math.round(tx / 2) + ',' + Math.round(tz / 2); if (v.key !== key) { v.key = key; v.way = route(v.x, v.z, tx, tz); } let gx = tx, gz = tz; if (v.way?.length) { [gx, gz] = v.way[0]; if (dist2(v.x, v.z, gx, gz) < .9) v.way.shift(); }
  const d = dist2(v.x, v.z, tx, tz); if (d < 1.1) { v.sp = 0; return true; } v.face = turnTo(v.face, Math.atan2(gx - v.x, gz - v.z), Math.min(1, dt * 6)); v.sp = sp; const ox = v.x, oz = v.z; let x = v.x + Math.sin(v.face) * sp * dt, z = v.z + Math.cos(v.face) * sp * dt;
  nearTrees(x, z, t => { const q = dist2(x, z, t.x, t.z), m = t.r + .4; if (q < m) { x = t.x + (x - t.x) / q * m + Math.cos(v.face) * .02; z = t.z + (z - t.z) / q * m - Math.sin(v.face) * .02; } }); const bx = x, bz = z;[x, z] = pushOut(x, z, .4); if (dist2(bx, bz, x, z) > .01) { x += Math.cos(v.face) * sp * dt * .8; z -= Math.sin(v.face) * sp * dt * .8; }
  if (ground(x, z) < -1 || Math.abs(ground(x, z) - ground(ox, oz)) > 1.5 * dist2(x, z, ox, oz) + .05) { x = ox; z = oz; v.face += dt * 5; } v.x = x; v.z = z; v.stuck = dist2(ox, oz, x, z) < sp * dt * .3 ? (v.stuck || 0) + dt : 0; if (v.stuck > 2.5) { v.stuck = 0; v.key = ''; return true; } return false;
}
const walkToSite = (v, b, dt) => { const d = dist2(v.x, v.z, b.x, b.z); if (d < b.B.r + 1.2) { v.sp = 0; v.face = turnTo(v.face, Math.atan2(b.x - v.x, b.z - v.z), dt * 5); return true; } walkTo(v, b.x, b.z, 2.2, dt); return false; };
let hurtT = -99; function downVillager(v) { if (v.down > 0) return; v.down = 14; sfx('hurt'); trust('v:' + v.rec.id, -2, 'hurt in a fight', { quiet: 1 }); if (uT.value - hurtT > 7) { hurtT = uT.value; toast(villName(v.rec) + ' is hurt and needs a moment.', 2.8, 'down'); } }
function levelVillager(v) { const r = v.rec; if (r.lvl >= 5) return; r.lvl++; r.xp = 0; toast((r.name || 'Your ' + r.job) + ' is now a level ' + r.lvl + ' ' + r.job + '.', 4); sfx('good'); grow('led', 5); addXp(12); done('train'); saveSoon(); }
function fightFor(v, dt, range) { // shoot at whatever threatens the village or you
  let best = null, bd = range; for (const e of targets()) { if (e.dead) continue; const bad = friendly(e) ? false : e.kind === 'raider' ? e.st !== 'calm' && (G.mode === 'survival' || siegeOn()) || e.angry : e.st === 'hunt' || v.rec.follow && e.angry; if (!bad) continue; const d = dist2(e.x, e.z, v.x, v.z); if (d < bd) { bd = d; best = e; } }
  if (!best) { v.aim = 0; return false; } v.sp = 0; v.face = turnTo(v.face, Math.atan2(best.x - v.x, best.z - v.z), dt * 7); v.cd -= dt; v.aim = clamp(1.3 - v.cd, .1, 1); if (v.cd < 0) { v.cd = (2.5 - v.rec.lvl * .2) / loyFight(v.rec); const from = V(v.x + Math.sin(v.face) * .5, ground(v.x, v.z) + 1.4, v.z + Math.cos(v.face) * .5), tm = bd / 40, to = V(best.x + rand(-.35, .35), best.y + best.A.h + 3.5 * tm * tm, best.z + rand(-.35, .35)); shoot(from, to.sub(from).normalize(), .65, { dmg: (9 + v.rec.lvl * 5) * loyFight(v.rec) * armK(v.rec) }); sfx('bow'); } return true;
}
function updateVillagers(dt, night) { arrivals(dt); updateVillagers2(dt, night); }
function arrivals(dt) {
  if (villagers.length < beds()) { if ((arriveT -= dt * (vil.hap < 25 ? 0 : .35 + vil.hap / 70)) < 0) { arriveT = 22; const job = FIRST[villagers.length % FIRST.length]; if (strangerInstead(job)) return; addVillager({ job }, true); toast('A ' + job + ' has joined your village.'); sfx('good'); addXp(10); grow('led', 3); saveSoon(); } }
}
function updateVillagers2(dt, night) {
  const school = buildings.find(b => b.k === 'ground' && b.prog >= 1);
  for (const v of villagers) {
    if (v.seat) { if (v.seat === P.boat && !v.down) continue; v.seat = null; }
    const r = v.rec, job = r.job, L = r.lvl; v.t -= dt * workRate() * loyWork(r); v.act0 = v.act; let act = 0, crouch = false; v.home = homeB(); const site = !r.follow && !(r.train > 0) && buildings.find(b => b.prog < 1 && dist2(b.x, b.z, v.home.x, v.home.z) < 55), brave = job === 'guard' || job === 'hunter' || r.follow;
    if (v.down > 0) { v.down -= dt * (hasStation('healer') ? 3 : 1); v.sp = 0; v.aim = 0; }
    else if (r.train > 0 && school) { const i = villagers.indexOf(v) % 2 ? 1.4 : -1.4, s = Math.sin(school.rot), c = Math.cos(school.rot), tx = school.x + i * c + 2.6 * s, tz = school.z - i * s + 2.6 * c; if (dist2(v.x, v.z, tx, tz) < 1.2 || walkTo(v, tx, tz, 2.4, dt)) { v.sp = 0; v.face = turnTo(v.face, Math.atan2(school.x + i * c - 1.2 * s - v.x, school.z - i * s - 1.2 * c - v.z), dt * 5); r.train -= dt; v.aim = job === 'guard' || job === 'hunter' ? .3 + .7 * Math.abs(Math.sin(uT.value * 1.4)) : 0; if (!v.aim) act = (v.act0 + dt * .9) % 1; if (r.train <= 0) { r.train = 0; v.aim = 0; levelVillager(v); } } }
    else if (brave && fightFor(v, dt, 24)) { }
    else if (r.route) routeWalk(v, dt);
    else if (r.follow) { v.aim = 0; const i = villagers.filter(q => q.rec.follow).indexOf(v), a = P.face + Math.PI + (i % 2 ? .6 : -.6) * (1 + i * .3), tx = P.pos.x + Math.sin(a) * (2.4 + i * .5), tz = P.pos.z + Math.cos(a) * (2.4 + i * .5), d = dist2(v.x, v.z, tx, tz); if (P.boat) { v.sp = 0; v.aim = 0; } else if (d > 60) { v.x = tx + 4; v.z = tz + 4; } if (d > 1.6 && !P.boat) walkTo(v, tx, tz, d > 7 ? 6.8 : d > 3 ? Math.max(3.2, P.speed) : 2, dt); else v.sp = 0; crouch = P.crouch; }
    else if (site && v.st !== 'carry') { if (walkToSite(v, site, dt)) { act = (v.act0 + dt * 1.1) % 1; v.hit = (v.hit || 0) + dt * loyWork(r); if (v.hit > 1.6) { v.hit = 0; workOn(site, job === 'builder' ? .8 + L * .4 : .4); if (job === 'builder') practise(v); } } }
    else if (night > .6 && job !== 'guard') { const f = buildings.find(b => b.k === 'fire' && b.prog >= 1) || v.home, i = villagers.indexOf(v), q = f.k === 'fire' ? 2.2 + (i > 6 ? 1.2 : 0) : 8; if (walkTo(v, f.x + Math.sin(i * .95) * q, f.z + Math.cos(i * .95) * q, 1.6, dt)) v.face = turnTo(v.face, Math.atan2(f.x - v.x, f.z - v.z), dt * 3); }
    else if (job === 'guard') { if (walkTo(v, v.tx, v.tz, 1.7, dt) && v.t < 0) { v.t = rand(3, 7); v.an = (v.an || R() * 6) + 1; v.tx = v.home.x + Math.sin(v.an) * 15; v.tz = v.home.z + Math.cos(v.an) * 15; if (R() < .2) practise(v); } }
    else if (v.st === 'home') { if (walkTo(v, v.tx, v.tz, 1.3, dt) && v.t < 0) { v.st = 'go'; const g = job === 'gardener' && pick(buildings.filter(b => /garden|cornfield|berry/.test(b.k) && b.prog >= 1)), an = R() * 6.28, d = rand(20, 32); if (g) { v.tx = g.x + g.B.r * .7; v.tz = g.z + g.B.r * .7; } else if (job === 'fisher') { v.tz = v.home.z + rand(-10, 10); v.tx = riverX(v.tz) + (v.home.x > riverX(v.tz) ? 13 : -13); if (Math.abs(v.tx - v.home.x) > 60) { v.tx = v.home.x + 20; } } else { v.tx = v.home.x + Math.sin(an) * d; v.tz = v.home.z + Math.cos(an) * d; } if (ground(v.tx, v.tz) < .2) { v.tx = v.home.x + 14; v.tz = v.home.z + 14; } } }
    else if (v.st === 'go') { if (walkTo(v, v.tx, v.tz, 1.7, dt)) { v.st = 'work'; v.t = rand(7, 13); } }
    else if (v.st === 'work') { act = job === 'fisher' ? 0 : (v.act0 + dt) % 1; if (v.t < 0) { v.st = 'carry'; v.tx = v.home.x + rand(-7, 7); v.tz = v.home.z + rand(-7, 7); } }
    else if (walkTo(v, v.tx, v.tz, 1.5, dt)) { const o = jobHaul(job, { gatherer: pick([{ wood: 3 }, { bark: 2 }, { fibre: 2 }, { berries: 3 }]), fisher: { fish: 2 }, hunter: pick([{ meat: 2, hide: 1 }, { meat: 1, feather: 2 }]), gardener: { corn: 2 }, builder: { wood: 2 } }[job]), k = 1 + (L - 1) * .5 + .08 * at('led'); for (const q in o) o[q] = Math.round(o[q] * k); give(o, true); G.brought = (G.brought || 0) + 1; grow('led', .5); practise(v); v.st = 'home'; v.t = rand(5, 14); }
    v.act = act; const g = ground(v.x, v.z); v.y = g; v.h.root.position.set(v.x, g, v.z); v.h.root.rotation.y = v.face; const seen = v.h.root.visible = !(v.away && r.route) && dist2(v.x, v.z, camera.position.x, camera.position.z) < 95; if (seen) { poseHuman(v.h, dt, { speed: v.sp, act: v.act, aim: v.aim || 0, pitch: 0, crouch, down: v.down > 0 }); holdTools(v.h, v.act > 0 ? 'axe' : v.aim > 0 || job === 'guard' || job === 'hunter' || r.follow || r.arm ? toolKey(r.arm, 'bow') : null, null); }
  }
}
function practise(v) { const r = v.rec; if (r.lvl < 5 && (r.xp += hasStation('stories') ? 1.6 : 1) >= 5 + r.lvl * 4) levelVillager(v); }

// --- spirit animals: four guides wait in the valley, and one can walk with you
const SPIRITS = {
  wolf: { name: 'Wolf', c: '#9fd0ff', at: LAY.guides.wolf, power: 'Scent', about: 'See every animal nearby through the trees for 15 seconds.', t: 15 },
  hawk: { name: 'Hawk', c: '#ffd98a', at: LAY.guides.hawk, power: 'Hawk sight', about: 'Fly your sight above the forest for 12 seconds.', t: 12 },
  bear: { name: 'Bear', c: '#ffab8a', at: LAY.guides.bear, power: 'Strength', about: 'Shrug off bites, hit harder and fell trees in one blow for 18 seconds.', t: 18 },
  deer: { name: 'Deer', c: '#c9f0a8', at: LAY.guides.deer, power: 'Swift and silent', about: 'Run far faster and barely be noticed for 15 seconds.', t: 15 }
};
const guides = []; let companion = null;
const ghostMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .55, depthWrite: false });
for (const k in SPIRITS) {
  const S = SPIRITS[k]; let [x, z] = S.at; 
  const m = makeAnimal(k, ghostMat(S.c)), beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 130, 12, 1, true), new THREE.MeshBasicMaterial({ color: S.c, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.root.position.set(x, ground(x, z) + (k === 'hawk' ? 1.5 : 0), z); m.root.scale.setScalar(k === 'hawk' ? 2 : 1.15); beam.position.set(x, ground(x, z) + 64, z); beam.visible = m.root.visible = false; scene.add(m.root, beam); guides.push({ k, x, z, m, beam, shy: 0 });
}
function setCompanion() { if (companion) scene.remove(companion.root); companion = null; if (!G || !G.spirit) return; companion = makeAnimal(G.spirit, ghostMat(SPIRITS[G.spirit].c)); companion.root.scale.setScalar({ bear: .55, hawk: .9, deer: .6, wolf: .75 }[G.spirit]); companion.root.position.copy(P.pos).add(V(1.6, 0, 1)); scene.add(companion.root); }
function updateSpirits(dt) {
  for (const g of guides) { const here = G.spirit !== g.k && g.shy <= 0 && !G.st.s['g_' + g.k]; g.m.root.visible = here; g.beam.visible = here && !!G.done.lookout && (!G.spirit || isNew()); g.shy -= dt; if (!here) continue; const d = dist2(g.x, g.z, P.pos.x, P.pos.z); if (d < 60) { poseAnimal(g.m, dt * .5, g.k === 'hawk' ? 1 : 0); g.m.root.rotation.y = turnTo(g.m.root.rotation.y, Math.atan2(P.pos.x - g.x, P.pos.z - g.z), dt * 2); if (d < 9 && P.speed > 4.6 && !P.tree) { g.shy = 9; toast('The ' + SPIRITS[g.k].name.toLowerCase() + ' faded away. Walk up slowly.'); } } }
  guideMood(dt); if (companion) { const c = companion.root, hawk = G.spirit === 'hawk', a = P.face + .75, r = hawk ? 4 : 2.4, tx = P.pos.x + Math.sin(a) * r, tz = P.pos.z + Math.cos(a) * r, d = dist2(c.position.x, c.position.z, tx, tz), k = Math.min(1, dt * 2.6); c.position.x = lerp(c.position.x, tx, k); c.position.z = lerp(c.position.z, tz, k); c.position.y = hawk ? lerp(c.position.y, P.pos.y + 2.7 + Math.sin(uT.value) * .3, k) : ground(c.position.x, c.position.z); if (d > .3) c.rotation.y = turnTo(c.rotation.y, Math.atan2(tx - c.position.x, tz - c.position.z), k * 2); poseAnimal(companion, dt, Math.min(7, d * 2.6)); }
}
