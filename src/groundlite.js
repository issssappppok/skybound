// The ground on phones. All tiles are drawn with one call: a single grid whose heights, normals and land cover come from a texture layer per tile.
// Light from the sky, cloud and mountain shadows and the air are worked out per vertex; a pixel blends at most three materials with one lookup each.
import * as THREE from 'three'; import { U, GLX, COMMON, LIGHT, GOUT } from './glsl.js'; import { LSZ, LAYERS } from './mats.js'; import { Terrain, FIELD, SAMP, GROUND, CLIPF } from './ground.js'; import { tileIndex } from './terrain.js';
const { hypot, floor, min, max, log2, round } = Math, u = value => ({ value });
// average of each layer (square root of the colour, height) and its roughness: what is left of the detail far away
const AV = [[.298, .361, .169, .635], [.329, .349, .227, .616], [.314, .353, .196, .459], [.561, .498, .361, .6], [.353, .294, .239, .388], [.361, .302, .208, .69], [.455, .443, .424, .463], [.624, .467, .365, .529], [.702, .616, .49, .435], [.51, .467, .427, .349], [.886, .902, .929, .565], [.259, .259, .259, .376], [.627, .62, .596, .749], [.243, .29, .149, .647]], RO = [.878, .922, .859, .898, .949, .929, .859, .898, .929, .898, .62, .831, .859, .949], n = LAYERS.length, f4 = x => x.toFixed(4);
const TAB = `const vec4 AV[${n}]=vec4[${n}](${AV.map(a => `vec4(${a.map((x, i) => f4(i < 3 ? x * x : x)).join()})`).join()});const float RO[${n}]=float[${n}](${RO.map(f4).join()});const float LL[${n}]=float[${n}](${LAYERS.map(l => f4(log2(l[1]))).join()});`;
const VERT = `
attribute vec4 aT;attribute vec2 aO;uniform highp usampler2DArray tVx;
uniform float uLodF,uN,uTR;varying vec4 vA,vB;varying vec3 vR,vP,vN;varying vec2 vF;varying vec3 vT;varying float vCell;
#ifdef CLIP
uniform vec3 uCam;
#else
varying vec3 vAT,vAS,vBn;varying vec2 vSh;
__LIB__
#endif
#include <common>
#include <logdepthbuf_pars_vertex>
vec4 un4(uint v){return vec4(uvec4(v,v>>8,v>>16,v>>24)&255u)/255.;}vec4 sn4(uint v){return vec4(ivec4(v<<24,v<<16,v<<8,v)>>24)/127.;}
void main(){ivec3 q=ivec3(int(position.x)*2,int(position.y),int(aT.w));uvec4 a=texelFetch(tVx,q,0),b=texelFetch(tVx,q+ivec3(1,0,0),0);float cell=aT.z/uN,h=uintBitsToFloat(a.x),y=h;vec2 g=position.xy*cell;vN=normalize(sn4(b.x).xyz);vA=un4(b.y);vB=un4(b.z);vR=vec3(unpackHalf2x16(a.w),uintBitsToFloat(a.z));vec2 o=aO+g;vF=vec2(o.x*.9563+o.y*.2924,o.y*.9563-o.x*.2924)+unpackSnorm2x16(b.w)*256.;
vec3 rel=vec3(aT.x+g.x,h-uCam.y,aT.y+g.y);
#ifndef CLIP
float R=uLodF*cell*uN*2.,dd=length(rel);y=mix(h,uintBitsToFloat(a.y),smoothstep(.70*R,.97*R,dd));y+=vA.y*9.*smoothstep(uTR*.75,uTR*1.1,dd)*step(.4,y);
#endif
y-=position.z*(cell*.6+4.);vCell=cell;vT=vec3(position.xy/uN,aT.w);vP=vec3(rel.x,y-uCam.y,rel.z);vec4 mvPosition=viewMatrix*vec4(vP,1.);gl_Position=projectionMatrix*mvPosition;
#ifndef CLIP
airTS(vP,vAT,vAS);vec4 ao=terrAO(vP);vBn=ao.xyz;vSh=vec2(cloudSh(vP),ao.w);if(vSh.x>.003)vSh.x*=terrSh(vP);
#endif
#include <logdepthbuf_vertex>
}`;
const must = (s, a, b) => { if (!s.includes(a)) throw new Error('ground: ' + a.slice(0, 40)); return s.replace(a, () => b); };
const cut = (s, a, b, t) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('ground: ' + a.slice(0, 40)); return s.slice(0, i) + t + s.slice(j); };
const head = must(must(SAMP.slice(0, SAMP.indexOf('void fetch(')), 'sL[5],sW[5];vec3 sT[5]', 'sL[3],sW[3];vec3 sT[3]'), 'i<5', 'i<3').replace(/varying vec4 vA[^\n]*\n/, 'varying vec4 vA,vB;varying vec3 vR,vP,vN;varying vec2 vF;varying vec3 vT;varying float vCell;\n#define vW (vP+uCam)\n');
let body = must(GROUND, 'for(int i=0;i<5;i++){sL[i]=0.;', 'for(int i=0;i<3;i++){sL[i]=0.;');
body = cut(body, '// on steep mountain sides', 'float n1=d1.g-.5', '');
body = body.slice(0, body.indexOf('// sample the chosen materials')) + `// sample the chosen materials
float f2=dot(gX,gX),g2=dot(gY,gY),fl=.5*log2(max(mix(sqrt(f2*g2),max(f2,g2),.22),1e-10))+float(MLV);m.a=vec3(0.);m.h=0.;m.n=vec3(0.);m.r=0.;m.o=1.;float W=0.,nf=smoothstep(230.,110.,D);
for(int i=0;i<3;i++){float w=sW[i];if(w<.04)continue;int L=int(sL[i]+.5);float lod=fl-LL[L];bool cl=L==6||L==7,rw=L>1&&L<5,ax=abs(N.x)*(.75+.5*d0.g)>abs(N.z);vec4 a=AV[L];float r=RO[L];vec3 nv=vec3(0.);if(lod<float(MLV)-1.6){vec3 q=vec3((cl?(ax?P.zy:P.xy):rw?rp:p)/LS[L],float(L));a=textureLod(tMA,q,lod);a.rgb*=a.rgb;
if(nf>0.&&w>.3){vec4 b=textureLod(tMN,q,lod);b.xy=b.xy*2.-1.;r=b.b;nv=cl?(ax?vec3(0.,b.y,b.x):vec3(b.x,b.y,0.)):rw?(wd?vec3(b.x*.9563-b.y*.2924,0.,b.y*.9563+b.x*.2924):vec3(b.y*.9563-b.x*.2924,0.,b.x*.9563+b.y*.2924)):vec3(b.x,0.,b.y);}}
float b=w*w*(.3+a.a);W+=b;m.a+=a.rgb*sT[i]*b;m.h+=a.a*b;m.n+=nv*b;m.r+=r*b;}
W=max(W,1e-4);m.a/=W;m.h/=W;m.n/=W;m.r/=W;m.a*=mix(1.,.62+.76*d0.r,smoothstep(45.,260.,D)*smoothstep(4000.,1200.,D));m.a=mix(m.a,paint,pk);
if(P.y<0.)m.a=mix(m.a,vec3(.11,.115,.075)*(.6+.8*m.h),smoothstep(0.,-1.5,P.y));N=normalize(N+m.n*nf);m.o=clamp(1.-max(cur,0.)*1.5,.6,1.);}`;
const FRAG = `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vAT,vAS,vBn;varying vec2 vSh;
__LIB__
void main(){
#include <logdepthbuf_fragment>
vec3 V=-vP;float D=length(V);V/=D;D*=uZm;Mt m;vec3 N;float gr,wt;vec3 em=vec3(0.);ground(D,m,N,gr,wt);float wet=max(uWet*.85,wt);m.a*=1.-wet*.42;m.r=mix(m.r,.28,wet*.6);if(uWet>0.){float pd=uWet*smoothstep(.72,.95,vN.y)*smoothstep(.55,.35,m.h);if(pd>.02){m.r=mix(m.r,.05,pd*.8);N=normalize(mix(N,vec3(0.,1.,0.),pd*.7));}}
if(dot(N,V)<.0)N=normalize(N+V*(.02-dot(N,V)));
#ifdef CITY
em=cityE*m.a;
#endif
float sv=vSh.x;if(sv>.003)sv*=objSh(vP,normalize(vN));vec4 c=litS(vP,m.a,N,V,clamp(m.r,.04,1.),.035,m.o,gr*m.a*.25,vec4(vBn,vSh.y),sv);gl_FragColor=vec4((c.rgb+em)*vAT+vAS,1.);}`;
export class TerrainLite extends Terrain {
  mk(clip) {
    const q = this.q, lib = (clip ? 'layout(location=1) out highp vec4 pc_g;' : GOUT) + COMMON + LIGHT() + LSZ + TAB + FIELD + (clip ? 'uniform float uClipD;' : '') + head + this.city + body;
    return new THREE.ShaderMaterial({ vertexShader: VERT.replace('__LIB__', () => COMMON + LIGHT().replace('float objSh', 'float objSh_').replace(/vec3 fragP\(\)\{[^\n]*\n/, '').replace(/v\*objSh\(p,n\)/, 'v')), fragmentShader: (clip ? CLIPF : FRAG).replace('__LIB__', () => lib), side: clip ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...U, ...this.uE }, defines: { TNM: this.M, MLV: round(log2(q.mat)), TRD: q.treeR.toFixed(1), ...(clip ? { CLIP: 1 } : {}), ...(this.city ? { CITY: 1 } : {}) } });
  }
  setQ(q) { // one level only: phone graphics never change while they run
    this.q = q; if (this.tn) return; this.mats.bake(q.mat); const E = this.uE; E.tMA.value = this.mats.A.texture; E.tMN.value = this.mats.N.texture; this.uTR.value = q.treeR; this.minS = q.minS || 512; const N = this.N = q.tile, n = N + 1, R = this.R = 2, M = this.M = N * R + 1, L = this.maxL; this.uN.value = N;
    const arr = (w, h, o) => { const t = new THREE.DataArrayTexture(null, w, h, L); Object.assign(t, { generateMipmaps: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, ...o }); t.source.dataReady = false; t.needsUpdate = true; this.g.r.initTexture(t); return t; }; this.tn = arr(M, M, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.vx = arr(2 * n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RGBA32UI', unpackAlignment: 4 }); E.tTN.value = this.tn; E.tVx = u(this.vx); this.free = Array.from({ length: L }, (_, i) => L - 1 - i); this.gen = 1;
    const p = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push(i, j, 0); for (const f of [i => [i, 0], i => [i, N], i => [0, i], i => [N, i]]) for (let i = 0; i < n; i++) p.push(...f(i), 1); const pa = new THREE.BufferAttribute(new Float32Array(p), 3), ix = new THREE.BufferAttribute(Uint16Array.from(tileIndex(N)), 1);
    const mk = m => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pa); g.setIndex(ix); for (const [k, s] of [['aT', 4], ['aO', 2]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(L * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; return o; };
    this.mat = this.mk(false); this.cmat = this.mk(true); this.view1 = mk(this.mat); this.view1.renderOrder = 1; /* after the nearer, smaller things */ this.grp.add(this.view1); this.top1 = mk(this.cmat); this.top1.layers.set(19); this.grp.add(this.top1);
  }
  samples() { return [this.view1, this.top1]; }
  retire() { }
  drop(t) { if (t.mesh) { this.free.push(t.L); t.mesh = null; } }
  put(L, d) { const r = this.g.r, gl = r.getContext(); this.upload(L, d.tex); const n = this.N + 1; r.state.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(this.vx).__webglTexture); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, L, 2 * n, n, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, d.v); }
  build(t) { t.req = true; this.pending++; this.pool.run({ k: 'tile', x: t.x, z: t.z, size: t.s, N: this.N, R: this.R, pack: 1 }, r => { this.pending--; this.feed(); if (!this.tiles.has(t.k)) return; if (!this.free.length) this.evict(); if (!this.free.length) { t.req = false; return; } this.put(t.L = this.free.pop(), r); t.lo = r.lo; t.hi = r.hi; t.mesh = true; this.fresh = true; }); }
  fill(o, list, c) { const a = o.geometry.attributes, T = a.aT.array, O = a.aO.array; let i = 0; for (const t of list) { T[i * 4] = t.x - c[0]; T[i * 4 + 1] = t.z - c[2]; T[i * 4 + 2] = t.s; T[i * 4 + 3] = t.L; O[i * 2] = t.x; O[i * 2 + 1] = t.z; i++; } o.geometry.instanceCount = i; for (const k of ['aT', 'aO']) { a[k].clearUpdateRanges(); a[k].addUpdateRange(0, i * a[k].itemSize); a[k].needsUpdate = true; } }
  update(c) {
    this.tick = (this.tick || 0) + 1; this.q0 = []; this.show = []; this.missing = 0; this.lk ??= 1; { const k = (this.nv || 0) / this.maxL; if (k > 0.9) this.lk = max(0.35, this.lk * 0.985); else if (this.lk < 1 && k < 0.75) this.lk = min(1, this.lk * 1.004); } this.nv = 0; U.uLodF.value = this.g.q.lod * this.lk * min(this.g.zoom || 1, 2.6); this.view(); const R = this.root, X = floor(c[0] / R), Z = floor(c[2] / R); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) this.visit(this.get((X + i) * R, (Z + j) * R, R), c);
    const S = this.show.filter(t => this.seen(t, c)); for (const t of S) t.d = this.dist(t, c); S.sort((a, b) => a.d - b.d); this.wet = S.some(t => t.lo < 0.6); this.fill(this.view1, S, c); // near ones first: what they hide is never shaded
    if (this.missing) this.hole = true; else if (this.hole && !this.pending) { this.hole = false; this.fresh = true; for (const v of this.lv) v.t = -1e4; } // everything has arrived: the shadow and height maps are drawn once more, one per frame
    this.q0.sort((a, b) => a[0] - b[0]); this.feed(); if (this.tick % 90 === 0 && this.free.length < 90) this.evict(); this.cam = c;
  }
  draw(l) {
    const g = this.g, r = g.r, c = this.cam, v = this.lv[l], tx = 2 * v.h / this.S, m = this.cam2; v.c = [round(c[0] / (tx * 8)) * tx * 8, round(c[2] / (tx * 8)) * tx * 8]; v.ok = true; v.t = this.tick; v.L.set(9, 9, 9); const sh = []; const pick = t => { if (!(t.x < v.c[0] + v.h && t.x + t.s > v.c[0] - v.h && t.z < v.c[1] + v.h && t.z + t.s > v.c[1] - v.h)) return; const h = t.s / 2; if (t.s / this.N > tx * 1.6 && t.s > this.minS) { const k = [[0, 0], [h, 0], [0, h], [h, h]].map(([a, b]) => this.tiles.get(h + ':' + (t.x + a) + ':' + (t.z + b))); if (k.every(q => q?.mesh)) { k.forEach(pick); return; } } if (t.mesh) sh.push(t); }; const R = this.root, X = floor(c[0] / R), Z = floor(c[2] / R); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const t = this.tiles.get(R + ':' + (X + i) * R + ':' + (Z + j) * R); if (t) pick(t); }
    this.fill(this.top1, sh, c); const ox = v.c[0] - c[0], oz = v.c[1] - c[2]; m.left = m.top = v.h; m.right = m.bottom = -v.h; m.near = 10; m.far = 12000; m.up.set(0, 0, 1); m.position.set(ox, 8000 - c[1], oz); m.lookAt(ox, -c[1], oz); m._reversedDepth = GLX.rev; m.updateProjectionMatrix(); m.updateMatrixWorld(); m.layers.set(19); this.uE.uClipD.value = [260, 2600, 20000][l]; r.setRenderTarget(this.rtH); r.setClearColor(0, 0); r.clear(); r.render(g.scene, m); const C = this.cu; C.tH.value = this.rtH.textures[1]; g.pass(this.mCp, this.aT, l); this.shade(l, true);
  }
}
