// Mexico, in Mexican Spanish: a seed carried from the harbor of Veracruz up to Xalapa.
import { V } from '../clay.js';
import { LEX, NOTES, GLOSS, NUM } from './words.js';
import { L, NUM as N, the } from '../lang.js';
import { BEATS, finale } from './story.js';
import { QUIZ, ORDER } from './quiz.js';
import { english } from './en.js';
import { veracruz } from './veracruz.js';
import { relief, TOWN } from './relief.js';
import { xalapa } from './xalapa.js';
import { Cat, Flock } from '../critters.js';

const up = s => s.charAt(0).toUpperCase() + s.slice(1), Ql = w => /^(que|donde|cuanto|como|de donde)\b/.test(w);
const nameOf = t => { const w = LEX[t.word]; if (!w) return null; if (t.word === 'mar') return 'el mar'; if (/^(lluvia|sal|agua|tierra|leche)$/.test(t.word)) return w.es; return w.g === 'colour' ? w.es : w.a ? (/^a$|^la$/.test(w.a) ? 'una ' : 'un ') + w.es : w.es; };
const NARY = n => n === 1 ? 'uno' : NUM[n];

export default {
  id: 'mx', code: 'es', bcp: 'es-MX', langName: 'Spanish', LEX, NOTES, GLOSS, NUM, voices: '', friend: 'amigo', old: ['hola', 'barco', 'color', 'donde', 'semilla', 'cafe', 'nieves', 'catalejo', 'subida', 'mapa', 'lluvia', 'mercado', 'compra', 'salsa', 'cabeza', 'planta'],
  ui: { you: 'Tú', next: 'Sigue', here: '¡Aquí!', done: '¡Listo!', pass: 'Aprobado', fail: 'Reprobado', exam: 'Examen', sea: 'el mar', type: 'Escribe aquí' }, finalWord: 'Xalapa',
  verbs: /^(quiero|dame|voy a|tengo|es|son|pon|soy|¿.*|me llamo|hola|gracias|sí|no|de nada|adiós|buenos días|buenas tardes)/i, nameTile: /^me llamo$/i, townTile: /^soy de$/i, needsMore: /…$|^soy de$|^me llamo$/i, myName: n => 'Me llamo ' + n,
  sex: { yo: 'm', chema: 'm', nacho: 'm', lupita: 'f', nieves: 'f', rosa: 'f', itzel: 'f' }, names: { chema: 'Chema', lupita: 'Lupita', nieves: 'Doña Nieves', nacho: 'Nacho', rosa: 'Rosa', itzel: 'Itzel' }, first: ['yo', 'chema'], later: ['lupita', 'nieves', 'nacho', 'rosa', 'itzel'], reader: 'itzel',
  people: ['yo', 'chema', 'lupita', 'nieves'], peopleLater: ['nacho', 'rosa', 'itzel'],
  looks: { tomate: 'tomate', chile: 'chile', aguacate: 'aguacate', limón: 'limon', sal: 'sal', semilla: 'semilla', leche: 'jarra', vainilla: 'vainilla', agua: 'agua', vaso: 'cafe', café: 'granos' },
  pics: [['cafe'], ['jarra'], ['semilla'], ['tomate'], ['chile'], ['aguacate'], ['limon'], ['sal'], ['vainilla'], ['granos'], ['pescado'], ['agua'], ['chile', '#3f8c35', 'chileverde'], ['chile', '#c4231a', 'chilerojo'], ['cafe', 1, 'lechero']],
  english, nameOf, counts: ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'],
  stand: { keys: ['mercado', 'tomate', 'chile', 'aguacate', 'limón', 'sal'], probe: 'chile', who: 'rosa', count: NARY, right: need => `¡${up(need.map(n => n[2]).join(' y '))}! Gracias.`, short: ([, n, name]) => `No. ${up(name)}. ${n > 1 ? Array.from({ length: n }, (_, k) => k ? NUM[k + 1] : 'Uno').join(', ') + '.' : ''}`.trim(), spell: need => need.map(n => up(n[2]) + (n[1] > 1 ? ': ' + Array.from({ length: n[1] }, (_, i) => i ? NUM[i + 1] : 'uno').join(', ') : '')).join('. ') + '.',
    errand() { const M = [['m:tomate', 'tomate', 'tomates'], ['m:chileverde', 'chile verde', 'chiles verdes'], ['m:chilerojo', 'chile rojo', 'chiles rojos'], ['m:aguacate', 'aguacate', 'aguacates'], ['m:limon', 'limón', 'limones']].sort(() => Math.random() - .5), a = 1 + (Math.random() * 5 | 0), b = 1 + (Math.random() * 5 | 0), nm = (m, n) => `${NUM[n]} ${n > 1 ? m[2] : m[1]}`; return { need: [[M[0][0], a, nm(M[0], a)], [M[1][0], b, nm(M[1], b)]], q: `Dame ${nm(M[0], a)} y ${nm(M[1], b)}.`, words: [NARY(a)] }; } },
  // the small talk that holds everything together
  p: {
    no: (x, q) => x ? `No. Eso es ${x}. ${q || ''}`.trim() : `No. ${q || ''}`.trim(), tidy: (t, raw) => raw.replace(/([^.?!])$/, Ql(t) ? '$1?' : '$1.').replace(/^(que|qué|donde|dónde|cuanto|cuánto|cómo|como)\b/i, m => '¿' + m),
    what: '¿Qué es esto?', whatId: 'qué es esto', is: t => LEX[t.word].g === 'colour' ? `Es ${t.word}.` : `Es ${nameOf(t)}.`, yesIs: t => `Sí, es ${nameOf(t)}.`, just: x => up(x) + '.', look: x => `Mira. ${up(x)}.`, here: x => x.replace(/\.$/, '') + '. Aquí.', now: '¿Y ahora?', exam: '{n}, ahora… un examen.', hi: '¡Hola, {n}!', bye: '¡Gracias, {n}! Hasta luego.', good: '¡Sí! Muy bien.',
    where: t => LEX[t.word].g === 'colour' ? `Quiero ${LEX[t.word].es}.` : t.adj ? `¿Dónde está la casa ${t.adj}?` : `¿Dónde está ${the(t.word)}?`,
    nameIt: (t, others) => ({ tray: ['es', 'un', 'una', ...[t.word, ...others].slice(0, 5).map(x => LEX[x].es).sort()], model: `Es ${LEX[t.word].g === 'colour' ? '' : LEX[t.word].a === 'la' ? 'una ' : 'un '}${LEX[t.word].es}` }),
    // anything sensible you say gets a sensible answer, even when it isn't what was asked
    async other(G, f, t, o) { const say = (x, q = {}) => G.say(f, x, { auto: 1300, look: false, ...q }), key = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); let m; if (/no entiendo|otra vez|despacio|no se\b/.test(t)) { G.learn(['no'], 'said'); await say(o.q ? 'Claro, despacio. ' + o.q : 'Claro.', { rate: .65 }); } else if ((m = t.match(/donde esta(?:n)? (?:el |la |los |las )?(.+)/))) { const id = Object.keys(LEX).find(k => key(LEX[k].es) === m[1] || key(k) === m[1]), th = id && G.thingOf(id); if (th) { await say(`¡Allí! Ese es ${the(id)}.`, { look: th, point: th }); G.learn([id, 'dónde está'], 'said', th.at); } else await say('No sé.', { mood: 'huh' }); }
      else if (/^(hola|buen)/.test(t) && !/^(hola|buen)/i.test(o.model)) await say('¡Hola!', { mood: 'wave' }); else if (/^gracias/.test(t)) await say('De nada.'); else { f.mood('huh'); G.voice.no(); await say(o.recast?.(t) || '¿Cómo? No entiendo.'); } },
  },
  // how a line can be put together from shorter recordings
  splice(s, one, bare) { let m; if ((m = s.match(/^(No|Sí), (.+)$/)) && one(m[2]) && one(m[1] + '.')) return [[one(m[1] + '.'), .1], [one(m[2]), .2]]; if ((m = s.match(/^([¡]?)(Dame )?(.+?) y (.+?)[.!]$/i)) && one((m[2] || '') + m[3]) && one('y ' + m[4])) return [[one((m[2] || '') + m[3]), 0], [one('y ' + m[4]), .2]]; return null; },
  places: {
    veracruz: { name: 'Veracruz', make: veracruz, at: [.4, 0, 4.6], sea: [.5, 520], after(G, P) { const find = (g, k) => { let r; P.root.traverse(o => { if (o.isMesh && o.parent.name === g && o.material.userData.key === k) r = o; }); return r; }, away = P.root.children.filter(o => ['burros', 'palmas', 'picado', 'suelo', 'trastos'].includes(o.name)); P.today = 'hoy'; P.things.mar.wide = P.things.mar.same = 1; { const f = new Flock(G.shop, { key: 'gaviota', n: 7, at: [2.6, 5.4], r: 1.5, coat: '#39343a', neck: '#2f3a44', wing: '#4a444c', beak: '#2a2422' }); P.root.add(f.root); const c = new Cat(G.shop, { key: 'casa', coat: (x, y, z) => Math.sin(z * 88 + Math.sin(x * 30)) > .45 ? '#8a5a34' : '#b98650', belly: '#efe0c4', pos: [-2.6, 0, 6.6], yaw: .9, pose: 'lie', home: [-1.6, 6.2, 1.8] }); P.root.add(c.root); const k0 = P.tick; P.tick = dt => { k0(dt); const p = key => G.shop.keys.get(key)?.p || 0; f.tick(dt, P.you, p('gaviota'), () => G.voice.flap()); c.tick(dt, P.you, p('casa')); f.root.visible = c.root.visible = !P.away; }; }
      P.things['casa:azul'] = { word: 'casa', adj: 'azul', obj: find('casasDer', 'azul'), at: V(9.2, 2.6, 2.8), look: { t: V(7.2, 2.2, 2.2), dist: 9.5, pitch: .16, yaw: -.35 } }; P.things['casa:amarilla'] = { word: 'casa', adj: 'amarilla', obj: find('casasDer', 'amarillo'), at: V(9.2, 2.6, 7.2) }; P.things['casa:roja'] = { word: 'casa', adj: 'roja', obj: find('casasDer', 'rojo'), at: V(13.6, 2.6, -1) }; P.things['casa:rosa'] = { word: 'casa', adj: 'rosa', obj: find('casasIzq', 'casa'), at: V(-6.4, 3.4, 3.6) };
      P.scoped = on => { P.away = on; for (const f of P.figs) f.root.visible = !on; P.boat.visible = !on; for (const k in P.buckets) P.buckets[k].visible = !on; away.forEach(o => o.visible = !on); }; } },
    relief: { name: 'La subida', make: relief, sea: [.04, 520], view: { t: V(-1.7, 0, -.5), pitch: .9, yaw: 0, dist: 11.5 }, after(G, P) { let keep = null; P.pinView = { t: V(-1.5, 0, -.5), pitch: .95, yaw: 0, dist: 10.4 };
      P.pinning = (G, got) => { const st = G.stage, move = n => { const h = P.hit(st.ray(n)); if (!h) return; P.pin.visible = true; P.pin.position.copy(h.p); got(h); }, k = st.onTap; st.onDown = move; st.onDrag = n => { move(n); return true; }; st.onTap = null; return () => { st.onDown = st.onDrag = null; st.onTap = k; P.pin.visible = false; }; };
      P.pinRight = (q, p) => { const [a, b] = TOWN[q.at], d = Math.hypot((p.lon - a) * .94, p.lat - b); return d < q.r && (!q.low || (p.m >= 0 && p.m < 900)) && (!q.mid || (p.m >= 850 && p.m <= 1850)) && (q.at === 'veracruz' || p.m >= 0); };
      P.pinShow = (G, at) => { const p = P.at(...TOWN[at]); G.stage.frame({ t: p, pitch: .8, yaw: 0, dist: 5.4 }, 1.1); if (P.marks[at]) P.raise(at); G.ring(P.at(...TOWN[at], .25), 1e5); return () => { if (P.marks[at]) P.raise(at, false); }; };
      P.quizOn = (things, f) => { keep = { ...P.pop }; for (const m in P.marks) P.raise(m, false); for (const [w, x, z] of [['norte', 0, -1], ['sur', 0, 1], ['este', 1, 0], ['oeste', -1, 0]]) { P.things[w] = { word: w, obj: P.root.children.find(o => o.name === 'rosa').children.find(m => m.material.userData.key === w), at: P.compass.clone().add(V(x * .95, .1, z * .95)) }; things.push(w); } f.root.visible = true; };
      P.quizOff = () => { for (const m in keep) P.raise(m, !!keep[m]); }; } },
    xalapa: { name: 'Xalapa', make: xalapa, at: [-.4, 0, 4.4], sea: [.32, 2600] },
  },
  beats: BEATS, quiz: QUIZ, order: ORDER, finale, home: 'xalapa',
};
QUIZ.final.before = (G, f) => f.pos.set(-3.85, 0, 3.9);
