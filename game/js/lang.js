// The language being learned right now. Each country brings a pack; everything that reads or writes words goes through here.
export let L = null, LEX = {}, NOTES = {}, NUM = [], GLOSS = {}; let FORMS = [], RE = /[a-zà-ÿ]/i;
const strip = s => s.replace(/[¿?¡!.,;:…"“”。、？！「」～]/g, ' ').replace(/\s+/g, ' ').trim();
const latin = {
  norm: s => strip(s.toLowerCase().normalize('NFD').replace(/n\u0303/g, 'ñ').replace(/[\u0300-\u036f]/g, '')),
  // Split a line into plain text and words we can look up.
  tokens(line) {
    const out = [], low = line.toLowerCase(), is = c => RE.test(c || ''); let i = 0, buf = ''; const push = t => { if (buf) out.push({ t: buf }); buf = ''; out.push(t); };
    while (i < line.length) { let hit = null; if (is(line[i]) && !is(line[i - 1])) for (const [f, id] of FORMS) if (low.startsWith(f, i) && !is(line[i + f.length])) { hit = [f, id]; break; }
      if (hit) { push({ t: line.substr(i, hit[0].length), id: hit[1] }); i += hit[0].length; } else if (is(line[i]) && !is(line[i - 1])) { let j = i; while (is(line[j])) j++; const w = line.slice(i, j); gloss(w) ? push({ t: w, w: gloss(w) }) : buf += w; i = j; } else buf += line[i++]; } if (buf) out.push({ t: buf }); return out; },
};
// ---- Japanese: written in kana with a space between words and a low line before a particle (ふね_は), and read back in Latin letters
const K1 = 'あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ぁa ぃi ぅu ぇe ぉo'.split(' ').reduce((m, q) => (m[q[0]] = q.slice(1), m), {}), YO = { 'ゃ': 'a', 'ゅ': 'u', 'ょ': 'o' }, SM = { 'ぁ': 'a', 'ぃ': 'i', 'ぅ': 'u', 'ぇ': 'e', 'ぉ': 'o' }, PART = { 'は': 'wa', 'へ': 'e', 'を': 'o' };
const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
export function romaji(kana, particle) { if (/^こん(にち|ばん)は$/.test(kana)) return kana[2] === 'に' ? 'konnichiwa' : 'konbanwa'; if (particle && PART[kana]) return PART[kana]; const s = hira(kana); let o = '', dbl = false; for (let i = 0; i < s.length; i++) { const c = s[i], n = s[i + 1]; if (c === 'っ') { dbl = true; continue; } if (c === 'ー') { o = o.replace(/([aeiou])$/, (_, v) => ({ a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' })[v]); continue; } let r = K1[c]; if (!r) { o += c; continue; } if (YO[n]) { r = r.slice(0, -1); r = (/sh$|ch$|j$/.test(r) ? r : r + 'y') + YO[n]; i++; } else if (SM[n] && /[ふてでじちし]/.test(c)) { r = r.slice(0, -1) + SM[n]; i++; } if (dbl) { r = (r[0] === 'c' ? 't' : r[0]) + r; dbl = false; } o += r; }
  return o.replace(/ou/g, 'ō').replace(/oo/g, 'ō').replace(/uu/g, 'ū'); }
const flat = r => r.toLowerCase().replace(/ā/g, 'a').replace(/ī/g, 'i').replace(/ū/g, 'u').replace(/ē/g, 'e').replace(/ō/g, 'o').replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u').replace(/aa/g, 'a').replace(/ee/g, 'e').replace(/ii(?=\b)/g, 'i').replace(/tu/g, 'tsu').replace(/si/g, 'shi').replace(/ti/g, 'chi').replace(/wo\b/g, 'o');
const KANA = /[ぁ-ゖァ-ヶー]/;
const kana = {
  // whatever is typed, kana or Latin letters, comes out the same
  norm: s => flat(strip(s).split(/\s+/).map(w => w.split('_').map((q, i) => KANA.test(q) ? romaji(q, i > 0) : q).join(' ')).join(' ')).replace(/\s+/g, ' ').trim(),
  tokens(line) { const out = []; line.split(/(\s+)/).forEach(chunk => { if (!chunk) return; if (/^\s+$/.test(chunk)) { out.push({ t: ' ', gap: 1 }); return; } chunk.split('_').forEach((q, i) => { const m = q.match(/^([「（]?)(.*?)([。、？！…」）.,!?～]*)$/); if (m[1]) out.push({ t: m[1] }); const w = m[2]; if (w) { const id = (i ? FORMS.find(([f]) => f === '_' + w) : null) || FORMS.find(([f]) => f === w); if (id) out.push({ t: w, id: id[1], r: KANA.test(w) ? romaji(w, i > 0) : '' }); else { const g = gloss(i ? '_' + w : w); out.push({ t: w, r: KANA.test(w) ? romaji(w, i > 0) : '', ...(g ? { w: g } : {}) }); } } if (m[3]) out.push({ t: m[3] }); }); }); return out; },
};
let S = latin;
export const isKana = () => S === kana;
export function useLang(p) { L = p; LEX = p.LEX; NOTES = p.NOTES; NUM = p.NUM; GLOSS = p.GLOSS; S = p.script === 'kana' ? kana : latin; FORMS = []; for (const id in LEX) for (const f of (LEX[id].f || [S === kana ? LEX[id].es : id])) FORMS.push([f.toLowerCase(), id]); FORMS.sort((a, b) => b[0].length - a[0].length); }
export const gloss = t => GLOSS[t.toLowerCase().replace(/[¿?¡!.,;:…。、？！]/g, '').trim()] || null;
export const norm = s => S.norm(s), tokens = l => S.tokens(l);
export const idOf = w => { const n = norm(w), f = FORMS.find(([f]) => norm(f) === n); return f ? f[1] : null; };
export const wordsIn = s => { const set = new Set(); for (const t of tokens(s)) if (t.id) set.add(t.id); return [...set]; };
export const the = id => L.the ? L.the(id) : (LEX[id].a ? LEX[id].a + ' ' : '') + LEX[id].es;
// how a piece of the language is written on a button or a card: plain letters, or kana with the reading above
export const show = (s, esc) => S !== kana ? esc(s) : tokens(s).map(t => t.gap ? '<span class="sp"></span>' : t.r ? `<ruby>${esc(t.t)}<rt>${esc(t.r)}</rt></ruby>` : esc(t.t)).join('');
export const read = s => S !== kana ? s : tokens(s).map(t => t.gap ? ' ' : t.t).join('');
