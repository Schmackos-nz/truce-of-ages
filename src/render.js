import * as THREE from 'three';
import { UNITS, BUILDINGS, COLORS, RACES } from './data.js';
import { unitStats, rectOf, fullMoon } from './rules.js';
import { unitModel, bldModel, resModel, eraOf, GLOW } from './models.js';
import { noise } from './mapgen.js';

const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
const FOWF = `uniform sampler2D uFow;uniform vec2 uWH;uniform float uSee;
vec3 fow(vec3 c,vec3 w){vec2 q=w.xz/uWH;float f=max(uSee,(q.x<0.||q.y<0.||q.x>1.||q.y>1.)?0.:texture2D(uFow,q).r);float g=dot(c,vec3(.3,.55,.15));vec3 dim=mix(c,vec3(g)*vec3(.8,.9,1.1),.55)*.42;vec3 dark=vec3(.012,.016,.026);return f<.5?mix(dark,dim,smoothstep(0.,.45,f)):mix(dim,c,smoothstep(.55,1.,f));}`;

export class Fow {
  constructor(w) { this.w = w; const n = w.W * w.H; this.exp = new Uint8Array(n); this.vis = new Uint8Array(n); this.cur = new Uint8Array(n); this.all = false; this.tex = new THREE.DataTexture(this.cur, w.W, w.H, THREE.RedFormat); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; }
  update(me) {
    const { w, vis, exp } = this; vis.fill(0);
    const disc = (cx, cy, r) => { const reg = w.region(cx), x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w.W - 1, Math.floor(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(w.H - 1, Math.floor(cy + r)), r2 = r * r; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r2 && w.region(x) === reg) vis[y * w.W + x] = exp[y * w.W + x] = 1; };
    for (const u of w.units.values()) if (!u.in && u.o >= 0 && w.ally(me, u.o)) disc(u.x, u.y, unitStats(w.players[u.o], u.t).los);
    for (const b of w.blds.values()) if (w.ally(me, b.o)) disc(b.x, b.y, b.pr < 1 ? 3 : BUILDINGS[b.t].size / 2 + (b.t === 'tower' || b.t === 'castle' ? 10 : BUILDINGS[b.t].wall ? 2 : b.t === 'tc' || b.t === 'habitat' ? 9 : 5));
  }
  blend() { const { exp, vis, cur } = this; for (let i = 0; i < cur.length; i++) { const t = vis[i] ? 255 : exp[i] ? 115 : 0, c = cur[i]; if (c !== t) cur[i] = Math.abs(t - c) < 12 ? t : c + (t - c) * .22; } this.tex.needsUpdate = true; }
  sees(x, y) { return this.all || !!this.vis[Math.floor(y) * this.w.W + Math.floor(x)]; }
  knows(x, y) { return this.all || !!this.exp[Math.floor(y) * this.w.W + Math.floor(x)]; }
}

const LIMB = `mat2 lrot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void limb(inout vec3 p,inout vec3 n){float L=aA.z;if(L<.5)return;float s=sin(iA.y);
 if(L<4.5||(L>4.5&&L<5.5)){float a=0.;if(L<1.5)a=s*.75*iA.x;else if(L<2.5)a=-s*.75*iA.x;else if(L<3.5)a=-s*.35*iA.x+iA.z*1.5-iA.z*iA.z*.5;else if(L<4.5)a=s*.4*iA.x-iA.z*.35;else a=iA.y*.9;
  mat2 r=lrot(a);p.yz=r*(p.yz-vec2(aA.w,aP))+vec2(aA.w,aP);n.yz=r*n.yz;}
 else if(L<6.5){p.y+=abs(p.x)*sin(iA.y*1.3)*(.25+.35*iA.x);}
 else if(L<7.5){float c=cos(iA.y*9.),t=sin(iA.y*9.);p.xy=vec2(p.x*c-p.y*t,p.x*t+p.y*c);}
 else p.z-=iA.z*.22;}`;
// Outlines: stencil the model's own pixels, then draw it again pushed out by iA.w screen pixels wherever the stencil is empty.
const outlineMat = (U, line) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, colorWrite: line, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: line ? THREE.NotEqualStencilFunc : THREE.AlwaysStencilFunc, stencilZPass: line ? THREE.KeepStencilOp : THREE.ReplaceStencilOp, uniforms: { uRes: U.uRes }, userData: { order: line ? 11 : 10 },
  vertexShader: `attribute vec3 nS;attribute vec4 aA;attribute float aP;attribute vec4 iA;attribute vec3 iC;uniform vec2 uRes;varying vec3 vC;${LIMB}
void main(){vC=iC;vec3 p=position,n=nS;limb(p,n);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vec4 a=projectionMatrix*viewMatrix*w;${line ? 'vec3 q=normalize(mat3(instanceMatrix)*n+1e-5);vec4 b=projectionMatrix*viewMatrix*(w+vec4(q*.05,0.));vec2 d=(b.xy/b.w-a.xy/a.w)*uRes;float l=length(d);if(l>1e-4)a.xy+=d/l*iA.w*2./uRes*a.w;' : ''}gl_Position=a;}`,
  fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);\n#include <colorspace_fragment>\n}' });
const smoothed = g => { // shared normals per corner, so the pushed-out shell has no gaps
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 200)},${Math.round(p.getY(i) * 200)},${Math.round(p.getZ(i) * 200)}`, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); } for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; out[i * 3] = v[0] / l; out[i * 3 + 1] = v[1] / l; out[i * 3 + 2] = v[2] / l; }
  g.setAttribute('nS', new THREE.BufferAttribute(out, 3)); return g;
};
// A long lens turned 45 degrees gives the classic isometric look. FAR converts zoom units to camera distance; SMALL is how big people and machines are next to buildings.
const NIGHT = [new THREE.Color(0x6f8ad8), new THREE.Color(0x2a2d48), new THREE.Color(0xa9c0ff)];
const LENS = 16, FAR = Math.tan(17 * Math.PI / 180) / Math.tan(LENS / 2 * Math.PI / 180), SMALL = .84, D45 = Math.SQRT1_2;
const BIG = 1e5, tmpC = new THREE.Color();
class Pool { // one instanced mesh per model
  constructor(geo, mat, scene, shadow) { this.geo = geo; this.cap = 0; this.n = 0; this.mat = mat; this.scene = scene; this.shadow = shadow; this.grow(16); }
  grow(c) {
    const g = this.geo.clone(), old = this.mesh; this.A = new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4); this.C = new THREE.InstancedBufferAttribute(new Float32Array(c * 3), 3); this.A.setUsage(THREE.DynamicDrawUsage); this.C.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.A); g.setAttribute('iC', this.C);
    this.mesh = new THREE.InstancedMesh(g, this.mat, c); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = this.shadow; this.mesh.renderOrder = this.mat.userData.order || 0;
    if (old) { this.mesh.instanceMatrix.array.set(old.instanceMatrix.array); this.A.array.set(this.oA.array); this.C.array.set(this.oC.array); this.scene.remove(old); old.geometry.dispose(); old.dispose(); }
    this.oA = this.A; this.oC = this.C; this.cap = c; this.scene.add(this.mesh);
  }
  put(x, y, z, rot, s, sy, col, walk = 0, ph = 0, atk = 0, x4 = 0, tilt = 0) {
    if (this.n >= this.cap) this.grow(this.cap * 2); const m = this.mesh.instanceMatrix.array, i = this.n * 16, c = Math.cos(rot) * s, d = Math.sin(rot) * s;
    m[i] = c; m[i + 1] = 0; m[i + 2] = -d; m[i + 3] = 0; m[i + 4] = tilt * Math.cos(rot); m[i + 5] = sy; m[i + 6] = -tilt * Math.sin(rot); m[i + 7] = 0; m[i + 8] = d; m[i + 9] = 0; m[i + 10] = c; m[i + 11] = 0; m[i + 12] = x; m[i + 13] = y; m[i + 14] = z; m[i + 15] = 1;
    const a = this.A.array, j = this.n * 4; a[j] = walk; a[j + 1] = ph; a[j + 2] = atk; a[j + 3] = x4; const k = this.n * 3; this.C.array[k] = col.r; this.C.array[k + 1] = col.g; this.C.array[k + 2] = col.b; this.n++;
  }
  flush() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = this.A.needsUpdate = this.C.needsUpdate = true; } this.n = 0; }
}
function patch(mat, U) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aC;attribute vec4 aA;attribute float aP;attribute vec4 iA;attribute vec3 iC;varying vec3 vCol;varying float vGl;varying vec3 vW;varying float vOb;
mat2 lrot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void limb(inout vec3 p,inout vec3 n){float L=aA.z;if(L<.5)return;float s=sin(iA.y);
 if(L<4.5||(L>4.5&&L<5.5)){float a=0.;if(L<1.5)a=s*.75*iA.x;else if(L<2.5)a=-s*.75*iA.x;else if(L<3.5)a=-s*.35*iA.x+iA.z*1.5-iA.z*iA.z*.5;else if(L<4.5)a=s*.4*iA.x-iA.z*.35;else a=iA.y*.9;
  mat2 r=lrot(a);p.yz=r*(p.yz-vec2(aA.w,aP))+vec2(aA.w,aP);n.yz=r*n.yz;}
 else if(L<6.5){p.y+=abs(p.x)*sin(iA.y*1.3)*(.25+.35*iA.x);}
 else if(L<7.5){float c=cos(iA.y*9.),t=sin(iA.y*9.);p.xy=vec2(p.x*c-p.y*t,p.x*t+p.y*c);}
 else p.z-=iA.z*.22;}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 lp=position;limb(lp,objectNormal);')
      .replace('#include <begin_vertex>', `vec3 transformed=position;{vec3 dn=vec3(0.);limb(transformed,dn);}
vCol=mix(aC,iC,aA.x);vGl=aA.y;vOb=position.y;
#ifdef USE_INSTANCING
vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCol;varying float vGl;varying vec3 vW;varying float vOb;${FOWF}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vCol;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vCol*(.35+vCol*.65)*vGl*.42;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=fow(gl_FragColor.rgb,vW);');
  };
  return mat;
}

export class Renderer {
  constructor(canvas, w, fow, opts = {}) {
    this.w = w; this.fow = fow; this.t = 0; this.region = 0; this.shake = 0;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: opts.gfx !== 'low', stencil: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, opts.gfx === 'low' ? 1 : 2)); r.shadowMap.enabled = opts.gfx !== 'low'; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    const s = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(LENS, 1, 4, 700); this.tx = w.players[0]?.start?.[0] || 40; this.ty = 40; this.dist = 34; this.dd = 34;
    this.sun = new THREE.DirectionalLight(0xfff0d0, 2.7); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03; this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x5a5038, 1.25); s.add(this.sun, this.sun.target, this.hemi);
    this.U = { uFow: { value: fow.tex }, uWH: { value: new THREE.Vector2(w.W, w.H) }, uSee: { value: 0 }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } }; this.mMask = outlineMat(this.U, false); this.mLine = outlineMat(this.U, true); this.flashes = [];
    this.mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), this.U); this.ghost = patch(new THREE.MeshLambertMaterial({ transparent: true, opacity: .55, depthWrite: false }), this.U);
    this.pools = new Map(); this.vs = new Map(); this.shots = []; this.parts = []; this.rings = []; this.beams = []; this.corpses = []; this.cols = w.players.map(p => new THREE.Color(COLORS[p.color % 8])); this.grey = new THREE.Color(0xd8cfb8); this.heat = new THREE.Color();
    this.terrain(); this.effects(); this.ray = new THREE.Raycaster(); this.resize();
  }
  resize() { const W = innerWidth, H = innerHeight; this.r.setSize(W, H, false); this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); this.sw = W; this.sh = H; this.U.uRes.value.set(W, H); }
  flash(id, c) { this.flashes = this.flashes.filter(f => f.id !== id); this.flashes.push({ id, t: 0, c: new THREE.Color(c) }); }
  outline(key, make, a, H) { const b = [...a]; b[6] = H.c; while (b.length < 12) b.push(0); b[10] = H.w; for (const [k, m] of [['m|', this.mMask], ['o|', this.mLine]]) this.pool(k + key, () => smoothed(make()), m).put(...b); }
  // ------------------------------------------------------------ the two worlds
  terrain() {
    const { w } = this, W = w.W, H = w.H, n = noise(w.opts.seed + 3), n2 = noise(w.opts.seed + 9), hs = this.hs = new Float32Array((W + 1) * (H + 1)), T = (x, y) => w.terr[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
    const base = [0, 0, -.02, -.75, -.3, 0, -7, -7];
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
      const q = [T(x - 1, y - 1), T(x, y - 1), T(x - 1, y), T(x, y)], moon = x > w.N + 2; let h = 0, land = 0;
      if (moon) { const solid = q.every(t => t === 5); h = solid ? (n(x / 5, y / 5) - .5) * .55 : q.some(t => t === 5) ? -.25 : -7 - n(x / 3, y / 3) * 3; } else { for (const t of q) { h += base[t === 7 ? 3 : t] / 4; land += t < 2 ? .25 : 0; } h += land * (n(x / 7, y / 7) - .42) * .55 * Math.min(1, Math.max(0, (Math.min(...w.players.map(p => Math.hypot(p.start[0] - x, p.start[1] - y))) - 4) / 5)); }
      hs[y * (W + 1) + x] = h;
    }
    const pal = [0x6f9447, 0xa08f55, 0xd9c48c, 0x6f7d5a, 0xb9a878, 0x9a97a8, 0x3d394c, 0x3f5a4a].map(c => new THREE.Color(c)), c = new THREE.Color();
    const mesh = (x0, x1, moon) => {
      const pos = [], col = [], idx = [], K = 2, nx = (x1 - x0) * K + 1, ny = H * K + 1;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = x0 + i / K, y = j / K, jx = (n2(x * 1.3, y * 1.3) - .5) * 1.5, jy = (n2(x * 1.3 + 50, y * 1.3) - .5) * 1.5; pos.push(x, this.h(x, y), y);
        c.setRGB(0, 0, 0); for (const [a, b] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) { const X = Math.min(x1 - .01, Math.max(x0, x + a + jx)); c.add(pal[T(Math.floor(X), Math.floor(y + b + jy))]); } c.multiplyScalar(.25 * (.86 + n(x / 4, y / 4) * .3)); col.push(c.r, c.g, c.b);
      }
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; if (moon && [a, a + 1, a + nx, a + nx + 1].every(k => pos[k * 3 + 1] < -6)) continue; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.MeshLambertMaterial({ vertexColors: true }), U = this.U;
      m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${NOISE}${FOWF}`).replace('#include <color_fragment>', `#include <color_fragment>\nfloat q=vn(vW.xz*2.3)*.5+vn(vW.xz*7.)*.3+vn(vW.xz*19.)*.2;diffuseColor.rgb*=.74+q*.5;${moon ? 'float cr=length(fract(vW.xz*.31+vn(vW.xz*.2))-.5);diffuseColor.rgb*=1.-.22*smoothstep(.22,.16,cr)+.18*smoothstep(.05,.0,abs(cr-.24));if(vW.y<-.4)diffuseColor.rgb*=vec3(.5,.42,.62)*smoothstep(-7.,-.4,vW.y);' : 'diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.72,.78),smoothstep(-.12,-.7,vW.y));'}`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=fow(gl_FragColor.rgb,vW);'); };
      m.customProgramCacheKey = () => 'ter' + moon; const M = new THREE.Mesh(g, m); M.receiveShadow = true; this.scene.add(M); return M;
    };
    this.ground = [mesh(0, w.N, false), mesh(w.mx, W, true)];
    // sea
    const wm = this.water = new THREE.Mesh(new THREE.PlaneGeometry(w.N + 160, H + 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: { ...this.U, uD: { value: this.depthTex() } }, vertexShader: 'varying vec3 vW;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `varying vec3 vW;uniform float uT;uniform sampler2D uD;${NOISE}${FOWF}
void main(){vec2 p=vW.xz;vec2 q=p/uWH;float d=texture2D(uD,clamp(q,0.,1.)).r;
float a=vn(p*1.1+vec2(uT*.35,uT*.2)),b=vn(p*2.3-vec2(uT*.3,-uT*.42));float w=a*.6+b*.4;vec3 n=normalize(vec3((vn(p*2.+vec2(uT*.5,0.)+vec2(.1,0.))-vn(p*2.+vec2(uT*.5,0.)))*3.,1.,(b-a)*.5));
vec3 c=mix(vec3(.16,.50,.52),vec3(.035,.17,.30),smoothstep(.1,.95,d));c*=.82+w*.36;float gl=vn(p*6.+vec2(uT*.7,-uT*.5))*vn(p*9.-vec2(uT*.6,uT*.8));c+=vec3(.75,.85,.85)*smoothstep(.62,.95,gl)*.35;c+=vec3(.05,.09,.1)*smoothstep(.55,.75,w);
float e=d+sin(uT*.8+a*5.)*.035+(b-.5)*.06;float f=smoothstep(.2,.1,e)*.55+smoothstep(.05,.0,abs(e-.3))*.4;c=mix(c,vec3(.86,.94,.93),f);
gl_FragColor=vec4(fow(c,vW),mix(.6,1.,smoothstep(.05,.5,d)));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); wm.position.set(w.N / 2, -.2, H / 2); this.scene.add(wm);
    // sky below the moon: stars and the homeworld
    const sk = this.sky = new THREE.Group(), cx = w.mx + 36; sk.add(new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2).translate(cx, -90, H / 2), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vW;uniform float uT;${NOISE}void main(){vec2 p=vW.xz;float n=vn(p*.018)*.6+vn(p*.05)*.4;vec3 c=mix(vec3(.008,.01,.025),vec3(.11,.05,.2),smoothstep(.45,.9,n))+vec3(.02,.08,.12)*smoothstep(.5,.9,vn(p*.023+9.));for(int i=0;i<3;i++){float s=1.1+float(i)*.9;vec2 g=floor(p*s*.55),f=fract(p*s*.55)-.5;float h=h21(g+float(i)*17.);vec2 o=(vec2(h21(g+3.),h21(g+7.))-.5)*.6;if(h>.9)c+=vec3(.9,.95,1.)*smoothstep(.09,.0,length(f-o))*(.5+.5*sin(uT*2.+h*90.))*(h-.88)*9.;}gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })));
    const pl = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 32), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: 'varying vec3 vN;varying vec3 vP;void main(){vN=normalize(normal);vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vN;varying vec3 vP;uniform float uT;${NOISE}void main(){vec3 p=vP/26.;vec2 q=vec2(atan(p.x,p.z)*1.6+uT*.004,p.y*2.6);float l=vn(q*2.)*.6+vn(q*5.)*.4;vec3 c=mix(vec3(.05,.2,.42),mix(vec3(.24,.4,.18),vec3(.55,.48,.3),vn(q*7.)),smoothstep(.5,.56,l));float cl=smoothstep(.52,.75,vn(q*3.+uT*.01)*.6+vn(q*9.)*.4);c=mix(c,vec3(.95),cl*.8);float s=max(0.,dot(vN,normalize(vec3(-.5,.75,.35))));c*=.06+s*1.15;c+=vec3(.25,.5,1.)*pow(1.-max(0.,vN.y),3.)*.25*s;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); pl.position.set(cx - 14, -62, H / 2 - 8); sk.add(pl); this.scene.add(sk);
    // scattered grass and stones, fixed for the whole match
    const R = noise(w.opts.seed + 31), k1 = [], k2 = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const t = T(x, y), v = R(x * 3.7, y * 5.1), u = n2(x / 6, y / 6); if (t === 0 && v > .55 && u > .45) k1.push([x, y, v]); if ((t === 1 || t === 5 || t === 2) && v > .74) k2.push([x, y, v]); }
    this.decor = [[], []]; for (const [key, l, g] of [['tuft.0', k1, 0], ['rock.0', k2.filter(k => k[0] < w.N), 0], ['rock.0', k2.filter(k => k[0] >= w.mx), 1]]) { if (!l.length) continue; const p = new Pool(resModel(key), this.mat, this.scene, false); for (const [x, y, v] of l) { const X = x + (v * 97) % 1, Y = y + (v * 53) % 1; p.put(X, this.h(X, Y), Y, v * 40, .8 + (v * 31) % .7, .8 + (v * 17) % .8, this.grey); } p.flush(); this.decor[g].push(p.mesh); }
  }
  depthTex() { const { w } = this, W = w.W, H = w.H, d = new Uint8Array(W * H), dist = new Float32Array(W * H).fill(9); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (w.terr[y * W + x] !== 3 && x < w.N) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) { const q = Y * W + X, r = Math.hypot(i, j); if (r < dist[q]) dist[q] = r; } } for (let i = 0; i < d.length; i++) d[i] = Math.min(255, dist[i] / 5 * 255); const t = new THREE.DataTexture(d, W, H, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
  h(x, y) { const W = this.w.W + 1, X = Math.min(this.w.W - 1, Math.max(0, Math.floor(x))), Y = Math.min(this.w.H - 1, Math.max(0, Math.floor(y))), fx = Math.min(1, Math.max(0, x - X)), fy = Math.min(1, Math.max(0, y - Y)), h = this.hs, i = Y * W + X; return (h[i] * (1 - fx) + h[i + 1] * fx) * (1 - fy) + (h[i + W] * (1 - fx) + h[i + W + 1] * fx) * fy; }
  pool(key, make, mat = this.mat) { let p = this.pools.get(key); if (!p) this.pools.set(key, p = new Pool(make(), mat, this.scene, mat === this.mat)); return p; }
  // ------------------------------------------------------------ transient effects
  effects() {
    const N = this.PN = 2600, g = new THREE.BufferGeometry(); this.pp = new Float32Array(N * 3); this.pc = new Float32Array(N * 4); this.ps = new Float32Array(N); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('pc', new THREE.BufferAttribute(this.pc, 4)); g.setAttribute('ps', new THREE.BufferAttribute(this.ps, 1));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 pc;attribute float ps;varying vec4 c;void main(){c=pc;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=ps*2000./-m.z;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.15,d));}' })); this.pts.frustumCulled = false; this.scene.add(this.pts);
    const basic = (o = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o }), inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; this.scene.add(m); return m; };
    this.iBox = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 500); this.iBall = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 300);
    this.iRing = inst(new THREE.RingGeometry(.86, 1, 28).rotateX(-Math.PI / 2), basic({ depthTest: false, opacity: .85 }), 400); this.iRing.renderOrder = 3; this.iRing2 = inst(new THREE.RingGeometry(.965, 1, 48).rotateX(-Math.PI / 2), basic({ depthTest: false, opacity: .85 }), 120); this.iRing2.renderOrder = 3; this.iPulse = inst(new THREE.RingGeometry(.9, 1, 40).rotateX(-Math.PI / 2), basic({ blending: THREE.AdditiveBlending }), 60);
    this.iBeam = inst(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true), basic({ blending: THREE.AdditiveBlending, side: THREE.FrontSide, opacity: .3 }), 12); this.iTile = inst(new THREE.PlaneGeometry(.94, .94).rotateX(-Math.PI / 2), basic({ opacity: .45, depthTest: false }), 400); this.iTile.renderOrder = 2;
    this.o = new THREE.Object3D();
  }
  part(x, y, z, vx, vy, vz, life, size, col, grav = 0, grow = 0, a = 1) { if (this.parts.length < this.PN) this.parts.push({ x, y, z, vx, vy, vz, l: life, L: life, s: size, c: col, g: grav, w: grow, a }); }
  burst(x, y, z, n, col, sp = 1.5, size = .1, life = .6, grav = 3) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); this.part(x, y, z, Math.cos(a) * sp * u, sp * (.4 + Math.random()), Math.sin(a) * sp * u, life * (.6 + Math.random() * .6), size * (.6 + Math.random() * .8), c, grav); } }
  smoke(x, y, z, n, size = .4, col = 0x55504a) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) this.part(x + (Math.random() - .5) * size, y, z + (Math.random() - .5) * size, (Math.random() - .5) * .5, .5 + Math.random() * .7, (Math.random() - .5) * .5, 1 + Math.random(), size * .6, c, -.1, size * .7, .55); }
  boom(x, y, z, r, p) { const e = p === 'pulse' ? 0xc79bff : p === 'laser' ? 0x7fe0ff : 0xffb040; this.burst(x, y, z, 10 + r * 8, e, 2 + r, .16, .45); if (p !== 'laser') this.smoke(x, y, z, 3 + r * 3, .3 + r * .22); this.rings.push({ x, y: y + .05, z, r: r * 1.5, t: 0, d: .45, c: new THREE.Color(e) }); if (r > 1.4) this.shake = Math.max(this.shake, .12); }
  altitude(e) { if (e.k === 'u') { const v = this.vs.get(e.id); if (v) return v.h; } return 0; }
  fx(f) { // simulation event -> visuals
    const see = f.x != null && this.fow.sees(f.x, f.y) && this.w.region(f.x) === this.region, y = f.x != null ? this.ground0(f.x, f.y) : 0;
    if (f.k === 'shot') { if (!see && !this.fow.sees(f.tx, f.ty)) return; const s = this.w.ents.get(f.s), g = this.w.ents.get(f.g), hh = e => e ? (e.k === 'b' ? (BUILDINGS[e.t].size > 2 ? 1.4 : 1.5) : (this.vs.get(e.id)?.h ?? 0) + .5) : .4; this.shots.push({ p: f.p, x: f.x, y: y + hh(s), z: f.y, tx: f.tx, ty: this.ground0(f.tx, f.ty) + (g ? g.k === 'b' ? .6 : hh(g) - .1 : .2), tz: f.ty, t: 0, d: f.d, g: f.g, big: f.big, id: Math.random() }); if (s) { const v = this.vs.get(s.id); if (v) v.at = this.t; } if (['bullet', 'shell'].includes(f.p)) { const m = this.shots.at(-1), L = Math.hypot(m.tx - m.x, m.tz - m.z) || 1; this.burst(m.x + (m.tx - m.x) / L * .7, m.y, m.z + (m.tz - m.z) / L * .7, f.p === 'shell' ? 9 : 3, 0xffd070, .8, f.p === 'shell' ? .16 : .08, .15, 0); if (f.p === 'shell') this.smoke(m.x + (m.tx - m.x) / L * .7, m.y, m.z + (m.tz - m.z) / L * .7, 3, .22, 0xb8b4ac); } return; }
    if (f.k === 'hit') { const v = this.vs.get(f.s); if (v) v.at = this.t; if (see) this.burst(f.x, y + .5, f.y, 4, f.b ? 0xb8a888 : 0xffe9b0, 1.2, .07, .3); return; }
    if (f.k === 'strike') { this.beams.push({ x: f.x, y, z: f.y, t: 0, d: 2.2, r: 1.7 }); if (this.w.region(f.x) === this.region) this.shake = .8; for (let i = 0; i < 5; i++) this.rings.push({ x: f.x, y: y + .1, z: f.y, r: 7, t: -i * .22, d: .9, c: new THREE.Color(0xb88cff) }); this.burst(f.x, y, f.y, 90, 0xcfa8ff, 7, .2, 1.1); this.smoke(f.x, y, f.y, 30, 1.6); return; }
    if (!see) return;
    if (f.k === 'boom') this.boom(f.x, y + .2, f.y, f.r, f.p);
    if (f.k === 'die') { if (f.e === 'b') { const s = f.s; for (let i = 0; i < s * 5; i++) this.smoke(f.x + (Math.random() - .5) * s, y + .2, f.y + (Math.random() - .5) * s, 2, .7, 0x8a8074); this.burst(f.x, y + .8, f.y, 18 * s, 0x9a8a70, 2.6, .2, 1, 5); if (s > 2) this.shake = Math.max(this.shake, .22); } else { const v = this.vs.get(f.id); if (['veh', 'siege', 'ship', 'air', 'space'].includes(f.s)) this.boom(f.x, y + (f.air ? 2 : .3), f.y, f.s === 'space' ? 2 : 1); else if (v && v.key) this.corpses.push({ key: v.key, make: v.make, x: f.x, y, z: f.y, r: v.r, t: 0, c: this.cols[f.o] || this.grey, s: v.sc }); } }
    if (f.k === 'launch' || f.k === 'land') { this.smoke(f.x, y + .2, f.y, 12, .7, 0xcfd3da); this.burst(f.x, y + 1.4, f.y, 24, 0x9fdcff, 2.2, .14, .7, 0); this.rings.push({ x: f.x, y: y + .08, z: f.y, r: 2.4, t: 0, d: .7, c: new THREE.Color(0x9fdcff) }); }
    if (f.k === 'heal' || f.k === 'convert') for (let i = 0; i < (f.k === 'heal' ? 3 : 24); i++) this.part(f.x + (Math.random() - .5) * .5, y + .3 + Math.random() * .4, f.y + (Math.random() - .5) * .5, 0, .7, 0, .9, .09, new THREE.Color(f.c || f.k === 'convert' ? 0xffe27a : 0x8dffae), -.2);
    if (f.k === 'shield') this.rings.push({ x: f.x, y: y + .5, z: f.y, r: .7, t: 0, d: .25, c: new THREE.Color(0x6fd0ff) });
    if (f.k === 'built') this.burst(f.x, y + .4, f.y, 26, 0xe8d9a8, 2.4, .11, .8); if (f.k === 'gone' && f.t === 'tree') this.burst(f.x, y + .6, f.y, 14, 0x5f8a3a, 1.4, .13, .8);
  }
  ground0(x, y) { return Math.max(this.h(x, y), this.w.region(x) === 0 ? -.22 : -.4); }
  // ------------------------------------------------------------ frame
  frame(dt, sel, now, opt) {
    const { w, fow } = this; this.t += dt; this.U.uT.value = this.t; this.U.uSee.value = fow.all ? 1 : 0; fow.blend();
    this.dist += (this.dd - this.dist) * Math.min(1, dt * 10); const reg = this.region = w.region(this.tx) === 1 ? 1 : 0, moon = reg === 1; this.ground[0].visible = this.water.visible = !moon; this.ground[1].visible = this.sky.visible = moon; for (const m of this.decor[0]) m.visible = !moon; for (const m of this.decor[1]) m.visible = moon;
    this.r.setClearColor(moon ? 0x02030a : 0x030508); this.hemi.intensity = moon ? .55 : 1.25; this.hemi.color.set(moon ? 0x8f9ad8 : 0xbfd8ff); this.hemi.groundColor.set(moon ? 0x2a2440 : 0x5a5038); this.sun.color.set(moon ? 0xf4f6ff : 0xfff0d0); this.sun.intensity = moon ? 3 : 2.7; this.night = (this.night || 0) + ((fullMoon(w) && !moon ? 1 : 0) - (this.night || 0)) * Math.min(1, dt * .8); if (this.night > .01 && !moon) { const q = this.night; this.hemi.color.lerp(NIGHT[0], q); this.hemi.groundColor.lerp(NIGHT[1], q); this.sun.color.lerp(NIGHT[2], q); this.sun.intensity = 2.7 - q * .9; this.hemi.intensity = 1.25 + q * .35; }
    const a = .74, sh = this.shake; this.shake = Math.max(0, sh - dt * 1.2); const sx = (Math.random() - .5) * sh, sz = (Math.random() - .5) * sh;
    const back = this.dist * (opt.demo ? 0 : .9 * (opt.pad || 0)), cx = this.tx + back * D45 + sx, cz = this.ty + back * D45 + sz, D = this.dist * FAR, flat = Math.cos(a) * D * D45; this.cam.position.set(cx + flat, Math.sin(a) * D, cz + flat); this.cam.lookAt(cx, 0, cz); this.cam.updateMatrixWorld();
    const sd = this.dist * .8 + 5, sc = this.sun.shadow.camera; this.sun.target.position.set(this.tx, 0, this.ty - 2); this.sun.position.set(this.tx - 17, 38, this.ty + 23); if (this.sd !== Math.round(sd)) { this.sd = Math.round(sd); sc.left = sc.bottom = -sd; sc.right = sc.top = sd; sc.near = 5; sc.far = 110; sc.updateProjectionMatrix(); }
    const hw = this.dist * .32 * this.cam.aspect + 2.5, hh = this.dist * .52 + 3, near = (x, y, m = 0) => { const u = (x - cx - y + cz) * D45, v = (x - cx + y - cz) * D45; return Math.abs(u) < hw + m && v < hh + m && v > -hh - m; };
    this.shown = []; const seen = this.stamp = (this.stamp || 0) + 1; let ri = 0, rj = 0; const O = this.o, ring = (x, y, z, r, c) => { if (r > .9) { if (rj >= 120) return; O.position.set(x, y + .05, z); O.scale.set(r, 1, r); O.rotation.set(0, 0, 0); O.updateMatrix(); this.iRing2.setMatrixAt(rj, O.matrix); this.iRing2.setColorAt(rj++, c); return; } if (ri >= 400) return; O.position.set(x, y + .05, z); O.scale.set(r, 1, r); O.rotation.set(0, 0, 0); O.updateMatrix(); this.iRing.setMatrixAt(ri, O.matrix); this.iRing.setColorAt(ri++, c); };
    const col = o => o < 0 ? this.grey : this.cols[o], rc = e => tmpC.set(e.o === opt.me ? 0x7dff9a : e.o < 0 ? 0xf0e6c8 : w.war(opt.me, e.o) ? 0xff5040 : w.ally(opt.me, e.o) ? 0xffe070 : 0xe8e8e8);
    const hi = new Map(); for (const [id, c, wd] of opt.lines || []) hi.set(id, { w: wd, c: new THREE.Color(c), s: 1 });
    for (const f of this.flashes) { f.t += dt; const k = f.t / 1.25, q = Math.abs(Math.sin(k * Math.PI * 2.5)) * (1 - k * .55); hi.set(f.id, { w: 2 + q * 4.5, c: f.c, s: 1 + q * .09 }); } this.flashes = this.flashes.filter(f => f.t < 1.25);
    const draw = (id, key, make, ...a) => { const H = hi.get(id); if (H) { a[4] *= H.s; a[5] *= H.s; } this.pool(key, make).put(...a); if (H) this.outline(key, make, a, H); };
    // resources
    for (const e of w.ress.values()) { if (w.region(e.x) !== reg || !near(e.x, e.y) || !fow.knows(e.x, e.y)) continue; const v = e.id * 7919 % 97 / 97, fish = e.t === 'fish', key = e.t === 'tree' ? `tree.${(e.id * 31 % 7 < 4 ? 0 : 2) + e.id % (e.id * 31 % 7 < 4 ? 2 : 3)}` : `${e.t}.${e.id % 2}`; const s = e.t === 'tree' ? .85 + v * .45 : e.t === 'relic' ? 1 : .95 + v * .15; const f = ['gold', 'ore', 'aether'].includes(e.t) ? .55 + .45 * Math.min(1, e.amt / 700) : 1; draw(e.id, key, () => resModel(key), e.x + (e.t === 'tree' ? (v - .5) * .4 : 0), fish ? -.24 + Math.sin(this.t * 1.4 + e.id) * .07 : this.h(e.x, e.y), e.y + (e.t === 'tree' ? (v * 7 % 1 - .5) * .4 : 0), v * 6.28 + (fish ? this.t * .5 : 0), s * f, s * f, this.grey, 0, 0, 0, 0, e.t === 'tree' ? Math.sin(this.t * .9 + e.x * .5 + e.y * .3) * .025 : 0); if (sel.has(e.id)) ring(e.x, this.ground0(e.x, e.y), e.y, .6, rc(e)); }
    // buildings
    for (const e of w.blds.values()) {
      if (w.region(e.x) !== reg || !near(e.x, e.y, 3)) continue; const mine = w.ally(opt.me, e.o); if (!mine && !fow.knows(e.x, e.y) && !fow.knows(e.tx, e.ty)) continue; const p = w.players[e.o], era = eraOf(p.age), key = `b|${e.t}|${era}|${p.race}`, y = this.h(e.x, e.y), S = BUILDINGS[e.t].size; this.shown.push(e); const pr = e.pr >= 1 ? 1 : .12 + e.pr * .88;
      draw(e.id, key, () => bldModel(e.t, era, p.race), e.x, (BUILDINGS[e.t].water ? -.2 : Math.max(y, -.1)) - (1 - pr) * .1, e.y, 0, 1, pr, col(e.o)); if (sel.has(e.id)) ring(e.x, Math.max(y, -.1), e.y, S * .66, rc(e));
      if (e.pr >= 1 && e.hp < e.mh * .55 && Math.random() < dt * 5) { this.smoke(e.x + (Math.random() - .5) * S * .6, y + 1, e.y + (Math.random() - .5) * S * .6, 1, .5, 0x3a3632); if (e.hp < e.mh * .3) this.burst(e.x + (Math.random() - .5) * S * .6, y + .8, e.y + (Math.random() - .5) * S * .6, 2, 0xff8a30, .7, .22, .6, -1); }
      if (e.pr >= 1 && (era === 2 || e.t === 'smith') && !BUILDINGS[e.t].wall && e.t !== 'farm' && Math.random() < dt * .8) this.smoke(e.x + S * .15, y + 1.7, e.y - S * .15, 1, .25, 0x8d8880);
    }
    // units
    for (const e of w.units.values()) {
      let v = this.vs.get(e.id); if (!v) this.vs.set(e.id, v = { x: e.x, y: e.y, fx: e.x, fy: e.y, nx: e.x, ny: e.y, t0: now, r: e.f, ph: Math.random() * 6, at: -9, wk: 0, h: 0, sc: 1 }); v.seen = seen;
      if (e.x !== v.nx || e.y !== v.ny) { if (Math.hypot(e.x - v.x, e.y - v.y) > 4) { v.fx = e.x; v.fy = e.y; } else { v.fx = v.x; v.fy = v.y; } v.nx = e.x; v.ny = e.y; v.dur = Math.min(300, Math.max(30, now - v.t0)); v.t0 = now; }
      const k = Math.min(1, (now - v.t0) / (opt.ms * 1.05)); v.x = v.fx + (v.nx - v.fx) * k; v.y = v.fy + (v.ny - v.fy) * k;
      if (e.in || w.region(e.x) !== reg || !near(v.x, v.y)) continue; if (!w.ally(opt.me, e.o) && !fow.sees(e.x, e.y)) continue;
      const p = e.o < 0 ? null : w.players[e.o], st = unitStats(p, e.t), race = p ? p.race : 'aurelian'; this.shown.push(e);
      let dr = e.f - v.r; dr -= Math.round(dr / 6.2832) * 6.2832; v.r += dr * Math.min(1, dt * 11); v.wk += ((e.a === 1 ? 1 : 0) - v.wk) * Math.min(1, dt * 9); v.ph += dt * (3 + v.wk * 7 * Math.max(1, st.spd * .8));
      let key, make, atk = 0;
      if (e.t === 'villager') { const g = e.ord?.k === 'build' ? 'hammer' : e.ord?.k === 'gather' ? { tree: 'axe', gold: 'pick', ore: 'pick', aether: 'pick', farm: 'hoe' }[e.ord.t] || '' : '', look = UNITS.villager.looks[p.age] + ',' + g; key = `v|${look}|${race}`; make = () => unitModel('villager', 0, race, look); if (e.a === 2) { const q = (this.t * 1.5 + e.id * .37) % 1; atk = q < .6 ? q / .6 : 1 - (q - .6) / .4; } } else { key = `u|${e.t}|${st.tier}|${race}`; make = () => unitModel(e.t, st.tier, race); const q = (this.t - v.at) / Math.min(.5, st.rof * .6); if (q < 1) atk = 1 - q; if (e.t === 'monk' && e.a === 2) atk = .5 + Math.sin(this.t * 5) * .3; }
      v.key = key; v.make = make; const air = st.dom === 'air', sea = st.dom === 'water'; const gy = air ? Math.max(0, this.h(v.x, v.y)) * .5 : sea ? -.24 : Math.max(this.h(v.x, v.y), -.26); const alt = air ? (st.cls === 'space' ? 2.7 : 2.3) + Math.sin(this.t * 1.3 + e.id) * .1 : sea ? Math.sin(this.t * 1.1 + e.id) * .035 : v.wk * Math.abs(Math.sin(v.ph)) * .035; v.h = alt; v.sc = st.cls === 'inf' || st.cls === 'arch' || st.cls === 'vil' || st.cls === 'monk' ? SMALL * 1.08 : SMALL;
      draw(e.id, key, make, v.x, gy + alt, v.y, v.r, v.sc, v.sc, col(e.o), air ? 1 : v.wk, v.ph, atk, 0, air ? -Math.max(-.35, Math.min(.35, dr)) : 0); if (sel.has(e.id)) ring(v.x, air ? gy : gy, v.y, (st.rad * 1.35 + .1) * SMALL, rc(e));
      if (e.relic) this.pool('relic.0', () => resModel('relic.0')).put(v.x, gy + 1, v.y, this.t, .6, .6, this.grey); if (e.t === 'villager' && e.ca > 3 && !(e.ord && e.a === 2)) { const cc = { food: 0xc9803a, wood: 0x8a6238, gold: 0xe2b33c, ore: 0x77828f, aether: 0x9a6bff }[e.cr]; this.pool('sack', () => { const g = resModel('meat.0'); return g; }).put(v.x - Math.sin(v.r) * .16, gy + .42, v.y - Math.cos(v.r) * .16, v.r, .55, .8, tmpC.set(cc)); }
      if (air && v.wk > .3 && Math.random() < dt * 14) this.part(v.x - Math.sin(v.r) * .8, gy + alt, v.y - Math.cos(v.r) * .8, 0, 0, 0, .5, .11, this.heat.set(st.age > 5 ? 0x8fe0ff : 0xd8d8d8).clone(), 0, .1, .5); if (sea && v.wk > .3 && Math.random() < dt * 9) this.part(v.x - Math.sin(v.r) * .8, -.15, v.y - Math.cos(v.r) * .8, (Math.random() - .5) * .3, .05, (Math.random() - .5) * .3, 1.1, .16, new THREE.Color(0xdff2f0), 0, .3, .5); if (st.cls === 'veh' && st.age < 6 && v.wk > .5 && Math.random() < dt * 6) this.smoke(v.x - Math.sin(v.r) * .6, gy + .1, v.y - Math.cos(v.r) * .6, 1, .22, 0xa8977a);
    }
    if (seen % 120 === 0) for (const [id] of this.vs) if (!w.units.has(id)) this.vs.delete(id);
    for (const c of this.corpses) { c.t += dt; const k = Math.min(1, c.t * 3); if (w.region(c.x) === reg) this.pool(c.key, c.make).put(c.x, c.y - .05 - Math.max(0, c.t - 2) * .2, c.z, c.r, c.s, c.s * (1 - k * .82), c.c, 0, 0, 0, 0, k * .7); } this.corpses = this.corpses.filter(c => c.t < 4);
    for (const p of this.pools.values()) p.flush();
    // placement ghost
    let ti = 0; if (opt.ghost) { const g = opt.ghost, p = w.players[opt.me]; for (const [x, y, ok] of g.tiles) { if (ti >= 400) break; O.position.set(x + .5, this.ground0(x + .5, y + .5) + .08, y + .5); O.scale.set(1, 1, 1); O.rotation.set(0, 0, 0); O.updateMatrix(); this.iTile.setMatrixAt(ti, O.matrix); this.iTile.setColorAt(ti++, tmpC.set(ok ? 0x6dff8a : 0xff4a3a)); } const key = `g|${g.t}|${eraOf(p.age)}|${p.race}`, po = this.pool(key, () => bldModel(g.t, eraOf(p.age), p.race), this.ghost); for (const [x, y] of g.at) po.put(x, Math.max(this.h(x, y), -.2), y, 0, 1, 1, this.cols[opt.me]); po.flush(); } else for (const [k, p] of this.pools) if (k[0] === 'g' && k[1] === '|') p.mesh.visible = false; this.iTile.count = ti; if (ti) { this.iTile.instanceMatrix.needsUpdate = this.iTile.instanceColor.needsUpdate = true; }
    if (opt.rally) for (const [x, y] of opt.rally) ring(x, this.ground0(x, y), y, .35 + Math.sin(this.t * 5) * .08, tmpC.set(0xffe070)); for (const m of opt.marks) ring(m.x, this.ground0(m.x, m.y), m.y, .15 + (m.t) * .9, tmpC.set(m.c));
    this.iRing2.count = rj; if (rj) { this.iRing2.instanceMatrix.needsUpdate = this.iRing2.instanceColor.needsUpdate = true; } this.iRing.count = ri; if (ri) { this.iRing.instanceMatrix.needsUpdate = this.iRing.instanceColor.needsUpdate = true; }
    this.projectiles(dt, O); this.particles(dt); this.r.render(this.scene, this.cam);
  }
  projectiles(dt, O) {
    let b = 0, s = 0, u = 0, m = 0; const box = (x, y, z, a, b0, c, ry, rx, col) => { if (b >= 500) return; O.position.set(x, y, z); O.rotation.set(rx, ry, 0, 'YXZ'); O.scale.set(a, b0, c); O.updateMatrix(); this.iBox.setMatrixAt(b, O.matrix); this.iBox.setColorAt(b++, tmpC.set(col)); }, ball = (x, y, z, r, col) => { if (s >= 300) return; O.position.set(x, y, z); O.rotation.set(0, 0, 0); O.scale.set(r, r, r); O.updateMatrix(); this.iBall.setMatrixAt(s, O.matrix); this.iBall.setColorAt(s++, tmpC.set(col)); };
    for (const q of this.shots) {
      q.t += dt * (this.speed || 1); const g = this.vs.get(q.g); if (g) { q.tx = g.x; q.tz = g.y; } const k = Math.min(1, q.t / q.d), L = Math.hypot(q.tx - q.x, q.tz - q.z), ry = Math.atan2(q.tx - q.x, q.tz - q.z), arc = { arrow: .16, stone: .4, shell: .1, bomb: 0, rocket: .12 }[q.p] || 0, x = q.x + (q.tx - q.x) * k, z = q.z + (q.tz - q.z) * k, y = q.y + (q.ty - q.y) * k + arc * L * 4 * k * (1 - k) * .5, pit = -Math.atan2((q.ty - q.y) + arc * L * 2 * (1 - 2 * k), L || 1);
      if (q.p === 'arrow') box(x, y, z, .025, .025, .42, ry, pit, 0xd8c79a); else if (q.p === 'bullet') box(x, y, z, .035, .035, .5, ry, pit, 0xffe28a); else if (q.p === 'shell') ball(x, y, z, q.big ? .13 : .09, 0xffb45a); else if (q.p === 'stone') ball(x, y, z, .16, 0x8d8d88); else if (q.p === 'bomb') ball(x, y, z, .14, 0x2b2f36); else if (q.p === 'rocket') { box(x, y, z, .07, .07, .34, ry, pit, 0xe8e2d2); if (Math.random() < .8) this.smoke(x, y, z, 1, .14, 0xd8d4cc); }
      else if (q.p === 'laser') box((q.x + q.tx) / 2, (q.y + q.ty) / 2, (q.z + q.tz) / 2, q.big ? .12 : .05, q.big ? .12 : .05, L, ry, -Math.atan2(q.ty - q.y, L), 0x8fe8ff); else if (q.p === 'hex' || q.p === 'fire') { const fire = q.p === 'fire'; ball(x, y, z, (fire ? .15 : .1) * (1 + .3 * Math.sin(this.t * 30)), fire ? 0xffb040 : 0xa8ff60); this.part(x, y, z, (Math.random() - .5) * .6, .3, (Math.random() - .5) * .6, .4, fire ? .3 : .16, new THREE.Color(fire ? 0xff6a20 : 0x7dff4a), -.4, .2, .8); } else if (q.p === 'pulse') { ball(x, y, z, (q.big ? .24 : .11) * (1 + .3 * Math.sin(this.t * 40)), 0xe0c0ff); if (Math.random() < .5) this.part(x, y, z, 0, 0, 0, .3, q.big ? .25 : .12, new THREE.Color(0xa86bff), 0, -.1, .8); }
    }
    this.shots = this.shots.filter(q => q.t < Math.max(q.d, q.p === 'laser' ? .13 : 0));
    for (const r of this.rings) { r.t += dt; if (r.t < 0 || u >= 60) continue; const k = r.t / r.d; O.position.set(r.x, r.y, r.z); O.rotation.set(0, 0, 0); O.scale.setScalar(Math.max(.01, r.r * Math.sqrt(k))); O.updateMatrix(); this.iPulse.setMatrixAt(u, O.matrix); this.iPulse.setColorAt(u++, tmpC.copy(r.c).multiplyScalar(1 - k)); } this.rings = this.rings.filter(r => r.t < r.d);
    for (const q of this.beams) { q.t += dt; const k = q.t / q.d, r = q.r * (k < .15 ? k / .15 : 1 - (k - .15) / .85); for (const [f, c] of [[1, 0x7a3cff], [.45, 0xe8d8ff]]) { if (m >= 12) break; O.position.set(q.x, q.y + 30, q.z); O.rotation.set(0, 0, 0); O.scale.set(Math.max(.01, r * f), 60, Math.max(.01, r * f)); O.updateMatrix(); this.iBeam.setMatrixAt(m, O.matrix); this.iBeam.setColorAt(m++, tmpC.set(c)); } } this.beams = this.beams.filter(q => q.t < q.d);
    for (const [i, n] of [[this.iBox, b], [this.iBall, s], [this.iPulse, u], [this.iBeam, m]]) { i.count = n; if (n) { i.instanceMatrix.needsUpdate = true; i.instanceColor.needsUpdate = true; } }
  }
  particles(dt) { let n = 0; const { pp, pc, ps } = this; this.parts = this.parts.filter(p => (p.l -= dt) > 0); for (const p of this.parts) { p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = p.l / p.L; pp[n * 3] = p.x; pp[n * 3 + 1] = p.y; pp[n * 3 + 2] = p.z; pc[n * 4] = p.c.r; pc[n * 4 + 1] = p.c.g; pc[n * 4 + 2] = p.c.b; pc[n * 4 + 3] = k * p.a; ps[n] = Math.max(.01, p.s + p.w * (1 - k)); n++; } const g = this.pts.geometry; g.setDrawRange(0, n); for (const a of ['position', 'pc', 'ps']) g.attributes[a].needsUpdate = true; }
  // ------------------------------------------------------------ picking
  project(x, y, z) { const v = this._v || (this._v = new THREE.Vector3()); v.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.sw, (1 - v.y) / 2 * this.sh, v.z]; }
  cast(mx, my) { this.ray.setFromCamera({ x: mx / this.sw * 2 - 1, y: 1 - my / this.sh * 2 }, this.cam); return this.ray.ray; }
  at(mx, my) { const r = this.cast(mx, my); let h = 0, x = 0, z = 0; for (let i = 0; i < 4; i++) { const t = (h - r.origin.y) / r.direction.y; x = r.origin.x + r.direction.x * t; z = r.origin.z + r.direction.z * t; h = Math.max(-.3, this.h(x, z)); } return [x, z]; }
  pos(e) { if (e.k === 'u') { const v = this.vs.get(e.id), st = unitStats(e.o < 0 ? null : this.w.players[e.o], e.t); return v ? [v.x, (st.dom === 'air' ? 0 : this.ground0(v.x, v.y)) + v.h + (st.dom === 'air' ? 0 : .4), v.y] : [e.x, .4, e.y]; } return [e.x, this.ground0(e.x, e.y) + .5, e.y]; }
  pick(mx, my) {
    let best = null, bs = 1e9; const ppu = this.sh / (2 * Math.tan(this.cam.fov * Math.PI / 360) * this.dist * FAR);
    for (const e of this.shown) if (e.k === 'u') { const [x, y, z] = this.pos(e), s = this.project(x, y, z), r = (unitStats(e.o < 0 ? null : this.w.players[e.o], e.t).rad + .22) * ppu, d = Math.hypot(s[0] - mx, (s[1] - my) * .75); if (d < r && d / r < bs) { bs = d / r; best = e; } } if (best) return best;
    const ray = this.cast(mx, my), bx = new THREE.Box3(), hit = new THREE.Vector3(); let bd = 1e9; const test = (e, r, h) => { bx.min.set(r[0], -.3, r[1]); bx.max.set(r[2], h, r[3]); if (ray.intersectBox(bx, hit)) { const d = hit.distanceTo(ray.origin); if (d < bd) { bd = d; best = e; } } };
    for (const e of this.shown) if (e.k === 'b') test(e, rectOf(e), e.t === 'farm' ? .1 : [0, 1.2, 1.2, 1.2, 2, 3][BUILDINGS[e.t].size]); const [gx, gy] = this.at(mx, my); for (const e of this.w.ress.values()) if (Math.abs(e.x - gx) < 4 && Math.abs(e.y - gy) < 4 && this.fow.knows(e.x, e.y)) test(e, [e.x - .5, e.y - .5, e.x + .5, e.y + .5], e.t === 'tree' ? 1.3 : .5); return best;
  }
}

/** Small portraits for buttons, rendered with the real models. */
export class Portraits {
  constructor() { this.cache = new Map(); }
  init() {
    const c = document.createElement('canvas'); c.width = c.height = 112; this.r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); this.r.setSize(112, 112, false); this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.05; this.s = new THREE.Scene(); const l = new THREE.DirectionalLight(0xfff0d8, 3); l.position.set(2, 4, 4); this.s.add(l, new THREE.HemisphereLight(0xcfe0ff, 0x6a5a48, 1.6)); this.cam = new THREE.PerspectiveCamera(24, 1, .1, 60);
    const t = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); t.needsUpdate = true; this.mat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { uFow: { value: t }, uWH: { value: new THREE.Vector2(1, 1) }, uSee: { value: 1 } });
  }
  get(kind, id, tier, race, color) {
    const k = [kind, id, tier, race, color].join('|'); let u = this.cache.get(k); if (u) return u; if (!this.r) this.init();
    const g = kind === 'u' ? (id === 'villager' ? unitModel(id, 0, race, UNITS.villager.looks[tier] + ',hammer') : unitModel(id, tier, race)) : kind === 'b' ? bldModel(id, tier, race) : resModel(id); g.computeBoundingSphere(); const p = new Pool(g, this.mat, this.s, false), bs = g.boundingSphere, r = bs.radius; p.put(0, 0, 0, kind === 'u' ? .55 : .5, 1, 1, new THREE.Color(COLORS[color % 8]), 0, 0, 0); p.flush();
    const d = r / Math.sin(12 * Math.PI / 180) * (kind === 'u' ? .8 : .86); this.cam.position.set(0, bs.center.y + d * .45, d * .89); this.cam.lookAt(0, bs.center.y, 0); this.r.setClearColor(0, 0); this.r.render(this.s, this.cam); u = this.r.domElement.toDataURL(); this.s.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.dispose(); g.dispose(); this.cache.set(k, u); return u;
  }
}
