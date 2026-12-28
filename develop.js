// Film developer: every adjustment runs in one WebGL shader, so sliders stay live.
export const ZERO = { exp: 0, con: 0, hi: 0, sh: 0, wh: 0, bl: 0, fade: 0, temp: 0, tint: 0, sat: 0, vib: 0, sHue: 210, sAmt: 0, hHue: 40, hAmt: 0,
  motion: 0, mdir: 0, grain: 0, hal: 0, glow: 0, leak: 0, dust: 0, vig: 0, angle: 0, mix: Array(18).fill(0), sharp: 0, frame: 'none', stamp: false, caption: '' };
// The coastal set: bright midtones, cream highlights, blues pulled to a muted teal. mix = 6 bands (red, yellow, green, aqua, blue, pink) x hue, strength, brightness.
export const COAST = [
  ['Salt water', { exp: 14, con: 10, hi: -26, sh: 34, fade: 16, temp: 3, tint: -5, sat: -20, sHue: 184, sAmt: 44, hHue: 50, hAmt: 46, grain: 14, mix: [6, -6, 8, -6, -14, 8, -20, -26, 0, 6, -14, 6, -90, -30, 16, 0, -40, 0] }],
  ['Sandbar', { exp: 12, con: 12, hi: -28, sh: 22, fade: 18, temp: 30, tint: -7, sat: -18, sHue: 80, sAmt: 52, hHue: 42, hAmt: 72, glow: 26, hal: 18, grain: 18, mix: [14, -4, 4, -6, 6, 6, 40, -40, -8, 0, -45, 0, -60, -70, 0, 0, -40, 0] }],
  ['Dune', { exp: 6, con: 26, hi: -24, sh: 18, fade: 12, temp: 14, tint: -2, sat: -10, sHue: 34, sAmt: 40, hHue: 44, hAmt: 40, grain: 16, mix: [10, 4, -4, -8, 4, 6, 60, -55, -12, 0, -50, 0, -50, -62, 8, 0, -40, 0] }],
  ['Whitewash', { exp: 20, con: 60, wh: 24, bl: -20, sat: -100, sh: 8, grain: 62 }],
  ['Silver swell', { exp: 6, con: 24, hi: -18, sh: 16, sat: -100, fade: 14, sHue: 205, sAmt: 14, hHue: 46, hAmt: 18, glow: 14, grain: 26 }],
  ['Old print', { exp: 4, con: 18, hi: -16, sat: -100, fade: 20, sHue: 22, sAmt: 78, hHue: 36, hAmt: 72, grain: 32, vig: 14 }],
  ['Drag', { exp: 8, con: 14, hi: -16, fade: 18, temp: 14, tint: -10, sat: -16, motion: 34, sHue: 84, sAmt: 60, hHue: 54, hAmt: 66, grain: 28, dust: 14 }]
];
export const LOOKS = [
  ['Clean', {}],
  // An iPhone Photos recipe, with a lighter vignette (5, not 30). Its Black Point -22 lifts the blacks, which is +22 on this Blacks slider.
  ['Fuji soft', { exp: 3, hi: -36, sh: 16, con: -20, bl: 22, sat: -12, vib: -19, temp: 10, tint: -47, sharp: 5, vig: 5 }],
  ['Seaside', { exp: 8, con: -8, hi: -20, sh: 18, fade: 10, temp: -6, sat: 6, sHue: 190, sAmt: 16, hHue: 42, hAmt: 14, grain: 14 }],
  ['Late sun', { temp: 26, tint: 4, con: 8, hi: -14, sat: 8, sHue: 285, sAmt: 10, hHue: 38, hAmt: 26, glow: 26, hal: 22, grain: 16 }],
  ['Disposable', { exp: 10, con: 22, temp: 8, tint: -6, sat: 14, fade: 14, sHue: 170, sAmt: 18, grain: 34, vig: 30, leak: 34, hal: 18, dust: 18 }],
  ['Night bus', { con: 14, bl: -10, temp: -18, tint: 6, sHue: 200, sAmt: 26, hHue: 18, hAmt: 16, hal: 58, glow: 32, grain: 28, vig: 16 }],
  ['Chrome', { con: 26, sat: 20, vib: 10, hi: -10, bl: -14, temp: -3, vig: 10, grain: 8 }],
  ['Linen', { exp: 14, con: -18, sat: -26, fade: 22, temp: 8, hHue: 36, hAmt: 12, glow: 18, grain: 10 }],
  ['Forest', { con: 8, sat: -8, temp: -4, tint: -8, sHue: 160, sAmt: 22, hHue: 48, hAmt: 16, fade: 8, grain: 18, vig: 14 }],
  ['Silver', { sat: -100, con: 18, hi: -8, sh: 10, grain: 26, vig: 10 }],
  ['Newsprint', { sat: -100, con: 48, bl: -20, wh: 16, grain: 52, vig: 22 }]
];
const VS = 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 u;uniform sampler2D T,B;uniform vec2 R;uniform float exp_,con,hi,sh,wh,bl,fade,temp,tint,sat,vib,sharp,motion,mdir,sAmt,hAmt,grain,hal,glow,leak,dust,vig,angle,seed;uniform vec3 sCol,hCol,M[6];
float H(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
vec3 toH(vec3 c){float M_=max(c.r,max(c.g,c.b)),m=min(c.r,min(c.g,c.b)),d=M_-m,l=(M_+m)*.5,h=0.;if(d>1e-4){if(M_==c.r)h=mod((c.g-c.b)/d,6.);else if(M_==c.g)h=(c.b-c.r)/d+2.;else h=(c.r-c.g)/d+4.;}return vec3(h,d<1e-4?0.:d/(1.-abs(2.*l-1.)+1e-4),l);}
vec3 toR(vec3 h){vec3 k=clamp(abs(mod(h.x+vec3(0,4,2),6.)-3.)-1.,0.,1.);return h.z+h.y*(k-.5)*(1.-abs(2.*h.z-1.));}
void main(){float a=angle,asp=R.x/R.y;vec2 q=(u-.5)*vec2(asp,1.);float ca=cos(a),sa=sin(a),k=1./(abs(ca)+abs(sa)*max(asp,1./asp));
q=mat2(ca,-sa,sa,ca)*q*k;vec2 t=q/vec2(asp,1.)+.5;t.y=1.-t.y;
vec3 c=texture2D(T,t).rgb,b=texture2D(B,t).rgb;
if(motion>.001){vec2 d=vec2(cos(mdir),sin(mdir)*asp)*motion*.2/max(asp,1.);float j=H(u*R+seed)-.5;vec3 s=vec3(0.);float W=0.;for(int i=0;i<28;i++){float f=(float(i)+j)/27.-.5,w=1.-abs(f)*1.1;s+=texture2D(T,t+d*f).rgb*w;W+=w;}c=s/W;}
if(sharp>.001){vec2 o=1.2/max(R,vec2(1.))*max(1.,max(R.x,R.y)/1500.);vec3 n=(texture2D(T,t+vec2(o.x,0)).rgb+texture2D(T,t-vec2(o.x,0)).rgb+texture2D(T,t+vec2(0,o.y)).rgb+texture2D(T,t-vec2(0,o.y)).rgb)*.25;c=clamp(c+(c-n)*sharp*2.2,0.,1.);}
float bL=dot(b,vec3(.299,.587,.114));
c+=glow*(b*b)*.55*(1.-c);c+=hal*vec3(1.,.28,.08)*smoothstep(.62,1.,bL)*.75*(1.-c*.6);
c*=pow(2.,exp_*1.6);c*=vec3(1.+temp*.22,1.+tint*-.12,1.-temp*.24);
float L=dot(c,vec3(.299,.587,.114));
c+=c*sh*.9*(1.-smoothstep(0.,.55,L))+sh*.03*(1.-smoothstep(0.,.4,L));c+=hi*.35*smoothstep(.45,1.,L)*(hi<0.?c:1.-c*.6);
c=(c-bl*-.12)/(1.-wh*.18-bl*-.12);c=clamp(c,0.,1.);
c=mix(c,con>0.?mix(c,c*c*(3.-2.*c),1.):vec3(.5)+(c-.5)*.45,abs(con));
vec3 h=toH(c);vec3 m=vec3(0.);for(int i=0;i<6;i++){float d=abs(h.x-float(i));d=min(d,6.-d);m+=M[i]*max(0.,1.-d);}m*=smoothstep(.03,.2,h.y);
h.x=mod(h.x+m.x*.5+6.,6.);h.y=clamp(h.y*(1.+m.y),0.,1.);h.z=clamp(h.z+m.z*.22*h.y,0.,1.);c=toR(h);
L=dot(c,vec3(.299,.587,.114));float S=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(L),c,max(0.,1.+sat+vib*(1.-S)));
c=mix(c,c*.55+sCol*(.25+L*.6),sAmt*.55*(1.-smoothstep(.0,.65,L)));c=mix(c,c*.7+hCol*L*.42,hAmt*.6*smoothstep(.35,1.,L));
vec2 e=u-.5;c*=1.-vig*1.5*smoothstep(.18,.62,dot(e,e)*1.25);
float lk=smoothstep(.55,1.05,u.x+.28*N(vec2(u.y*2.2+seed,seed))-.1)+.6*smoothstep(.9,1.15,1.-u.x+.3*N(vec2(u.y*3.,seed+4.)));c=1.-(1.-c)*(1.-leak*lk*vec3(1.,.36,.1)*.9);
vec2 g=u*R/max(1.,max(R.x,R.y)/1500.);float n=(H(floor(g)+seed)+H(floor(g*.6)+seed+7.)-1.);L=dot(c,vec3(.33));c+=grain*n*.17*(1.-abs(L-.45)*1.1);
float sp=step(.9965,H(floor(u*vec2(asp,1.)*190.)+seed))*smoothstep(.5,.1,length(fract(u*vec2(asp,1.)*190.)-.5));float sc=smoothstep(.0009,.0,abs(u.x-H(vec2(seed,2.))-.004*N(vec2(u.y*9.,1.))))*step(.45,N(vec2(u.y*5.,seed)));c+=dust*(sp*.8+sc*.35);
c=c*(1.-fade*.32)+fade*.13;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`;

const hue = d => { const f = n => { const k = (n + d / 60) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
export class Developer {
  constructor() {
    this.c = document.createElement('canvas');
    const g = this.g = this.c.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!g) throw new Error('This browser cannot run the photo editor.');
    const p = this.p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) {
      const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o);
      if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o));
      g.attachShader(p, o);
    }
    g.linkProgram(p); g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'p');
    const loc = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
    this.tex = [0, 1].map(i => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t);
      for (const [a, b] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, a, b); return t; });
    g.uniform1i(this.u('T'), 0); g.uniform1i(this.u('B'), 1);
    this.max = g.getParameter(g.MAX_TEXTURE_SIZE);
  }
  u(n) { return this.g.getUniformLocation(this.p, n); }
  load(src) {
    const g = this.g; this.src = src; this.w = src.width; this.h = src.height;
    const put = (i, s) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, this.tex[i]); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, s); };
    put(0, src); put(1, soft(src));
  }
  render(e, w, h) {
    const g = this.g; this.c.width = w; this.c.height = h; g.viewport(0, 0, w, h);
    for (const k of ['con', 'hi', 'sh', 'wh', 'bl', 'fade', 'temp', 'tint', 'sat', 'vib', 'sharp', 'motion', 'sAmt', 'hAmt', 'grain', 'hal', 'glow', 'leak', 'dust', 'vig']) g.uniform1f(this.u(k), e[k] / 100);
    g.uniform1f(this.u('mdir'), e.mdir * Math.PI / 180); g.uniform1f(this.u('exp_'), e.exp / 100); g.uniform1f(this.u('angle'), e.angle * Math.PI / 180); g.uniform1f(this.u('seed'), (e.seed || 3) % 97);
    g.uniform2f(this.u('R'), w, h); g.uniform3fv(this.u('sCol'), hue(e.sHue)); g.uniform3fv(this.u('hCol'), hue(e.hHue));
    g.uniform3fv(this.u('M[0]'), e.mix.map(v => v / 100)); g.drawArrays(g.TRIANGLES, 0, 3); return this.c;
  }
}
function soft(src) {                                   // small blurred copy for glow and halation
  const k = 96 / Math.max(src.width, src.height), w = Math.max(2, Math.round(src.width * k)), h = Math.max(2, Math.round(src.height * k));
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h);
  const im = x.getImageData(0, 0, w, h), d = im.data, t = new Float32Array(d.length);
  for (let pass = 0; pass < 2; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let ch = 0; ch < 3; ch++) {
      let s = 0; for (let r = -2; r <= 2; r++) s += d[(Math.min(h - 1, Math.max(0, j + r * dy)) * w + Math.min(w - 1, Math.max(0, i + r * dx))) * 4 + ch];
      t[(j * w + i) * 4 + ch] = s / 5;
    }
    for (let i = 0; i < d.length; i++) if (i % 4 < 3) d[i] = t[i];
  }
  x.putImageData(im, 0, 0); return c;
}

// Uneven black rim, like a negative carrier filed wider than the frame.
function roughEdge(x, l, t, w, h, s, seed) {
  let q = seed * 7919 + 1; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, pts = [], step = s * .005, base = s * .0125;
  const side = (x0, y0, dx, dy, len, nx, ny) => { let d = base; for (let i = 0; i < len; i += step) { d += (rnd() - .5) * s * .0045; d += (base - d) * .25; const k = rnd() > .992 ? s * .006 : 0; pts.push([x0 + dx * i + nx * (d + k), y0 + dy * i + ny * (d + k)]); } };
  side(l, t, 1, 0, w, 0, -1); side(l + w, t, 0, 1, h, 1, 0); side(l + w, t + h, -1, 0, w, 0, 1); side(l, t + h, 0, -1, h, -1, 0);
  x.fillStyle = '#0c0907'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill();
}
export const FRAMES = [['none', 'No frame'], ['white', 'White'], ['edge', 'Film edge'], ['print', 'Gallery print'], ['instant', 'Instant'], ['square', 'Square print'], ['paper', 'Paper'], ['black', 'Black'], ['negative', 'Negative'], ['specs', 'Specs']];
export function finish(img, e, meta, out = document.createElement('canvas')) {
  const w = img.width, h = img.height, s = Math.min(w, h), f = e.frame, x = out.getContext('2d');
  const m = f === 'none' ? [0, 0, 0, 0] : f === 'paper' ? [.07, .07, .24, .07] : f === 'negative' ? (w >= h ? [.12, .03, .12, .03] : [.03, .12, .03, .12]) : f === 'specs' ? [.05, .05, .17, .05] : [.06, .06, .06, .06];
  const cap = (e.caption || '').trim();
  let [t, r, b, l] = m.map(v => Math.round(v * s));
  if (f === 'edge') t = r = b = l = Math.round(s * .085);
  if (f === 'print') { const side = Math.round(s * .1), H = Math.max(h + side * 2, Math.round((w + side * 2) * 1.25)); r = l = Math.max(side, Math.round((H * .8 - w) / 2)); t = b = Math.round((H - h) / 2); }
  if (f === 'instant') { t = r = l = Math.round(s * .06); b = Math.round(s * .26); }
  if (f === 'square') { const Q = Math.round(Math.max(w, h) * (cap ? 1.3 : 1.16)); l = Math.round((Q - w) / 2); r = Q - w - l; t = Math.round((Q - h) * (cap ? 0.3 : 0.5)); b = Q - h - t; }
  if (cap && !['none', 'specs', 'negative', 'square'].includes(f)) b = Math.max(b, Math.round(s * .2));
  out.width = w + l + r; out.height = h + t + b;
  x.fillStyle = { white: '#fff', paper: '#f3eee3', black: '#0b0b0b', negative: '#17100b', specs: '#fff', edge: '#fff', print: '#fff', instant: '#fbfaf6', square: '#fff' }[f] || '#000';
  x.fillRect(0, 0, out.width, out.height); if (f === 'edge') roughEdge(x, l, t, w, h, s, e.seed || 3); x.drawImage(img, l, t);
  const W = out.width, H = out.height;
  if (f === 'paper') { x.strokeStyle = '#0002'; x.lineWidth = Math.max(1, s * .002); x.strokeRect(l, t, w, h); }
  if (f === 'negative') {
    x.fillStyle = '#f2e9dc'; const hz = w >= h, len = hz ? W : H, st = s * .075, a = s * .035, c = s * .05;
    for (let p = st * .4; p < len; p += st) for (const o of [s * .035, (hz ? H : W) - s * .035 - c]) { x.beginPath(); const R = [hz ? p : o, hz ? o : p, hz ? a : c, hz ? c : a]; x.roundRect ? x.roundRect(...R, a * .25) : x.rect(...R); x.fill(); }
  }
  if (f === 'specs') {
    x.fillStyle = '#111'; x.textBaseline = 'middle'; x.font = `600 ${s * .034}px "Familjen Grotesk",sans-serif`; x.fillText(cap || meta.title || 'Zero In', l, t + h + b * .38);
    x.fillStyle = '#6a6a6a'; x.font = `400 ${s * .028}px "Familjen Grotesk",sans-serif`; x.fillText(meta.specs || '', l, t + h + b * .68);
  }
  if (cap && f !== 'specs') {
    const over = f === 'none' || f === 'negative'; let z = s * .1; x.textAlign = 'center'; x.textBaseline = 'middle';
    const font = () => x.font = `600 ${z}px Caveat,"Bradley Hand",cursive`; font(); const wide = x.measureText(cap).width; if (wide > w * .9) { z *= w * .9 / wide; font(); }
    x.fillStyle = over || f === 'black' ? '#fff' : '#24201c'; if (over) { x.shadowColor = '#000a'; x.shadowBlur = s * .02; }
    x.fillText(cap, l + w / 2, over ? t + h - s * .09 : t + h + b * .5); x.shadowBlur = 0; x.textAlign = 'left';
  }
  if (e.stamp) {
    const d = new Date(meta.at), p = n => String(n).padStart(2, '0');
    x.font = `700 ${s * .042}px ui-monospace,Menlo,monospace`; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.shadowColor = '#ff4a10'; x.shadowBlur = s * .012; x.fillStyle = '#ffa04a';
    x.fillText(`'${p(d.getFullYear() % 100)} ${p(d.getMonth() + 1)} ${p(d.getDate())}`, l + w - s * .05, t + h - s * .05); x.shadowBlur = 0; x.textAlign = 'left';
  }
  return out;
}
