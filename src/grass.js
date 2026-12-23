// Grass blades around the camera: two rings of tufts on a world-fixed grid, rooted on the height map, coloured by the ground below,
// kept off pavement and buildings by a small top-down mask, bent by the wind.
import * as THREE from 'three'; import { U, GLX, COMMON, LIGHT, GOUT } from './glsl.js'; import { rng } from './terrain.js';
const { floor, hypot, max, sin, cos, PI, abs, sqrt } = Math, u = value => ({ value }), N = 24, W = 224;
const VS = `attribute vec4 aB;attribute vec2 aT,iC;uniform vec3 uBo,uMk,uCam;uniform vec2 uBi,uTan,uRes,uWind,uCt;uniform vec4 uGs,uGr,uHL[3];uniform float uTime;uniform sampler2D tMk,tDetail;uniform highp sampler2DArray tHS;uniform sampler2DArray tTD;
centroid varying vec3 vP,vN;centroid varying vec4 vC;centroid varying float vF;
#include <common>
#include <logdepthbuf_pars_vertex>
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
void main(){vec2 id=mod(iC+uBi,1024.),h=h22(id),g=h22(id+517.);vec2 p=uBo.xz+(iC+.1+.8*h)*uGs.x;float d=length(p);vec4 k=uHL[0];vec2 q=p*k.z+k.xy;float y=textureLod(tHS,vec3(q,0.),0.).r-uCam.y;vec4 td=textureLod(tTD,vec3(q,0.),0.);float mk=textureLod(tMk,p*uMk.z+uMk.xy,0.).r;vec2 wp=p+uCt;vec4 n=textureLod(tDetail,wp/21.,0.),n2=textureLod(tDetail,wp/5.3,0.);
float H=uGs.z*(.45+.8*g.x)*(.35+.9*n.g+.5*n2.r)*smoothstep(.30,.75,(td.a-.6)*2.5)*(mk>.72?0.:mk>.2?.55:1.)*(1.-smoothstep(uGr.y*.78,uGr.y,d))*smoothstep(uGr.x*.72,uGr.x,d);
if(H<.012||k.z<=0.||max(abs(q.x-.5),abs(q.y-.5))>.49){gl_Position=vec4(2.,2.,2.,1.);return;}
float a=aB.z+g.y*6.283,c=cos(a),s=sin(a);vec3 B=vec3(c,0.,s),F=vec3(-s,0.,c);float t=aT.y,ln=(.25+1.05*aB.w)*(.6+.8*g.x);vec2 r=vec2(aB.x*cos(g.y*6.283)-aB.y*sin(g.y*6.283),aB.x*sin(g.y*6.283)+aB.y*cos(g.y*6.283))*uGs.w;
H*=.65+.55*fract(aB.w*7.3+g.x);float px=2.*uTan.y/uRes.y*d,w=max(uGs.y*(.7+.6*fract(aB.w*3.1)),px*uGr.z);vec3 P=vec3(p.x+r.x,y-.015,p.y+r.y);
float gu=textureLod(tDetail,wp/62.-uWind*uTime*.012,0.).g,fl=sin(uTime*(3.1+2.*g.x)+wp.x*1.7+wp.y*1.3+aB.w*5.);vec2 wd=uWind*(.010+.030*gu)+normalize(uWind+1e-3)*fl*.02*min(length(uWind),8.)*gu;float t2=t*t;
P+=F*ln*H*t2;P.y+=H*t*(1.-.28*ln*t);P.xz+=wd*H*t2*2.2;P.y-=length(wd)*H*t2*.6;
vec3 S=normalize(cross(vec3(0.,1.,0.),P+1e-4));if(dot(S,B)<0.)S=-S;B=normalize(mix(B,S,.45));P+=B*aT.x*w*(1.-t2*.92);
vec3 bn=normalize(cross(B,normalize(F*ln*2.*t+vec3(0.,1.,0.))));if(dot(bn,-P)<0.)bn=-bn;vN=normalize(mix(vec3(0.,1.,0.),bn,.26));
vec3 al=td.rgb*td.rgb;float str=smoothstep(.55,.95,fract(aB.w*5.7+g.y*3.)+n.b*.35-.2);al*=mix(vec3(.90,1.10,.72),vec3(1.36,1.20,.78),str*.8)*(.80+.45*g.x)*mix(.62,1.30,t);float fe=uGr.w*smoothstep(uGr.y*.45,uGr.y*.95,d);/* the last tufts melt into the ground */vF=fe;al=mix(al,td.rgb*td.rgb*.90,fe);vN=normalize(mix(vN,vec3(0.,1.,0.),fe));vC=vec4(al,mix(mix(.50,1.,sqrt(t)),1.,fe));vP=P;vec4 mvPosition=viewMatrix*vec4(P,1.);gl_Position=projectionMatrix*mvPosition;
#include <logdepthbuf_vertex>
}`;
const FS = `#include <common>
#include <logdepthbuf_pars_fragment>
${GOUT}${COMMON}${LIGHT()}centroid varying vec3 vP,vN;centroid varying vec4 vC;centroid varying float vF;void main(){
#include <logdepthbuf_fragment>
vec3 N=normalize(vN),V=normalize(-vP);vec4 c=litAll(vP,clamp(vC.rgb,0.,1.),N,vec3(0.,1.,0.),V,mix(.62,1.,vF),.020*(1.-vF),vC.a,vC.rgb*vec3(.75,.80,.35)*vC.a*(1.-vF),vec4(0.,1.,0.,1.)-vec4(0.,1.,0.,0.));gl_FragColor=vec4(aerial(c.rgb,vP),1.);pc_g=vec4(.8*c.a,octE(N),1.);}`;
export class Grass {
  constructor(g) {
    this.g = g; g.cover = g.cover || []; this.uM = { tMk: u(null), uMk: u(new THREE.Vector3()), uCt: u(new THREE.Vector2()) }; this.rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.uM.tMk.value = this.rt.texture; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mc = [1e9, 1e9]; this.nc = -1; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sp = new THREE.Sphere();
    this.mm = new THREE.ShaderMaterial({ vertexShader: 'attribute vec4 aS;varying float vK;void main(){vK=aS.x;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: 'varying float vK;void main(){gl_FragColor=vec4(vK>3.5&&vK<4.5?.45:1.);}', side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const mk = (sp, w, tr, x0, x1, px, nb, seed) => { const r = rng(seed), P = [], T = [], I = []; for (let b = 0; b < nb; b++) { const a = r() * 2 * PI, d = sqrt(r()), o = P.length / 4, z = r() * 2 * PI, k = r(); for (const [s, t] of [[-1, 0], [1, 0], [-1, 0.5], [1, 0.5], [0, 1]]) { P.push(cos(a) * d, sin(a) * d, z, k); T.push(s, t); } I.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4); }
      const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(P.length / 4 * 3), 3)); G.setAttribute('aB', new THREE.Float32BufferAttribute(P, 4)); G.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); G.setIndex(I); const C = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) C.push(i, j); G.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 2)); G.instanceCount = N * N;
      const ur = { uBo: u(new THREE.Vector3()), uBi: u(new THREE.Vector2()), uGs: u(new THREE.Vector4(sp, w, 0.3, tr)), uGr: u(new THREE.Vector4(x0, x1, px, x1 > 90 ? 1 : 0)) }, M = new THREE.ShaderMaterial({ uniforms: { ...U, ...this.uM, ...ur }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide }), S = sp * N, R = Math.ceil(x1 / S) + 1, l = []; const at = i => { if (l[i]) return l[i]; const m = new THREE.Mesh(G, M); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.userData = { o: new THREE.Vector3(), b: new THREE.Vector2() }; m.onBeforeRender = () => { ur.uBo.value.copy(m.userData.o); ur.uBi.value.copy(m.userData.b); M.uniformsNeedUpdate = true; }; g.scene.add(m); l.push(m); return m; }; at(0); return { ur, S, R, l, at, x0, x1 }; };
    const d = g.q.grass ?? 1; this.d = d; this.rings = d ? [mk(0.12 / sqrt(d), 0.0021, 0.10, 0, 8.5, 0.36, 9, 5), mk(0.25 / sqrt(d), 0.0034, 0.17, 8.5, 29, 0.46, 9, 7), mk(0.80 / sqrt(d), 0.006, 0.46, 29, 104, 0.60, 9, 6)] : [];
  }
  setQ(q) { if ((q.grass ?? 1) === this.d) return; for (const r of this.rings) { for (const m of r.l) this.g.scene.remove(m); r.l[0].geometry.dispose(); r.l[0].material.dispose(); } this.rt.dispose(); Object.assign(this, new Grass(this.g)); }
  mask(c) {
    const g = this.g, r = g.r, m = this.cam, h = W / 2, L = []; this.mc = [c[0], c[2]]; this.nc = g.cover.length; for (const o of g.cover) { if (!o.parent?.visible) continue; L.push([o, o.material, o.visible]); o.material = this.mm; o.visible = true; o.layers.enable(25); }
    m.left = m.top = h; m.right = m.bottom = -h; m.near = 1; m.far = 4000; m.up.set(0, 0, 1); m.position.set(0, 1500, 0); m.lookAt(0, 0, 0); m._reversedDepth = GLX.rev; m.updateProjectionMatrix(); m.updateMatrixWorld(); m.layers.set(25); const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), ac = r.autoClear; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.autoClear = false; r.clear(true, false, false); if (L.length) r.render(g.scene, m); r.setClearColor(cc, ca); r.autoClear = ac; for (const [o, a, v] of L) { o.material = a; o.visible = v; o.layers.disable(25); }
  }
  // c camera position, gy ground height below it, tall: typical blade height here
  update(c, gy, tall = 0.3) {
    const on = c[1] - gy < 42 && this.rings.length; if (!on) { if (this.on) for (const r of this.rings) for (const m of r.l) m.visible = false; this.on = false; return; } this.on = true; if (hypot(c[0] - this.mc[0], c[2] - this.mc[1]) > 7 || this.nc !== this.g.cover.length || (this.tk = (this.tk || 0) + 1) % 120 === 0) this.mask(c);
    this.uM.uMk.value.set((c[0] - this.mc[0]) / W + 0.5, (c[2] - this.mc[1]) / W + 0.5, 1 / W); this.uM.uCt.value.set(c[0] - floor(c[0] / 13020) * 13020, c[2] - floor(c[2] / 13020) * 13020); const cam = this.g.cam; cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
    const zz = Math.min(this.g.zoom || 1, 2.4); for (const r of this.rings) { r.ur.uGs.value.z = tall; const x0 = r.x0 * zz, x1 = r.x1 > 90 ? max(r.x1, x0 * 1.5) : r.x1 * zz, rr = Math.ceil(x1 / r.S) + 1; r.ur.uGr.value.x = x0; r.ur.uGr.value.y = x1; r.ur.uGr.value.z = (r.px = r.px || r.ur.uGr.value.z); const X = floor(c[0] / r.S), Z = floor(c[2] / r.S), y = gy - c[1]; let k = 0; for (let j = -rr; j < rr; j++) for (let i = -rr; i < rr; i++) { const x = (X + i) * r.S - c[0], z = (Z + j) * r.S - c[2], h = r.S / 2, dx = max(abs(x + h) - h, 0), dz = max(abs(z + h) - h, 0), fx = abs(x + h) + h, fz = abs(z + h) + h; this.sp.center.set(x + h, y, z + h); this.sp.radius = h * 1.42 + 3; if (hypot(dx, dz) < x1 && hypot(fx, fz) > x0 * 0.72 && this.fr.intersectsSphere(this.sp)) { const m = r.at(k++); m.visible = true; m.userData.o.set(x, 0, z); m.userData.b.set((((X + i) * N) % 1024 + 1024) % 1024, (((Z + j) * N) % 1024 + 1024) % 1024); } } for (; k < r.l.length; k++) r.l[k].visible = false; }
  }
}
