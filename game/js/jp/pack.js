// Japan, in Japanese: the port of Nagasaki.
import { V } from '../clay.js';
import { LEX, NOTES, GLOSS, NUM } from './words.js';
import { BEATS, finale } from './story.js';
import { QUIZ, ORDER } from './quiz.js';
import { english } from './en.js';
import { nagasaki } from './nagasaki.js';
const word = t => LEX[t.word].es.replace('～ ', ''), nameOf = t => LEX[t.word] ? word(t) : null, seq = n => Array.from({ length: n }, (_, i) => NUM[i + 1]).join('、 ');
export default {
  id: 'jp', code: 'ja', bcp: 'ja-JP', langName: 'Japanese', script: 'kana', LEX, NOTES, GLOSS, NUM, voices: 'jp/', friend: 'あなた', the: id => LEX[id].es,
  ui: { you: 'わたし', next: 'つぎ', here: 'ここ！', done: 'できた！', pass: 'ごうかく', fail: 'ふごうかく', exam: 'しけん', sea: 'うみ', type: 'ここ_に かいて' }, finalWord: 'ながさき',
  verbs: /です|ください|こんにちは|ありがとう|はじめまして|いいえ|はい|また|いただきます|どうぞ|^_/, nameTile: /^～ です$/, townTile: /^$/, needsMore: /^～|^_/, myName: n => n + ' です', nameFirst: true,
  sex: { yo: 'm', haru: 'f', ume: 'f', kenji: 'm' }, names: { haru: 'ハル', ume: 'ウメ', kenji: 'ケンジ' }, first: ['yo', 'haru'], later: ['kenji', 'ume'], reader: 'haru', people: ['yo', 'haru', 'ume', 'kenji'],
  looks: { kasutera: 'kasutera', pan: 'pan', konpeito: 'konpeito', mikan: 'mikan', ocha: 'ocha', togarashi: 'togarashi', tane: 'tane', mizu: 'agua' },
  pics: [['kasutera'], ['pan'], ['konpeito'], ['mikan'], ['ocha'], ['togarashi'], ['tane'], ['agua']],
  english, nameOf, counts: ['', 'ひとつ', 'ふたつ', 'みっつ', 'よっつ', 'いつつ', 'むっつ', 'ななつ', 'やっつ', 'ここのつ'],
  stand: { keys: ['kasutera', 'pan', 'konpeito', 'mikan', 'ocha', 'togarashi', 'ie'], probe: 'kasutera', who: 'ume', count: n => NUM[n], right: need => need.map(n => n[2]).join('、 ') + '。 ありがとう！', short: ([, n, name]) => `いいえ。 ${name}。 ${n > 1 ? seq(n) + '。' : ''}`.trim(), spell: need => need.map(n => n[2] + (n[1] > 1 ? '。 ' + seq(n[1]) : '')).join('。 ') + '。',
    errand() { const M = [['m:kasutera', 'カステラ'], ['m:pan', 'パン'], ['m:mikan', 'みかん'], ['m:ocha', 'おちゃ'], ['m:togarashi', 'とうがらし']].sort(() => Math.random() - .5), a = 1 + (Math.random() * 5 | 0), b = 1 + (Math.random() * 5 | 0); return { need: [[M[0][0], a, `${M[0][1]} ${NUM[a]}`], [M[1][0], b, `${M[1][1]} ${NUM[b]}`]], q: `${M[0][1]}_を ${NUM[a]}_と、 ${M[1][1]}_を ${NUM[b]} ください。`, words: ['', 'hitotsu', 'futatsu', 'mittsu', 'yottsu', 'itsutsu'].filter((w, i) => i === a || i === b) }; } },
  p: {
    no: (x, q) => x ? `いいえ。 それ_は ${x} です。 ${q || ''}`.trim() : `いいえ。 ${q || ''}`.trim(), tidy: (t, raw) => raw.replace(/([^。.?!？！])$/, '$1。'), what: 'これ_は なん です_か。', whatId: 'nan', is: t => `${word(t)} です。`, yesIs: t => `はい、 ${word(t)} です。`, just: x => x.replace('～ ', '') + '。', look: x => `みて。 ${x.replace('～ ', '')} です。`, here: x => `${x}。 ここ です。`, now: 'つぎ_は？', exam: '{n}さん、 しけん です。', hi: 'こんにちは、 {n}さん！', bye: 'ありがとう、 {n}さん！ じゃあ、 また。', good: 'はい！ よく できました。', dir: { w: 'もっと にし です。', e: 'もっと ひがし です。', n: 'もっと きた です。', s: 'もっと みなみ です。' },
    where: t => LEX[t.word].g === 'colour' ? `${word(t)}_を ください。` : `${word(t)}_は どこ です_か。`, nameIt: (t, others) => ({ tray: [...[t.word, ...others].slice(0, 5).map(x => LEX[x].es).sort(), 'です'], model: `${word(t)} です`, parts: [word(t), 'です'] }),
    async other(G, f, t, o) { const say = (x, q = {}) => G.say(f, x, { auto: 1300, look: false, ...q }); let m; if (/wakarima|yuk+uri|mo ichido/.test(t)) await say('だいじょうぶ。 ゆっくり。'); else if ((m = t.match(/^(.+?)( wa)? doko/))) { const { norm } = await import('../lang.js'), id = Object.keys(LEX).find(k => norm(LEX[k].es) === m[1] || k === m[1]), th = id && G.thingOf(id); if (th) { await say('あそこ です。', { look: th, point: th }); G.learn([id, 'doko'], 'said', th.at); } else await say('え？ わかりません。', { mood: 'huh' }); } else if (/^kon+ichi/.test(t)) await say('こんにちは！', { mood: 'wave' }); else if (/^arigato/.test(t)) { await say('どういたしまして。'); G.learn('doitashimashite'); } else { f.mood('huh'); G.voice.no(); await say(o.recast?.(t) || 'え？ わかりません。'); } },
  },
  splice(s, one, bare) { let m; if ((m = s.match(/^(はい|いいえ)、 (.+)$/)) && one(m[2]) && one(m[1] + '。')) return [[one(m[1] + '。'), .12], [one(m[2]), .2]]; const L = s.replace(/[。！]$/, '').split(/、 ?/); if (L.length > 1 && L.every(q => one(q))) return L.map((q, i) => [one(q), i < L.length - 1 ? .06 : .2]); return null; },
  tune: { base: 220, step: 2700, keep: .8, ring: 2.4, hits: [[0, 0, .24], [340, 3, .12], [680, 2, .14], [1360, 4, .13], [1700, 1, .11], [2040, 2, .10]], ch: [[0, 1, 5, 7, 12], [5, 7, 8, 12, 17], [0, 5, 7, 8, 13], [7, 8, 12, 13, 19]], type: 'koto' },
  places: { nagasaki: { name: 'ながさき', make: nagasaki, at: [-.4, 0, 5.2], sea: [.42, 520], first: { t: V(-.6, 1.5, .8), yaw: 0, pitch: .2, dist: 10.4 }, after(G, P) { P.onfly = () => G.voice.flap?.(); } }, globe: { name: 'ちきゅう', sea: [.04, 520] } },
  beats: BEATS, quiz: QUIZ, order: ORDER, finale, home: 'nagasaki',
};
