// What an animal leaves, shown in a box so you choose what to carry. And the remedies made from it.
Object.assign(NAMES, { claws: 'Claws', teeth: 'Teeth', fat: 'Animal fat', salve: 'Healing salve', balm: 'Scent balm', tea: 'Pine bark tea', broth: 'Bone broth', draught: 'Hunter\u2019s draught' });
const REM = {
  salve: { about: 'Heals 60 health over ten seconds.', cost: { herb: 2, fat: 1 }, n: 2, t: 10, heal: 6 },
  broth: { about: 'Fills you up, warms you, and heals a little.', cost: { meat: 2, fat: 1, herb: 1 }, n: 2, t: 10, heal: 2, food: 35, warm: 40, fire: 1 },
  tea: { about: 'Warms you now, and keeps most of the cold off for three minutes.', cost: { bark: 2, herb: 1 }, n: 2, t: 180, warm: 60, sum: { warm: 50 }, fire: 1 },
  balm: { about: 'Animals and raiders find you much harder to notice for two minutes.', cost: { fat: 2, bark: 2 }, n: 2, t: 120, sum: { quiet: 35 } },
  draught: { about: 'Move faster and hit harder for ninety seconds.', cost: { herb: 2, berries: 3, claws: 1 }, n: 1, t: 90, sum: { spd: 12, blow: 30 }, fire: 1 }
};
const WHATFOR = { meat: 'Food, broth', hide: 'Clothing, building', claws: 'Necklaces, tips, draught', teeth: 'Beads, blades', fat: 'Salve, balm, broth', sinew: 'Bowstrings', antler: 'Tools, points', bearbone: 'Heavy clubs', kinghorn: 'Fine weapons', starstone: 'Heavy clubs', feather: 'Arrows', herb: 'Remedies' };
const remSum = st => { let n = 0; if (G?.rem) for (const k in G.rem) n += REM[k]?.sum?.[st] || 0; return n; };
function useRem(k) {
  const r = REM[k]; if (!r || !(G.inv[k] > 0)) return false; const full = G.hp >= maxHp() - 1;
  if (G.rem?.[k] > (r.sum ? 5 : 1)) { toast(NAMES[k] + ' is still working.'); return false; }
  if (k === 'salve' && full || k === 'broth' && full && (G.mode === 'roam' || G.food > 95 && G.warm > 95)) { toast('You do not need that now.'); return false; }
  G.inv[k]--; gainIn('heal', 5); (G.rem ??= {})[k] = r.t; if (r.food) G.food = Math.min(100, G.food + r.food); if (r.warm) G.warm = Math.min(100, G.warm + r.warm); sfx('good'); toast({ salve: 'You rub in the salve. The pain eases.', broth: 'You drink the broth.', tea: 'You drink the tea. Warmth spreads through you.', balm: 'You smell of bark and earth now.', draught: 'Your heart quickens.' }[k]); drawBar(); saveSoon(); return true;
}
function remTick(dt) { for (const k in G.rem) { const r = REM[k]; if (r?.heal && G.hp > 0) G.hp = Math.min(maxHp(), G.hp + r.heal * healK() * dt); if ((G.rem[k] -= dt) <= 0 || !r) { delete G.rem[k]; if (r?.sum) toast(`The ${NAMES[k].toLowerCase()} has worn off.`); } } }
// When badly hurt, the second button offers the best remedy you carry.
function remAlt() { if (G.hp > maxHp() * .6) return null; const k = ['salve', 'broth'].find(k => G.inv[k] > 0 && !G.rem?.[k]); return k ? { label: 'Use ' + NAMES[k].toLowerCase(), act: () => useRem(k) } : null; }
function remPanel(body, grid, again) {
  const fire = nearFire(P.pos.x, P.pos.z, 6); body.append(el('p', { textContent: 'Fat, claws and teeth come from animals you harvest. Healing herbs grow in the forest. These recipes are made up for the game.' }));
  for (const k in REM) { const r = REM[k], have = G.inv[k] || 0, c = makeCard(k, '', NAMES[k] + (have ? ` (have ${have})` : ''), r.about + (r.n + sk('brewer') > 1 ? ` Makes ${r.n + sk('brewer')}.` : ''), r.cost, () => { pay(r.cost); give({ [k]: r.n + sk('brewer') }, true); gainIn('heal', 4); toast(`Made ${r.n > 1 ? r.n + ' lots of ' : ''}${NAMES[k].toLowerCase()}.`); addXp(4); grow('int', 1.5); again(); }, r.fire && !fire ? 'Make this beside a fire' : ''); const w = el('div', { className: 'remc' }, c); w.append(el('button', { className: 'big alt', textContent: 'Use one', disabled: !have, onclick: () => { useRem(k); drawPanel(); } })); grid.append(w); }
  body.append(grid);
}
// --- the box
let LB = null;
const lootBox = o => Object.fromEntries(Object.entries(o).filter(([, n]) => n > 0)), lootOrder = k => isFur(k) ? 0 : ['hide', 'claws', 'teeth', 'meat', 'fat', 'sinew'].indexOf(k) + 1 || 9;
function openLoot(box, kind, done, grade, fur) { LB = { box, kind, done, grade: fur ? grade : null }; P.act = .01; sfx('pick'); openPanel('Loot'); }
function lootTake(k) { const n = LB.box[k]; if (!n) return; delete LB.box[k]; give({ [k]: n }, true); sfx('pick'); if (!Object.keys(LB.box).length) { LB.done(); closePanel(); toast('You leave nothing to waste.'); } else drawPanel(); saveSoon(); }
function lootAll() { if (!LB) return; const o = { ...LB.box }; for (const k in o) delete LB.box[k]; LB.done(); closePanel(); give(o); sfx('pick'); saveSoon(); }
function lootPanel(body) {
  if (!LB) { panelTab = 'Gear'; setTimeout(drawPanel); return; } const keys = Object.keys(LB.box).sort((a, b) => lootOrder(a) - lootOrder(b)), g = el('div', { className: 'loot' });
  for (const k of keys) { const n = LB.box[k]; g.append(el('button', { ariaLabel: `Take ${n} ${NAMES[k]}`, onclick: () => lootTake(k) }, goodPic(k), el('em', { textContent: n }), el('b', { textContent: isFur(k) ? NAMES[k].split(',')[0] : NAMES[k] }), el('small', { textContent: isFur(k) ? 'Trade, once scraped' : WHATFOR[k] || '' }))); }
  for (let i = keys.length; i < 4; i++) g.append(el('div', { className: 'void' }));
  const touch = document.body.classList.contains('touch'), sup = el('div', { className: 'bag sup' }); for (const k of [...ITEMS, ...Object.keys(G.inv).filter(isFur)]) if (G.inv[k] > 0) sup.append(el('div', { className: 'cell', title: NAMES[k] }, goodPic(k), el('em', { textContent: G.inv[k] }), el('small', { textContent: isFur(k) ? GRADE[furOf(k).g] : NAMES[k].replace(' fibre', '').replace('Healing herbs', 'Herbs').replace('Animal fat', 'Fat') })));
  body.append(el('h2', { textContent: LB.kind[0].toUpperCase() + LB.kind.slice(1) }), el('p', { textContent: `${touch ? 'Tap' : 'Click'} what you want to take. What you leave stays here for a few minutes.${LB.grade != null && LB.grade < 2 ? ' A cleaner kill, in the cold months, gives a better fur.' : ''}` }), el('div', { className: 'acts' }, el('button', { className: 'hot', textContent: touch ? 'Take everything' : 'Take everything (E)', onclick: lootAll }), el('button', { textContent: 'Leave the rest', onclick: closePanel })), g, el('h2', { textContent: 'Your supplies' }), sup);
}
// Pictures
Object.assign(ART, {
  claws: () => [-.38, 0, .38].map((x, i) => part(cone(.15, 1 - Math.abs(x) * .5, 7), i % 2 ? '#3f3631' : '#2f2a28', [x, 0, 0], [Math.PI, 0, x * .9])).concat([-.38, 0, .38].map(x => part(ball(.17, 1), '#7d776f', [x * 1.15, .42, 0]))),
  teeth: () => [-.3, .02, .32].map((x, i) => part(cone(.14, .85 - i * .14, 7), i % 2 ? '#e4d6b8' : '#f6eeda', [x, i * .05, 0], [Math.PI, 0, x * .4])),
  fat: () => [part(ball(.42, 1), '#f3e3bd', [0, -.1, 0], [0, .4, 0], [1.25, .7, 1]), part(ball(.26, 1), '#fff3d6', [.18, .2, .1], [0, 0, 0], [1.1, .7, 1]), part(ball(.2, 1), '#e8d09c', [-.35, .05, .2])],
  salve: () => remPot('#7fae5a', '#8a5236'), balm: () => remPot('#4a3a2c', '#5f6b4a'), broth: () => remBowl('#c98a45', 1), tea: () => remBowl('#8fae4e', 0),
  draught: () => [part(ball(.42, 1), '#a13425', [0, -.18, 0]), part(cyl(.12, .16, .5, 9), '#8a2a1e', [0, .32, 0]), part(cyl(.14, .14, .16, 9), '#d9c8a0', [0, .62, 0]), part(new THREE.TorusGeometry(.17, .035, 5, 14), '#f0b93a', [0, .2, 0], [Math.PI / 2, 0, 0])]
});
function remPot(c, clay) { return [part(cyl(.46, .34, .46, 12), clay, [0, -.15, 0]), part(cyl(.5, .5, .09, 12), shade(clay, 1.25), [0, .1, 0]), part(ball(.4, 1), c, [0, .12, 0], [0, 0, 0], [1, .45, 1])]; }
function remBowl(c, bone) { return [part(cyl(.6, .36, .4, 14), '#8f5c36', [0, -.15, 0]), part(cyl(.54, .54, .05, 14), c, [0, .07, 0]), part(cyl(.05, .05, .75, 6), bone ? '#efe7d8' : '#c98f5a', [.2, .3, 0], [0, 0, -.6]), part(ball(.09, 0), bone ? '#efe7d8' : '#3f6b3a', [-.2, .11, .15])]; }
Object.assign(ART, {
  hood: () => [part(ball(.5, 1), '#5e4431', [0, .05, -.05], [0, 0, 0], [.95, 1.1, .9]), part(ball(.36, 1), '#1d0f29', [0, 0, .2], [0, 0, 0], [.9, 1.05, .6]), ...ringOf(14, .42, (x, z, a, i) => [part(ball(.12, 0), i % 2 ? '#8a6a50' : '#735540', [x * .95, z * 1.1, .3])])],
  gorget: () => [part(new THREE.TorusGeometry(.42, .03, 6, 24, Math.PI), '#6b4526', [0, .1, 0]), part(cyl(.34, .34, .06, 20), '#c0733a', [0, -.28, 0], [Math.PI / 2, 0, 0]), part(cyl(.2, .2, .09, 18), '#d98f4f', [0, -.28, 0], [Math.PI / 2, 0, 0])],
  coat: () => [part(cyl(.34, .56, 1.2, 14), '#7a5230', [0, -.05, 0], [0, 0, 0], [1.1, 1, .6]), part(box(.05, 1.15, .06), '#efe7d8', [0, -.05, .29]), ...[-1, 1].map(s => part(cyl(.12, .14, .75, 9), '#7a5230', [s * .5, .12, 0], [0, 0, s * .3])), part(cyl(.3, .32, .16, 12), '#a5764a', [0, .58, 0], [0, 0, 0], [1.1, 1, .7]), part(cyl(.44, .44, .08, 14), '#a13425', [0, 0, 0], [0, 0, 0], [1.1, 1, .62])],
  bearcloak: () => [part(cyl(.32, .62, 1.25, 12), '#2c2422', [0, -.1, 0], [0, 0, 0], [1.1, 1, .6]), ...ringOf(12, .34, (x, z, a, i) => [part(ball(.13, 0), i % 2 ? '#4a3d38' : '#3a302c', [x * 1.1, .55, z * .7])]), ...[-.1, .1].map(x => part(cone(.04, .2, 5), '#efe7d8', [x, .36, .3], [Math.PI, 0, 0]))],
  furboots: () => [-.35, .35].flatMap(x => [part(cyl(.2, .2, .75, 10), '#6b4d38', [x, .15, 0]), part(ball(.24, 1), '#5e4431', [x, -.28, .14], [0, 0, 0], [1, .75, 1.5]), ...ringOf(8, .2, (a, z, q, i) => [part(ball(.09, 0), i % 2 ? '#d9c9b4' : '#c4b29a', [x + a, .5, z])])]),
  beadbelt: () => ringOf(26, .6, (x, z, a, i) => [part(box(.13, .26, .05), ['#5b3470', '#efe7d8', '#2fa08c'][i % 3], [x, 0, z * .7], [0, a, 0])]),
  wolfcharm: () => [part(new THREE.TorusGeometry(.4, .03, 6, 22), '#6b4526', [0, .15, 0]), ...[-.24, -.08, .08, .24].map((x, i) => part(cone(.07, .42, 6), i % 2 ? '#e4d6b8' : '#f6eeda', [x, -.38 + Math.abs(x) * .4, .02], [Math.PI, 0, x]))],
  luck: () => [part(new THREE.TorusGeometry(.38, .03, 6, 22), '#6b4526', [0, .22, 0]), part(cone(.17, .45, 6), '#c9b4ff', [0, -.42, 0], [Math.PI, 0, 0]), part(cone(.17, .2, 6), '#e6dcff', [0, -.1, 0]), part(cyl(.18, .18, .08, 6), '#c0733a', [0, -.18, 0])]
});
