// After the story the whole country stays open: walk, touch, ask, run errands, or go somewhere else.
import { V } from './clay.js';
import { L, LEX, norm } from './lang.js';
import { $ } from './ui.js';
import { visit } from './quiz.js';
import { order } from './acts.js';

export async function goPlace(G, n) { const D = L.places[n]; await G.ui.fade(D.name, '', async () => { await G.make(n); G.replay(n); await G.go(n, D.at, D.yaw ?? Math.PI); }); }
export async function freeRoam(G) { G.free = true; if (!G.P.walk) await goPlace(G, L.home);
  let tip = 'Tap the ground to walk, or hold your finger down to keep walking. Touch anything to ask about it. Tap the place name to travel.'; for (;;) { const P = G.P, near = () => P.figs.filter(f => f !== G.you).sort((a, b) => a.pos.distanceTo(G.you.pos) - b.pos.distanceTo(G.you.pos))[0]; G.canWalk = true; G.ui.line(L.ui.you, L.p.now); G.ui.hint(tip); G.ui.mode({ slow: false }); if (!tip) G.ui.show(false); if (tip) G.wide(); else G.trail(); if (G.auto) return; G.job = { roam: 1 }; const h = await G.take(); G.job = null; tip = ''; if (h.quiz) { await visit(G, h.quiz); if (!G.P.walk) await goPlace(G, L.home); continue; } if (h.travel) { await goPlace(G, h.travel); continue; }
    await G.approach(h); if (h.fig) { await practice(G, h.fig); continue; } const w = h.t.word; if (!LEX[w]) continue; const f = near(); await G.me(L.p.what); await G.say(f, L.p.is(h.t), { look: h.t.look ? h.t : false, noface: false }); G.learn([w, L.p.whatId], 'did', h.t.at); } }

// Endless small errands, built from the words that most need using.
async function practice(G, f) { const P = G.P, T = P.things, age = i => (G.faded(i) ? 0 : 1) * 1e14 + (G.s.lex[i]?.t || 0), pool = Object.keys(T).filter(k => LEX[T[k].word] && T[k].obj?.visible !== false && !/^s:/.test(k) && !T[k].quiet).sort((a, b) => age(T[a].word) - age(T[b].word) || Math.random() - .5); await G.say(f, L.p.hi, { mood: 'wave' }); if (!G.s.seen[f.key]) G.greet(f);
  for (let i = 0; i < 3; i++) { const id = pool[i * 2 % pool.length], t = T[id], w = LEX[t.word]; if (f.key === L.stand.who && i !== 1 && P.stall) { const e = L.stand.errand(); await order(G, f, [e.need], e.q, [...e.need.map(n => T[n[0]].word), ...e.words], 'Count both kinds.'); continue; }
    if (i % 2 === 0) { const q = L.p.where(t); G.wide({ dist: 10.5, pitch: .25 }); await G.say(f, q, { hold: true, look: false }); const h = await G.tap({ f, ok: t.adj ? id : (h => h.t?.word === t.word), q, stay: true, hint: `Find: ${w.en}${t.adj ? ', ' + t.adj : ''}.` }); G.learn([t.word], 'did', h.at); await G.say(f, L.p.good, { mood: 'yes', look: t.look ? t : undefined }); }
    else { const q = L.p.what; await G.say(f, q, { hold: true, look: t.look ? t : { look: { t: t.at, dist: 5, pitch: .3 } }, point: t }); const others = [...new Set(pool.map(k => T[k].word).filter(x => x !== t.word && LEX[x].g === w.g))], N = L.p.nameIt(t, others); await G.speak({ f, q, ...N, hint: `Say what it is: ${w.en}.`, at: t.at, accept: x => x.includes(norm(w.es)) }); await G.say(f, L.p.yesIs(t), { mood: 'yes', look: false }); } } await G.say(f, L.p.bye, { mood: 'wave' }); }
