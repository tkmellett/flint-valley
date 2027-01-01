// One trust system for everyone you deal with: tribes, villagers, horses and dogs.
// Each has a bar from 0 to 100, kept in G.bonds under an id: 't:reed', 'v:3', 'a:2'.
// Every change goes through trust(), which says why, keeps a short history, and warns before anything serious.
const MOODS = {
  t: [[80, 'Allied', '#8fd6b0'], [60, 'Friendly', '#b9d68a'], [35, 'Wary', '#f0c65a'], [15, 'Angry', '#f08a4b'], [-1, 'At war', '#e5533b']],
  v: [[75, 'Devoted', '#8fd6b0'], [50, 'Settled', '#b9d68a'], [30, 'Unhappy', '#f0c65a'], [12, 'Fed up', '#f08a4b'], [-1, 'Leaving', '#e5533b']],
  a: [[78, 'Devoted', '#8fd6b0'], [58, 'Trusting', '#b9d68a'], [34, 'Learning', '#f0c65a'], [14, 'Nervous', '#f08a4b'], [-1, 'Ready to bolt', '#e5533b']]
};
const moodNo = (id, v = trustOf(id)) => G?.bonds?.[id]?.war ? 4 : MOODS[id[0]].findIndex(m => v >= m[0]), moodOf = id => id[0] === 'v' && (G.gone || []).some(r => 'v:' + r.id === id) ? trustOf(id) >= 45 ? 'Misses you' : 'Left you' : MOODS[id[0]][moodNo(id)][1], moodCol = id => MOODS[id[0]][moodNo(id)][2];
const trustOf = id => G?.bonds?.[id]?.v ?? 50, bond = (id, start = 50) => G.bonds[id] ??= { v: start, log: [] };
const bondNamers = {}, bondMoods = {}, bondFloors = {}; // each kind says what it is called, what a change of mood does, and how low it may go today
bondNamers.v = id => { const r = G.villagers.find(q => 'v:' + q.id === id) || (G.gone || []).find(q => 'v:' + q.id === id); return r ? villName(r) : 'A villager'; };
const nameOf = id => bondNamers[id[0]](id), villName = r => { if (r.name) return r.name; const s = G.villagers.filter(q => q.job === r.job && !q.name), J = r.job[0].toUpperCase() + r.job.slice(1); return s.length > 1 && s.includes(r) ? J + ' ' + (s.indexOf(r) + 1) : J; };
// n: how much. why: a few words that read well after a name and a colon.
// quiet: no message. big: on purpose and serious, so the daily limits do not soften it. harm: how long it will be remembered.
function trust(id, n, why, o = {}) {
  if (!G || !n) return 0; const b = bond(id), neg = n < 0; if (b.day !== G.day) { b.day = G.day; b.rep = {}; b.lost = b.won = 0; }
  const c = Math.min(3, b.rep[why] || 0); b.rep[why] = c + 1; if (!o.flat) n *= neg ? [1, .7, .5, .35][c] : [1, .6, .35, .15][c]; // the same thing again counts for less
  if (neg) { if (o.harm) b.harm = Math.min(10, (b.harm || 0) + o.harm); if (!o.big) { n = -Math.min(-n, Math.max(0, 14 - b.lost)); b.lost -= n; } } else { n /= 1 + (b.harm || 0) * .2; if (sk('speaker')) n *= 1.25; if (!o.big) { n = Math.min(n, Math.max(0, 24 - b.won)); b.won += n; } }
  const was = moodNo(id), v0 = b.v; let to = clamp(b.v + n, 0, 100); const lo = bondFloors[id[0]]?.(id, b, o) ?? 0; if (neg && to < lo) { b.pushed = 1; to = Math.min(v0, lo); } b.v = to; n = b.v - v0; if (b.war && b.v >= 35) b.war = 0; // a war lasts until trust is properly rebuilt
  const e = b.log[0]; if (e && e.w === why && e.d === G.day) e.n += n; else { b.log.unshift({ d: G.day, n, w: why }); b.log.length = Math.min(6, b.log.length); }
  if (!o.quiet && (Math.abs(n) >= .5 || neg)) toast(`${nameOf(id)}: ${why}`, 3.4, n < 0 || neg ? 'down' : 'up');
  const now = moodNo(id); if (now !== was || b.pushed) { bondMoods[id[0]]?.(id, now, was, b); b.pushed = 0; } saveSoon(); return n;
}
// Called by anything that gives a grave warning, so nothing happens until a full day has passed.
const warnBond = (b, text, secs = 7) => { if (b.warned) return false; b.warned = G.day; toast(text, secs, 'down'); note(text); sfx('horn'); return true; };
const warnedLong = b => b.warned && G.day > b.warned;
// A short list of news, shown at the top of the Relationships screen.
function note(text) { G.news ??= []; if (G.news[0]?.t === text) return; G.news.unshift({ d: G.day, t: text }); G.news.length = Math.min(8, G.news.length); }
const signed = n => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + (Math.abs(n) < 1 && n ? '1' : Math.abs(Math.round(n)));

bondFloors.v = (id, b) => G.mode === 'roam' ? 34 : warnedLong(b) ? 0 : 12.1;
const vBond = r => bond('v:' + r.id, startV());
function trustSave(g) { // older villages start with fair loyalty, a little better if the place was happy
  g.bonds ??= {}; g.nextV ??= 1; for (const r of g.villagers) { if (!r.id) r.id = g.nextV++; g.bonds['v:' + r.id] ??= { v: 58 + clamp(g.mood || 0, -8, 8) + Math.min(6, (r.lvl || 1) * 1.5), log: [{ d: g.day, n: 0, w: 'they have made a home here' }] }; }
}

// --- the Relationships screen
const bondBar = id => { const i = el('i'), v = trustOf(id); i.style.width = v + '%'; i.style.background = moodCol(id); return el('div', { className: 'meter', role: 'img', ariaLabel: 'Trust ' + Math.round(v) + ' out of 100' }, i); };
const bondLog = (id, n = 3) => { const l = (G.bonds[id]?.log || []).slice(0, n), u = el('ul', { className: 'why' }); if (!l.length) u.append(el('li', { textContent: 'Nothing has changed it yet.' })); for (const e of l) u.append(el('li', {}, e.n ? el('b', { textContent: signed(e.n), className: e.n < 0 ? 'dn' : 'up' }) : '', (e.n ? ' ' : '') + e.w + (e.d === G.day ? ', today' : ', day ' + e.d))); return u; };
function bondCard(id, sub, ...more) { return el('div', { className: 'bond' }, el('div', { className: 'bh' }, el('b', { textContent: nameOf(id) }), el('span', { textContent: moodOf(id), style: 'color:' + moodCol(id) })), bondBar(id), sub ? el('p', { textContent: sub }) : '', bondLog(id), ...more); }
const relSections = []; // [title, function that returns cards or a line of text]
function relPanel(body) {
  if (G.news?.length) { const u = el('ul', { className: 'why news' }); for (const e of G.news.slice(0, 4)) u.append(el('li', { textContent: (e.d === G.day ? 'Today: ' : 'Day ' + e.d + ': ') + e.t })); body.append(el('h2', { textContent: 'News' }), u); }
  for (const [t, f] of relSections) { const c = f(); if (!c) continue; body.append(el('h2', { textContent: t })); if (typeof c === 'string') body.append(el('p', { textContent: c })); else { const g = el('div', { className: 'bonds' }); g.append(...c); body.append(g); } }
}
relSections.push(['Your villagers', () => G.villagers.length ? G.villagers.map(r => bondCard('v:' + r.id, `Level ${r.lvl} ${r.job}. ${villWord(r)}`, bondActs([['Share a meal (2 food)', foodCount() < 2 || r.fed === G.day, () => { payFood(2); r.fed = G.day; trust('v:' + r.id, 5, 'you shared a meal'); sfx('pick'); }], ...(r.arm ? [['Take back ' + fullName(r.arm), false, () => takeBack(r)]] : [])]))) : 'Nobody lives with you yet. Build a lean-to or a hut and someone will come.']);
const bondActs = list => { const d = el('div', { className: 'acts' }); for (const [t, off, act, hot] of list) d.append(el('button', { textContent: t, disabled: !!off, className: hot ? 'hot' : '', onclick: () => { act(); saveSoon(); if (panelOpen) drawPanel(); } })); return d; };
let villWord = r => ({ Devoted: 'Works hard and stands firm.', Settled: 'Glad to be here.', Unhappy: 'Grumbling.', 'Fed up': 'Dragging their feet.', Leaving: 'Thinking of leaving.' })[moodOf('v:' + r.id)];

// --- loyalty. It follows from how the village is doing: food, room, safety and shared victories.
const loyWork = r => [1.25, 1, .75, .45, .3][moodNo('v:' + r.id)], loyFight = r => (.7 + trustOf('v:' + r.id) * .006) * (P.rally > 0 ? 1.7 : 1);
function villFought(won) { for (const r of G.villagers) { trust('v:' + r.id, won ? 4 : -4, won ? 'you drove the attackers off together' : 'attackers took your supplies', { quiet: 1 }); } }
let moodBatch = null;
bondMoods.v = (id, now, was, b) => {
  const r = G.villagers.find(q => 'v:' + q.id === id); if (!r) return; const n = villName(r), why = b.log.find(e => e.n < 0)?.w; if (now < was) { if (now < 3) b.warned = 0; if (now === 0 && moodBatch) (moodBatch['0|'] ??= []).push(n); else if (now === 0) toast(n + ' is devoted to you now, and works harder for it.', 4, 'up'); return; }
  if (now === 3 && b.pushed || now === 4) warnBond(b, `${n} is thinking of leaving: ${why}. Share a meal or put it right before tomorrow night.`); else if (now > was && now > 1 && moodBatch) (moodBatch[now + '|' + why] ??= []).push(n); else if (now === 3 && was < 3) toast(`${n} is fed up and working slowly: ${why}.`, 5, 'down'); else if (now === 2 && was < 2) toast(`${n} is unhappy: ${why}.`, 4, 'down');
};
function villDawn(short) { // once each morning, after everyone has eaten
  const surv = G.mode === 'survival', over = G.villagers.length - beds(); let left = false; moodBatch = {}; [...G.villagers].forEach((r, i) => {
    const id = 'v:' + r.id, b = bond(id), up = clamp(1.35 - b.v / 100, .3, 1), say = (n, w) => { if (n > 0 || surv) trust(id, n > 0 ? n * up : n, w, { quiet: 1, flat: 1 }); };
    if (short) { say(-9, 'there was not enough to eat'); } else if (vil.prov > 65) say(1.6, 'there is plenty to eat'); if (over > 0 && i >= G.villagers.length - over) say(-6, 'there is nowhere for them to sleep'); if (vil.hap > 55 && !short) say((vil.hap - 50) / 16, 'the village is a happy one'); else if (vil.hap < 40) say((vil.hap - 45) / 8, 'the village is an unhappy place'); if (vil.sec > 60 && !short) say(1, 'they feel safe here'); else if (vil.sec < 25) say(-2, 'they do not feel safe');
    if (surv && !left && b.v < 14 && warnedLong(b)) { left = true; // never more than one a day
      villLeaves(r); } });
  for (const k in moodBatch) { const [n, w] = k.split('|'), L = moodBatch[k], who = L.length > 2 ? L.length + ' of your people are ' : L.join(' and ') + (L.length > 1 ? ' are ' : ' is '); toast(who + { 0: 'devoted to you now, and work harder for it.', 2: `unhappy: ${w}.`, 3: `fed up and working slowly: ${w}.` }[n], 5, n === '0' ? 'up' : 'down'); } moodBatch = null;
}
function villLeaves(r) {
  const v = villagers.find(q => q.rec === r), n = villName(r), why = G.bonds['v:' + r.id].log.find(e => e.n < 0)?.w || 'they were unhappy'; if (v) { scene.remove(v.h.root); villagers.splice(villagers.indexOf(v), 1); } G.villagers.splice(G.villagers.indexOf(r), 1); r.follow = false; r.train = 0; const L = TK.filter(metT), k = pick(L.length ? L : TK); (G.gone ??= []).push({ ...r, with: k, since: G.day }); if (G.gone.length > 6) G.gone.shift();
  const t = `${n} has left because ${why}, and gone to live with ${TRIBES[k].name}. You may meet them there and win them back.`; toast(t, 9, 'down'); note(t); sfx('hurt'); vilT = 0; saveSoon();
}
const goneTalk = (body, who) => { // someone who left you, met again in another village
  const r = who.rec, id = 'v:' + r.id, k = r.with, room = beds() > G.villagers.length; body.append(el('h2', { textContent: villName(r) + ', now with ' + TRIBES[k].name }), bondCard(id, trustOf(id) >= 45 ? '“I have missed the old fire. Is there room for me?”' : '“I did not leave for nothing. You remember why.”'), bondActs([['Share food (4)', foodCount() < 4 || r.fed === G.day, () => { payFood(4); r.fed = G.day; trust(id, 12, 'you came to find them and shared food', { flat: 1 }); sfx('pick'); }], ['Bring a gift (2 hides)', G.inv.hide < 2 || r.gift === G.day, () => { G.inv.hide -= 2; r.gift = G.day; trust(id, 9, 'you brought them a gift', { flat: 1 }); sfx('pick'); }],
    [!room ? 'You have no free bed' : trustOf(id) < 45 ? 'They do not trust you enough yet' : 'Ask them to come home', !room || trustOf(id) < 45, () => { G.gone.splice(G.gone.indexOf(r), 1); delete r.with; delete r.since; r.follow = true; G.villagers.push(r); G.bonds[id].warned = 0; const v = addVillager(r); v.x = who.x; v.z = who.z; removeRaider(who); trust(id, 8, 'you asked them to come home', { flat: 1 }); sfx('spirit'); done('wonback'); closePanel(); toast(villName(r) + ' is coming home with you.', 5, 'up'); }, 1]]));
};
relSections.push(['People who left', () => (G.gone || []).length ? G.gone.map(r => bondCard('v:' + r.id, `Living with ${TRIBES[r.with].name} since day ${r.since}. Go to that village and talk to them.`)) : null]);
let moanT = 30; const MOANS = [[/eat|food/, 'We cannot work on empty stomachs.'], [/sleep/, 'There is nowhere to lie down at night.'], [/safe|attack|hurt/, 'Who is watching the edge of the forest?'], [/./, 'It was better here once.']];
function villMoan(dt) { if ((moanT -= dt) > 0) return; moanT = 26; const v = pick(villagers.filter(v => moodNo('v:' + v.rec.id) > 1 && dist2(v.x, v.z, P.pos.x, P.pos.z) < 14)); if (v) { const w = G.bonds['v:' + v.rec.id].log.find(e => e.n < 0)?.w || ''; toast(villName(v.rec) + ': “' + MOANS.find(m => m[0].test(w || 'x'))[1] + '”', 4); } }
