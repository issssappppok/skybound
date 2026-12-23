// Shared uniforms and the shader library every surface uses: sun with aircraft/world/terrain/cloud shadows, sky light, reflections, air and fog.
import * as THREE from 'three'; import { LITE } from './mode.js';
const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, M4 = THREE.Matrix4, u = value => ({ value });
export const FAR = 400000, PERIOD = 30720, CLOUD_P = 61440, AP_KM = 160;
const one = (T, d) => { const t = new T(new Uint8Array(4).fill(255), ...(d === 2 ? [1, 1] : [1, 1, 1])); t.needsUpdate = true; return t; };
const cube1 = () => { const t = new THREE.WebGLCubeRenderTarget(4, { type: THREE.HalfFloatType }); return t.texture; };
export const U = {
  tSky: u(null), tTr: u(null), tMS: u(null), tAP: u(null), tN3: u(null), tN4: u(null), tW: u(null), tDF: u(null), tCi: u(null), tDetail: u(null), tLV: u(null), tHS: u(null), tAO: u(null), tTD: u(null), tShA: u(null), tEnv: u(null), tIrr: u(null),
  uSunDir: u(new V3(0, 1, 0)), uMoonDir: u(new V3(0, 1, 0)), uMoonCol: u(new V3()), uSunCol: u(new V3()), uAmb: u(new V3()), uLDir: u(new V3(0, 1, 0)), uLCol: u(new V3()), uCloud: u(new V3(1500, 2600, 0.4)), uCloud2: u(new V4(1, 0, 0, 0)), uCOff: u(new V2()), uCam: u(new V3()), uCamC: u(new V3()), uTime: u(0), uNight: u(0), uHaze: u(1), uFog: u(new V3(0, 100, 0)), uFogCol: u(new V3()), uOver: u(0), uInC: u(0), uFlash: u(0), uFlashDir: u(new V3(0, 1, 0)), uWet: u(0), uSnow: u(0), uWind: u(new V2(5, 0)), uSea: u(0.4), uLodF: u(2), uExp: u(1), uAlt: u(0), uStar: u(new THREE.Matrix3()), uCirrus: u(0.3), uGlow: u(new V3()),
  uInv: u(new M4()), uProjI: u(new M4()), uPrevVP: u(new M4()), uCamD: u(new V3()), uRes: u(new V2(1, 1)), uNF: u(new V2(1, 0)), uTan: u(new V2(1, 1)), uFrame: u(0), tScene: u(null), tG: u(null), tDepth: u(null), tCloud: u(null), tCloudD: u(null), tHist: u(null), tHistD: u(null), uHistOK: u(0), uProbe: u(0),
  uSM: u([new M4(), new M4(), new M4(), new M4()]), uSB: u([new V4(), new V4(), new V4(), new V4()]), uAcP: u(new V3()), uAcR: u(0), uHL: u([new V4(0, 0, 0, 0), new V4(0, 0, 0, 0), new V4(0, 0, 0, 0)]), uShOn: u(0), uCab: u(1), uZm: u(1), uSpP: u(new V4(0, 0, 0, 0)), uSpD: u(new V4(0, 0, -1, 0.9)), uSpC: u(new V3()), uLmp: u(new V4(0, 0, 0, 0)), uFlO: u(new V4(0, 0, 0, 0)), uFlD: u(new V4(1, 0, 1e-3, 0.05)), uFlH: u(new V2(100, 100))
};
export const GLX = { rev: false, taps: 8 };
export const LINZ = () => (GLX.rev ? `uniform vec2 uNF;float linZ(float d){return d<=1e-9?1e9:uNF.x/(d+uNF.y);}` : `uniform vec2 uNF;float linZ(float d){return d>=.99999?1e9:exp2(d*${Math.log2(FAR + 1).toFixed(8)})-1.;}`);
const AIRT = `vec3 airT(float y0,float y1,float t){float o1=odH(y0*.001,y1*.001,t*.001,8.),o2=odH(y0*.001,y1*.001,t*.001,1.2);return exp(-(vec3(5.802e-3,13.558e-3,33.1e-3)*o1+4.4e-3*uHaze*o2));}`;
const AERIAL = `vec3 aerial(vec3 c,vec3 p){float t=length(p);if(t<25.)return c;vec3 d=p/t;float y=uCam.y,y1=y+p.y;vec3 T=airT(y,y1,t);vec3 S=airS(d,t);S=mix(S,uFogCol*(1.-T),uOver);c=c*T+S;
if(uFog.x>0.){float b=uFog.x*uFog.y*(1.),h0=max(y-uFog.z,0.),h1=max(y1-uFog.z,0.),dh=h1-h0;float o=abs(dh)<1.?uFog.x*t*exp(-h0/uFog.y):t*b*(exp(-h0/uFog.y)-exp(-h1/uFog.y))/dh;c=mix(uFogCol,c,exp(-min(o,40.)));}
if(uInC>0.)c=mix(uFogCol*1.6,c,exp(-uInC*min(t,3000.)));return c;}`;
// the same air with fewer steps; transmission and glow come apart so that the ground can work them out per vertex
const AIRT_L = `vec3 airT(float y0,float y1,float t){const vec2 k=vec2(.125,.83333);vec2 x=(y1-y0)*.001*k;x=mix(x,vec2(1e-3),lessThan(abs(x),vec2(1e-3)));vec2 o=t*.001*exp(-max(y0,0.)*.001*k)*(1.-exp(-x))/x;return exp(-(vec3(5.802e-3,13.558e-3,33.1e-3)*o.x+4.4e-3*uHaze*o.y));}`;
const AERIAL_L = `void airTS(vec3 p,out vec3 T,out vec3 S){float t=max(length(p),1e-3);float y=uCam.y,y1=y+p.y;T=airT(y,y1,t);S=mix(airS(p/t,t),uFogCol*(1.-T),uOver);
if(uFog.x>0.){float h0=max(y-uFog.z,0.),h1=max(y1-uFog.z,0.),dh=h1-h0;float o=abs(dh)<1.?uFog.x*t*exp(-h0/uFog.y):t*uFog.x*uFog.y*(exp(-h0/uFog.y)-exp(-h1/uFog.y))/dh,f=exp(-min(o,40.));T*=f;S=mix(uFogCol,S,f);}
if(uInC>0.){float f=exp(-uInC*min(t,3000.));T*=f;S=mix(uFogCol*1.6,S,f);}}
vec3 aerial(vec3 c,vec3 p){if(dot(p,p)<625.)return c;vec3 T,S;airTS(p,T,S);return c*T+S;}`;
export const COMMON = `
#define PI_ 3.14159265
uniform vec3 uSunDir,uMoonDir,uMoonCol,uSunCol,uAmb,uLDir,uLCol,uCloud,uCam,uCamC,uFog,uFogCol,uFlashDir;uniform vec4 uCloud2;uniform vec2 uCOff;uniform float uZm,uTime,uNight,uHaze,uOver,uInC,uFlash,uAlt;uniform highp sampler3D tAP;uniform highp sampler3D tLV;uniform sampler2D tSky;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float lumi(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float odH(float h0,float h1,float d,float H){h0=max(h0,0.);h1=max(h1,0.);float dh=h1-h0;return abs(dh)<H*.002?d*exp(-h0/H):d*H*(exp(-h0/H)-exp(-h1/H))/dh;}
${LITE ? AIRT_L : AIRT}
vec2 sunAz(vec3 d){vec2 a=normalize(d.xz+vec2(1e-6)),s=normalize(uSunDir.xz+vec2(1e-6));return vec2(acos(clamp(dot(a,s),-1.,1.))/PI_,0.);}
vec3 skyL(vec3 d){float dip=sqrt(max(uAlt,0.)*2./6371.),el=asin(clamp(d.y,-1.,1.))+dip;float v=el>=0.?.5+.5*sqrt(min(el/(PI_*.5+dip),1.)):.5-.5*sqrt(min(-el/(PI_*.5-dip),1.));return texture(tSky,vec2(sqrt(sunAz(d).x)*.99+.005,clamp(v,.002,.998))).rgb;}
vec3 airS(vec3 d,float t){float el=asin(clamp(d.y,-1.,1.));float w=sqrt(min(t*.001/${AP_KM}.,1.));vec3 q=vec3(sqrt(sunAz(d).x),.5+.5*sign(el)*sqrt(abs(el)/(PI_*.5)),w);return textureLod(tAP,q*(31./32.)+.5/32.,0.).rgb*min(1.,sqrt(t/166.));}
${LITE ? AERIAL_L : AERIAL}
float cloudSh(vec3 p){float y=p.y+uCam.y;if(y>uCloud.y||uCloud.z<.01)return 1.;vec3 q=p;float yy=max(y,uCloud.x);q+=uLDir*((yy-y)/max(uLDir.y,.09));float h=clamp((yy-uCloud.x)/(uCloud.y-uCloud.x),0.,1.);vec2 o=textureLod(tLV,vec3((q.xz+uCamC.xz+uCOff)/${CLOUD_P}.,h),0.).rg;float s=pow(max(o.r,1e-4),4.);return mix(.09,1.,s);}
`;
export const LIGHT = v => LITE ? v ? LIGHT_L + LIGHT_1 : LIGHT_L : `
uniform highp sampler2DShadow tShA;uniform mat4 uSM[4];uniform vec4 uSB[4];uniform vec3 uAcP;uniform float uAcR,uShOn,uCab;uniform highp sampler2DArray tHS;uniform sampler2DArray tAO;uniform vec4 uHL[3];uniform samplerCube tEnv,tIrr;uniform mat4 uInv;uniform vec2 uTan,uRes;
float shT(vec2 q,float z,vec2 o){return texture(tShA,vec3(q*.5+o,z));}
float shBox(int i,vec3 p,vec3 n,out float e){vec4 b=uSB[i];vec3 q=(uSM[i]*vec4(p+n*b.x*1.6+uLDir*b.x*.6,1.)).xyz;vec2 a=abs(q.xy-.5);e=smoothstep(.49,.44,max(a.x,a.y));if(e<=0.||q.z<=0.||q.z>=1.)return 1.;vec2 o=vec2(float(i&1),float(i>>1))*.5;float r=b.y;float s=0.;
s+=shT(q.xy+vec2(-.75,-.25)*r,q.z,o)+shT(q.xy+vec2(.25,-.75)*r,q.z,o)+shT(q.xy+vec2(.75,.25)*r,q.z,o)+shT(q.xy+vec2(-.25,.75)*r,q.z,o);return s*.25;}
float shAir(vec3 p,vec3 n){if(uSB[0].w<.5)return 1.;vec4 b=uSB[0];float ds=max(0.,dot(uAcP-p,uLDir)-uAcR*.6);float R=ds*.0048;vec3 q=(uSM[0]*vec4(p+n*(b.x*1.5+.004)+uLDir*(b.x+R*.4),1.)).xyz;vec2 a=abs(q.xy-.5);if(max(a.x,a.y)>.497)return 1.;if(q.z<=0.||q.z>=1.)q.z=clamp(q.z,.0001,.9999);
float r=max(b.y*1.1,R*b.z);float s=0.,j=ign(gl_FragCoord.xy)*6.2832;const int N=${GLX.taps};for(int i=0;i<N;i++){float f=sqrt((float(i)+.5)/float(N)),w=float(i)*2.39996+j;vec2 o=q.xy+vec2(cos(w),sin(w))*f*r;s+=all(lessThan(abs(o-.5),vec2(.499)))?shT(o,q.z,vec2(0.)):1.;}return s/float(N);}
float objSh(vec3 p,vec3 n){if(uShOn<.5)return 1.;float s=shAir(p,n);for(int i=1;i<4;i++){if(uSB[i].w<.5)continue;float e;float v=shBox(i,p,n,e);if(e>0.){if(e<1.&&i<3){float e2;float v2=shBox(i+1,p,n,e2);v=mix(mix(1.,v2,e2),v,e);}else v=mix(1.,v,e);return s*v;}}return s;}
float terrSh(vec3 p){float y=p.y+uCam.y;for(int l=0;l<3;l++){vec4 h=uHL[l];if(h.z<=0.)continue;vec2 q=p.xz*h.z+h.xy;vec2 a=abs(q-.5);if(max(a.x,a.y)<.485){float S=textureLod(tHS,vec3(q,float(l)),0.).g;return smoothstep(S-h.w,S+h.w*.35,y);}}return 1.;}
vec4 terrAO(vec3 p){for(int l=0;l<3;l++){vec4 h=uHL[l];if(h.z<=0.)continue;vec2 q=p.xz*h.z+h.xy;vec2 a=abs(q-.5);if(max(a.x,a.y)<.485){vec4 o=textureLod(tAO,vec3(q,float(l)),0.);float hh=textureLod(tHS,vec3(q,float(l)),0.).r;float k=smoothstep(40.,0.,p.y+uCam.y-hh);return vec4((o.xyz*2.-1.)*k,mix(1.,o.w,k));}}return vec4(0.,0.,0.,1.);}
float sunVis(vec3 p,vec3 n){float v=cloudSh(p);if(v<.003)return 0.;v*=terrSh(p);if(v<.003)return 0.;return v*objSh(p,n);}
vec3 skyE(vec3 n){vec3 e=texture(tIrr,n).rgb;return mix(vec3(lumi(e)),e,.74);}
vec3 envL(vec3 d,float r){return textureLod(tEnv,d,r*(1.7-.7*r)*6.).rgb;}
vec3 fragP(){vec2 v=(gl_FragCoord.xy/uRes*2.-1.)*uTan;return mat3(uInv)*(vec3(v,-1.)/max(gl_FragCoord.w,1e-7));}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return e*.5+.5;}
float dGGX(float a,float nh){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI_*d*d);}float vGGX(float a,float nv,float nl){float k=a*.5;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
// aircraft landing light: position (w: on), axis (w: cosine of the outer cone), colour x candela. A sealed-beam lamp has a bright core that fades into a weak skirt, no edge
uniform vec4 uSpP,uSpD,uLmp;uniform vec3 uSpC;
vec3 spotE(vec3 p,out vec3 L){L=uSpP.xyz-p;float d2=dot(L,L)+.5;L*=inversesqrt(d2);float a=1.+dot(L,uSpD.xyz),w=1.-uSpD.w;return uSpC*((.82*exp(-a/(w*.17))+.18*exp(-a/(w*.80)))/(d2+130.));}/* no burnt-out patch right in front of the lamp */
// floodlit apron: centre (w: strength), direction of its long side, falloff, spacing of the masts
uniform vec4 uFlO,uFlD;uniform vec2 uFlH;
vec3 floodE(vec3 p,vec3 n){if(uFlO.w<=0.)return vec3(0.);vec3 q=p-uFlO.xyz;vec2 l=vec2(q.x*uFlD.x+q.z*uFlD.y,q.x*uFlD.y-q.z*uFlD.x),a=max(abs(l)-uFlH,0.);float f=exp(-dot(a,a)*uFlD.z)*smoothstep(-8.,0.,q.y)*exp(-max(q.y-7.,0.)*.10);if(f<.002)return vec3(0.);f*=.70+.30*cos(l.x*uFlD.w)*cos(l.y*uFlD.w);return vec3(1.,.84,.63)*uFlO.w*f*(.60+.40*n.y);}
/* albedo, normal, geometric normal, view (to eye), roughness, f0, ambient occlusion, translucency colour */
vec4 litAll(vec3 p,vec3 al,vec3 n,vec3 gn,vec3 v,float ro,float f0,float ao,vec3 tr,vec4 ta){float sv=sunVis(p,gn);float nl=max(dot(n,uLDir),0.),nv=max(dot(n,v),.02);vec3 h=normalize(uLDir+v);float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);float a=max(ro*ro,.002);float F=f0+(1.-f0)*pow(max(1.-vh,0.),5.);float bl=max(dot(-n,uLDir),0.);
vec3 dir=uLCol*sv*(al*nl/PI_+min(dGGX(a,nh)*vGGX(a,nv,max(nl,.02)),40.)*F*nl+tr*(bl*.75+.25*pow(max(dot(-v,uLDir),0.),4.))/PI_);
vec3 bn=normalize(n+ta.xyz*.8);float A=ao*ta.w;vec3 E=skyE(bn)*A;vec3 amb=E*al/PI_+tr*skyE(-n)*A*.35/PI_;float Fe=f0+(max(1.-ro,f0)-f0)*pow(max(1.-nv,0.),5.);amb+=envL(reflect(-v,n),ro)*Fe*(1./(1.+a*a))*min(1.,A*1.2)*smoothstep(0.,.6,A);
amb+=uFlash*vec3(.8,.86,1.)*al*max(dot(n,uFlashDir)*.5+.5,0.)*.4;if(uSpP.w>.5){vec3 sL,sE=spotE(p,sL);float sn=max(dot(n,sL),0.);dir+=sE*sn*(al/PI_+min(dGGX(a,max(dot(n,normalize(sL+v)),0.))*vGGX(a,nv,max(sn,.02)),20.)*f0);}amb+=floodE(p,n)*al/PI_;vec3 c=dir+amb;return vec4(c,lumi(amb)/max(lumi(c),1e-5));}
`;
// Phone version: one filtered shadow lookup per surface, two shadow scales around the camera plus the aircraft's own, no reflections on rough things.
const LIGHT_L = `
uniform highp sampler2DShadow tShA;uniform mat4 uSM[4];uniform vec4 uSB[4];uniform vec3 uAcP;uniform float uAcR,uShOn,uCab;uniform highp sampler2DArray tHS;uniform sampler2DArray tAO;uniform vec4 uHL[3];uniform samplerCube tEnv,tIrr;uniform mat4 uInv;uniform vec2 uTan,uRes;
float objSh(vec3 p,vec3 n){if(uShOn<.5)return 1.;float s=1.;vec4 b=uSB[0];if(b.w>.5){vec3 q=(uSM[0]*vec4(p+n*(b.x*1.5+.004)+uLDir*b.x,1.)).xyz;vec2 a=abs(q.xy-.5);if(max(a.x,a.y)<.49){float r=b.y*.25,z=clamp(q.z,1e-4,.9999);s=.5*(texture(tShA,vec3(q.xy*.5+vec2(-r,r),z))+texture(tShA,vec3(q.xy*.5+vec2(r,-r),z)));}}
for(int i=1;i<3;i++){b=uSB[i];if(b.w<.5)continue;vec3 q=(uSM[i]*vec4(p+n*b.x*1.6+uLDir*b.x*.6,1.)).xyz;vec2 a=abs(q.xy-.5);float m=max(a.x,a.y);if(m<.49&&q.z>0.&&q.z<1.){float v=texture(tShA,vec3(q.xy*.5+vec2(float(i&1),float(i>>1))*.5,q.z));return s*(i==2?mix(v,1.,smoothstep(.40,.49,m)):v);}}return s;}
float terrSh(vec3 p){float y=p.y+uCam.y;for(int l=0;l<3;l++){vec4 h=uHL[l];if(h.z<=0.)continue;vec2 q=p.xz*h.z+h.xy;vec2 a=abs(q-.5);if(max(a.x,a.y)<.485){float S=textureLod(tHS,vec3(q,float(l)),0.).g;return smoothstep(S-h.w,S+h.w*.35,y);}}return 1.;}
vec4 terrAO(vec3 p){for(int l=0;l<3;l++){vec4 h=uHL[l];if(h.z<=0.)continue;vec2 q=p.xz*h.z+h.xy;vec2 a=abs(q-.5);if(max(a.x,a.y)<.485){vec4 o=textureLod(tAO,vec3(q,float(l)),0.);float hh=textureLod(tHS,vec3(q,float(l)),0.).r;float k=smoothstep(40.,0.,p.y+uCam.y-hh);return vec4((o.xyz*2.-1.)*k,mix(1.,o.w,k));}}return vec4(0.,0.,0.,1.);}
float sunVis(vec3 p,vec3 n){float v=cloudSh(p);if(v<.003)return 0.;v*=terrSh(p);if(v<.003)return 0.;return v*objSh(p,n);}
vec3 skyE(vec3 n){vec3 e=textureLod(tIrr,n,0.).rgb;return mix(vec3(lumi(e)),e,.74);}
vec3 envL(vec3 d,float r){return textureLod(tEnv,d,r*(1.7-.7*r)*5.).rgb;}
vec3 fragP(){vec2 v=(gl_FragCoord.xy/uRes*2.-1.)*uTan;return mat3(uInv)*(vec3(v,-1.)/max(gl_FragCoord.w,1e-7));}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return e*.5+.5;}
float dGGX(float a,float nh){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI_*d*d);}float vGGX(float a,float nv,float nl){float k=a*.5;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
uniform vec4 uSpP,uSpD,uLmp;uniform vec3 uSpC;
vec3 spotE(vec3 p,out vec3 L){L=uSpP.xyz-p;float d2=dot(L,L)+.5;L*=inversesqrt(d2);float a=1.+dot(L,uSpD.xyz),w=1.-uSpD.w;return uSpC*((.82*exp(-a/(w*.17))+.18*exp(-a/(w*.80)))/(d2+130.));}
uniform vec4 uFlO,uFlD;uniform vec2 uFlH;
vec3 floodE(vec3 p,vec3 n){if(uFlO.w<=0.)return vec3(0.);vec3 q=p-uFlO.xyz;vec2 l=vec2(q.x*uFlD.x+q.z*uFlD.y,q.x*uFlD.y-q.z*uFlD.x),a=max(abs(l)-uFlH,0.);float f=exp(-dot(a,a)*uFlD.z)*smoothstep(-8.,0.,q.y)*exp(-max(q.y-7.,0.)*.10);if(f<.002)return vec3(0.);f*=.70+.30*cos(l.x*uFlD.w)*cos(l.y*uFlD.w);return vec3(1.,.84,.63)*uFlO.w*f*(.60+.40*n.y);}
/* sv: how much of the sun arrives; the shiny part only where a surface can show it */
vec4 litS(vec3 p,vec3 al,vec3 n,vec3 v,float ro,float f0,float ao,vec3 tr,vec4 ta,float sv){float nl=max(dot(n,uLDir),0.);float A=ao*ta.w,nv=max(dot(n,v),.02);vec3 E=skyE(normalize(n+ta.xyz*.8))*A,c=al/PI_*(uLCol*sv*nl+E);
if(ro>=.62)c+=E*.36*(f0+(max(1.-ro,f0)-f0)*pow(max(1.-nv,0.),5.));/* the sheen of rough ground seen flat */
if(tr.g>.002)c+=tr/PI_*uLCol*sv*(max(-dot(n,uLDir),0.)*.75+.25*pow(max(dot(-v,uLDir),0.),4.));
if(ro<.62){float a=max(ro*ro,.002);vec3 h=normalize(uLDir+v);c+=uLCol*sv*nl*min(dGGX(a,max(dot(n,h),0.))*vGGX(a,nv,max(nl,.02)),40.)*(f0+(1.-f0)*pow(max(1.-dot(v,h),0.),5.))+envL(reflect(-v,n),ro)*(f0+(max(1.-ro,f0)-f0)*pow(max(1.-nv,0.),5.))*min(1.,A*1.2);}
if(uFlash>0.)c+=uFlash*vec3(.8,.86,1.)*al*max(dot(n,uFlashDir)*.5+.5,0.)*.4;
if(uSpP.w>.5){vec3 sL,sE=spotE(p,sL);c+=sE*max(dot(n,sL),0.)*al/PI_;}c+=floodE(p,n)*al/PI_;return vec4(c,0.);}
vec4 litAll(vec3 p,vec3 al,vec3 n,vec3 gn,vec3 v,float ro,float f0,float ao,vec3 tr,vec4 ta){return litS(p,al,n,v,ro,f0,ao,tr,ta,sunVis(p,gn));}
`;
// phones: sunlight through clouds and past mountains, openness to the sky and the air are worked out at the corners of every triangle.
// LIGHT(1) gives a pixel shader that reads them; VLIT and VLIT_ go into the vertex shader (both are empty text on the other levels)
const VARY = 'varying vec3 vAT,vAS;varying vec4 vAO;varying float vSV;';
const LIGHT_1 = VARY + `float vlSun(vec3 p,vec3 n){return vSV>.003?vSV*objSh(p,n):0.;}
#define aerial(c,p) ((c)*vAT+vAS)
#define terrAO(p) vAO
#define sunVis(p,n) vlSun(p,n)
#define litAll(p,al,n,gn,v,ro,f0,ao,tr,ta) litS(p,al,n,v,ro,f0,ao,tr,ta,vlSun(p,gn))
`;
const pick = (a, b) => LIGHT_L.slice(LIGHT_L.indexOf(a), LIGHT_L.indexOf(b));
export const VLIT = LITE ? COMMON + 'uniform highp sampler2DArray tHS;uniform sampler2DArray tAO;uniform vec4 uHL[3];' + pick('float terrSh', 'float sunVis') + VARY + 'void vlit(vec3 p){airTS(p,vAT,vAS);vAO=terrAO(p);vSV=cloudSh(p);if(vSV>.003)vSV*=terrSh(p);}\n' : '';
export const VLIT_ = LITE ? 'vlit(vP);' : '';
// phones draw into one target only: what the others keep for the ambient occlusion pass is simply dropped
export const GOUT = LITE ? `highp vec4 pc_g;` : `layout(location=1) out highp vec4 pc_g;`;
const C = THREE.ShaderChunk; let done = false;
export function patchChunks() {
  if (done) return; done = true;
  C.fog_pars_fragment = '__SKYLIB__'; C.fog_pars_vertex = ''; C.fog_vertex = '';
  C.fog_fragment = `
#ifndef NOAIR
{vec3 pA=fragP();
#if defined(ADDITIVE)
{float tA=length(pA);gl_FragColor.rgb*=airT(uCam.y,uCam.y+pA.y,tA);if(uFog.x>0.)gl_FragColor.rgb*=exp(-uFog.x*tA*exp(-max(uCam.y+pA.y*.5-uFog.z,0.)/uFog.y));if(uInC>0.)gl_FragColor.rgb*=exp(-uInC*tA);}
#elif defined(OPAQUE)||defined(ALPHA_TO_COVERAGE)
gl_FragColor.rgb=aerial(gl_FragColor.rgb,pA);
#else
gl_FragColor.rgb=aerial(gl_FragColor.rgb/max(gl_FragColor.a,1e-4),pA)*max(gl_FragColor.a,1e-4);gl_FragColor.rgb/=max(gl_FragColor.a,1e-4);
#endif
}
#endif
#if (defined(OPAQUE)||defined(ALPHA_TO_COVERAGE))&&!defined(ADDITIVE)
#if defined(STANDARD)||defined(LAMBERT)
{float lt=lumi(gl_FragColor.rgb),la=lumi(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular);pc_g=vec4(.8*clamp(la/max(lt,1e-5),0.,1.),octE(geometryNormal*mat3(viewMatrix)),1.);}
#else
pc_g=vec4(0.,.5,.5,1.);
#endif
#else
pc_g=vec4(0.);
#endif
`;
  let L = C.lights_fragment_begin; L = L.replace(/#if \( NUM_SUN_LIGHTS > 0 \|\| NUM_DIR_LIGHTS > 0 \|\| NUM_POINT_LIGHTS > 0 \|\| NUM_SPOT_LIGHTS > 0 \)/, '#if 1');
  L = L.replace('#if defined( RE_IndirectDiffuse )', `
#if defined( RE_Direct )
{vec3 pW=(-vViewPosition)*mat3(viewMatrix),nW=geometryNormal*mat3(viewMatrix);float sv=1.;
#ifdef TRANSLUCENT
directLight.color=uLCol*sunVis(pW,vec3(0.));directLight.visible=true;directLight.direction=normalize(mat3(viewMatrix)*uLDir);RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);directLight.color*=TRANSLUCENT;RE_Direct(directLight,geometryPosition,-geometryNormal,geometryViewDir,-geometryClearcoatNormal,material,reflectedLight);
#else
if(dot(nW,uLDir)>-.25){sv=sunVis(pW,nW);directLight.color=uLCol*sv;directLight.visible=true;directLight.direction=normalize(mat3(viewMatrix)*uLDir);RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#endif
if(uSpP.w>.5){vec3 sL;directLight.color=spotE(pW,sL);directLight.visible=true;directLight.direction=normalize(mat3(viewMatrix)*sL);RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#ifdef CABIN
if(uLmp.w>0.){vec3 sL=uLmp.xyz-pW;directLight.color=vec3(1.,.70,.42)*uLmp.w/(dot(sL,sL)+.03);directLight.visible=true;directLight.direction=normalize(mat3(viewMatrix)*sL);RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}
#endif
}
#endif
#if defined( RE_IndirectDiffuse )`);
  C.lights_fragment_begin = L;
  C.lights_fragment_maps = `
#ifdef CABIN
float cabK=uCab;
#else
float cabK=1.;
#endif
#if defined( RE_IndirectDiffuse )
#ifdef USE_LIGHTMAP
irradiance+=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity;
#endif
{vec3 nI=geometryNormal*mat3(viewMatrix);irradiance+=floodE((-vViewPosition)*mat3(viewMatrix),nI)*cabK+skyE(nI)*cabK+uFlash*vec3(.8,.86,1.)*(.5+.5*dot(nI,uFlashDir))*1.2;}
#endif
#if defined( RE_IndirectSpecular )
{vec3 rI=reflect(-geometryViewDir,geometryNormal);rI=normalize(mix(rI,geometryNormal,material.roughness*material.roughness*.5));radiance+=envL(rI*mat3(viewMatrix),material.roughness)*cabK;
#ifdef USE_CLEARCOAT
clearcoatRadiance+=envL(reflect(-geometryViewDir,geometryClearcoatNormal)*mat3(viewMatrix),material.clearcoatRoughness)*cabK;
#endif
}
#endif
`;
}
// every built-in material gets the shared uniforms and the library; materials with their own hook call hook() themselves
export const lib = () => GOUT + COMMON + LIGHT();
const STD_V = `varying vec3 vP,vN;varying vec2 vU,vQ;varying vec3 vC;
#include <common>
#include <logdepthbuf_pars_vertex>
${VLIT}
#ifdef PRM
attribute vec4 aC;
#endif
void main(){vec4 w=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
mat3 im=mat3(instanceMatrix);w=instanceMatrix*w;n=im*(n/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
#endif
w=modelMatrix*w;vP=w.xyz;vN=mat3(modelMatrix)*n;vU=uv;vC=vec3(1.);vQ=vec2(0.);
#ifdef PRM
float q=floor(aC.a*255.+.5);vC=aC.rgb*aC.rgb;vQ=vec2(floor(q*.5)/127.,mod(q,2.));
#elif defined(USE_COLOR)
vC=color;
#endif
#ifdef USE_INSTANCING_COLOR
vC*=vC.g>.5||vC.r+vC.b>.6?instanceColor:vec3(1.);
#endif
#ifdef FLIP_SIDED
vN=-vN;
#endif
vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;vlit(vP);
#include <logdepthbuf_vertex>
}`, STD_F = `#include <common>
#include <logdepthbuf_pars_fragment>
__LIB__
uniform vec3 diffuse,emissive;uniform float roughness,metalness,opacity,uExp;varying vec3 vP,vN;varying vec2 vU,vQ;varying vec3 vC;
#ifdef USE_MAP
uniform sampler2D map;
#endif
#ifdef KTEX
uniform sampler2D tK;
#endif
#ifdef USE_EMISSIVEMAP
uniform sampler2D emissiveMap;
#endif
#ifdef USE_ALPHATEST
uniform float alphaTest;
#endif
#ifdef USE_CLEARCOAT
uniform float clearcoat,clearcoatRoughness;
#endif
void main(){vec4 c=vec4(diffuse*vC,opacity);
#ifdef USE_MAP
c*=texture2D(map,vU);
#endif
#ifdef USE_ALPHATEST
if(c.a<alphaTest)discard;
#endif
#include <logdepthbuf_fragment>
float ro=roughness,me=metalness;
#ifdef PRM
ro=vQ.x;me=vQ.y;
#endif
#ifdef KTEX
vec2 k2=texture2D(tK,vU).gb;ro*=k2.x;me*=k2.y;
#endif
ro=clamp(ro,.045,1.);vec3 V=normalize(-vP),N=normalize(vN);if(!gl_FrontFacing)N=-N;
#ifdef FLAT_SHADED
N=normalize(cross(dFdx(vP),dFdy(vP)));
#endif
#ifdef CABIN
float ck=uCab,fk=.18; /* seen at a flat angle, cabin parts mirror the cabin and not the sky */
#else
float ck=1.,fk=1.;
#endif
float sv=sunVis(vP,N),nl=max(dot(N,uLDir),0.),nw=dot(N,V),nv=max(nw,.02),fr=pow(max(1.-nv,0.),5.)*smoothstep(-.12,.06,nw)*fk;/* smoothed normals can point away from the eye at an edge: no mirror there */vec3 al=c.rgb*(1.-me),f0=mix(vec3(.04),c.rgb,me),H=normalize(uLDir+V),S=uLCol*sv*nl,E=skyE(N)*ck;float nh=max(dot(N,H),0.),fh=pow(max(1.-dot(V,H),0.),5.);
vec3 o=al/PI_*(S+E+floodE(vP,N)*ck+uFlash*vec3(.8,.86,1.)*(.5+.5*dot(N,uFlashDir))*1.2);
#ifdef TRANSLUCENT
o+=al/PI_*uLCol*sv*max(-dot(N,uLDir),0.)*TRANSLUCENT;
#endif
vec3 R=reflect(-V,N);
#ifdef USE_CLEARCOAT
{float a=max(clearcoatRoughness*clearcoatRoughness,.004),F=(.04+.96*fr)*clearcoat;o=o*(1.-F)+(envL(R,clearcoatRoughness)*ck*F+S*min(dGGX(a,nh)*vGGX(a,nv,max(nl,.02)),60.)*(.04+.96*fh)*clearcoat);if(me>.3)o+=envL(R,ro)*ck*f0;}
#else
{float a=max(ro*ro,.003);o+=envL(normalize(mix(R,N,ro*ro*.5)),ro)*ck*(f0+(max(vec3(1.-ro),f0)-f0)*fr)+S*min(dGGX(a,nh)*vGGX(a,nv,max(nl,.02)),40.)*(f0+(1.-f0)*fh);}
#endif
if(uSpP.w>.5){vec3 sL,sE=spotE(vP,sL);o+=sE*max(dot(N,sL),0.)*al/PI_;}
#ifdef CABIN
if(uLmp.w>0.){vec3 sL=uLmp.xyz-vP;float d2=dot(sL,sL);o+=al/PI_*vec3(1.,.70,.42)*uLmp.w/(d2+.03)*max(dot(N,sL)*inversesqrt(d2),0.);}
#endif
#ifdef USE_EMISSIVEMAP
o+=emissive*texture2D(emissiveMap,vU).rgb;
#else
o+=emissive;
#endif
#ifndef NOAIR
o=o*vAT+vAS;
#endif
gl_FragColor=vec4(min(o,vec3(6./uExp)),c.a);}`;
export function hook(s) { Object.assign(s.uniforms, U); if (LITE && /define STANDARD/.test(s.fragmentShader)) { s.vertexShader = STD_V; s.fragmentShader = STD_F.replace('__LIB__', () => GOUT + COMMON + LIGHT(1)); return s; } s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>').replace('__SKYLIB__', lib()); s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', lib()).replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(6./uExp));\n#include <opaque_fragment>'); /* a glint on an edge thinner than a pixel must not break up into beads */ if (!/uniform[^;]*uExp/.test(s.fragmentShader)) s.fragmentShader = 'uniform float uExp;\n' + s.fragmentShader; return s; }
THREE.Material.prototype.onBeforeCompile = function (s) { if (!this.isShaderMaterial) hook(s); };
THREE.Material.prototype.customProgramCacheKey = function () { return (this.userData.key || '') + this.onBeforeCompile.toString().slice(0, 400) + GLX.taps + GLX.rev; };
export const NOISE = `
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+1.),f.x),f.y);}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;
export { one, cube1 };
