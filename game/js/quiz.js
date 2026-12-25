// The quiz after each part of a journey. It happens in the world: walk to things, pin the map, fill an order, look through the spyglass.
// One try each, no hints. Miss a word and its paint drains away; review it and the paint comes back.
import { V, clamp } from './clay.js';
import { L, LEX, NUM, NOTES, the, norm, show as ruby, isKana } from './lang.js';
import { $, esc } from './ui.js';
import { order } from './acts.js';

const mix = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]), Up = s => s.charAt(0).toUpperCase() + s.slice(1);
const eng = w => (LEX[w].a ? 'the ' : '') + LEX[w].en, ans = q => typeof q.a === 'function' ? q.a() : q.a;
// k: kind. w: the words it tests. a: [the line, English] shown when it's reviewed.
export const Q = {
  find: (id, q, w, a) => ({ k: 'find', id, q, w, a: a || (() => [the(w[0]), eng(w[0])]) }),
  name: (id, w, no) => ({ k: 'name', id, no, w: [w], a: () => [the(w), eng(w)] }),
  pic: (w, i, no) => ({ k: 'pic', i, no, w: [w], a: () => [the(w), eng(w)] }),
  mean: (t, yes, no, w) => ({ k: 'mean', t, yes, no, w, a: [t, yes] }),
  say: (en, model, tray, accept, w, x) => ({ k: 'say', en, model, tray, accept, w, a: [model, en], ...x }),
  fact: (en, yes, no, why, x) => ({ k: 'fact', en, yes, no, why, w: [], a: [yes, en], ...x }),
  era: (y, no, en) => ({ k: 'era', y, yes: y, no, en, w: [], a: () => [y, NOTES[y].t] }),
  pin: (q, at, r, w, a, x) => ({ k: 'pin', q, at, r, w, a, ...x }),
  count: (q, need, w, en) => ({ k: 'count', q, need, w, a: [q, en] }),
};
const need = n => Math.ceil(n * .7);
const portable = () => L.order.slice(0, -1).flatMap(z => L.quiz[z].q.flat().filter(q => /say|mean|pic|fact/.test(q.k) && !q.look));

// which questions this time: a spread of kinds, anything missed last time first
function draw(Z, miss = []) { const out = []; Z.q.forEach((g, i) => { let pool = mix(g[0].all ? portable() : g); pool = [...pool.filter(q => miss.includes(q.key)), ...pool.filter(q => !miss.includes(q.key))]; const got = [], used = new Set(); for (const q of pool) if (got.length < Z.pick[i] && (q.k !== 'find' || !used.has(q.w[0]) || g.length <= Z.pick[i])) { got.push(q); if (q.k === 'find') used.add(q.w[0]); } out.push(...got); }); return out; }

const who = (G, Z) => G.P.figs.find(f => f.key === Z.npc);
function eraView(G, y) { const P = G.P; G.scope(!!y); P.scoped(!!y); P.setEra(y || P.today); if (y) G.stage.frame({ yaw: 0, ...P.views[y], fov: 50, exact: 1, follow: null }, .9); }
const unring = G => { G.rgT = 0; if (G.rg) G.rg.visible = false; };

// one question. Returns true or false.
async function ask(G, q, f, first, rv) {
  G.q = q; G.phase = 'ask'; if (G.auto) return !!await G.auto({ kind: 'quiz', q, rv }); const P = G.P, U = G.ui, pickOne = async (yes, no, o) => { const L = mix([yes, ...no]), i = await U.choose(L, o), ok = L[i] === yes; U.mark(i, ok); return ok; };
  if (q.look) G.look(q.look); else if (/say|mean|pic|fact/.test(q.k) && f.root && P.walk) G.two(f);
  if (q.k === 'find') { if (q.view) G.stage.frame(q.view, 1.4); else if (P.walk) G.wide({ dist: 11.4, pitch: .2, y: 1.75 }); else if (P.compass) G.stage.frame({ t: P.compass.clone().add(V(-.05, 0, .1)), pitch: .98, yaw: 0, dist: 8.25 }, 1.1); await G.say(f, q.q, { hold: true, look: false, noface: true }); G.canWalk = !!P.walk && !q.view; G.want = null; let h = null, done = false; const tip = first && P.walk && !q.view ? `Tap it, then press ${isKana() ? 'the red button' : L.ui.here} You can walk around to look.` : ''; const show = () => { U.mode({ next: !!h }); U.btn(L.ui.here); U.hint(h ? '' : tip); }; show(); U.until('next').then(() => { done = true; const t = G.taking; G.taking = null; t?.(null); }); while (!done) { const r = await G.take(); if (!r || done) break; if (r.fig) continue; h = r; G.ring(r.t.wide ? r.at : h.t.at || h.at, 1e5); show(); } unring(G); return h?.id === q.id || (!!P.things[q.id]?.same && h?.t.word === P.things[q.id].word); }
  if (q.k === 'name') { const T = P.things[q.id]; await G.say(f, L.p.what, { hold: true, look: T, point: T }); G.ring(T.at, 1e5); const ok = await pickOne(the(q.w[0]), q.no.map(the), { es: 1 }); unring(G); f.point?.(null); return ok; }
  if (q.k === 'pic') { await G.say(f, L.p.just(the(q.w[0])), { hold: true, look: false }); return pickOne(q.i, q.no, { pics: 1 }); }
  if (q.k === 'mean') { await G.say(f, q.t, { hold: true, look: false }); return pickOne(q.yes, q.no); }
  if (q.k === 'fact') { U.prompt(q.en); return pickOne(q.yes, q.no, { es: q.es, quiet: 1 }); }
  if (q.k === 'era') { eraView(G, q.y); U.prompt(q.en); const ok = await pickOne(q.yes, q.no, { es: 1, quiet: 1 }); eraView(G); return ok; }
  if (q.k === 'say') { U.prompt(q.en); const p = U.compose({ f, tray: mix(q.tray), model: q.model, accept: q.accept, quiet: 1 }); const raw = await p, t = norm(raw); U.line(L.ui.you, L.p.tidy(t, raw)); U.mode({ slow: false }); await G.wait(500); return !!q.accept(t); }
  if (q.k === 'count') { return order(G, f, [q.need], q.q, [], '', true); }
  if (q.k === 'pin') { const st = G.stage; await P.ready4pin?.(); if (P.pinView) st.frame(P.pinView, 1.1); await G.say(f, q.q, { hold: true, look: false, noface: true }); let pinned = null; const tip = P.pinTip || 'Slide your finger over the land.', arm = () => { U.mode({ next: !!pinned }); U.btn(L.ui.here); }; arm(); U.hint(tip); const stop = P.pinning(G, h => { const was = pinned; pinned = h; if (!was) arm(); U.hint(P.pinSays?.(h) || (h.m < 0 ? 'the sea' : h.m.toLocaleString('en-US') + ' m above the sea')); }); await U.until('next'); stop(); return P.pinRight(q, pinned); }
}
// the answer, shown properly: where it is, what it's called, what it means
async function show(G, q, f) { if (G.auto) return; G.phase = 'show'; const P = G.P, U = G.ui, T = q.id && P.things[q.id], A = ans(q), en = A[1], next = async () => { await U.next(); unring(G); };
  if (T) { G.look(T.look ? T : { look: { t: T.at, dist: P.walk ? 6.5 : 7.5, pitch: P.walk ? .25 : .95 } }); const x = q.id.startsWith('cubeta') ? T.word : A[0]; await G.say(f, L.p.look(x), { hold: true, look: false, point: P.walk ? T : null, noface: true }); U.hint(Up(q.id.startsWith('cubeta') ? LEX[T.word].en : en) + '.'); G.ring(T.at, 1e5); await next(); f.point?.(null); return; }
  if (q.k === 'pic') { await U.word(q.w[0], { force: 1 }); return; }
  if (q.k === 'era') { eraView(G, q.y); U.prompt(NOTES[q.y].y); U.hint(NOTES[q.y].t + '. ' + NOTES[q.y].b.split('. ')[0] + '.'); await next(); eraView(G); return; }
  if (q.k === 'fact') { if (q.look) G.look(q.look); U.prompt(q.en); U.hint(`${Up(String(q.yes))}. ${q.why}`); await next(); return; }
  if (q.k === 'pin') { const undo = P.pinShow(G, q.at); await G.say(f, L.p.here(A[0]), { hold: true, look: false, noface: true }); U.hint(Up(en).replace(/\.?$/, '.')); await next(); undo(); return; }
  if (q.k === 'say') { if (q.look) G.look(q.look); await G.say(G.you || { key: 'yo', o: { name: L.ui.you } }, q.model, { hold: true, look: false, noface: true }); U.hint(q.en); await next(); return; }
  await G.say(f, q.k === 'count' ? L.stand.spell(q.need) : q.t, { hold: true, look: false }); U.hint(Up(en).replace(/([^.?!])$/, '$1.')); await next(); }

const said = async (G, f, ok) => { G.phase = 'said'; ok ? G.voice.learn(2) : G.voice.no(); f.mood?.(ok ? 'yes' : 'no'); if (!G.fast) await new Promise(r => setTimeout(r, 850)); };
const credit = (G, q) => { if (q.w.length) G.learn(q.w, q.k === 'say' ? 'said' : 'did', G.P.things[q.id]?.at); };
async function review(G, Z, miss) { const f = who(G, Z), U = G.ui; for (let i = 0; i < miss.length; i++) for (;;) { U.marks({ label: `Review ${i + 1} of ${miss.length}` }); await show(G, miss[i], f); const ok = await ask(G, miss[i], f, true, true); await said(G, f, ok); if (ok) { credit(G, miss[i]); break; } } U.marks(null); }

export async function quiz(G, id) { const Z = L.quiz[id], U = G.ui, f = who(G, Z), rec = (G.s.quiz ||= {})[id] ||= { tries: 0, miss: [] }, P = G.P, free = G.free; U.testing = true; const things = [];
  if (P.quizOn) P.quizOn(things, f);
  else if (!G.fast && P.walk) { Z.before?.(G, f); await G.approach({ fig: f }); }
  await G.say(f, L.p.exam, { mood: 'yes', look: P.walk ? undefined : false, noface: !P.walk });
  for (;;) { const set = draw(Z, rec.miss), n = set.length, got = []; if (await U.ask(`<em lang="${L.code}">${ruby(id === 'final' ? L.finalWord : L.ui.exam, esc)}</em><h2 lang="${L.code}">${ruby(Z.t, esc)}</h2><p>${n} questions about ${Z.en}. Get ${need(n)} right to pass.</p><p>You get one try at each, and no hints. The colors of anything you miss will drain away until you review it.</p>`, [['Start', 1], ...(rec.tries ? [['Not now', 0]] : [])]) === 0) break;
    for (let i = 0; i < n; i++) { U.marks({ got, n }); const ok = await ask(G, set[i], f, !set.slice(0, i).some(q => q.k === set[i].k)); got.push(ok); U.marks({ got, n }); await said(G, f, ok); if (ok) credit(G, set[i]); else G.drain(set[i].w); }
    const right = got.filter(Boolean).length, pass = right >= need(n), miss = set.filter((_, i) => !got[i]); rec.tries++; rec.pass ||= pass; if (right / n >= (rec.best || 0) / (rec.of || 1)) { rec.best = right; rec.of = n; } rec.miss = miss.map(q => q.key); G.save(); U.marks(null); if (pass) { G.voice.big(); f.mood?.('joy', 2); }
    const list = miss.length ? `<ul class="ms">${miss.map(q => `<li><b lang="${L.code}">${ruby(String(ans(q)[0]), esc)}</b> ${esc(ans(q)[1])}</li>`).join('')}</ul>` : ''; U.show(false);
    const go = await U.ask(`<em lang="${L.code}">${ruby(Z.t, esc)}</em><div class="vd ${pass ? 'y' : 'n'}"><b lang="${L.code}">${ruby(pass ? L.ui.pass : L.ui.fail, esc)}</b></div><p class="sc"><b>${right}</b> of ${n} right. ${pass ? 'You passed.' : `You needed ${need(n)}.`}</p>${list ? `<p>${miss.length === 1 ? 'You missed this one:' : 'You missed these:'}</p>` + list : ''}`, miss.length ? pass ? [['Review', 'r'], ['Keep going', 'go']] : [['Review', 'r'], ['Skip for now', 'go']] : [['Keep going', 'go']]);
    if (go === 'go') break; await review(G, Z, miss); rec.reviewed = true; G.save(); U.show(false); if (pass) break; if (await U.ask(`<em lang="${L.code}">${ruby(Z.t, esc)}</em><h2>Color’s back</h2><p>You’ve been through everything you missed. Take the quiz again and you’ll see those ones first.</p>`, [['Try again', 1], ['Keep going', 0]]) === 0) break; }
  U.testing = false; U.marks(null); for (const w of things) delete P.things[w]; P.quizOff?.(); G.free = free; if (P.walk && !G.fast) G.wide(); }

// go wherever the quiz takes place, then take it
export async function visit(G, id) { const Z = L.quiz[id], D = L.places[Z.place]; if (G.stage.placeName !== Z.place) await G.ui.fade(D.name, '', async () => { await G.make(Z.place); G.replay(Z.place); await G.go(Z.place, D.at, D.yaw ?? Math.PI); if (!G.P.walk && D.view) G.stage.frame(D.view, 1, true); }); await quiz(G, id); }
export const quizList = G => L.order.map(id => { const Z = L.quiz[id], i = G.beats.findIndex(b => b.quiz === id); return { id, t: Z.t, en: Z.en, open: G.s.beat >= i, ...(G.s.quiz?.[id] || {}) }; });
export function addQuizzes(p) { if (p.ready) return p; p.ready = true; for (const z of p.order) { let i = 0; for (const g of p.quiz[z].q) for (const q of g) q.key = z + i++; const at = p.beats.findIndex(b => b.id === p.quiz[z].after), last = z === p.order[p.order.length - 1]; p.beats.splice(at + 1, 0, { id: 'q-' + z, quiz: z, place: p.quiz[z].place, async run(G) { await quiz(G, z); if (last) await p.finale(G); } }); } return p; }
