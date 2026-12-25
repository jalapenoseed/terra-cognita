// Renderer, light, sky, camera and touch. One stage; places are swapped on and off it.
import * as THREE from 'three';
import { V, C, clamp, lerp, smooth, shared, Shop, GLSL } from './clay.js';
const enc = c => { const k = C(c).convertLinearToSRGB(); return new THREE.Vector3(k.r, k.g, k.b); };

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.uScope = this.uHeat = 0; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, 1, .1, 160); this.shop = new Shop(this.scene);
    this.sun = new THREE.DirectionalLight('#ffe9c9', 3.1); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -.0004; s.normalBias = .035; s.radius = 3.2;
    this.hemi = new THREE.HemisphereLight('#cddcff', '#d3ad86', .8); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sunDir = V(-.55, .92, .55).normalize(); this.shadowR = 11;
    this.makePost(); this.sky = this.makeSky(); this.scene.add(this.sky); this.env();
    this.places = {}; this.place = null; this.ticks = new Set(); this.orbit = { yaw: 0, pitch: 0, zoom: 1 };
    this.rig = { t: V(0, 1, 0), yaw: 0, pitch: .34, dist: 11, fov: 36 }; this.goal = { ...this.rig, t: this.rig.t.clone() }; this.ease = 2.6; this.pad = 0; this.padGoal = 0; this.follow = null; this.shake = 0;
    this.input(); new ResizeObserver(() => this.size()).observe(canvas.parentElement); this.size();
  }
  makeSky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...shared, uP: { value: 0 }, top: { value: enc('#2f6fa8') }, mid: { value: enc('#8fc0d2') }, low: { value: enc('#f3dcae') }, cl: { value: .9 }, warm: { value: enc('#fff3d6') }, shadeC: { value: enc('#8b93ad') }, sd: { value: V(-.55, .4, -.6).normalize() } },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform float uP,cl; uniform vec3 top,mid,low,warm,shadeC,sd; layout(location=1) out highp vec4 gInfo;
      ${GLSL}
      float fb(vec2 p){ return texture2D(uN,p).r*.55+texture2D(uN,p*2.3+.31).r*.27+texture2D(uN,p*5.1+.7).r*.18; }
      void main(){ vec3 n=normalize(d); float h=clamp(n.y,-.05,1.); vec2 q=vec2(atan(n.x,-n.z)*.62,h*1.9);
       vec2 w=q*vec2(.46,.95)+vec2(uT*.0016*uP,0.); vec2 wp=w+vec2(fb(w*1.6+.2)-.5,fb(w*1.6+.63)-.5)*.16; float a=fb(wp); float bank=smoothstep(.0,.06,h)*(1.-smoothstep(.26,.75,h)); float th=mix(.60,.470,bank*cl); float cloud=smoothstep(th,th+.10,a)*smoothstep(-.01,.05,h);
       float a2=fb(wp+vec2(.020,.034)); float lit=clamp((a-a2)*7.+.52,0.,1.); float core=smoothstep(th+.04,th+.20,a); lit=mix(lit,lit*.62,core*.6);
       vec3 c=mix(low,mid,smoothstep(-.02,.12,h)); c=mix(c,top,smoothstep(.07,.52,h)); float gr=texture2D(uN,vec2(q.x*.7,q.y*5.)).r; c*=.93+.13*gr;
       float glow=pow(max(dot(n,sd),0.),6.); c=mix(c,vec3(1.,.90,.68),glow*.42*(1.-h));
       vec3 cc=mix(shadeC,warm,smoothstep(.12,.86,lit)); cc=mix(cc,cc*vec3(1.02,.96,.86),1.-smoothstep(0.,.25,h)); c=mix(c,cc,cloud*.96);
       float tone=mix(.80-.34*smoothstep(.08,.6,h),mix(.56,1.,lit),cloud); float y=q.y*3.2+(fb(q*.8)-.5)*.10*cloud; float ink=rule(y,smoothstep(.06,.86,1.-tone)*.95); float ink3=rule(q.x*2.+q.y*2.3,smoothstep(.40,.7,1.-tone)*cloud*.7); ink=max(ink,ink3);
       vec3 r=mix(uPaper*(.97+.05*gr),uInk,ink*.86); float e=uP*1.6-(1.-h)*.35-abs(n.x)*.35+(texture2D(uN,q*1.3).r-.5)*.5; float p=smoothstep(0.,.08,e)*step(.001,uP); float wet=(1.-smoothstep(0.,.20,e))*step(uP,.999);
       c*=1.-rule(y,smoothstep(.34,.9,1.-tone)*.8)*.13; c*=1.-wet*.3; gl_FragColor=vec4(mix(r,c,p),1.); gInfo=vec4(0.,0.,140.,-1.); }` });
    const s = new THREE.Mesh(new THREE.SphereGeometry(140, 40, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
  }
  makePost() {
    const m = this.pm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...shared, tC: { value: null }, tI: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uSafe: { value: new THREE.Vector4(0, 0, 0, 0) }, uScope: { value: 0 }, uHeat: { value: 0 }, uEdge: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 v; uniform sampler2D tC,tI; uniform vec2 uRes; uniform vec4 uSafe; uniform float uScope,uHeat,uEdge;
      ${GLSL}
      float edge(vec2 p,vec2 r){ vec4 a=texture2D(tI,p+vec2(-r.x,-r.y)),b=texture2D(tI,p+vec2(r.x,r.y)),c=texture2D(tI,p+vec2(-r.x,r.y)),e=texture2D(tI,p+vec2(r.x,-r.y)); float z=min(min(a.z,b.z),min(c.z,e.z)); float dz=(abs(a.z-b.z)+abs(c.z-e.z))/(z*.055+.02); float dn=length(a.xy-b.xy)+length(c.xy-e.xy); float di=step(.004,abs(fract(a.w*.5)-fract(b.w*.5)))+step(.004,abs(fract(c.w*.5)-fract(e.w*.5)));
        float far=1.-smoothstep(26.,80.,z)*.8; return clamp(max(smoothstep(.55,1.6,dz),max(smoothstep(.62,1.25,dn)*.85,min(di,1.)*.42)),0.,1.)*far; }
      void main(){ vec2 px=v*uRes; vec4 g=texture2D(uN,px/uPx/310.),g2=texture2D(uN,px/uPx/74.); vec2 wob=(g2.gb-.5)*vec2(1.3,1.3)*uPx/uRes*1.4; vec4 info=texture2D(tI,v); vec3 c=texture2D(tC,v).rgb; float painted=clamp(floor(info.w*.5)/4.,0.,1.);
       float th=mix(1.05,.70,smoothstep(8.,40.,info.z))*(.75+.65*g2.r); float e=edge(v+wob,vec2(th*uPx*.72)/uRes)*uEdge; e*=smoothstep(.16,.36,g2.a*.5+g.a*.45); c=mix(c,mix(uInk,c*.16+uInk*.55,painted),e*mix(.92,.80,painted));
       float fib=texture2D(uN,px/uPx*vec2(.0041,.0113)).a*.5+texture2D(uN,px/uPx*vec2(.0131,.0052)).a*.5; float mott=g.r; vec3 page=uPaper*(.93+.10*mott)*(.965+.07*fib); page=mix(page,page*vec3(.95,.88,.76),smoothstep(.55,.85,texture2D(uN,px/uPx/900.+.4).r)*.6);
       c*=mix(.955,1.03,fib)*mix(1.,.97+.05*g2.r,.8); if(info.z<=.0001) c=page; 
       // a spyglass: a brass ring, and the dark inside of the tube around it
       if(uScope>.001){ vec2 q=vec2(px.x,uRes.y-px.y)/uPx; vec2 ce=uSafe.xy+uSafe.zw*.5; float R=min(uSafe.z*.5-2.,uSafe.w*.5-2.); float r=length(q-ce); float o=r-R+11.; vec3 brass=mix(vec3(.50,.35,.13),vec3(.90,.72,.36),.5+.5*sin(atan(q.y-ce.y,q.x-ce.x)*2.+.8))*(.86+.25*fib); float ringA=smoothstep(-.6,.6,o)*smoothstep(11.6,10.4,o); brass*=.62+.6*smoothstep(0.,3.,o)*smoothstep(11.,5.,o); vec3 tube=mix(uInk*.62,uInk*1.5,rule(r*.42+(g2.r-.5)*.5,.42)*.5*smoothstep(260.,0.,o)); vec3 s=mix(c*mix(1.,.5,smoothstep(-34.,0.,o)),brass,ringA); s=mix(s,tube,smoothstep(10.8,11.8,o)); c=mix(c,s,uScope); }
       c=mix(c,c*vec3(1.05,.55,.42)+vec3(.12,.0,.0),uHeat*(.45+.55*smoothstep(.2,.8,length(v-.5)*1.3)));
       gl_FragColor=vec4(c,1.); }` });
    const q = this.pq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; this.ps = new THREE.Scene(); this.ps.add(q); this.pc = new THREE.Camera(); this.plate = { l: 0, t: 0, r: 0, b: 0 }; this.plateGoal = { l: 0, t: 0, r: 0, b: 0 };
  }
  target(w, h) { this.rt?.dispose(); const t = this.rt = new THREE.WebGLRenderTarget(w, h, { count: 2, samples: this.msaa ?? 4, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); t.textures[0].colorSpace = THREE.NoColorSpace; t.textures[1].type = THREE.HalfFloatType; t.textures[1].minFilter = t.textures[1].magFilter = THREE.NearestFilter; this.pm.uniforms.tC.value = t.textures[0]; this.pm.uniforms.tI.value = t.textures[1]; this.pm.uniforms.uRes.value.set(w, h); }
  env() { // soft studio light so the glaze has something to reflect
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float s=pow(max(dot(n,normalize(vec3(-.5,.75,.5))),0.),24.);float w=smoothstep(.55,.75,n.x)*smoothstep(-.1,.2,n.y)*smoothstep(.9,.5,n.y);vec3 c=mix(vec3(.62,.47,.36),vec3(.72,.86,1.05),smoothstep(-.15,.35,n.y));gl_FragColor=vec4(c*.8+s*7.*vec3(1.,.9,.75)+w*.9,1.);}' });
    s.add(new THREE.Mesh(g, m)); const p = new THREE.PMREMGenerator(this.r); this.scene.environment = p.fromScene(s, .03).texture; this.scene.environmentIntensity = .42; p.dispose();
  }
  size() { const e = this.canvas.parentElement, w = e.clientWidth || 390, h = e.clientHeight || 700; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.maxDpr || 2)); this.r.setSize(w, h, false); const dp = this.r.getPixelRatio(); this.target(Math.floor(w * dp), Math.floor(h * dp)); shared.uPx.value = dp; this.aim(); }
  // the camera composes for the part of the screen no words are on, and the picture carries on behind them to every edge
  aim() { const v = this.view(), c = this.cam; c.aspect = v.w / v.h; c.setViewOffset(v.w, v.h, -v.x, -v.y, this.w, this.h); }
  add(name, place) { this.places[name] = place; const sk = place.skyKey || 'azul'; if (!this.shop.keys.has(sk)) this.shop.mat(sk); // the sky is painted by a word too
    place.root.visible = false; this.scene.add(place.root); return place; }
  show(name) { for (const k in this.places) this.places[k].root.visible = k === name; this.place = this.places[name]; this.placeName = name; const p = this.place; if (p.sky) { const u = this.sky.material.uniforms; for (const k in p.sky) u[k].value.isVector3 ? u[k].value.copy(enc(p.sky[k])) : (u[k].value = p.sky[k]); }
    this.fogCol = enc(p.fog || '#cfe3ea'); shared.uFogC.value.copy(this.fogCol); shared.uFogA.value = p.near || 34; shared.uFogB.value = p.far || 95; this.sun.intensity = p.sun ?? 3.5; this.sun.color.set(p.sunC || '#ffe9c9'); this.hemi.intensity = p.hemi ?? .8; this.shadowR = p.shadowR || 11; this.orbit = { yaw: 0, pitch: 0, zoom: 1 }; }
  // framing: portrait screens stand further back
  frame(o, secs = 1.1, snap) { const g = this.goal, v = this.view(this.plateGoal), tall = clamp(1.05 / (v.w / v.h), .72, 1.75); if (o.t) g.t.copy(o.t); if (o.yaw != null) g.yaw = o.yaw; if (o.pitch != null) g.pitch = o.pitch; if (o.dist != null) g.dist = o.dist * (o.exact ? 1 : lerp(1, tall, tall > 1 ? .12 : .62)); g.fov = o.fov ?? 36; g.fit = o.fit || null; this.range = o.range ?? 1; if (g.fit) g.dist = this.fitted(); this.ease = 3.2 / secs; this.orbit.goal = { yaw: 0, pitch: 0, zoom: 1 }; if (o.follow !== undefined) this.follow = o.follow; this.trail = o.trail || null; if (snap) { this.rig = { ...g, t: g.t.clone() }; this.orbit = { yaw: 0, pitch: 0, zoom: 1 }; } }
  fitted() { const g = this.goal, v = this.view(this.plateGoal), k = Math.tan(g.fov * Math.PI / 360) * 2; return Math.max(g.fit[0] / (k * v.w / v.h), g.fit[1] / k * (g.fit[2] ? 1 : Math.min(1, v.h / (this.h * .47)))); }
  // would this point be in the clear once the camera settles?
  sees(p, m = .84) { const g = this.goal, c = this.gc ||= new THREE.PerspectiveCamera(), v = this.view(this.plateGoal); c.fov = g.fov; c.aspect = v.w / v.h; c.near = .1; c.far = 160; c.updateProjectionMatrix(); const x = this.follow ? this.follow.pos.x + (this.followOff?.x || 0) : g.t.x, z = this.follow ? this.follow.pos.z + (this.followOff?.z || 0) : g.t.z; c.position.set(x + Math.sin(g.yaw) * Math.cos(g.pitch) * g.dist, g.t.y + Math.sin(g.pitch) * g.dist, z + Math.cos(g.yaw) * Math.cos(g.pitch) * g.dist); c.lookAt(x, g.t.y, z); c.updateMatrixWorld(); const q = p.clone().project(c); return Math.abs(q.x) < m && Math.abs(q.y) < m && q.z < 1; }
  include(p) { for (let i = 0; i < 14 && !this.sees(p); i++) { if (this.follow) this.follow = null; this.goal.t.lerp(p, .13); this.goal.dist *= 1.05; } }
  input() {
    const c = this.canvas, P = new Map(); let moved = 0, d0 = 0, z0 = 1, t0 = 0, hold = 0;
    c.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch {} moved = 0; t0 = performance.now(); this.orbit.goal = null; if (P.size === 2) { const [a, b] = [...P.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = this.orbit.zoom; } this.onDown?.(this.ndc(e), e); clearTimeout(hold); this.held = null; if (P.size === 1) { const n = this.ndc(e); hold = setTimeout(() => { if (P.size === 1 && moved < 10 && this.onHold?.(n)) this.held = n; }, 240); } });
    c.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) { this.onHover?.(this.ndc(e)); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); P.set(e.pointerId, [e.clientX, e.clientY]); if (this.held) { this.held = this.ndc(e); return; }
      if (this.onDrag?.(this.ndc(e), dx, dy)) return; if (P.size === 2) { const [a, b] = [...P.values()]; this.orbit.zoom = clamp(z0 * d0 / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), .4, 1.6); } else if (moved > 8) { const R = this.range ?? 1; this.orbit.yaw = clamp(this.orbit.yaw - dx * .005 * Math.max(.4, R), -.9 * R, .9 * R); this.orbit.pitch = clamp(this.orbit.pitch + dy * .003, -.22 * R, .5 * R); } });
    const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); clearTimeout(hold); if (this.held) { this.held = null; this.onUp?.(); return; } if (moved < 12 && performance.now() - t0 < 600 && e.type === 'pointerup') this.onTap?.(this.ndc(e)); this.onUp?.(); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.orbit.zoom = clamp(this.orbit.zoom * (1 + e.deltaY * .001), .4, 1.6); }, { passive: false });
  }
  // the clear part of the screen: below the header, above the words
  view(p = this.plate) { const w = Math.max(40, this.w - p.l - p.r), h = Math.max(40, this.h - p.t - p.b); return { x: p.l, y: p.t, w, h }; }
  ndc(e) { const r = this.canvas.getBoundingClientRect(); return new THREE.Vector2((e.clientX - r.left) / this.w * 2 - 1, -(e.clientY - r.top) / this.h * 2 + 1); }
  px(n) { return { x: (n.x + 1) / 2 * this.w, y: (1 - n.y) / 2 * this.h }; }
  ray(n) { (this.rc ||= new THREE.Raycaster()).setFromCamera(n, this.cam); return this.rc; }
  toScreen(p) { const v = p.clone().project(this.cam), w = this.view(), x = (v.x + 1) / 2 * this.w, y = (1 - v.y) / 2 * this.h; return { x, y, ok: v.z < 1, in: v.z < 1 && x > w.x + 10 && x < w.x + w.w - 10 && y > w.y + 8 && y < w.y + w.h - 8 }; }
  // a point in the world under this spot on the screen, d metres away
  under(x, y, d) { const r = this.ray(new THREE.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2)).ray; return r.at(d, V()); }
  tick(dt) { dt = Math.max(0, dt);
    shared.uT.value += dt; this.shop.tick(dt); this.sky.material.uniforms.uP.value = this.shop.keys.get(this.place?.skyKey || 'azul')?.p || 0;
    shared.uSky.value = this.sky.material.uniforms.uP.value; for (const q in this.plate) { const d = this.plateGoal[q] - this.plate[q]; this.plate[q] = Math.abs(d) < .3 ? this.plateGoal[q] : this.plate[q] + d * (1 - Math.exp(-dt * 11)); } for (const q of ['uScope', 'uHeat']) { const u = this.pm.uniforms[q], g = this[q] || 0; u.value = Math.abs(g - u.value) < .004 ? g : lerp(u.value, g, 1 - Math.exp(-dt * 5)); } { const v = this.view(); this.pm.uniforms.uSafe.value.set(v.x, v.y, v.w, v.h); } if (this.goal.fit) this.goal.dist = this.fitted();
    const g = this.goal, r = this.rig, k = 1 - Math.exp(-dt * this.ease); if (this.follow) { g.t.x = this.follow.pos.x + (this.followOff?.x || 0); g.t.z = this.follow.pos.z + (this.followOff?.z || 0);
      // walking: the camera drops in behind the shoulder and swings with you, but never through a wall
      if (this.trail) { const f = this.follow, b = Math.atan2(-Math.sin(f.root.rotation.y), -Math.cos(f.root.rotation.y)); if (f.path && Math.abs(b) < 2.4) this.trail.yaw = clamp(b, -1.5, 1.5); const D = r.dist * Math.cos(r.pitch), [x0, x1] = this.place?.camX || [-99, 99]; g.yaw = clamp(this.trail.yaw ?? g.yaw, Math.asin(clamp((x0 - g.t.x) / D, -1, 0)), Math.asin(clamp((x1 - g.t.x) / D, 0, 1))); } }
    r.t.lerp(g.t, k); for (const q of ['yaw', 'pitch', 'dist', 'fov']) r[q] = lerp(r[q], g[q], k); if (this.orbit.goal) for (const q of ['yaw', 'pitch', 'zoom']) this.orbit[q] = lerp(this.orbit[q], this.orbit.goal[q], k);
    const o = this.orbit, yaw = r.yaw + o.yaw, pit = clamp(r.pitch + o.pitch, .04, 1.45), D = r.dist * o.zoom; this.cam.position.set(r.t.x + Math.sin(yaw) * Math.cos(pit) * D, r.t.y + Math.sin(pit) * D, r.t.z + Math.cos(yaw) * Math.cos(pit) * D); this.cam.lookAt(r.t);
    if (this.cam.fov !== r.fov) this.cam.fov = r.fov; this.aim(); this.sky.position.copy(this.cam.position);
    const f = this.place?.lightAt || r.t, S = this.shadowR; this.sun.target.position.set(Math.round(f.x), 0, Math.round(f.z)); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 40); const sc = this.sun.shadow.camera; if (sc.right !== S) { sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 5; sc.far = 80; sc.updateProjectionMatrix(); }
    for (const t of this.ticks) t(dt); this.place?.tick?.(dt);
  }
  render() { this.r.setRenderTarget(this.rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); this.r.render(this.ps, this.pc); }
  // an engraving on its own small sheet, for the notebook
  photo(scene, cam, w, h, { px = 1.5, type = 'image/jpeg', q = .82 } = {}) {
    const r = this.r, U = this.pm.uniforms, keep = { rt: this.rt, res: U.uRes.value.clone(), px: shared.uPx.value, sc: U.uScope.value, ht: U.uHeat.value }; this.rt = null; this.target(w, h); const small = this.rt; shared.uPx.value = px; U.uScope.value = U.uHeat.value = 0; cam.clearViewOffset(); cam.aspect = w / h; cam.updateProjectionMatrix(); r.setRenderTarget(small); r.render(scene, cam);
    const out = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); r.setRenderTarget(out); r.render(this.ps, this.pc); const a = new Uint8Array(w * h * 4); r.readRenderTargetPixels(out, 0, 0, w, h, a); r.setRenderTarget(null); out.dispose(); small.dispose(); this.rt = keep.rt; U.tC.value = this.rt.textures[0]; U.tI.value = this.rt.textures[1]; U.uRes.value.copy(keep.res); shared.uPx.value = keep.px; U.uScope.value = keep.sc; U.uHeat.value = keep.ht;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h); for (let j = 0; j < h; j++) im.data.set(a.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); return c.toDataURL(type, q);
  }
}
