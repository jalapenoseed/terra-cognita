// The whole look of the game lives here. Until a word is learned, what it names is a
// black-ink engraving on old atlas paper. Learning it washes colour in from the point of contact.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = h => new THREE.Color(h);
export const partSeed = { n: 1 }; let seed_ = 20261; export const rnd = () => (seed_ = (seed_ * 16807) % 2147483647) / 2147483647;
export const reseed = n => { seed_ = n; partSeed.n = n % 9973 + 1; };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- tiling noise: R height, G/B slope, A fine grain ----------
function noiseTexture(n = 256) {
  const lattice = p => { const g = Array.from({ length: p * p }, () => rnd()); return (x, y) => {
    const X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y), f = X - i, g2 = Y - j;
    const u = f * f * (3 - 2 * f), v = g2 * g2 * (3 - 2 * g2), a = (i, j) => g[((j % p + p) % p) * p + (i % p + p) % p];
    return lerp(lerp(a(i, j), a(i + 1, j), u), lerp(a(i, j + 1), a(i + 1, j + 1), u), v); }; };
  const oct = [[4, .5], [8, .27], [16, .15], [32, .08]].map(([p, w]) => [lattice(p), w]);
  const fine = lattice(96), h = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = oct.reduce((s, [f, w]) => s + f(x / n, y / n) * w, 0);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    d.set([h[i] * 255, clamp(.5 + dx * 5) * 255, clamp(.5 + dy * 5) * 255, fine(x / n, y / n) * 255], i * 4);
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export const INK = C('#1d1410'), PAPER = C('#e9dcc1');
const enc = c => { const k = c.clone().convertLinearToSRGB(); return new THREE.Vector3(k.r, k.g, k.b); };
export const TEXN = ['plaster', 'coral', 'cobble', 'paver', 'wood', 'rock', 'earth', 'cloth', 'metal', 'leaf', 'skin', 'thatch', 'tile', 'bark', 'hair'];
const texs = {}, white = new THREE.DataTexture(new Uint8Array([128, 128, 128, 200]), 1, 1); white.needsUpdate = true;
export function tex(n) { if (!n) return white; return texs[n] ||= (() => { const t = new THREE.TextureLoader().load(new URL('../tex/' + n + '.webp', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t; })(); }
export const loadTex = () => Promise.all(TEXN.map(n => new Promise(r => { const t = tex(n); const q = () => t.image?.complete || t.image?.width ? r() : setTimeout(q, 40); q(); setTimeout(r, 9000); })));
// metres per repeat, bump depth in metres
const SPEC = { plaster: [3.1, .020], coral: [2.7, .045], cobble: [2.6, .060], paver: [3.0, .030], wood: [1.25, .012], rock: [1.7, .055], earth: [1.1, .035], cloth: [.42, .0022], metal: [.9, .004], leaf: [.5, .008], skin: [.20, .00042], thatch: [.8, .02], tile: [.8, .012], bark: [1.2, .03], hair: [.075, .0022] };
export const shared = { uT: { value: 0 }, uN: { value: noiseTexture() }, uLine: { value: 5.2 }, uPx: { value: 2 }, uInk: { value: enc(INK) }, uPaper: { value: enc(PAPER) }, uFogA: { value: 30 }, uFogB: { value: 95 }, uFogC: { value: new THREE.Vector3(.8, .88, .92) }, uSky: { value: 0 }, uShade: { value: new THREE.Vector3(.36, .34, .52) }, uSat: { value: 1 } };

export const GLSL = `
uniform float uT,uLine,uPx,uFogA,uFogB,uSky; uniform sampler2D uN; uniform vec3 uInk,uPaper,uFogC,uShade;
// one family of engraved lines, swelling with darkness, spacing held constant on screen
float rule(float s,float c){ float fw=max(length(vec2(dFdx(s),dFdy(s))),1e-6); float l=log2(fw*uLine*uPx*.5); float k=floor(l),f=l-k; float P=exp2(k+1.); float px=P/fw; float u=s/P;
 float a=abs(fract(u-.5)-.5)*px, b=abs(fract(u)-.5)*px; float hw=c*uLine*uPx*.29; float w2=hw*(1.-f);
 float i=smoothstep(hw+.75,hw-.75,a)*step(.02,c); float j=smoothstep(w2+.75,w2-.75,b)*step(.03,c*(1.-f)); return max(i,j); }
vec3 film(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 oetf(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
// tone 0 dark .. 1 light -> ink coverage
float engrave(vec3 h,vec3 n,float t){ float flat_=smoothstep(.75,.95,abs(n.y)); float w=(texture2D(uN,h.xz*.09+h.y*.05).r-.5); float d=1.-t;
 float s1=mix(h.y,h.z*.92+h.x*.12,flat_)+w*.12; float s2=(h.x+h.z)*.62+h.y*.72+w*.16; float s3=(h.x+h.z)*.66-h.y*.70+w*.14; if(flat_>.5){ s2=h.x*.8+h.z*.35; s3=h.x*.55-h.z*.75; }
 float a=rule(s1,smoothstep(.10,.92,d)*1.05); float b=rule(s2,smoothstep(.46,1.,d)*.95); float c=rule(s3,smoothstep(.70,1.05,d)*.95); return 1.-(1.-a)*(1.-b*.95)*(1.-c*.95); }
`;
const VERT_HEAD = `
attribute vec4 mis; attribute vec3 lp; attribute vec3 ln; varying vec3 vW; varying vec3 vL; varying vec3 vNL; varying vec3 vNW; varying vec3 vH; varying float vAO; varying float vHS;
uniform float uT; uniform float uP;
`;
const VERT_WAVE = `
vec3 objectNormal = vec3( normal ); float hS=0.;
float live = smoothstep(.15,1.,uP); float T = uT*live;
#ifdef SEA
 vec2 q = position.xz; vec2 g=vec2(0.);
 for(int i=0;i<5;i++){ float fi=float(i); float k=.42+fi*.66; vec2 dir=normalize(vec2(sin(fi*2.3+.6),cos(fi*1.7+.3)));
  float a=.115/(1.+fi*.72); float ph=dot(dir,q)*k*1.35+T*(.75+fi*.28)+fi*1.9; hS+=a*sin(ph); g+=dir*(a*k*1.35*cos(ph)); }
 objectNormal=normalize(vec3(-g.x,1.,-g.y));
#endif
#ifdef USE_TANGENT
 vec3 objectTangent = vec3( tangent.xyz );
#endif
`;
const VERT_POS = `
#include <begin_vertex>
#ifdef SEA
 transformed.y += hS;
#endif
vHS=hS;
#ifndef USE_SKINNING
vec3 wp0=(modelMatrix*vec4(position,1.)).xyz;
transformed.x += sin(T*1.5+wp0.x*.7+wp0.y*.6)*mis.y*.64;
transformed.z += cos(T*1.2+wp0.z*.8+wp0.y*.5)*mis.y*.48;
#endif
vL=lp; vNL=ln; vAO=mis.x;
`;
const VERT_END = `
#include <project_vertex>
{ vec4 q4=vec4(transformed,1.); vec3 n3=objectNormal;
#ifdef USE_INSTANCING
 q4=instanceMatrix*q4; n3=mat3(instanceMatrix)*n3; vL+=instanceMatrix[3].xyz*7.;
#endif
 vW=(modelMatrix*q4).xyz; vNW=normalize(mat3(modelMatrix)*n3); vH=vW;
#ifdef FIG
 vH=lp*1.; vNW=normalize(mat3(modelMatrix)*n3);
#endif
}
`;
const FRAG_HEAD = `
varying vec3 vW; varying vec3 vL; varying vec3 vNL; varying vec3 vNW; varying vec3 vH; varying float vAO; varying float vHS;
uniform float uP,uR,uFade,uGloss,uBump,uAO,uFire,uScale,uId,uPeel,uGrime; uniform vec3 uO; uniform vec2 uB; uniform sampler2D uS,uS2;
layout(location=1) out highp vec4 gInfo;
${GLSL}
float gPaint,gWet,gCav,gInkTone; vec3 gBump; float gRough;
#ifdef BAND
const float uBand=.1332;
#endif
struct Tx{ vec4 c; vec2 dh; };
Tx pl(sampler2D s,vec2 uv){ Tx r; vec2 dx=dFdx(uv),dy=dFdy(uv); r.c=texture2D(s,uv); r.dh=vec2(texture2D(s,uv+dx).a-r.c.a,texture2D(s,uv+dy).a-r.c.a); return r; }
Tx surfTex(sampler2D s,float k){ vec3 w=pow(abs(vNL),vec3(9.)); w/=max(w.x+w.y+w.z,1e-5); Tx a=pl(s,vL.zy*k),b=pl(s,vL.xz*k),c=pl(s,vL.xy*k); Tx r; r.c=a.c*w.x+b.c*w.y+c.c*w.z; r.dh=a.dh*w.x+b.dh*w.y+c.dh*w.z; return r; }
`;
const FRAG_COLOR = `
#include <color_fragment>
{
 #ifdef BAND
  if(vW.y<uB.x||vW.y>=uB.y) discard;
 #endif
 #ifdef CUT
  if(sampledDiffuseColor.a<.5) discard;
 #endif
 vec4 n1=texture2D(uN,vW.xz*.11+vW.yy*vec2(.07,.13)); vec4 n2=texture2D(uN,vW.xz*.47+vW.yy*vec2(.31,.53));
 Tx t=surfTex(uS,1./uScale); vec3 m=t.c.rgb*2.; float cav=(t.c.a-.22)/.78; vec2 dh=t.dh; vec3 pig=diffuseColor.rgb; gRough=uGloss;
 #ifdef PEEL
  { float base=1.-smoothstep(0.,2.4,vW.y); vec4 p1=texture2D(uN,vL.xy*.13+vL.zz*.17+.37); float pm=p1.r*.72+n2.r*.16+(cav-.5)*.10+base*.13; float e=smoothstep(uPeel,uPeel+.012,pm); float rim=smoothstep(uPeel-.03,uPeel,pm)*(1.-e);
    Tx q=surfTex(uS2,1./2.7); vec3 under=q.c.rgb*2.*vec3(.50,.42,.31); pig=mix(pig*(1.-.35*rim),under,e); m=mix(m,vec3(1.),e); cav=mix(cav,(q.c.a-.22)/.78-.12,e); dh=mix(dh+vec2(dFdx(-e),dFdy(-e))*.35,q.dh*1.6,e); gRough=mix(gRough,.95,e); }
 #endif
 pig*=mix(vec3(1.),m,.92);
 pig*=.80+.40*n1.r; pig=mix(pig,pig*vec3(1.08,.98,.86),n2.r*.4);                       // sun and age
 #ifndef SEA
 #ifndef FIG
 { float up=smoothstep(.35,.9,vNW.y); float low=1.-smoothstep(0.,.95,vW.y+.35*n2.r); float strk=texture2D(uN,vec2(vL.x*.9+vL.z*.9,vW.y*.07)).r; float g=uGrime*(low*.55*(1.-up*.7)+smoothstep(.54,.74,strk)*.36*(1.-up)); pig=mix(pig,pig*vec3(.46,.40,.34)+vec3(.012,.012,.006),clamp(g,0.,.8)); }
 #endif
 #endif
 float edge=max(uR*.10,.05); float d=distance(vW,uO); float f=uP*(uR+edge*3.)-d+(n1.r-.5)*edge*3.4+(n2.a-.5)*edge*.7+(cav-.5)*edge*.5;
 gPaint=uP>.999?1.:smoothstep(0.,edge*.16,f)*step(.001,uP); gWet=(1.-smoothstep(0.,edge*.75,f))*gPaint*step(uP,.999);
 float gl=lum(pig); pig=mix(pig,mix(vec3(gl),vec3(.62,.54,.42),.5),uFade*.66); pig*=1.-gWet*.45;
 gInkTone=mix(1.,clamp(pow(gl,.42)*1.12,.42,1.),.55); gCav=mix(1.,smoothstep(.02,.62,cav),.78);
 diffuseColor.rgb=pig*mix(1.,gCav,.55); diffuseColor.a=1.;
 gBump=vec3(dh*uBump,0.);
}
`;
const FRAG_ROUGH = `
#include <roughnessmap_fragment>
roughnessFactor=clamp(gRough+(gCav-.7)*-.25-uFire*.12-gWet*.3,.06,1.);
`;
const FRAG_NORM = `
#include <normal_fragment_maps>
{ vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); vec3 r1=cross(dpy,normal),r2=cross(normal,dpx); float dt=dot(dpx,r1); vec3 gr=sign(dt)*(gBump.x*r1+gBump.y*r2); normal=normalize(abs(dt)*normal-gr); }
#ifdef SEA
{ vec2 q=vW.xz; vec4 a=texture2D(uN,q*.16+uT*vec2(.011,.017)*uP),b=texture2D(uN,q*.41-uT*vec2(.017,.009)*uP); vec3 wn=normalize(vNW+vec3((a.g+b.g-1.)*.9,0.,(a.b+b.b-1.)*.9)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }
#endif
`;
const FRAG_OUT = `
{
 float ao=vAO*mix(1.-uAO,1.,smoothstep(-.02,.8,vW.y+.12)); vec3 Ld=reflectedLight.directDiffuse+reflectedLight.directSpecular, Li=reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular;
 #ifdef USE_FIGL
 #endif
 vec3 lit=Ld*mix(.6,1.,ao)+Li*(.12+ao*.75+ao*ao*.65); lit+=totalEmissiveRadiance;
 vec3 base=max(diffuseColor.rgb,vec3(.004)); float L=lum((reflectedLight.directDiffuse*mix(.6,1.,ao)+reflectedLight.indirectDiffuse*ao)/base*.5)*1.02; // light on white paper
 float tone=clamp(pow(max(L,0.),.50)*1.0+.05,0.,1.)*gInkTone*mix(.6,1.,gCav); float dist=length(vViewPosition); float fg=smoothstep(uFogA,uFogB,dist); fg*=.92;
 #ifdef SEA
  float cr=smoothstep(.04,.2,vHS+(texture2D(uN,vW.xz*.6).r-.5)*.12); tone=mix(tone,.62+.38*cr,.65); float F=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),4.);
  float foam=smoothstep(.135,.21,vHS+(texture2D(uN,vW.xz*1.3+uT*.01).r-.5)*.17)*smoothstep(.35,.6,texture2D(uN,vW.xz*2.3).a+.18); lit=mix(lit,uFogC*uFogC*.8,F*.40); lit=mix(lit,vec3(.92,.94,.90),foam*.75);
 #endif
 #ifdef BAND
  { float cq=vW.y/uBand; float cf=abs(fract(cq+.5)-.5)/max(fwidth(cq),1e-4); float gv=(1.-smoothstep(.5,1.6,cf))*step(.012,vW.y); tone*=1.-gv*.75; lit*=1.-gv*.38; }
 #endif
 tone=mix(tone,1.,fg*.72);
 float ink=engrave(vH,vNW,tone); vec3 paper=uPaper*(.965+.05*texture2D(uN,vW.xz*.3+vW.y*.2).r); vec3 eng=mix(paper,mix(uInk,uPaper,fg*.55),ink);
 vec3 col=film(lit); float cl=lum(col); col=mix(col,col*(uShade+.55),smoothstep(.22,.0,cl)*.55); col=oetf(col); vec3 fogc=uFogC; col=mix(col,fogc,fg);
 float sh=clamp(1.-tone*1.02,0.,1.); float ink2=engrave(vH,vNW,clamp(tone*1.28+.10,0.,1.)); col*=1.-ink2*(.40*(1.-fg));       // the drawing shows through the paint
 col=mix(col,col*.62,gWet*.6);
 gl_FragColor=vec4(mix(eng,col,gPaint),1.);
 vec3 nv=normalize(vNormal); gInfo=vec4(nv.xy,dist,uId+floor(gPaint*4.+.5)*2.);
}
`;
export const SLIP = PAPER, BARRO = C('#b9643c');
let ids = 1;
// which surface belongs to which pigment when the scene doesn't say
export const TEX_BY_KEY = { madera: 'wood', piedra: 'rock', casa: 'plaster', azul: 'plaster', amarillo: 'plaster', blanco: 'plaster', verde: 'leaf', rojo: 'tile', hierro: 'metal', barco: 'wood', casco: 'wood', franja: 'wood', borda: 'wood', faro: 'plaster', fuerte: 'coral', barro: 'tile', café: 'cloth', papel: 'cloth', mercado: 'cloth', flor: 'leaf', cabeza: 'rock', tierra: 'earth', planta: 'leaf', canasta: 'thatch', e1500: 'wood', e1519: 'wood', e1825: 'wood', e1873: 'metal', bandera: 'cloth', catalejo: 'metal', pelícano: 'leaf', gaviota: 'leaf', luz: null, tinta: null, ink: null, volcán: 'rock', caliente: 'leaf', templada: 'leaf', fria: 'earth', nieve: 'plaster', chile: null, tomate: null, limón: 'skin', aguacate: 'rock', sal: 'earth', leche: 'metal', vaso: null, agua: null, mar: null, camión: 'metal', camino: 'earth', humo: null, lluvia: null, semilla: null };

export function clay(o = {}) {
  const { map = null, reach = 6, sea = false, cut = false, band = null, side = THREE.FrontSide, fig = false, key = '' } = o; const tn = o.tex !== undefined ? o.tex : TEX_BY_KEY[key] ?? null, sp = SPEC[tn] || [1, 0]; const peel = o.peel ?? 0;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: .9, metalness: 0, side, envMapIntensity: o.env ?? 1 });
  const u = m.userData.u = { uP: { value: 0 }, uO: { value: V() }, uR: { value: reach }, uFade: { value: 0 }, uGloss: { value: o.gloss ?? .78 }, uBump: { value: (o.bump ?? 1) * sp[1] * 2.2 }, uAO: { value: o.ao ?? .42 }, uFire: { value: 0 }, uGrime: { value: o.grime ?? 1 }, uPeel: { value: peel || 9 },
    uS: { value: tex(tn) }, uS2: { value: peel ? tex('coral') : white }, uScale: { value: (o.scale || 1) * sp[0] }, uId: { value: (ids = (ids * 7 + 3) % 97) / 97 }, uB: { value: new THREE.Vector2(...(band || [0, 0])) }, ...shared };
  m.defines = { ...(m.defines || {}), ...(sea ? { SEA: 1 } : {}), ...(cut ? { CUT: 1 } : {}), ...(band ? { BAND: 1 } : {}), ...(peel ? { PEEL: 1 } : {}), ...(fig ? { FIG: 1 } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <beginnormal_vertex>', VERT_WAVE).replace('#include <begin_vertex>', VERT_POS).replace('#include <project_vertex>', VERT_END);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('#include <color_fragment>', FRAG_COLOR).replace('#include <roughnessmap_fragment>', FRAG_ROUGH).replace('#include <normal_fragment_maps>', FRAG_NORM)
      .replace('#include <opaque_fragment>', FRAG_OUT).replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '').replace('#include <fog_fragment>', '');
  };
  m.fog = false; const ck = 'ink' + Object.keys(m.defines).join(); m.customProgramCacheKey = () => ck; return m;
}

// ---------- geometry ----------
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
export const xf = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), V(sx, sy, sz));
// box with softened edges. s = 1: a 24-point chamfer whose edges shade round. s > 1: truly rounded.
export function box(w, h, d, r = .04, s = 2) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); if (r < .03 && s < 3) s = 1; if (r <= .0001) return new THREE.BoxGeometry(w, h, d);
  if (s === 1) { const H = [w / 2, h / 2, d / 2], p = [], n = [], uv = [], ix = [], id = {}; for (let a = 0; a < 3; a++) for (const e of [1, -1]) { const b = (a + 1) % 3, c = (a + 2) % 3, q = p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = [0, 0, 0], m = [0, 0, 0]; v[a] = e * H[a]; v[b] = i * (H[b] - r); v[c] = j * (H[c] - r); m[a] = e; id[a + ',' + (a === 0 ? e : b === 0 ? i : j) + ',' + (a === 1 ? e : b === 1 ? i : j) + ',' + (a === 2 ? e : b === 2 ? i : j)] = p.length / 3; p.push(...v); n.push(...m); uv.push(a === 0 ? (j * e + 1) / 2 : a === 1 ? (j + 1) / 2 : (i * e + 1) / 2, a === 0 ? (i + 1) / 2 : a === 1 ? (i * e + 1) / 2 : (j + 1) / 2); } e > 0 ? ix.push(q, q + 1, q + 2, q, q + 2, q + 3) : ix.push(q, q + 2, q + 1, q, q + 3, q + 2); }
    const I = (a, x, y, z) => id[a + ',' + x + ',' + y + ',' + z], tri = (A, B, C, m) => { const g = k => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], [a, b, c] = [g(A), g(B), g(C)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], o = (u[1] * v[2] - u[2] * v[1]) * m[0] + (u[2] * v[0] - u[0] * v[2]) * m[1] + (u[0] * v[1] - u[1] * v[0]) * m[2]; o >= 0 ? ix.push(A, B, C) : ix.push(A, C, B); };
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const i of [-1, 1]) for (const j of [-1, 1]) { const at = (f, k) => { const v = [0, 0, 0]; v[a] = k; v[b] = i; v[c] = j; return I(f, ...v); }, m = [0, 0, 0]; m[b] = i; m[c] = j; tri(at(b, -1), at(b, 1), at(c, 1), m); tri(at(b, -1), at(c, 1), at(c, -1), m); } } for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(I(0, x, y, z), I(1, x, y, z), I(2, x, y, z), [x, y, z]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; }
  const S = s * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, S, S, S), P = g.attributes.position, N = g.attributes.normal, B = V(w, h, d).multiplyScalar(.5).subScalar(r), v = V(), m = V(), q = .5 / S; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); m.copy(v); m.x -= Math.sign(m.x) * q; m.y -= Math.sign(m.y) * q; m.z -= Math.sign(m.z) * q; m.normalize(); P.setXYZ(i, B.x * Math.sign(v.x) + m.x * r, B.y * Math.sign(v.y) + m.y * r, B.z * Math.sign(v.z) + m.z * r); N.setXYZ(i, m.x, m.y, m.z); } return g;
}
// split long edges so baked light has somewhere to live
export function tess(g, max, m4) {
  const P = g.attributes.position, sc = V(1, 1, 1); if (m4) sc.setFromMatrixScale(m4); const I = g.index.array, L2 = max * max; let big = false; const d2 = (A, a, b) => { const x = (A[a * 3] - A[b * 3]) * sc.x, y = (A[a * 3 + 1] - A[b * 3 + 1]) * sc.y, z = (A[a * 3 + 2] - A[b * 3 + 2]) * sc.z; return x * x + y * y + z * z; }; for (let i = 0; i < I.length && !big; i += 3) big = d2(P.array, I[i], I[i + 1]) > L2 || d2(P.array, I[i + 1], I[i + 2]) > L2 || d2(P.array, I[i + 2], I[i]) > L2; if (!big) return g;
  const at = ['position', 'normal', 'uv'].filter(k => g.attributes[k]).map(k => ({ k, n: g.attributes[k].itemSize, a: Array.from(g.attributes[k].array) })), A = at[0].a, mid = new Map(), M = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; let i = mid.get(k); if (i === undefined) { i = A.length / 3; for (const t of at) for (let c = 0; c < t.n; c++) t.a.push((t.a[a * t.n + c] + t.a[b * t.n + c]) / 2); mid.set(k, i); } return i; }, out = [], st = []; for (let i = 0; i < I.length; i += 3) st.push([I[i], I[i + 1], I[i + 2]]);
  while (st.length) { const [a, b, c] = st.pop(), x = d2(A, a, b), y = d2(A, b, c), z = d2(A, c, a), m = Math.max(x, y, z); if (m <= L2) out.push(a, b, c); else if (m === x) { const q = M(a, b); st.push([a, q, c], [q, b, c]); } else if (m === y) { const q = M(b, c); st.push([a, b, q], [a, q, c]); } else { const q = M(c, a); st.push([a, b, q], [q, b, c]); } }
  const G = new THREE.BufferGeometry(); for (const t of at) G.setAttribute(t.k, new THREE.Float32BufferAttribute(t.a, t.n)); G.setIndex(out); return G;
}
export const ball = (r = 1, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
export const tube = (r1, r2, h, s = 16, open = false) => new THREE.CylinderGeometry(r1, r2, h, s, Math.max(1, Math.round(h * 2)), open);
export const dense = (pts, d = .12) => pts.flatMap((p, i) => { if (!i) return [p]; const q = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / d)); return Array.from({ length: n }, (_, k) => [lerp(q[0], p[0], (k + 1) / n), lerp(q[1], p[1], (k + 1) / n)]); });
export const lathe = (pts, s = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], .0001), p[1])), s);
export const pipe = (pts, r, seg = 24, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rad);
export const torus = (R, r, a = 8, b = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc);
export const slab = (pts, h, bevel = .05) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }); return g; };
// surface from a function (u,v) -> [x,y,z]
export function surf(fn, nu, nv) {
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
const hash3 = (x, y, z) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.5; return s - Math.floor(s); };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, s = t => t * t * (3 - 2 * t), u = s(f), v = s(g), w = s(h);
  const L = (dz) => lerp(lerp(hash3(i, j, k + dz), hash3(i + 1, j, k + dz), u), lerp(hash3(i, j + 1, k + dz), hash3(i + 1, j + 1, k + dz), u), v); return lerp(L(0), L(1), w); };
export function wobble(g, a = .02, f = 1.6) {
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x + (n3(x * f, y * f, z * f) - .5) * 2 * a, y + (n3(x * f + 9, y * f, z * f) - .5) * 2 * a, z + (n3(x * f, y * f + 9, z * f) - .5) * 2 * a); }
  return g;
}
export function prep(g, color, m4, sway = 0, tn = null, max = 0) {
  g = g.clone(); if (!g.index) { const ix = Array.from({ length: g.attributes.position.count }, (_, i) => i); g.setIndex(ix); }
  g.morphAttributes = {}; if (max) g = tess(g, max, m4); const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), sw = new Float32Array(n), uv = g.attributes.uv;
  if (!g.attributes.normal) g.computeVertexNormals(); const nn = g.attributes.normal;
  if (!uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  const c0 = typeof color === 'function' ? null : C(color ?? '#fff'), t = new THREE.Color(), lp = new Float32Array(n * 3), ln = new Float32Array(n * 3), sc = V(1, 1, 1); if (m4) sc.setFromMatrixScale(m4);
  g.computeBoundingBox(); const bb = g.boundingBox.getSize(V()).multiply(sc), long = tn === 'wood' && bb.x < Math.max(bb.y, bb.z) ? (bb.y >= bb.z ? 1 : 2) : 0, q = partSeed.n = (partSeed.n * 16807) % 2147483647, o = [(q % 97) / 7, (q % 89) / 7, (q % 83) / 7];
  for (let i = 0; i < n; i++) {
    const c = c0 || t.set(color(p.getX(i), p.getY(i), p.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0));
    c.toArray(col, i * 3); sw[i] = typeof sway === 'function' ? sway(p.getX(i), p.getY(i), p.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0) : sway;
    const a = [p.getX(i) * sc.x + o[0], p.getY(i) * sc.y + o[1], p.getZ(i) * sc.z + o[2]], b = [nn.getX(i), nn.getY(i), nn.getZ(i)]; for (let k = 0; k < 3; k++) { lp[i * 3 + k] = a[(k + long) % 3]; ln[i * 3 + k] = b[(k + long) % 3]; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('sway', new THREE.BufferAttribute(sw, 1)); g.setAttribute('lp', new THREE.BufferAttribute(lp, 3)); g.setAttribute('ln', new THREE.BufferAttribute(ln, 3)); g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'sway', 'lp', 'ln', 'ao'].includes(k)) g.deleteAttribute(k);
  if (m4) g.applyMatrix4(m4); return pack(g);
}
// small storage: normals in bytes, colours in 16 bits, sway + baked light share four bytes
const snorm = a => { const n = a.count, o = new Int8Array(n * 4), s = a.array; for (let i = 0; i < n; i++) { const x = s[i * 3], y = s[i * 3 + 1], z = s[i * 3 + 2], l = 127 / (Math.hypot(x, y, z) || 1); o[i * 4] = x * l; o[i * 4 + 1] = y * l; o[i * 4 + 2] = z * l; } return new THREE.BufferAttribute(o, 4, true); };
export function pack(g) { const n = g.attributes.position.count, c = g.attributes.color.array, o = new Uint16Array(n * 4), m = new Uint8Array(n * 4), s = g.attributes.sway?.array, a = g.attributes.ao?.array; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.min(1, c[i * 3 + k]) * 65535; o[i * 4 + 3] = 65535; m[i * 4] = a ? a[i] * 255 : 255; m[i * 4 + 1] = s ? clamp(s[i] / 4) * 255 : 0; } g.setAttribute('normal', snorm(g.attributes.normal)); g.setAttribute('ln', snorm(g.attributes.ln)); g.setAttribute('color', new THREE.BufferAttribute(o, 4, true)); g.setAttribute('mis', new THREE.BufferAttribute(m, 4, true)); g.deleteAttribute('sway'); g.deleteAttribute('ao'); return g; }
export function merge(L) { const g = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const l of L) { nv += l.attributes.position.count; ni += l.index.count; } for (const k of ['position', 'normal', 'uv', 'color', 'lp', 'ln', 'mis']) { const A = L[0].attributes[k], T = A.array.constructor, o = new T(nv * A.itemSize); let at = 0; for (const l of L) { o.set(l.attributes[k].array, at); at += l.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(o, A.itemSize, A.normalized)); } const ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let b = 0, at = 0; for (const l of L) { const I = l.index.array; for (let i = 0; i < I.length; i++) ix[at++] = I[i] + b; b += l.attributes.position.count; } g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; }

// ---------- the paint shop: one entry per word (or scenery key) ----------
export class Shop {
  constructor(scene) { this.scene = scene; this.keys = new Map(); this.anims = []; }
  mat(key, opts = {}) { // each word can own several materials (with and without a painted map)
    let e = this.keys.get(key); if (!e) this.keys.set(key, e = { mats: new Map(), p: 0, fade: 0, fire: 0 });
    const id = (opts.map?.uuid || '') + (opts.sea ? 's' : '') + (opts.cut ? 'c' : '') + (opts.gloss || '') + (opts.reach || '') + (opts.side || '') + (opts.solo || '') + (opts.band || '') + (opts.tex ?? '-') + (opts.peel || '') + (opts.scale || '') + (opts.bump ?? '') + (opts.grime ?? '') + (opts.ao ?? '') + (opts.fig || '');
    if (!e.mats.has(id)) { const m = clay({ ...opts, key }); m.userData.key = key; m.userData.tn = opts.tex !== undefined ? opts.tex : TEX_BY_KEY[key] ?? null; m.userData.u.uP.value = e.p; m.userData.u.uFade.value = e.fade; m.userData.u.uFire.value = e.fire; e.mats.set(id, m); }
    return e.mats.get(id);
  }
  each(key, f) { const e = this.keys.get(key); if (e) { for (const m of e.mats.values()) f(m.userData.u, m); } return e; }
  set(key, p) { const e = this.each(key, u => { u.uP.value = p; }); if (e) e.p = p; }
  fire(key, v = 1) { const e = this.each(key, u => { u.uFire.value = v; }); if (e) e.fire = v; }
  fade(key, v) { const e = this.each(key, u => { u.uFade.value = v; }); if (e) e.fade = v; }
  painted(key) { return (this.keys.get(key)?.p || 0) >= 1; }
  flood(key, origin, secs = 1.8) {
    const e = this.keys.get(key); if (!e) return;
    this.anims = this.anims.filter(a => a.key !== key);
    if (e.p >= 1) return; if (origin) this.each(key, u => u.uO.value.copy(origin));
    this.anims.push({ key, t: 0, secs });
  }
  tick(dt) { this.anims = this.anims.filter(a => { a.t += dt / a.secs; const k = clamp(a.t); this.set(a.key, k >= 1 ? 1 : Math.max(.002, k * k * (1.6 - .6 * k))); return k < 1; }); }
}

// Collects geometry and merges it into one mesh per material.
export class Kit {
  constructor(shop, defaults = {}) { this.shop = shop; this.parts = new Map(); this.def = defaults; this.base = null; }
  at(m4) { this.base = m4; return this; }
  add(key, geo, color, m4, o = {}) {
    const opts = { ...this.def, ...(o.mat || {}) }, mat = this.shop.mat(key, opts);
    const M = this.base ? this.base.clone().multiply(m4 || new THREE.Matrix4()) : m4;
    (this.parts.get(mat) || this.parts.set(mat, []).get(mat)).push(prep(geo, color, M, o.sway || 0, mat.userData.tn, opts.tess ?? 1.05)); return this;
  }
  build(name, { cast = true, receive = true } = {}) {
    const g = new THREE.Group(); g.name = name || '';
    for (const [mat, list] of this.parts) { const m = new THREE.Mesh(merge(list), mat); m.castShadow = cast; m.receiveShadow = receive; m.userData.key = mat.userData.key; g.add(m); }
    this.parts.clear(); return g;
  }
}

// ---------- hand-painted textures ----------
export function paintMap(w, h, draw, { repeat, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}
// folk flower, the kind painted on Metepec clay
export function flower(x, cx, cy, r, petals, colors, rot = 0) {
  x.save(); x.translate(cx, cy); x.rotate(rot);
  for (let i = 0; i < petals; i++) { x.save(); x.rotate(i / petals * Math.PI * 2); x.fillStyle = colors[0]; x.beginPath(); x.ellipse(0, -r * .62, r * .30, r * .42, 0, 0, 7); x.fill();
    x.strokeStyle = colors[1]; x.lineWidth = r * .07; x.beginPath(); x.moveTo(0, -r * .3); x.lineTo(0, -r * .82); x.stroke(); x.restore(); }
  x.fillStyle = colors[2]; x.beginPath(); x.arc(0, 0, r * .28, 0, 7); x.fill(); x.fillStyle = colors[1];
  for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(Math.cos(i) * r * .15, Math.sin(i) * r * .15, r * .04, 0, 7); x.fill(); } x.restore();
}
export function leaf(x, cx, cy, l, a, col, vein) {
  x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .5, -l * .32, l, 0); x.quadraticCurveTo(l * .5, l * .32, 0, 0); x.fill();
  x.strokeStyle = vein; x.lineWidth = l * .045; x.beginPath(); x.moveTo(l * .08, 0); x.lineTo(l * .85, 0); x.stroke(); x.restore();
}
// ---------- baked light: one byte of ambient occlusion per vertex, made by tools/bake.mjs
export function bakeList(root) { const L = []; const go = (o, g, fig) => { if (o.userData.nobake || o.userData.fig || o.isInstancedMesh) return; const g2 = o.userData.bake ?? g; if (o.isMesh && o.geometry.attributes.mis && !o.isSkinnedMesh) L.push({ m: o, g: g2 }); for (const c of o.children) go(c, g2); }; for (const c of root.children) go(c, ''); return L; }
// People and baked light ship as gzipped bytes inside small script files, so every visitor's browser is allowed to load them.
const PACKED = false;
export async function grab(path) { let b; if (PACKED) { const t = atob((await import(path.replace(/bin$/, 'js'))).default), u = new Uint8Array(t.length); for (let i = 0; i < u.length; i++) u[i] = t.charCodeAt(i); b = u.buffer; } else { const r = await fetch(new URL(path, import.meta.url)); if (!r.ok) throw new Error(path + ' ' + r.status); b = await r.arrayBuffer(); } const h = new Uint8Array(b, 0, 2); return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; }
export async function applyBake(root, name) { if (/noao/.test(self.location?.search || '')) return; try { const u = new Uint8Array(await grab('../ao/' + name + '.bin')), L = bakeList(root); let n = 0; for (const { m } of L) n += m.geometry.attributes.position.count; if (n !== u.length) { console.warn('bake mismatch', name, n, u.length); return; } let o = 0; for (const { m } of L) { const a = m.geometry.attributes.mis; for (let i = 0; i < a.count; i++) a.array[i * 4] = u[o++]; a.needsUpdate = true; } } catch (e) { console.warn('no bake', e); } }
