// The three camera views, and how sharp the picture is.
const VIEWS = [['close', 'Over the shoulder'], ['far', 'Third person'], ['first', 'First person']];
let viewK = store.get('flint-view'); if (!VIEWS.some(v => v[0] === viewK)) viewK = 'close';
// True while the world is really being seen through your eyes: not in scenes, scouting or building from above.
// Climbing is always in third person, whichever view is chosen: from facing the rock at its foot, through ledges and
// branches, until you are off it again. Up close, all you would see is bark or rock.
let climbT = 0, footT = 0, atFoot = false;
function facingClimb() {
  if (P.ride || P.boat || P.swim || P.carry || P.aim || P.zooming || P.atk || P.block || P.cave) return false; const near = (x, z) => { let b = 9; climbSpots(x, z, (d, r, label) => { if (d < r && /^Climb the/.test(label)) b = Math.min(b, d); }); return b; };
  const a = near(P.pos.x, P.pos.z); return a < 9 && a - near(P.pos.x - Math.sin(P.yaw) * .3, P.pos.z - Math.cos(P.yaw) * .3) > .13;
}
function climbView(dt) {
  if (P.climb || P.ledge || P.branch) climbT = .8; else if (P.air && climbT > 0) return; else { if ((footT -= dt) < 0) { footT = .12; atFoot = facingClimb(); } climbT = atFoot ? Math.max(climbT, .6) : climbT - dt; }
}
const fpv = () => viewK === 'first' && scr === 'play' && !scn && !scout && !BV.on && climbT <= 0 && !P.climb;
function setView(k, say = true) { viewK = k; store.set('flint-view', k); eyeOff.y = 0; if (say) toast(VIEWS.find(v => v[0] === k)[1] + ' view.', 1.6); }
const nextView = () => P.climb || P.ledge || P.branch ? toast('Climbing is always in third person.', 1.8) : setView(VIEWS[(VIEWS.findIndex(v => v[0] === viewK) + 1) % 3][0]);

// Your own head is not drawn in first person, but it still casts its shadow.
const NOHEAD = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), eyeOff = V(), eyeNow = V();
function eyeCamera(dt, aim, yaw, pit) {
  const h = P.h; h.root.updateMatrixWorld(true); eyeNow.set(0, .03, 0); h.head.localToWorld(eyeNow).sub(P.pos);
  // Follow the head closely, smoothing out the nod of each step.
  if (!eyeOff.y || eyeOff.distanceTo(eyeNow) > 1.5) eyeOff.copy(eyeNow); else eyeOff.lerp(eyeNow, Math.min(1, dt * 11));
  camPos.copy(P.pos).add(eyeOff); camPos.x -= Math.sin(yaw) * .13; camPos.z -= Math.cos(yaw) * .13; camPos.y = Math.max(camPos.y, gridAt(camPos.x, camPos.z) + .3, camPos.y < .18 ? .18 : -9);
  if (FT.shake > .01) { const q = FT.shake * .1, t = uT.value * 60; camPos.x += Math.sin(t) * q; camPos.y += Math.sin(t * 1.3 + 1) * q; }
  camD = camD > .04 ? camD * Math.exp(-dt * 10) : 0; camPos.addScaledVector(camDir, -camD); camera.position.copy(camPos); camera.lookAt(look.copy(camPos).add(camDir)); const f = ((aim ? 56 : 66) + (camera.aspect < .8 ? 8 : 0) + (P.dash && P.speed > 7 ? 6 : 0)) / P.zf; camera.fov += (f - camera.fov) * Math.min(1, dt * 7); camera.updateProjectionMatrix();
}
// Hold the weapon up where it can be seen. Only this screen shows it: friends see the normal pose.
function eyeArms(h, s) {
  if (fpv() && s.aim > 0 && P.zm < .3) { const p = P.pitch - h.body.rotation.x; h.aL.rotation.set(-1.34 + p, .62, .1); h.aL.fore.rotation.set(-.08, 0, 0); h.aL.hand.rotation.set(0, 0, -.55); h.aR.rotation.set(-1.2 + p, .1, -.3); h.aR.fore.rotation.set(-.5 - 1.1 * P.draw, 0, 0); return; } h.aL.hand.rotation.set(0, 0, 0); h.aR.hand.rotation.set(0, 0, 0);
  if (!fpv() || s.aim || s.act || s.swim || s.climb || s.sit || s.air || s.mantle || P.carry || P.climb || P.ledge || P.boat || P.ride || P.zm > .3) return;
  const bow = curW().kind === 'bow', p = clamp(P.pitch, -.9, .7), lean = h.body.rotation.x, sw = Math.sin(h.phase) * .05 * clamp((s.speed || 0) / 3, 0, 1), put = (a, x, y, z, f, r = 0) => { a.rotation.set(x + p - lean, y, z); a.fore.rotation.set(f, 0, r); };
  if (s.block) { put(h.aL, -1.4, .3, 0, -.7); if (!isShield(offNow())) { put(h.aR, -1.3, -.5, 0, -.7); h.aR.hand.rotation.x = .5; } return; }
  if (s.atk) { const a = s.atk.left ? h.aL : h.aR; a.rotation.x += p; if (tool === 'fists' || offItem()) { const o = s.atk.left ? h.aR : h.aL; put(o, -1.2, s.atk.left ? .1 : -.1, 0, -.9); } return; }
  if (bow) { put(h.aL, -.92 + sw, .22, .12, -.12); h.aL.hand.rotation.set(.5, 0, -.5); } else { if (tool !== 'fists' || s.guard) { put(h.aR, -1.38 + sw, -.18, 0, -.62); if (tool !== 'fists') h.aR.hand.rotation.x = .62; } if (tool === 'fists' ? s.guard : offItem()) put(h.aL, -1.38 - sw, .18, 0, -.62); }
}
// Just before each picture is drawn.
function viewTick() {
  const on = fpv() && !panelOpen && camD < .45, h = P.h; if (h) { h.head.material = on ? NOHEAD : HMAT; if (on) h.root.visible = P.zm < .3; }
  const near = on ? .06 : .15; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  // The spirit animal fades when it walks right up to the camera, rather than filling the screen.
  if (companion && scr === 'play' && !scn) companion.body.material.opacity = guideFade * (.12 + .88 * smooth(.8, 2.6, camera.position.distanceTo(companion.root.position)));
}

// --- sharpness. Automatic only gives up detail when that really makes the game run faster, and takes it back when it can.
const PICS = [['auto', 'Automatic'], ['sharp', 'Sharpest'], ['fast', 'Fastest']], DPR = devicePixelRatio || 1, QMAX = Math.min(DPR, 2), QMIN = Math.min(QMAX, TOUCH ? 1.25 : .8); let picK = store.get('flint-pic') || 'auto';
const QT = { n: 0, sum: 0, was: null, hold: 0, good: 0, need: 6 };
function setQuality(q) { if (Math.abs(q - quality) < .01) return; quality = q; resize(); renderer.render(scene, camera); }
function setPic(k) { picK = k; store.set('flint-pic', k); Object.assign(QT, { n: 0, sum: 0, was: null, hold: 0, good: 0, need: 6 }); setQuality(k === 'sharp' ? Math.min(DPR, TOUCH ? 2.5 : 2) : k === 'fast' ? QMIN : QMAX); }
function lightShadows() { if (sun.shadow.mapSize.x <= 1024) return; sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.setScalar(1024); }
function tuneQuality(raw) {
  if (picK !== 'auto' || raw > .25 || document.hidden || panelOpen) return; QT.sum += Math.min(raw, .08); if (++QT.n < 120) return; const t = QT.sum / QT.n; QT.n = QT.sum = 0;
  if (QT.was) { const w = QT.was; QT.was = null; if (t > w.t * .92) { QT.hold = 30; setQuality(w.q); return; } } // less detail did not help, so the slowness is something else, such as the phone's Low Power Mode
  if (QT.hold > 0) { QT.hold--; return; }
  if (t > .037) { QT.good = 0; if (quality > QMIN + .01) { QT.was = { q: quality, t }; QT.need = Math.min(60, QT.need * 1.5); setQuality(Math.max(QMIN, quality * .85)); } else lightShadows(); }
  else if (t < .022 && quality < QMAX - .01) { if (++QT.good >= QT.need) { QT.good = 0; setQuality(Math.min(QMAX, quality / .85)); } } else QT.good = 0;
}
setPic(PICS.some(p => p[0] === picK) ? picK : 'auto');
