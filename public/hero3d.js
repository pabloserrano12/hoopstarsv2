/* El jugador en 3D de verdad (WebGL2, sin librerías): dibuja las figuras de figures.js con luces, sombras, ropa pintada y un esqueleto que se mueve.
   Hero3D.create(lienzo) -> { set(aspecto), draw(t, dt), yaw, act(gesto), destroy }. Si el dispositivo no puede, create devuelve null y se usa el dibujo 2D. */
(function () {
  'use strict';
  const F = window.Figures, { sin, cos, abs, max, min, hypot, PI } = Math, J = F.J, B = F.BONE, N = F.COUNT;
  const VERSION = (document.currentScript && document.currentScript.src.split('?')[1]) || '1';

  // ================================================ geometría: la calculan trabajadores y se guarda por clave
  const cache = new Map(), waiting = new Map(); let pool = null;
  function workers() {
    if (pool) return pool; pool = [];
    try {
      for (let i = 0; i < min(4, max(1, (navigator.hardwareConcurrency || 2) - 1)); i++) { const w = new Worker('figures-worker.js?' + VERSION); w.load = 0; w.onmessage = (e) => { w.load--; done(e.data.key, e.data.out); }; w.onerror = () => { pool = []; retry(); }; pool.push(w); }
    } catch (_) { pool = []; }
    return pool;
  }
  function done(key, out) { cache.set(key, out); waiting.delete(key); }
  const slow = []; // sin trabajadores: una pieza por fotograma
  function retry() { slow.length = 0; for (const [key, options] of waiting) slow.push([key, options]); }
  function ask(key, options) {
    if (cache.has(key) || waiting.has(key)) return; waiting.set(key, options);
    const w = workers(); if (w.length) { const free = w.reduce((a, b) => (b.load < a.load ? b : a)); free.load++; free.postMessage({ key, options }); } else slow.push([key, options]);
  }
  function crumb() { const q = slow.shift(); if (!q || cache.has(q[0])) return; const it = F.plan(q[1]).find((p) => p.key === q[0]); done(q[0], it ? F.make(it) : {}); }

  // ================================================ sombreadores
  const SKINNING = `
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMat; layout(location=4) in vec4 aBone;
  uniform vec4 uBones[${N * 3}]; uniform mat4 uView;
  vec3 at(int b, vec4 p){ return vec3(dot(uBones[b*3],p),dot(uBones[b*3+1],p),dot(uBones[b*3+2],p)); }`;
  const VS = `#version 300 es
  precision highp float;${SKINNING}
  uniform mat4 uSun; out vec3 vPos, vNrm, vRest, vRestN; out vec4 vCol; out vec3 vMat; flat out int vDet; out vec4 vSun;
  void main(){ int a=int(aBone.x+.5), b=int(aBone.y+.5); float w=aBone.z/255.;
    vec3 p=mix(at(b,vec4(aPos,1.)),at(a,vec4(aPos,1.)),w); vec3 n=normalize(mix(at(b,vec4(aNrm,0.)),at(a,vec4(aNrm,0.)),w));
    vPos=p; vNrm=n; vRest=aPos; vRestN=aNrm; vCol=aCol; vMat=aMat.xyz/255.; vDet=int(aMat.w+.5); vSun=uSun*vec4(p+n*.35,1.); gl_Position=uView*vec4(p,1.); }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  in vec3 vPos, vNrm, vRest, vRestN; in vec4 vCol; in vec3 vMat; flat in int vDet; in vec4 vSun; out vec4 oCol;
  uniform vec3 uEye, uRim, uKey; uniform float uTime, uGlass, uShut, uFade; uniform int uMode; uniform vec4 uRect; uniform vec2 uGaze; uniform sampler2D uTex; uniform sampler2DShadow uShadow;
  vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
  float hash(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
  float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float shadow(){ vec3 s=vSun.xyz/vSun.w*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return 1.; float v=0.; vec2 px=1./vec2(textureSize(uShadow,0)); s.z-=.0016;
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) v+=texture(uShadow,vec3(s.xy+vec2(i,j)*px*1.4,s.z)); return v/9.; }
  vec3 env(vec3 r,float g){ vec3 c=mix(vec3(.16,.13,.2),mix(vec3(.55,.62,.8),vec3(.95,1.02,1.15),smoothstep(.1,.9,r.y)),smoothstep(-.35-.4*g,.35+.4*g,r.y));
    c+=smoothstep(.82-.45*g,.99,dot(r,normalize(vec3(-.55,.6,.62))))*vec3(2.6,2.45,2.2)*(1.-g*.75); c+=smoothstep(.8-.4*g,.98,dot(r,normalize(vec3(.85,.25,.25))))*uRim*(1.2-g); return c; }
  void main(){
    vec3 n=normalize(vNrm), v=normalize(uEye-vPos), col=vCol.rgb; float ao=vCol.a, rough=vMat.x, metal=vMat.y, emit=vMat.z, wrap=0.;
    if(uMode==1){ vec2 uv=(vRest.xy-uRect.xy)/uRect.zw; if(vRestN.z>.05&&vRest.z>1.&&uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){ vec4 t=texture(uTex,vec2(uv.x,1.-uv.y)); col=mix(col,t.rgb/max(t.a,.001),t.a*smoothstep(.05,.3,vRestN.z)); } }
    else if(uMode==2){ float u=atan(vRest.x,vRest.z)/6.2831853+.5, u2=fract(u+.5)-.5; u=fwidth(u)<=fwidth(u2)+1e-5?u:u2; float y=(vRest.y-uRect.y)/uRect.w; vec4 t=texture(uTex,vec2(u,1.-clamp(y,0.,1.))); col=mix(col,t.rgb/max(t.a,.001),t.a); }
    else if(uMode==3){ vec2 q=(vec2(vRest.x-sign(vRest.x)*uRect.x,vRest.y-uRect.y))/uRect.z; q-=uGaze*(1.-uShut); vec2 uv=clamp(q*.5+.5,0.,1.); uv.x=uv.x*.5+(uShut>.5?.5:0.); uv.x=clamp(uv.x,uShut>.5?.502:.002,uShut>.5?.998:.498); vec4 t=texture(uTex,vec2(uv.x,1.-uv.y)); col=t.rgb; if(uShut>.5) rough=.55; }
    else if(uMode==4){ vec2 q=vRest.xy/uRect.z; if(vRest.z<0.) q.x=-q.x; vec2 gx=dFdx(vRest.xy)*.5/uRect.z, gy=dFdy(vRest.xy)*.5/uRect.z; vec4 t=textureGrad(uTex,vec2(q.x*.5+.5,.5-q.y*.5),gx,gy); col=mix(col,t.rgb/max(t.a,.001),t.a); }
    float far=clamp(length(fwidth(vRest))*1.6,0.,1.), fine=1.-far; vec3 alb=lin(col), dn=vec3(0.);
    if(vDet==1){ vec2 g=vec2(atan(vRest.x,vRest.z)*11.,vRest.y)*2.1; g.x+=mod(floor(g.y),2.)*.5; float d=length(fract(g)-.5); alb*=1.-.2*fine*smoothstep(.3,.16,d); }
    else if(vDet==2){ vec3 d=vRest-vec3(0,87,0); float a=atan(d.x,d.z)*26.+d.y*.4+noise(vRest*.7)*5.; float s=sin(a)*.6+sin(a*2.3+1.)*.4; alb*=1.+s*.13*fine; n=normalize(n+vec3(cos(atan(d.x,d.z)),0.,-sin(atan(d.x,d.z)))*s*.14*fine); }
    else if(vDet==3){ float s=sin(vRest.y*7.)*sin((atan(vRest.x,vRest.z)*20.+vRest.x*4.)); alb*=1.+s*.1*fine; }
    else if(vDet==4){ wrap=.32; alb*=1.+(noise(vRest*.55)-.5)*.05; }
    else if(vDet==5){ emit*=.72+.28*sin(uTime*4.+vRest.y*.35+vRest.x*.2); }
    else if(vDet==6){ float s=noise(vRest*vec3(2.6,1.1,2.6)); alb*=.86+s*.28; wrap=.25; }
    else if(vDet==7){ vec3 g=vRest*2.6; float s=noise(g*1.5); alb*=.9+.16*s; float gx=min(min(abs(vRest.x),abs(vRest.y)),abs(abs(vRest.x)-5.6-vRest.z*vRest.z*.028)), aa=length(fwidth(vRest)); if(uMode==0) alb=mix(vec3(.022,.012,.01),alb,smoothstep(.3-aa*.5,.3+aa*.6,gx)); dn=vec3(noise(g+vec3(.2,0,0))-noise(g-vec3(.2,0,0)),noise(g+vec3(0,.2,0))-noise(g-vec3(0,.2,0)),0.)*.5*fine; }
    else if(vDet==8&&vRestN.y>.6){ float r=length(vRest.xz), w=max(.12,fwidth(r)); vec3 edge=alb; alb=vec3(.72,.4,.15); float k=floor(vRest.x/3.4); float s=hash(vec3(k,floor((vRest.z+hash(vec3(k,1,2))*30.)/19.),3)); alb*=(.86+.22*s)*(1.+.08*sin(vRest.z*1.7+noise(vec3(vRest.x*2.,vRest.z*.3,k))*7.)); float e=abs(fract(vRest.x/3.4)-.5); alb*=1.-.35*smoothstep(.47,.5,e)*fine; rough=.24; alb=mix(alb,edge,smoothstep(37.4-w,37.4+w,r)); alb=mix(alb,vec3(.95),max(1.-smoothstep(.55-w,.55+w,abs(r-25.5)),1.-smoothstep(.7-w,.7+w,abs(r-37.4)))); alb=mix(alb,vec3(.95),(1.-smoothstep(.5-w,.5+w,abs(vRest.z)))*smoothstep(25.5,25.6,r)*step(r,37.4)); ao*=mix(.66,1.,smoothstep(6.,24.,r)); }
    n=normalize(n+dn); if(!gl_FrontFacing) n=-n;
    vec3 l=normalize(vec3(-.46,.74,.62)), h=normalize(l+v), r=reflect(-v,n); float nl=dot(n,l), nv=max(dot(n,v),.02), sh=shadow();
    float lit=clamp((nl+wrap)/(1.+wrap),0.,1.); lit*=mix(1.,sh,smoothstep(-.1,.2,nl)); vec3 term=wrap>0.?mix(vec3(1.18,.72,.6),vec3(1.),smoothstep(0.,.45,lit)):vec3(1.);
    float a2=max(.012,rough*rough); a2*=a2; float nh=max(dot(n,h),0.), D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)), k=rough*rough*.5+.04, G=1./(4.*(nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k));
    vec3 f0=mix(vec3(.04),alb,metal), fr=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.); vec3 dif=alb*(1.-metal);
    vec3 hemi=mix(vec3(.4,.32,.4),vec3(.74,.84,1.06),n.y*.5+.5); vec3 fill=vec3(.3,.36,.55)*max(dot(n,normalize(vec3(.8,.15,.55))),0.);
    vec3 c=dif*(uKey*lit*term*2.05+(hemi*.62+fill)*ao)+uKey*fr*min(D,18.)*G*max(nl,0.)*sh*2.;
    vec3 fe=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.); c+=env(r,rough)*fe*mix(.55,1.,metal)*mix(ao,1.,.3);
    float rim=pow(1.-nv,3.2)*smoothstep(-.25,.65,dot(n,normalize(vec3(.75,.35,-.62)))+.25*(n.y)); float rim2=pow(1.-nv,3.6)*smoothstep(.1,.8,dot(n,normalize(vec3(-.8,.3,-.6)))); c+=(uRim*rim*1.5+vec3(.8,.92,1.2)*rim2*.8)*mix(.35,1.,ao)*(vDet==8?.25:1.);
    c=mix(c,alb*2.1+.03,emit);
    float lum=max(c.r,max(c.g,c.b)); c*=(1.+lum/9.)/(1.+lum*.42); c=mix(1.055*pow(max(c,0.),vec3(1./2.4))-.055,12.92*c,vec3(lessThan(c,vec3(.0031308)))); c=clamp(c,0.,1.);
    float al=1.; if(uGlass>.5){ float e=pow(1.-nv,2.4); al=.1+.55*e+.7*smoothstep(.93,.985,dot(r,normalize(vec3(-.5,.62,.6)))); al=min(al,.92); c=mix(vec3(.78,.93,1.),vec3(1.),smoothstep(.3,.9,al)); }
    al*=uFade; oCol=vec4(c*al,al); }`;
  const VD = `#version 300 es
  precision highp float;${SKINNING}
  void main(){ int a=int(aBone.x+.5), b=int(aBone.y+.5); gl_Position=uView*vec4(mix(at(b,vec4(aPos,1.)),at(a,vec4(aPos,1.)),aBone.z/255.),1.); }`;
  const FD = '#version 300 es\nprecision mediump float; void main(){}';

  // ================================================ álgebra mínima
  const vadd = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), ortho = (a, d) => unit(vadd(a, d, -dot(a, d)));
  const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
  const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const rot = (x, y, z) => { const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z); return [e * c, e * d * b - f * a, e * d * a + f * b, f * c, f * d * b + e * a, f * d * a - e * b, -d, c * b, c * a]; }; // Rz·Ry·Rx
  const I = rot(0, 0, 0), frame = (d, p) => { const q = cross(d, p); return [d[0], p[0], q[0], d[1], p[1], q[1], d[2], p[2], q[2]]; }, flip = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  const align = (d0, p0, d1, p1) => mul(frame(d1, p1), flip(frame(d0, p0)));
  // Hueso: gira R alrededor de su articulación en reposo y la lleva a `to`.
  const bone = (R, pivot, to) => ({ R, t: vsub(to, app(R, pivot)) }), go = (b, p) => vadd(app(b.R, p), b.t, 1);
  function mat4(eye, look, fov, aspect, near, far, shift) {
    const z = unit(vsub(eye, look)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(fov / 2), V = [x, y, z].map((a) => [a[0], a[1], a[2], -dot(a, eye)]), a = f / aspect, c = (far + near) / (near - far), d = 2 * far * near / (near - far), sx = (shift && shift[0]) || 0, sy = (shift && shift[1]) || 0, rows = [V[0].map((v, i) => v * a - V[2][i] * sx), V[1].map((v, i) => v * f - V[2][i] * sy), V[2].map((v, i) => v * c + (i === 3 ? d : 0)), V[2].map((v) => -v)];
    return new Float32Array([0, 1, 2, 3].flatMap((i) => rows.map((r) => r[i])));
  }
  const SUN = (() => { const z = unit([-0.46, 0.74, 0.62]), x = unit(cross([0, 1, 0], z)), y = cross(z, x), c = [0, 52, 0], W = 82, rows = [x.map((v) => v / W), y.map((v) => v / W), z.map((v) => -v / 130)], R = rows.map((r) => [...r, -dot(r, c)]); R.push([0, 0, 0, 1]); return new Float32Array([0, 1, 2, 3].flatMap((i) => R.map((r) => r[i]))); })();

  // ================================================ texturas: caras, camisetas y balones, dibujados con las mismas telas del juego
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const shade = F.shade, TAU = PI * 2;
  function faceTexture(o) {
    const c = canvas(512, 512), x = c.getContext('2d'), L = o.look; x.setTransform(512 / 28, 0, 0, 512 / 28, 256, 98 * 512 / 28); x.lineCap = x.lineJoin = 'round';
    const dot2 = (a, b, r, k) => { x.fillStyle = k; x.beginPath(); x.arc(a, -b, r, 0, TAU); x.fill(); }, glow = (a, b, r, k, al) => { const g = x.createRadialGradient(a, -b, 0, a, -b, r), q = F.shade(k, 1), v = parseInt(q.slice(1), 16), rgb = [v >> 16 & 255, v >> 8 & 255, v & 255].join(','); g.addColorStop(0, 'rgba(' + rgb + ',' + al + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); x.fillStyle = g; x.fillRect(a - r, -b - r, r * 2, r * 2); };
    const line = (p, k, w) => { x.strokeStyle = k; x.lineWidth = w; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], -q[1]) : x.moveTo(q[0], -q[1]))); x.stroke(); };
    if (o.form === 'yeti') { x.strokeStyle = '#1c3a5e'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(-5, -80.6); x.quadraticCurveTo(0, -76.4, 5, -80.6); x.stroke(); for (const s of [-1, 1]) glow(s * 6.6, 84, 2.6, '#ff9bbb', 0.5); return c; }
    if (o.form === 'alien') { x.strokeStyle = '#1d4a12'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(-3.4, -78.8); x.quadraticCurveTo(0.4, -75.4, 3.8, -79.4); x.stroke(); for (const s of [-1, 1]) dot2(s * 0.9, 81.6, 0.36, '#2f7a22'); return c; }
    const skin = o.skin, dark = shade(skin, 0.62);
    // rubor, sombra de ojos y labios
    for (const s of [-1, 1]) { glow(s * 7.4, 81.4, 4, '#e2574c', 0.24); glow(s * 4.9, 86.4, 5.4, shade(skin, 0.7), 0.5); } glow(0, 82.6, 3, '#d9584a', 0.18); glow(0, 73.6, 4.4, dark, 0.22);
    if (L.face === 'eyeblack') for (const s of [-1, 1]) { x.save(); x.translate(s * 5.6, -81.9); x.rotate(s * -0.1); x.fillStyle = 'rgba(14,14,20,.93)'; x.beginPath(); x.roundRect(-2.9, -0.85, 5.8, 1.7, 0.6); x.fill(); x.restore(); }
    if (L.face === 'paint') for (const s of [-1, 1]) for (const [k, h] of [[o.trim, 0], ['#ffffff', 1.7]]) { x.save(); x.translate(s * 7, -(82.4 - h)); x.rotate(s * -0.22); x.fillStyle = k; x.beginPath(); x.roundRect(-3.2, -0.6, 6.4, 1.2, 0.5); x.fill(); x.restore(); }
    if (L.face === 'freckles') for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; dot2(s * (2.4 + (i * 0.618 % 1) * 7), 80.2 + (i * 0.7548 % 1) * 3.6, 0.3 + (i % 3) * 0.08, shade(skin, 0.55)); }
    if (L.face === 'blush') for (const s of [-1, 1]) { glow(s * 7.4, 81.2, 3.8, '#ff4d7d', 0.8); for (let i = 0; i < 3; i++) line([[s * 7.4 - 1.2 + i * 1.2, 80.8], [s * 7.4 - 0.6 + i * 1.2, 82]], 'rgba(255,255,255,.75)', 0.28); }
    if (L.face === 'scar') { line([[2.2, 93.6], [4.4, 90.4]], '#c4584a', 0.8); line([[6, 83], [8.4, 77.6]], '#c4584a', 0.8); for (let i = 0; i < 3; i++) line([[5.4 + i * 0.8, 81.4 - i * 1.6], [7.8 + i * 0.7, 81.9 - i * 1.6]], '#e9b6a6', 0.34); }
    // boca: sonrisa de lado con dientes
    const m = () => { x.beginPath(); x.moveTo(-4, -78.5); x.quadraticCurveTo(-0.2, -77.5, 4.7, -79.3); x.quadraticCurveTo(4.5, -75.4, 1.4, -74.8); x.quadraticCurveTo(-2.8, -74.6, -4, -78.5); x.closePath(); };
    x.fillStyle = '#5a1622'; m(); x.fill(); x.save(); m(); x.clip(); x.fillStyle = '#e0606a'; x.beginPath(); x.ellipse(1, -74.4, 2.7, 1.5, 0, 0, TAU); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(-4.4, -79.6); x.lineTo(5, -80.4); x.lineTo(4.8, -77.5); x.quadraticCurveTo(0, -75.9, -4, -77); x.fill(); x.restore();
    x.strokeStyle = shade(skin, 0.42); x.lineWidth = 0.42; m(); x.stroke(); line([[4.9, 79.9], [5.7, 79], [5.6, 78.2]], shade(skin, 0.6), 0.5); line([[-4.4, 78.9], [-4.7, 78.3]], shade(skin, 0.6), 0.5); line([[-1.4, 73.4], [1.8, 73.5]], shade(skin, 0.74), 0.5);
    return c;
  }
  function eyeTexture(o) {
    const c = canvas(512, 256), x = c.getContext('2d'), form = o.form, skin = form === 'yeti' ? '#79aee0' : form === 'jaguar' ? '#f4a92c' : o.skin, iris = { yeti: '#1c4f9c', jaguar: '#9acb1e', shark: '#1a2a3a' }[form] || '#6a3d1e';
    const eye = () => {
      const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#b9bfd2'); g.addColorStop(0.32, '#ffffff'); g.addColorStop(1, '#eef1fa'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      const q = x.createRadialGradient(128, 150, 8, 128, 138, 62); q.addColorStop(0, shade(iris, 1.45)); q.addColorStop(0.65, iris); q.addColorStop(1, shade(iris, 0.35)); x.fillStyle = q; x.beginPath(); x.arc(128, 136, 62, 0, TAU); x.fill();
      x.fillStyle = '#08070c'; x.beginPath(); if (form === 'jaguar') x.ellipse(128, 136, 15, 44, 0, 0, TAU); else x.arc(128, 136, 34, 0, TAU); x.fill();
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(104, 108, 19, 0, TAU); x.fill(); x.globalAlpha = 0.75; x.beginPath(); x.arc(152, 164, 9, 0, TAU); x.fill(); x.globalAlpha = 1;
    };
    eye();
    // párpado superior, que da carácter a la mirada
    if (form !== 'shark') { x.fillStyle = skin; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 0); x.lineTo(256, 62); x.quadraticCurveTo(128, 26, 0, 62); x.fill(); x.strokeStyle = shade(skin, 0.24); x.lineWidth = 15; x.beginPath(); x.moveTo(0, 64); x.quadraticCurveTo(128, 28, 256, 64); x.stroke(); }
    x.fillStyle = shade(skin, 0.94); x.fillRect(256, 0, 256, 256); x.strokeStyle = shade(skin, 0.24); x.lineWidth = 15; x.beginPath(); x.moveTo(256, 140); x.quadraticCurveTo(384, 196, 512, 140); x.stroke();
    return c;
  }
  // Camiseta desenrollada: el pecho queda en el centro y la espalda en los bordes.
  const SEE = { y0: 41, h: 33 };
  function jerseyTexture(o) {
    const W = 2048, H = 768, c = canvas(W, H), x = c.getContext('2d'), id = o.look.jersey, k = H / 33, tm = { c1: o.c1, c2: o.c2 }, ac = o.trim, U = W / k; // U: contorno en unidades
    x.scale(k, k);
    const face = (cx) => { x.save(); x.beginPath(); x.rect(cx - U / 4, 0, U / 2, 33); x.clip(); x.translate(cx, 0);
      const w = U / 2; const R = (a, b, q, r, f) => { x.fillStyle = f; x.fillRect(a, b, q, r); };
      if (id === 'striped') { R(-w, 14, w * 2, 3.6, o.c2); R(-w, 24, w * 2, 3.6, o.c2); R(-w, 18.4, w * 2, 1, ac); R(-w, 22.2, w * 2, 1, ac); }
      else if (id === 'split') R(0, 0, w, 33, o.c2);
      else if (id === 'sash') { x.fillStyle = o.c2; x.beginPath(); x.moveTo(-17, 2); x.lineTo(-9, 0); x.lineTo(20, 27); x.lineTo(20, 34); x.lineTo(12, 34); x.lineTo(-17, 9); x.fill(); }
      else if (id === 'hoops') for (let i = 0; i < 5; i++) R(-w, 5 + i * 6, w * 2, 2.6, o.c2);
      else if (id === 'galaxy') { const g = x.createRadialGradient(4, 16, 0, 4, 16, 20); g.addColorStop(0, 'rgba(182,124,255,.85)'); g.addColorStop(0.5, 'rgba(70,60,190,.5)'); g.addColorStop(1, 'rgba(16,21,58,0)'); x.fillStyle = g; x.fillRect(-w, 0, w * 2, 33); for (let i = 0; i < 60; i++) { x.fillStyle = i % 4 ? '#ffffff' : ac; x.beginPath(); x.arc((i * 0.618 % 1 - 0.5) * w, i * 0.7548 % 1 * 33, 0.12 + (i % 5) * 0.09, 0, TAU); x.fill(); } }
      else if (id === 'chrome') { R(-9, 6, 1.6, 27, 'rgba(112,128,155,.7)'); R(7.4, 6, 1.6, 27, 'rgba(112,128,155,.7)'); R(-w, 28, w * 2, 1.4, '#70809b'); }
      else if (id !== 'classic' && window.Gear) { x.save(); x.translate(-20, 1); window.Gear.cloth(x, id, 0, 0, 40, 32, tm, ac, 1); x.restore(); }
      else { R(-U / 4, 8, 2.6, 26, o.c2); R(U / 4 - 2.6, 8, 2.6, 26, o.c2); }
      x.restore(); };
    face(U / 2); face(0); face(U);
    // dorsal y nombre, con reborde
    const text = (s, a, b, size, w) => { x.save(); x.translate(a, b); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 800 ' + size + 'px "Barlow Condensed", "Arial Narrow", Arial'; x.lineJoin = 'round'; const m = min(1, w / max(1, x.measureText(s).width)); x.scale(m, 1); x.lineWidth = size * 0.17; x.strokeStyle = shade(o.c1, 0.32); x.strokeText(s, 0, 0); x.fillStyle = '#ffffff'; x.fillText(s, 0, 0); x.restore(); };
    text(String(o.number), U / 2, 19.6, 14.6, 17); for (const q of [0, U]) { text(String(o.number), q, 23.4, 12.6, 18); if (o.name) text(o.name.toUpperCase(), q, 13.4, 4, 17); }
    if (o.team) text(o.team.toUpperCase(), U / 2, 10.6, 3.7, 17);
    // sombra suave de las costuras de los lados
    x.fillStyle = 'rgba(0,0,30,.2)'; for (const q of [U / 4, U * 3 / 4]) x.fillRect(q - 0.14, 0, 0.28, 33);
    return c;
  }
  function shortsTexture(o) {
    const W = 1536, H = 384, c = canvas(W, H), x = c.getContext('2d'), id = o.look.shorts, k = H / 23, U = W / k; x.scale(k, k); const R = (a, b, q, r, f) => { x.fillStyle = f; x.fillRect(a, b, q, r); };
    if (id === 'striped') for (const q of [U / 4, U * 3 / 4]) { R(q - 3.4, 0, 1.8, 23, o.c2); R(q - 0.9, 0, 1.8, 23, o.trim); R(q + 1.6, 0, 1.8, 23, o.c2); }
    else if (id === 'sidebar') for (const q of [U / 4, U * 3 / 4]) R(q - 2.6, 0, 5.2, 23, '#ffffff');
    else if (id === 'twotone') R(0, 9, U, 8, o.c2);
    else if (id === 'chrome') for (const q of [U / 4, U * 3 / 4]) R(q - 1.6, 0, 3.2, 23, '#8e9bb4');
    else if (id !== 'classic' && window.Gear) for (let q = 0; q < 4; q++) { x.save(); x.translate(q * U / 4, 0); x.beginPath(); x.rect(0, 0, U / 4 + 0.05, 23); x.clip(); window.Gear.cloth(x, id, 0, 0, U / 4, 23, { c1: o.c1, c2: o.c2 }, o.trim, 1); x.restore(); }
    else for (const q of [U / 4, U * 3 / 4]) { x.fillStyle = o.c2; x.beginPath(); x.moveTo(q - 0.8, 3); x.lineTo(q + 0.8, 3); x.lineTo(q + 4, 23); x.lineTo(q - 4, 23); x.fill(); }
    return c;
  }
  function ballTexture(id) { const c = canvas(512, 512), x = c.getContext('2d'); if (id && window.Cosmetics) { x.translate(256, 256); x.scale(256 / 22, 256 / 22); window.Cosmetics.ball(x, id, 22.4, 1); } return c; }

  // ================================================ posturas. A = mano del balón (izquierda de la pantalla), B = la otra
  const R0 = 9, HOLD = (c, n, f) => ({ w: vadd(vadd(c, n, -(R0 + 2.3)), f, -3.9), f, n, c });
  // Cada gesto devuelve las manos, el balón y pequeños movimientos del cuerpo para el instante u (segundos).
  const POSES = {
    idle(t) { const c = [-20.5, 57 + sin(t * 2) * 0.5, 13.5], a = HOLD(c, unit([0.12, 1, 0.1]), unit([-0.12, -0.08, 1])); return { a, b: { w: [15.4, 46.4 + sin(t * 2) * 0.24, 2.4], f: unit([-0.86, -0.2, 0.5]), n: unit([-0.1, -0.9, -0.3]) }, pb: [1, 0.1, -0.35], pa: [-0.8, -0.6, -0.5], twist: 0.1, spin: t * 0.6, look: 0 }; },
    spin(t) { const c = [-22, 95 + sin(t * 3) * 0.7, 9], f = [0, 1, 0.02]; return { a: { w: vadd(c, [0, 1, 0], -(R0 + 12.4)), f: unit(f), n: [0.3, 0, 0.95], c }, b: POSES.idle(t).b, pb: [1, 0.1, -0.35], pa: [-1, -0.5, -0.1], twist: -0.12, spin: t * 13, look: -0.32, up: 0.16 }; },
    dribble(t) { const u = (t * 1.9) % 1, y = 9 + abs(cos(u * PI)) * 37, c = [-23, y, 13], h = max(46.6, y), a = HOLD([c[0], h, c[2]], [0.05, -1, 0.02], unit([0.16, -0.12, 1])); a.c = c; return { a, b: { w: [21, 48, 13], f: unit([0.2, 0.2, 1]), n: unit([-0.7, -0.7, 0]) }, pb: [1, -0.2, -0.6], pa: [-0.9, 0.2, -0.7], twist: 0.16, bend: 5, spin: t * 3, look: -0.2, up: -0.08, lean: 0.14 }; },
    wave(t) { const q = POSES.idle(t); return Object.assign(q, { b: { w: [24 + sin(t * 9) * 2.6, 88, 5], f: unit([0.1 + sin(t * 9) * 0.4, 1, 0]), n: [0, 0, 1] }, pb: [1, -0.6, -0.1], tilt: 0.1, look: 0.06 }); },
    party(t) { const h = abs(sin(t * 5.6)), c = [-13, 119, 4]; return { a: { w: [-17.4, 104, 2], f: unit([0.25, 1, 0.1]), n: unit([1, -0.1, 0.2]), c }, b: { w: [19, 101, 3], f: unit([0.1, 1, 0]), n: [0, 0, 1] }, pb: [1, 0, 0], pa: [-1, 0, 0], jump: h * 15, bend: (1 - h) * 6, twist: sin(t * 2.8) * 0.16, spin: t * 5, look: 0, up: 0.12, legs: h }; },
  };
  const LONG = { spin: 4.2, dribble: 4.6, wave: 2.6, party: 2.7 };
  const blend = (p, q, k) => { const m = (a, b) => (a || 0) + ((b || 0) - (a || 0)) * k, h = (a, b) => ({ w: mix(a.w, b.w, k), f: unit(mix(a.f, b.f, k)), n: unit(mix(a.n, b.n, k)), c: a.c && b.c ? mix(a.c, b.c, k) : a.c || b.c }); return { a: h(p.a, q.a), b: h(p.b, q.b), pa: mix(p.pa, q.pa, k), pb: mix(p.pb, q.pb, k), twist: m(p.twist, q.twist), bend: m(p.bend, q.bend), jump: m(p.jump, q.jump), look: m(p.look, q.look), up: m(p.up, q.up), tilt: m(p.tilt, q.tilt), lean: m(p.lean, q.lean), legs: m(p.legs, q.legs), spin: q.spin }; };
  const FLYING = { drone: 7, bat: 9, bee: 7, ghost: 3, shark: 4, octopus: 0 };

  function skeleton(s, t, dt) {
    const P = s.pose(t, dt), out = new Array(N), set = (i, b) => { out[i] = b; };
    const breathe = sin(t * 2) * 0.5, sway = sin(t * 1.05), root = [0, (P.jump || 0), 0], build = s.build;
    const hips = bone(rot(P.lean * 0.4 || 0, 0.04 * sway - P.twist * 0.4, 0.025 * sway), J.hips, [sway * 0.9, 42 - 1.1 - (P.bend || 0) + root[1] + breathe * 0.16, -(P.bend || 0) * 0.35]);
    const chest = bone(mul(rot((P.lean || 0) - 0.02 + breathe * 0.012, P.twist, -0.035 * sway), I), J.waist, go(hips, J.waist)); { const up = breathe * 0.12; chest.t[1] += up; }
    const face = s.face, head = bone(rot(-(P.up || 0) - face[1] * 0.4 + sin(t * 1.3) * 0.015, (P.look || 0) + face[0], (P.tilt || 0) + 0.02 * sin(t * 0.8)), J.neck, vadd(go(chest, J.neck), [0, 1, 0], -2.8));
    set(0, bone(I, [0, 0, 0], [0, 0, 0])); set(1, hips); set(2, chest); set(3, head);
    // Brazos y piernas: se calcula dónde doblar para que la mano o el pie lleguen a su sitio.
    const reach = (a, w, pole, l1, l2) => { let d = vsub(w, a), l = hypot(...d), m = (l1 + l2) * 0.998; if (l > m) { w = vadd(a, unit(d), m); l = m; d = vsub(w, a); } const u = unit(d), x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(max(0.02, l1 * l1 - x * x)), p = ortho(pole, u); return { e: vadd(vadd(a, u, x), p, h), w, p }; };
    const limbs = (i, S0, E0, W0, start, target, pole, back) => {
      const l1 = hypot(...vsub(E0, S0)), l2 = hypot(...vsub(W0, E0)), k = reach(start, target, pole, l1, l2), n = unit(cross(vsub(k.w, start), k.p)), d1 = unit(vsub(k.e, start)), d2 = unit(vsub(k.w, k.e)), r1 = unit(vsub(E0, S0)), r2 = unit(vsub(W0, E0));
      const s1 = unit(cross(n, d1)), s2 = unit(cross(n, d2)), sg = dot(s1, k.p) < 0 ? -1 : 1, q1 = s1.map((v) => v * sg), q2 = s2.map((v) => v * sg);
      set(i, bone(align(r1, ortho(back, r1), d1, q1), S0, start)); set(i + 1, bone(align(r2, ortho(back, r2), d2, q2), E0, k.e)); return k.w;
    };
    for (const [g, i, H, pole] of [[-1, 4, P.a, P.pa], [1, 7, P.b, P.pb]]) {
      const S0 = J.shoulder(g), sh = go(chest, S0), w = limbs(i, S0, J.elbow(g), J.wrist(g), sh, [H.w[0], H.w[1] + root[1], H.w[2]], pole, [0, 0, -1]), f0 = [g * sin(F.TILT), -cos(F.TILT), 0], p0 = [-g * cos(F.TILT), -sin(F.TILT), 0], n = ortho(H.n, H.f);
      set(i + 2, bone(align(f0, p0, H.f, n), J.wrist(g), w));
      if (g < 0) { const at = H.c ? vadd(vadd(H.c, root, 1), vsub(w, [H.w[0], H.w[1] + root[1], H.w[2]]), 1) : [0, -99, 0]; s.ballAt = at; set(B.ball, bone(mul(rot(0.25, 0, 0.12), rot(0, P.spin || 0, 0)), [0, 0, 0], at)); }
    }
    for (const [g, i] of [[-1, 10], [1, 13]]) {
      const S0 = J.hip(g), hp = go(hips, S0), k = (P.legs || 0), foot = [g * (8.6 + k * 2.4), 8.4 + root[1] * (1 - 0.12 * k) + k * (g > 0 ? 3 : 0), g > 0 ? 1.6 - k * 3 : -1.6], w = limbs(i, S0, J.knee(g), J.ankle(g), hp, foot, [g * 0.26, 0, 1], [0, 0, 1]);
      set(i + 2, bone(rot(0.5 * k * min(1, root[1] / 8), g * 0.3, 0), J.ankle(g), w));
    }
    // Lo que se mueve por su cuenta: hélice, alas, capa, coletas y cosas que flotan.
    const under = (b, R, pivot) => ({ R: mul(b.R, R), t: vsub(go(b, pivot), app(mul(b.R, R), pivot)) }), look = s.o.look, wings = ['bee', 'butterfly'].includes(look.back) ? sin(t * 9) * 0.42 : ['angel', 'demon'].includes(look.back) ? sin(t * 2.6) * 0.22 : 0;
    const blow = 0.05 + sin(t * 1.7) * 0.05 + min(0.3, abs(s.speed) * 0.05) + (P.jump || 0) * 0.02;
    set(B.wingA, look.back === 'cape' || s.o.form === 'pumpkin' ? under(chest, rot(blow, 0, sin(t * 1.3) * 0.02), [0, 66, -6]) : wings || look.back === 'butterfly' ? under(chest, rot(0, wings, 0), [-3, 60, -9]) : under(hips, rot(0, sin(t * 2.4) * 0.3, 0), [0, 44, -6]));
    set(B.wingB, under(chest, rot(0, -wings, 0), [3, 60, -9])); set(B.sway, under(head, rot(blow * 0.5, 0, sin(t * 2.1) * 0.05 + s.speed * 0.02), [0, 95, -12]));
    set(B.spin, under(head, rot(0, t * (look.hat === 'orbit' ? 1.2 : 11), 0), [0, 107, -0.3])); const hov = under(head, rot(0, look.hat === 'ufo' ? t * 0.9 : 0, sin(t * 1.6) * 0.05), [0, 112, 0]); hov.t[1] += sin(t * 2.4) * 1.1 + (look.hat === 'ufo' ? 1.5 : 0); set(B.float, hov);
    // mascota
    const fly = FLYING[look.pet], hop = fly != null ? fly + sin(t * 2.6) * 1.4 : max(0, sin(t * 1.4)) > 0.86 ? abs(sin(t * 9)) * 2.4 : 0, sq = 1.28, scale = (R) => R.map((v) => v * sq), py = -0.42 + sin(t * 0.7) * 0.12, base = { R: scale(rot(0, py, fly != null ? sin(t * 1.9) * 0.08 : 0)), t: [30, hop, 13] };
    set(B.pet, base); set(B.petHead, under(base, rot(sin(t * 1.9) * 0.05, sin(t * 0.9) * 0.24, sin(t * 1.2) * 0.12), [0, 12, 0])); set(B.petTail, under(base, rot(0, look.pet === 'bat' || look.pet === 'bee' || look.pet === 'dragon' ? 0 : sin(t * 5) * 0.3, look.pet === 'bee' ? sin(t * 40) * 0.2 : look.pet === 'bat' ? sin(t * 9) * 0.2 : 0), [0, 6, -5]));
    // Complexión de cada personaje: más ancho, más alto... La cabeza no cambia.
    const data = s.data; for (let i = 0; i < N; i++) { const b = out[i], wide = i && i < 22 && i !== B.ball ? build : [1, 1], base2 = i === 3 || i === 17 || i >= 20 ? null : wide; const lift = i && i < 22 ? go(chest, J.neck) : null; let R = b.R, T = b.t;
      if (i && i < 22) { if (base2) { R = [R[0] * wide[0], R[1] * wide[0], R[2] * wide[0], R[3] * wide[1], R[4] * wide[1], R[5] * wide[1], R[6] * wide[0], R[7] * wide[0], R[8] * wide[0]]; T = [T[0] * wide[0], T[1] * wide[1], T[2] * wide[0]]; } else T = [T[0] + lift[0] * (build[0] - 1), T[1] + lift[1] * (build[1] - 1), T[2] + lift[2] * (build[0] - 1)]; }
      if (i === B.ball) T = [T[0] * build[0], T[1] * build[1], T[2] * build[0]];
      data.set([R[0], R[1], R[2], T[0], R[3], R[4], R[5], T[1], R[6], R[7], R[8], T[2]], i * 12); }
  }
  // Rex equilibrado, Blaze fino, Tank ancho, Sniper alto y delgado, Ghost ligero, Hops alto, Nova pequeña complexión, Dash bajo... y los de temporada.
  const BUILD = [[1, 1], [0.95, 1.02], [1.15, 0.99], [0.94, 1.05], [0.97, 0.98], [0.98, 1.06], [0.95, 0.99], [1, 0.95], [1.17, 0.99], [1.02, 1], [1.02, 1.01], [1.12, 1], [0.92, 1.03], [0.98, 0.99]];

  // Traduce la ficha del jugador ({ char, team, customization, name }) a lo que necesita el modelo.
  function options(info, x) {
    const L = Sim.normalizeCustomization(info.customization), ch = Sim.CHARS[(info.char | 0) % Sim.CHARS.length], tm = Sim.resolveTeam(Object.assign({}, info, { customization: L })), trim = L.accent === '#ffffff' ? Sim.animationPack(Sim.normalizeAnimations(info.animations).pack).accent : L.accent;
    return Object.assign({ look: L, form: ch.form || '', skin: ch.form ? ch.skin : L.skin, hair: L.hair, c1: tm.c1, c2: tm.c2, trim, shorts: trim, number: Sim.jerseyNumber(Object.assign({}, info, { customization: L })), name: info.name || '', team: L.identity.name || '', football: false, char: info.char | 0 }, x);
  }

  function create(cv, conf) {
    conf = conf || {};
    const gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!conf.keep }); if (!gl) return null;
    let prog, depth, U, UD, shadowTex, shadowFb, lost = false; const parts = new Map(), tex = {}, SIZE = window.innerWidth < 720 ? 1024 : 1536;
    const compile = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(k); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); return p; };
    const names = (p, l) => Object.fromEntries(l.map((n) => [n, gl.getUniformLocation(p, n)]));
    function setup() {
      prog = compile(VS, FS); depth = compile(VD, FD); U = names(prog, ['uBones', 'uView', 'uSun', 'uEye', 'uRim', 'uKey', 'uTime', 'uGlass', 'uShut', 'uFade', 'uMode', 'uRect', 'uGaze', 'uTex', 'uShadow']); UD = names(depth, ['uBones', 'uView']);
      shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      shadowFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    try { setup(); } catch (e) { console.warn('3D no disponible:', e.message); return null; }
    const onLost = (e) => { e.preventDefault(); lost = true; }, onBack = () => { parts.clear(); for (const k in tex) delete tex[k]; try { setup(); lost = false; paint(); } catch (_) { /* se queda el último dibujo */ } };
    cv.addEventListener('webglcontextlost', onLost); cv.addEventListener('webglcontextrestored', onBack);
    function upload(g) {
      const vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao); const arr = (i, d, n, type, norm) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, 0, 0); };
      arr(0, g.pos, 3, gl.FLOAT, false); arr(1, g.nrm, 3, gl.FLOAT, false); arr(2, g.col, 4, gl.UNSIGNED_BYTE, true); arr(3, g.mat, 4, gl.UNSIGNED_BYTE, false); arr(4, g.bone, 4, gl.UNSIGNED_BYTE, false);
      const e = gl.createBuffer(); bufs.push(e); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, bufs, n: g.idx.length };
    }
    function texture(key, make, repeat) {
      if (tex[key.split('|')[0]] && tex[key.split('|')[0]].key === key) return; const slot = key.split('|')[0], old = tex[slot], id = old ? old.id : gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, id); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, make()); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); tex[slot] = { id, key };
    }
    const fonts = () => (document.fonts && document.fonts.status === 'loaded' ? 1 : 0);
    const S = {
      yaw: conf.yaw == null ? 0.42 : conf.yaw, pitch: 0.07, speed: 0, face: [0, 0], aim: [0, 0], o: null, list: [], shown: [], build: [1, 1], data: new Float32Array(N * 12), ready: false, rim: [0.4, 0.7, 1.4], gesture: '', since: 0, was: 0, zoom: 1, dy: 0, fade: 0, ballAt: [0, 0, 0],
      get busy() { return S.list.some((p) => !cache.has(p.key)); },
      set(info, x) { const o = options(info, x), k = JSON.stringify(o); if (S.k === k) return; S.k = k; S.o = o; S.list = F.plan(o); S.build = BUILD[o.char % BUILD.length] || [1, 1]; for (const p of S.list) ask(p.key, o); paint(); },
      // Cambia de gesto con una transición suave; al acabar vuelve a la postura normal.
      act(name) { S.gesture = POSES[name] ? name : ''; S.start = null; },
      pose(t, dt) {
        if (S.start == null) S.start = t; const g = S.gesture, u = t - S.start; if (g && u > LONG[g]) { S.gesture = ''; S.start = t; }
        const want = g ? 1 : 0; if (g) S.last = g; S.was += (want - S.was) * (1 - Math.exp(-dt * 8)); if (S.was < 0.002) { S.was = 0; return POSES.idle(t); }
        const k = S.was * S.was * (3 - 2 * S.was); return blend(POSES.idle(t), POSES[S.last || 'idle'](t), min(1, k));
      },
      draw, destroy() { cv.removeEventListener('webglcontextlost', onLost); cv.removeEventListener('webglcontextrestored', onBack); const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); },
    };
    function paint() {
      const o = S.o; if (!o || lost) return; const f = fonts(), L = o.look;
      texture('face|' + [o.skin, L.face, o.trim, o.form], () => faceTexture(o)); texture('eyes|' + [o.skin, o.form], () => eyeTexture(o)); texture('jersey|' + [L.jersey, o.c1, o.c2, o.trim, o.number, o.name, o.team, f], () => jerseyTexture(o), true); texture('shorts|' + [L.shorts, o.c1, o.c2, o.trim], () => shortsTexture(o), true); texture('ball|' + L.ball, () => ballTexture(L.ball)); S.font = f;
    }
    const EYES = { yeti: [3.9, 87.4, 3.35], jaguar: [5, 88, 3.55], shark: [7.8, 91.6, 3.55] };
    function draw(t, dt) {
      if (lost || !S.o) return false; crumb(); if (S.font !== fonts()) paint();
      // Mientras se modela una prenda nueva se sigue viendo la anterior: nada parpadea.
      if (!S.busy && S.shown !== S.list) { S.shown = S.list; S.showForm = S.o.form; S.ready = true; const keep = new Set(S.list.map((p) => p.key)); if (parts.size > 90) for (const [k, p] of parts) if (!keep.has(k)) { for (const g of Object.values(p)) { gl.deleteVertexArray(g.vao); g.bufs.forEach((b) => gl.deleteBuffer(b)); } parts.delete(k); } if (cache.size > 160) for (const k of [...cache.keys()].slice(0, 50)) if (!keep.has(k)) cache.delete(k); }
      if (!S.ready) return false;
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return false; const dpr = min(conf.dpr || 2, window.devicePixelRatio || 1) * (S.quality || 1), W = Math.round(w * dpr), H = Math.round(h * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      for (const p of S.shown) if (!parts.has(p.key) && cache.has(p.key)) { const c = cache.get(p.key), q = {}; for (const k in c) q[k] = upload(c[k]); parts.set(p.key, q); }
      S.fade = min(1, S.fade + dt * 4); S.face = mix(S.face, S.aim, 1 - Math.exp(-dt * 6)); skeleton(S, t, dt);
      // Todo gira junto (personaje, mascota y pedestal): se mueve la cámara y la luz va con ella.
      const c = cos(S.yaw), d = sin(S.yaw), turnD = new Float32Array(S.data); for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = S.data[i * 12 + j], b = S.data[i * 12 + 8 + j]; turnD[i * 12 + j] = a * c + b * d; turnD[i * 12 + 8 + j] = b * c - a * d; }
      const solids = []; for (const p of S.shown) { const q = parts.get(p.key); if (q && q.solid) solids.push([q.solid, p.group]); }
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(depth); gl.uniform4fv(UD.uBones, turnD); gl.uniformMatrix4fv(UD.uView, false, SUN); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); for (const [g, k] of solids) if (k !== 'stage') { gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); } gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(prog);
      const fov = 0.44, tall = (conf.tall || 150) / S.zoom, wide = (conf.wide || 100) / S.zoom, asp = W / H, dist = max(tall / 2 / Math.tan(fov / 2), wide / 2 / Math.tan(fov / 2) / asp), look = [0, (conf.mid || 51) + S.dy, 0], eye = [0, look[1] + sin(S.pitch) * dist, cos(S.pitch) * dist];
      gl.uniform4fv(U.uBones, turnD); gl.uniformMatrix4fv(U.uView, false, mat4(eye, look, fov, asp, 40, 900)); gl.uniformMatrix4fv(U.uSun, false, SUN); gl.uniform3fv(U.uEye, eye); gl.uniform3fv(U.uRim, S.rim); gl.uniform3f(U.uKey, 1.06, 1, 0.92); gl.uniform1f(U.uTime, t); gl.uniform1f(U.uFade, S.fade); gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uShadow, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shadowTex); gl.activeTexture(gl.TEXTURE0);
      const shut = (t % 3.7) < 0.12 || (t % 9.1) > 8.98 ? 1 : 0; gl.uniform1f(U.uShut, shut); gl.uniform2f(U.uGaze, S.face[0] * 0.34 + sin(t * 0.5) * 0.03, S.face[1] * 0.3); gl.uniform1f(U.uGlass, 0);
      for (const [g, k] of solids) {
        const slot = tex[k], mode = !slot ? 0 : k === 'face' ? 1 : k === 'eyes' ? 3 : k === 'ball' ? (S.o.look.ball ? 4 : 0) : 2; gl.uniform1i(U.uMode, mode); if (slot) gl.bindTexture(gl.TEXTURE_2D, slot.id);
        const r = k === 'face' ? [-14, 70, 28, 28] : k === 'eyes' ? [...(EYES[S.showForm] || [4.9, 86.5, 3.95]), 0] : k === 'jersey' ? [0, SEE.y0, 0, SEE.h] : k === 'shorts' ? [0, 24.6, 0, 23] : [0, 0, 9.05, 0]; gl.uniform4f(U.uRect, r[0], r[1], r[2], r[3]); gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(U.uGlass, 1); gl.uniform1i(U.uMode, 0); for (const p of S.shown) { const q = parts.get(p.key); if (q && q.glass) { gl.bindVertexArray(q.glass.vao); gl.drawElements(gl.TRIANGLES, q.glass.n, gl.UNSIGNED_INT, 0); } } gl.depthMask(true); gl.bindVertexArray(null);
      return true;
    }
    return S;
  }
  window.Hero3D = { create, options, POSES, ask };
})();
