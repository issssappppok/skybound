// Terrain: quadtree tiles with a relief texture each, a physically lit layered material, and three top-down maps
// (height, colour, sun-shadow height, sky openness) that give long mountain shadows, valley shade and ground reflections.
import * as THREE from 'three'; import { tileIndex, clamp, FS } from './terrain.js'; import { U, GLX, COMMON, LIGHT, GOUT, PERIOD } from './glsl.js'; import { GroundMats, LSZ } from './mats.js'; import { VS } from './post.js'; import { LITE } from './mode.js';
const { hypot, floor, min, max, abs, log2, round, ceil } = Math, u = value => ({ value });
// the same integer hash and field layout as terrain.js
export const FIELD = `
uint hu(int x,int y,int s){uint h=uint(x)*374761393u+uint(y)*668265263u+uint(s)*2147483647u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}float hf(int x,int y,int s){return float(hu(x,y,s)>>8)/16777216.;}
void field(vec2 p,out float e,out float k,out float id,out bool wide){ivec2 c=ivec2(floor(p/${FS}.));vec2 q=p-vec2(c)*${FS}.;vec2 a=vec2(0.),b=vec2(${FS}.);int n=1;ivec4 s=ivec4(0);int Q=c.x*73+c.y*1031;for(int i=0;i<6;i++){vec2 w=b-a;if(max(w.x,w.y)<190.)break;float r=hf(Q+n,i,41);if(i>2&&r<.3)break;float t=.34+.32*hf(Q+n,i,42);if(w.x>w.y){float m=a.x+w.x*t;if(q.x<m){b.x=m;s.y=n;n=2*n;}else{a.x=m;s.x=n;n=2*n+1;}}else{float m=a.y+w.y*t;if(q.y<m){b.y=m;s.w=n;n=2*n;}else{a.y=m;s.z=n;n=2*n+1;}}}
e=q.x-a.x;int S=s.x;if(b.x-q.x<e){e=b.x-q.x;S=s.y;}if(q.y-a.y<e){e=q.y-a.y;S=s.z;}if(b.y-q.y<e){e=b.y-q.y;S=s.w;}k=S>0?hf(Q+S,7,43):-1.;id=hf(Q+n,9,44);wide=b.x-a.x>b.y-a.y;}`;
const VERT = `
attribute vec4 nor;attribute vec2 aMor;attribute vec4 aA;attribute vec4 aB;attribute vec3 aRd;attribute vec2 aF;attribute float aL;
uniform vec3 uCam;uniform float uLodF,uN,uTR;varying vec4 vA,vB;varying vec3 vR,vW,vP,vN;varying vec2 vF;varying vec3 vT;varying float vCell;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){float cell=4.*exp2(nor.w);vec3 rel=(modelMatrix*vec4(position,1.)).xyz;vec3 q=position;
#ifndef CLIP
float R=uLodF*cell*uN*2.;float dd=length(rel);q.y=mix(position.y,aMor.x,smoothstep(.70*R,.97*R,dd));q.y+=aA.y*9.*smoothstep(uTR*.75,uTR*1.1,dd)*step(.4,q.y);
#endif
vN=normalize(nor.xyz);vA=aA;vB=aB;vR=aRd;vF=aF;vCell=cell;vT=vec3(position.xz/(cell*uN),aL);vP=vec3(rel.x,rel.y-position.y+q.y,rel.z);vW=vec3(rel.x+uCam.x,q.y,rel.z+uCam.z);vec4 mvPosition=viewMatrix*vec4(vP,1.);gl_Position=projectionMatrix*mvPosition;
#include <logdepthbuf_vertex>
}`;
export const SAMP = `uniform highp sampler2DArray tMA,tMN;uniform highp sampler2DArray tTN;uniform sampler2D tDetail;uniform float uWet,uSnow;varying vec4 vA,vB;varying vec3 vR,vW,vP,vN;varying vec2 vF;varying vec3 vT;varying float vCell;
struct Mt{vec3 a;float h;vec3 n;float r,o;};
// up to five materials are chosen first, then sampled in one loop
float sL[5],sW[5];vec3 sT[5];
void push(float l,float w,vec3 t){if(w<.015)return;w=min(w,1.);int j=0;float mn=9.;for(int i=0;i<5;i++){sW[i]*=1.-w;if(sW[i]<mn){mn=sW[i];j=i;}}if(w>mn){sL[j]=l;sW[j]=w;sT[j]=t;}}
void fetch(float l,vec2 p,vec2 dx,vec2 dy,float D,out vec4 a,out vec4 n){float k=1./LS[int(l)];vec2 q=p*k;dx*=k;dy*=k;
#ifdef NOTILE
float v=textureLod(tDetail,q*.021+l*.17,0.).g*7.;float i=floor(v),s=smoothstep(.32,.68,v-i);vec2 o=sin(vec2(3.,7.)*(i+l+(s>.5?1.:0.)));a=textureGrad(tMA,vec3(q+o,l),dx,dy);n=textureGrad(tMN,vec3(q+o,l),dx,dy);if(s>.02&&s<.98){o=sin(vec2(3.,7.)*(i+l+(s>.5?0.:1.)));s=s>.5?1.-s:s;a=mix(a,textureGrad(tMA,vec3(q+o,l),dx,dy),s);n=mix(n,textureGrad(tMN,vec3(q+o,l),dx,dy),s);}
#else
a=textureGrad(tMA,vec3(q,l),dx,dy);n=textureGrad(tMN,vec3(q,l),dx,dy);
#endif
if(l<1.5&&D<60.){float w=smoothstep(60.,16.,D)*.85;vec2 q2=q.yx*2.7+textureLod(tDetail,q*.043,5.).rg*4.;vec4 a2=textureGrad(tMA,vec3(q2,l),dx.yx*2.7,dy.yx*2.7),n2=textureGrad(tMN,vec3(q2,l),dx.yx*2.7,dy.yx*2.7);a=mix(a,a2,w);n=mix(n,vec4(n2.yx*.62+.19,n2.zw),w);}
a.rgb*=a.rgb;n.xy=n.xy*2.-1.;bool rk=l==6.||l==7.;float d0=rk?110.:55.;if(D>d0&&l!=13.){float w=smoothstep(d0,d0*7.,D),z=rk?(l==6.?.137:.21):.071,m=l==2.||l==3.||l==4.?1.:l;float e=LS[int(l)]/LS[int(m)]*z;vec4 f=textureGrad(tMA,vec3(q*e+.31,m),dx*e,dy*e);a.rgb*=mix(1.,rk?.42+1.12*f.a:.62+.76*f.a,w);if(rk){vec4 g=textureGrad(tMN,vec3(q*e+.31,m),dx*e,dy*e);n.xy=mix(n.xy,(g.xy*2.-1.)*1.15,w*.7);n.a=mix(n.a,g.a,w*.5);}}}`;
export const GROUND = `
void ground(float D,out Mt m,out vec3 N,out float grassy,out float wetk){vec3 P=vW;vec2 p=P.xz;vec3 gX=dFdx(vP),gY=dFdy(vP);for(int i=0;i<5;i++){sL[i]=0.;sW[i]=0.;sT[i]=vec3(1.);}
vec4 T=texture(tTN,vec3((vT.xy*float(TNM-1)+.5)/float(TNM),vT.z));vec2 ne=T.xy*2.-1.004;vec3 nt=vec3(ne.x*abs(ne.x),0.,ne.y*abs(ne.y));nt.y=sqrt(max(1.-nt.x*nt.x-nt.z*nt.z,.01));vec2 tu=vT.xy*float(TNM);float fw=max(length(dFdx(tu)),length(dFdy(tu)));N=normalize(mix(nt,vN,smoothstep(1.2,3.5,fw)*.75));
float cur=(T.b-.502)*2.,desert=vA.z,slope=1.-N.y;vec4 d1=texture2D(tDetail,p/240.),d2=texture2D(tDetail,p/1920.),d0=texture2D(tDetail,p/30.);
// on steep mountain sides the same patterns lie on the wall: seen straight from above they would be drawn out into hair
if(slope>.14&&desert<.3){float w=smoothstep(.14,.32,slope)*smoothstep(.3,.15,desert),x=smoothstep(.3,.7,N.x*N.x/max(N.x*N.x+N.z*N.z,1e-5));vec4 e0=vec4(0.),e1=vec4(0.);if(x>.01){e0+=x*textureGrad(tDetail,P.zy/30.,gX.zy/30.,gY.zy/30.);e1+=x*textureGrad(tDetail,P.zy/240.+.37,gX.zy/240.,gY.zy/240.);}if(x<.99){e0+=(1.-x)*textureGrad(tDetail,P.xy/30.+.61,gX.xy/30.,gY.xy/30.);e1+=(1.-x)*textureGrad(tDetail,P.xy/240.+.13,gX.xy/240.,gY.xy/240.);}d0=mix(d0,e0,w);d1=mix(d1,e1,w);}
float n1=d1.g-.5,n0=d0.g-.5,n2=d2.g-.5;float farm=vA.x,forest=T.a,urban=vA.w,snow=vB.x,moist=vB.y,temp=vB.w*36.43-12.;
float hi=smoothstep(3.,-1.,temp);vec2 fp=vF,rp=fp,rx=gX.xz,ry=gY.xz,rz=vec2(dFdx(vR.z),dFdy(vR.z))/90.;bool wd=true;vec3 paint=vec3(0.);float pk=0.;vec3 ov=vec3(1.);
// open ground: short grass and meadow, greener in hollows and damp places, straw on dry crests
float dry=clamp(.50-.75*(moist-.5)+n2*.7+n1*.45-cur*1.1+hi*.12,0.,1.);float md=smoothstep(.25,.75,.5+n1*1.1+n2*.8+n0*.35);vec3 gt=mix(mix(vec3(.90,1.0,.88),vec3(1.30,1.14,1.05),smoothstep(.15,.6,dry)),vec3(1.72,1.40,1.22),smoothstep(.55,1.05,dry))*(.86+.3*d2.r);gt=mix(gt,gt*vec3(.95,.86,.92),hi*.6);push(0.,1.,gt);push(1.,md,gt*vec3(.86,.84,.80));grassy=1.;
// farmland
float F=smoothstep(.30,.52,farm+n1*.22)*(1.-smoothstep(.3,.6,desert));if(F>.01){float e,k,id;field(fp,e,k,id,wd);float fz=max(D*.0011,.35);mat2 R=mat2(.9563,-.2924,.2924,.9563);rx=R*gX.xz;ry=R*gY.xz;vec2 fX=rx,fY=ry;if(!wd){rp=fp.yx;rx=rx.yx;ry=ry.yx;}float ty=id*7.;vec3 tn;float L;
if(ty<1.5){L=3.;tn=mix(vec3(.98,.93,.80),vec3(1.12,.93,.62),fract(id*91.));}else if(ty<3.){L=2.;tn=mix(vec3(.95,1.,.9),vec3(1.35,1.12,.95),fract(id*57.));}else if(ty<4.){L=4.;tn=mix(vec3(.9),vec3(1.25,1.15,1.05),fract(id*37.));}else if(ty<5.6){L=0.;tn=mix(vec3(.92,1.,.85),vec3(1.45,1.22,1.05),fract(id*23.));}else{L=1.;tn=mix(vec3(1.,1.,.9),vec3(1.3,1.1,.85),fract(id*71.));}
float tr=abs(fract(rp.y/24.+id)-.5)*24.;float trm=(1.-smoothstep(.35,.6+D*.0006,abs(tr-1.1)))*(1.-smoothstep(700.,3000.,D)),mow=step(.5,fract(rp.y/18.));if(L<1.5)tn*=1.+(mow-.5)*.2*(1.-smoothstep(1500.,6000.,D))*step(.4,fract(id*13.));else tn*=1.-trm*(L==4.?.15:.38);
float stain=textureGrad(tDetail,fp/540.+id,fX/540.,fY/540.).g-.5;tn*=1.+stain*.7+n0*.2;tn=mix(tn,tn*vec3(.7,.86,.62),clamp(cur*2.2,0.,.6));if(D>150.)tn*=mix(1.,.8+.4*textureGrad(tDetail,rp/vec2(210.,26.),rx/vec2(210.,26.),ry/vec2(210.,26.)).r,smoothstep(150.,500.,D));
float w=smoothstep(2.2,2.8+fz,e);push(L,F*w,tn);grassy=mix(1.,L==0.?.9:L==1.?1.:0.,F*w);
// field edges: hedge, dirt track, lane or a plain grass margin
float hedge=step(k,.40)*step(0.,k),track=step(.40,k)*step(k,.62),lane=step(k,-.5);if(hedge>0.)push(1.,F*smoothstep(3.6+n0*3.,1.2,e),vec3(.26,.38,.32)*(.7+.9*d0.r));if(track+lane>0.){float hw=lane>0.?2.1:1.5;push(9.,F*(1.-smoothstep(hw,hw+.5+fz*.5,e))*(1.-smoothstep(.5,.2,e)*(1.-lane)*.7),mix(vec3(1.45,1.22,.94),vec3(1.5,1.45,1.35),lane));}}
// desert floor
if(desert>.02){float k=smoothstep(.25,.75,desert+n1*.35);vec3 st=mix(vec3(.80,.60,.44),vec3(1.05,.92,.78),clamp(.5+n2*1.4+n1*.6,0.,1.))*(.85+.3*d1.r);float sc=smoothstep(.62,.8,d1.r*.6+d0.r*.5)*(1.-smoothstep(.08,.2,slope));st=mix(st,vec3(.29,.35,.27),sc*.55);push(8.,k,st);push(9.,k*smoothstep(.42,.75,.5+n1*.9+n0*.5+slope*2.2),st*vec3(1.25,1.0,.80));grassy*=1.-smoothstep(.2,.6,desert);}
// woodland floor close by, closed canopy seen from afar
float fo=smoothstep(.22,.5,forest+n1*.45+n0*.12);if(fo>.01){float cn=smoothstep(TRD*.55,TRD*1.02,D);push(5.,fo*(1.-cn*.999),vec3(.85));vec3 ct=mix(vec3(1.15,1.05,.9),vec3(.62,.78,.86),smoothstep(9.,2.,temp+n1*5.))*(.72+.56*d1.g)*(1.+n2*.35);ct*=mix(vec3(1.),vec3(1.7,1.4,1.05),smoothstep(.62,.8,d1.r*.55+d2.r*.5)*.35);push(13.,fo*cn,ct);grassy*=1.-fo;}
// scree and rock; layered cliffs in the desert
float rs=slope+n1*.10+n0*.05-max(cur,0.)*.10+max(-cur,0.)*.12;float dk=smoothstep(.3,.7,desert);float sw=smoothstep(.13,.24,rs)*(.35+.65*smoothstep(5.,-1.,temp))*(1.-dk);push(9.,sw,vec3(.74,.75,.77));float ra=max(.06,fwidth(rs)*.8);float rk=smoothstep(.26-ra,.26+ra,rs+hi*.045)*(1.-dk);push(6.,rk,mix(vec3(.90,.89,.88),vec3(1.12,1.05,.96),clamp(.5+n2*1.5,0.,1.))*(.78+.44*d1.r));push(1.,rk*smoothstep(.10,.34,n0*.7+n1*.6-cur*.8+moist*.25-.12-(slope-.3)*.9)*smoothstep(-2.,3.,temp),vec3(.62,.72,.62));grassy*=(1.-sw)*(1.-rk);
push(9.,smoothstep(.09,.17,rs)*dk,vec3(1.02,.70,.48));push(7.,smoothstep(.15,.24,rs)*dk,vec3(.86+.3*d1.r));
// shore
float sh=P.y+n1*2.6+n0*.6;float bk=(1.-smoothstep(1.7,3.6,sh))*(1.-smoothstep(.12,.25,slope))*(1.-urban);if(bk>.01){vec3 bt=mix(vec3(.80,.80,.78),vec3(1.02,.98,.90),smoothstep(5.,14.,temp));push(8.,bk,bt);push(9.,bk*smoothstep(.45,.7,d1.r*.7+d0.r*.4)*.8,bt*.9);grassy*=1.-bk;}wetk=1.-smoothstep(.12,.75+n0*.4,P.y);
// streets
#ifdef CITY
city(p,P.y,urban,D,grassy,wetk,n0,n1,d0,paint,pk);
#endif
// country road
float rdw=1.-smoothstep(-.35,.25+D*.0011,vR.y+n0*.25),sho=1.-smoothstep(.8,2.4+D*.0012,vR.y+n0*1.2);if(abs(vR.x)<vCell*2.+30.&&sho>0.){push(9.,sho*.85*(1.-rdw),vec3(.82,.76,.68));if(rdw>0.){float x=vR.x,hw=abs(vR.x)-vR.y,lnp=abs(abs(x)-hw*.5);float wt=exp(-pow(abs(lnp-.85)/.42,2.)),pt=step(.80,textureGrad(tDetail,vec2(vR.z/90.,.3),vec2(rz.x,0.),vec2(rz.y,0.)).r+.25*step(0.,x))*step(lnp,hw*.42);push(11.,rdw,vec3(1.05+.55*d1.r-.22*wt)*(1.-.28*pt));float aa=.04+D*.0007,cl=(1.-smoothstep(.06,.06+aa,abs(x)))*step(fract(vR.z/12.),.5),eg=1.-smoothstep(.055,.055+aa,abs(vR.y+.42));paint=vec3(.62,.60,.55);pk=rdw*max(cl,eg)*(.55+.45*smoothstep(.3,.6,d0.r))*(1.-smoothstep(500.,1600.,D));}grassy*=1.-sho;}
// snow
float sv=snow+(n1*.5+n0*.3+(d0.a-.5)*.12+cur*.75)*smoothstep(.02,.3,snow),sa=max(.12,fwidth(sv)*.9);float sn=smoothstep(.49-sa,.49+sa,sv)*(1.-smoothstep(.26,.50,slope-n0*.12+n1*.1));sn=max(sn,uSnow*smoothstep(0.,.45,uSnow-.28+n1*.8+n0*.4)*(1.-smoothstep(.28,.5,slope)));sn*=(1.-.75*rdw)*smoothstep(-.1,.3,P.y);push(10.,sn,vec3(.97,.985,1.)*(.93+.12*d1.r));grassy*=1.-sn;
// sample the chosen materials
vec4 ca[5];vec3 cn[5];vec2 cr[5];float mx=-9.;vec2 w2=pow(abs(N.xz),vec2(4.));w2.x/=w2.x+w2.y+1e-12;w2.y=1.-w2.x;
for(int i=0;i<5;i++){ca[i]=vec4(0.);cn[i]=vec3(0.);cr[i]=vec2(.9,1.);if(sW[i]<.03)continue;float l=sL[i];bool cl=l==6.||l==7.,rw=l==2.||l==3.||l==4.;float ws=0.;vec4 a=vec4(0.),n4=vec4(0.);vec3 nw=vec3(0.);for(int k=0;k<2;k++){float wk=cl?(k==0?w2.x:w2.y):(k==0?1.:0.);if(wk<.06)continue;vec2 q,x,y;if(cl){if(k==0){q=P.zy;x=gX.zy;y=gY.zy;}else{q=P.xy;x=gX.xy;y=gY.xy;}}else if(rw){q=rp;x=rx;y=ry;}else{q=p;x=gX.xz;y=gY.xz;}vec4 a1,n1b;fetch(l,q,x,y,D,a1,n1b);vec3 nv;if(cl)nv=k==0?vec3(0.,n1b.y,n1b.x):vec3(n1b.x,n1b.y,0.);else if(rw){vec2 t=wd?n1b.xy:n1b.yx;nv=vec3(t.x*.9563-t.y*.2924,0.,t.y*.9563+t.x*.2924);}else nv=vec3(n1b.x,0.,n1b.y);a+=a1*wk;n4+=n1b*wk;nw+=nv*wk;ws+=wk;}a/=ws;n4/=ws;nw/=ws;ca[i]=vec4(a.rgb*sT[i],a.a);cn[i]=l==10.?nw*.65:l==13.?nw*1.25:nw;cr[i]=n4.ba;mx=max(mx,sW[i]+(a.a-.5)*.45);}
m.a=vec3(0.);m.h=0.;m.n=vec3(0.);m.r=0.;m.o=0.;float W=0.;for(int i=0;i<5;i++){if(sW[i]<.03)continue;float b=max(sW[i]+(ca[i].a-.5)*.45-mx+.2,0.);if(b<=0.)continue;W+=b;m.a+=ca[i].rgb*b;m.h+=ca[i].a*b;m.n+=cn[i]*b;m.r+=cr[i].x*b;m.o+=cr[i].y*b;}W=max(W,1e-4);m.a/=W;m.h/=W;m.n/=W;m.r/=W;m.o/=W;m.a=mix(m.a,paint,pk);
if(P.y<0.)m.a=mix(m.a,vec3(.11,.115,.075)*(.6+.8*m.h),smoothstep(0.,-1.5,P.y));
N=normalize(N+m.n*(1.-.55*smoothstep(400.,6000.,D)));m.o*=clamp(1.-max(cur,0.)*1.5,.55,1.);}`;
const FRAG = `
#include <common>
#include <logdepthbuf_pars_fragment>
__LIB__
void main(){
#include <logdepthbuf_fragment>
vec3 V=-vP;float D=length(V);V/=D;D*=uZm;Mt m;vec3 N;float gr,wt;vec3 em=vec3(0.);ground(D,m,N,gr,wt);float wet=max(uWet*.85,wt);float pd=uWet*smoothstep(.72,.95,vN.y)*smoothstep(.55,.35,m.h);m.a*=1.-wet*.42;m.r=mix(m.r,.28,wet*.6);if(pd>.02){m.r=mix(m.r,.05,pd*.8);N=normalize(mix(N,vec3(0.,1.,0.),pd*.7));}
vec4 ta=terrAO(vP);vec3 gn=normalize(vN);if(dot(N,V)<.0)N=normalize(N+V*(.02-dot(N,V)));
#ifdef CITY
em=cityE*m.a;
#endif
vec4 c=litAll(vP,m.a,N,gn,V,clamp(m.r,.04,1.),.035,m.o,gr*m.a*.25,ta);c.rgb+=em;gl_FragColor=vec4(aerial(c.rgb,vP),1.);pc_g=vec4(.8*c.a,octE(N),1.);}`;
export const CLIPF = `
#include <common>
#include <logdepthbuf_pars_fragment>
__LIB__
void main(){Mt m;vec3 N;float gr,wt;ground(uClipD,m,N,gr,wt);float h=vW.y;gl_FragColor=vec4(h,h,0.,1.);pc_g=vec4(sqrt(clamp(m.a*mix(.72,1.,m.o),0.,1.)),h<0.?0.:.6+.4*gr);}`;
// sun shadow height: how high above each point the terrain blocks the light, by repeated doubling along the sun direction
const SHF = `varying vec2 vUv;uniform sampler2D tH;uniform highp sampler2DArray tPr;uniform vec2 uStep;uniform float uDrop,uFirst,uCo;uniform vec4 uTo;void main(){vec4 a=texture2D(tH,vUv);if(uFirst>.5){gl_FragColor=vec4(a.r,max(a.r,0.),0.,1.);return;}vec2 q=vUv+uStep;float s=a.g;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)s=max(s,texture2D(tH,q).g-uDrop);else if(uCo>.5){vec2 c=q*uTo.zw+uTo.xy;if(c.x>0.&&c.y>0.&&c.x<1.&&c.y<1.)s=max(s,textureLod(tPr,vec3(c,uCo),0.).g-uDrop);}gl_FragColor=vec4(a.r,s,0.,1.);}`;
// sky openness and mean open direction from the horizon in 10 directions
const AOF = `varying vec2 vUv;uniform sampler2D tH;uniform highp sampler2DArray tPr;uniform float uTx,uCo,uPx;uniform vec4 uTo;float H(vec2 q){if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)return max(texture2D(tH,q).r,0.);if(uCo>.5){vec2 c=q*uTo.zw+uTo.xy;return max(textureLod(tPr,vec3(clamp(c,0.,1.),uCo),0.).r,0.);}return 0.;}void main(){float h=max(texture2D(tH,vUv).r,0.);vec3 b=vec3(0.);float A=0.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int i=0;i<10;i++){float a=(float(i)+j)*.62832;vec2 d=vec2(cos(a),sin(a));float m=0.;float r=1.6;for(int k=0;k<8;k++){float t=(H(vUv+d*r*uPx)-h)/(r*uTx);m=max(m,t);r*=1.62;}float s=m/sqrt(1.+m*m);A+=1.-s*s;float el=.5*(1.5708+atan(m));b+=vec3(d.x*cos(el),sin(el),d.y*cos(el))*(1.-s);}A/=10.;b=normalize(b+vec3(0.,1e-3,0.));gl_FragColor=vec4(b*(1.-A)*.5+.5,A);}`;
const CPY = `varying vec2 vUv;uniform sampler2D tH;void main(){gl_FragColor=texture2D(tH,vUv);}`;
export class Terrain {
  constructor(g, pool, extra = {}) {
    this.g = g; this.pool = pool; this.maxL = min(g.q.layers || 1400, g.r.getContext().getParameter(g.r.getContext().MAX_ARRAY_TEXTURE_LAYERS)); this.tiles = new Map(); this.root = 131072; this.grp = new THREE.Group(); this.grp.matrixAutoUpdate = false; g.scene.add(this.grp); this.pending = 0; this.mats = new GroundMats(g); this.uN = u(64); this.uTR = u(4000); this.uE = { tMA: u(null), tMN: u(null), tTN: u(null), uN: this.uN, uTR: this.uTR, uClipD: u(100), ...extra.uniforms }; this.city = extra.city || '';
    this.setQ(g.q); this.clipInit();
  }
  mk(clip) { const q = this.q, lib = GOUT + COMMON + LIGHT() + LSZ + FIELD + (clip ? 'uniform float uClipD;' : '') + SAMP + this.city + GROUND; return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: (clip ? CLIPF : FRAG).replace('__LIB__', lib), side: clip ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...U, ...this.uE }, defines: { TNM: this.N * this.R + 1, TRD: (q.treeR).toFixed(1), ...(clip ? { CLIP: 1 } : q.mat >= 512 ? { NOTILE: 1 } : {}), ...(this.city ? { CITY: 1 } : {}) } }); }
  setQ(q) {
    this.q = q; this.mats.bake(q.mat); this.uE.tMA.value = this.mats.A.texture; this.uE.tMN.value = this.mats.N.texture; this.uTR.value = q.treeR; this.minS = q.minS || 512; const N = q.tile, R = q.relief || 2; if (N !== this.N || R !== this.R) { this.retire(); const on = this.mat ? [...this.tiles.values()].filter(t => t.mesh?.visible) : []; if (on.length) { const o = this.old = { tiles: on, mat: this.mat, tn: this.tn, t: performance.now(), n: this.tick || 0, grp: new THREE.Group() }, un = o.mat.uniforms; un.tTN = u(this.tn); un.uN = u(this.N); o.grp.matrixAutoUpdate = false; this.g.scene.add(o.grp); for (const t of on) { this.tiles.delete(t.k); o.grp.add(t.mesh); } this.mat = this.tn = null; } /* the ground in view stays until the new one is complete */ this.N = N; this.R = R; this.uN.value = N; this.ix = new THREE.BufferAttribute(tileIndex(N), 1); for (const t of this.tiles.values()) this.drop(t); this.tiles.clear(); this.tn?.dispose(); const M = this.M = N * R + 1; const t = this.tn = new THREE.DataArrayTexture(null, M, M, this.maxL); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.source.dataReady = false; t.needsUpdate = true; this.uE.tTN.value = t; this.g.r.initTexture(t); this.free = Array.from({ length: this.maxL }, (_, i) => this.maxL - 1 - i); this.gen = (this.gen || 0) + 1; }
    this.mat?.dispose(); this.cmat?.dispose(); this.mat = this.mk(false); this.cmat = this.mk(true); for (const m of this.grp.children) m.material = this.mat;
  }
  samples() { return [this.mat, this.cmat].map(m => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)); return new THREE.InstancedMesh(b, m, 1); }); }
  retire() { const o = this.old; if (!o) return; this.old = null; this.g.scene.remove(o.grp); for (const t of o.tiles) { t.mesh.geometry.dispose(); t.mesh.dispose(); } o.mat.dispose(); o.tn.dispose(); }
  drop(t) { if (t.mesh) { this.grp.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.dispose(); this.free.push(t.L); t.mesh = null; } }
  get(x, z, s) { const k = s + ':' + x + ':' + z; let t = this.tiles.get(k); if (!t) { t = { k, x, z, s, mesh: null, req: false, use: 0, lo: 0, hi: 600 }; this.tiles.set(k, t); } if (t.use !== this.tick) { t.use = this.tick; this.nv++; } return t; }
  request(t, pr) { if (!t.req) this.q0.push([pr, t]); }
  upload(L, d) { const r = this.g.r, gl = r.getContext(), p = r.properties.get(this.tn); const S = r.state; S.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); S.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); S.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const k of ['ROW_LENGTH', 'IMAGE_HEIGHT', 'SKIP_PIXELS', 'SKIP_ROWS', 'SKIP_IMAGES']) S.pixelStorei(gl['UNPACK_' + k], 0); r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, p.__webglTexture); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, L, this.M, this.M, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); }
  build(t) {
    t.req = true; this.pending++; const { N, R, gen } = this; this.pool.run({ k: 'tile', x: t.x, z: t.z, size: t.s, N, R }, r => {
      this.pending--; this.feed(); if (gen !== this.gen || !this.tiles.has(t.k)) return; if (!this.free.length) this.evict(); if (!this.free.length) { t.req = false; return; } const L = t.L = this.free.pop(); this.upload(L, r.tex); const g = new THREE.BufferGeometry(), A = (n, a, s, k) => { const q = new THREE.BufferAttribute(a, s, k); q.onUpload(function () { this.array = null; }); g.setAttribute(n, q); }; /* the copy in main memory goes once it is on the card */ A('position', r.pos, 3); A('nor', r.nor, 4, false); A('aMor', r.mor, 2); A('aA', r.A, 4, true); A('aB', r.B, 4, true); A('aRd', r.rd, 3); A('aF', r.fu, 2); g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array([L]), 1)); if (r.ix) { const q = new THREE.BufferAttribute(r.ix, 1); q.onUpload(function () { this.array = null; }); g.setIndex(q); } else g.setIndex(this.ix); const c = (r.lo + r.hi) / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.s / 2, c, t.s / 2), hypot(t.s * 0.7072, (r.hi - r.lo) / 2 + 30)); t.lo = r.lo; t.hi = r.hi;
      const m = t.mesh = new THREE.InstancedMesh(g, this.mat, 1); m.instanceMatrix.array.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); m.boundingSphere = g.boundingSphere; m.visible = false; m.matrixAutoUpdate = false; m.userData.t = t; this.grp.add(m); this.fresh = true;
    });
  }
  feed() { const Q = this.q0, n = this.pool.w.length * 3; while (this.pending < n && Q?.length) { const t = Q.shift()[1]; if (!t.req && this.tiles.get(t.k) === t) this.build(t); } } // also when a tile arrives, so that slow drawing does not hold up the loading
  evict() { const o = [...this.tiles.values()].filter(t => t.mesh && this.tick - t.use > 60).sort((a, b) => a.use - b.use); for (const t of o.slice(0, 40)) { this.drop(t); this.tiles.delete(t.k); } }
  dist(t, c) { const dx = max(t.x - c[0], 0, c[0] - t.x - t.s), dz = max(t.z - c[2], 0, c[2] - t.z - t.s), dy = max(0, c[1] - t.hi, t.lo - c[1]); return hypot(dx, dy, dz); }
  view() { const cam = this.g.cam, f = this.fr = this.fr || { n: [], v: new THREE.Vector3() }, ty = Math.tan(min(cam.fov * 1.12 + 3, 150) * Math.PI / 360), tx = ty * cam.aspect, e = [[1, 0, tx], [-1, 0, tx], [0, 1, ty], [0, -1, ty]]; f.n = e.map(([a, b, k]) => new THREE.Vector3(-a, -b, -k).normalize().applyQuaternion(cam.quaternion)); }
  seen(t, c) { const h = t.s / 2, r = hypot(h * 1.4143, (t.hi - t.lo) / 2 + 40), x = t.x + h - c[0], y = (t.lo + t.hi) / 2 - c[1], z = t.z + h - c[2]; if (x * x + z * z < r * r * 1.3) return true; for (const n of this.fr.n) if (n.x * x + n.y * y + n.z * z < -r) return false; return true; }
  visit(t, c) { const d = this.dist(t, c), S = this.seen(t, c), L = this.g.q.lod * this.lk * (S ? min(this.g.zoom || 1, 2.6) : 1); if (!S && t.mesh && (this.lazy || (this.pending > 2 && !(this.get(t.x, t.z, t.s / 2).mesh)))) { this.show.push(t); return; } if (t.s > this.minS && d < L * t.s) { const h = t.s / 2, k = [this.get(t.x, t.z, h), this.get(t.x + h, t.z, h), this.get(t.x, t.z + h, h), this.get(t.x + h, t.z + h, h)]; let ok = true; for (const q of k) if (!q.mesh) { ok = false; this.request(q, this.dist(q, c) / q.s + (S ? 0 : 50)); } if (ok || !t.mesh) { if (!ok && S) this.missing++; for (const q of k) if (q.mesh || !ok) this.visit(q, c); return; } if (S) this.missing++; } if (t.mesh) this.show.push(t); else { this.missing++; this.request(t, d / t.s + (S ? 0 : 50)); } }
  update(c) {
    this.tick = (this.tick || 0) + 1; this.q0 = []; this.show = []; this.missing = 0; this.lk ??= 1; { const k = (this.nv || 0) / this.maxL; if (k > 0.9) this.lk = max(0.35, this.lk * 0.985); else if (this.lk < 1 && k < 0.75) this.lk = min(1, this.lk * 1.004); } this.nv = 0; U.uLodF.value = this.g.q.lod * this.lk * min(this.g.zoom || 1, 2.6); /* never ask for more tiles than there is room for */ this.view(); const R = this.root, X = floor(c[0] / R), Z = floor(c[2] / R); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) this.visit(this.get((X + i) * R, (Z + j) * R, R), c); for (const m of this.grp.children) m.visible = false; for (const t of this.show) { t.mesh.visible = true; this.place(t, c); }
    const o = this.old; if (o) { if (this.missing === 0 || (performance.now() - o.t > 3e4 && this.tick - o.n > 900) || hypot(c[0] - this.cam[0], c[2] - this.cam[2]) > 3000) this.retire(); else { for (const t of this.show) t.mesh.visible = false; for (const t of o.tiles) this.place(t, c); } }
    this.q0.sort((a, b) => a[0] - b[0]); this.feed(); if (this.tick % 90 === 0 && this.free.length < 90) this.evict(); this.cam = c;
  }
  place(t, c) { const e = t.mesh.matrixWorld.elements, f = t.mesh.matrix.elements; e[12] = f[12] = t.x - c[0]; e[13] = f[13] = -c[1]; e[14] = f[14] = t.z - c[2]; }
  get ready() { return this.missing === 0 && (this.lazy ? this.pending === 0 : true); }
  // ---- top-down maps
  clipInit() {
    const g = this.g, S = this.S = g.q.clip || 1024, F = LITE ? THREE.HalfFloatType : THREE.FloatType, L = THREE.LinearFilter, C = THREE.ClampToEdgeWrapping; this.half = [2000, 14000, 98304]; this.lv = this.half.map(h => ({ h, c: [1e9, 1e9], ok: false, L: new THREE.Vector3() })); const lf = g.fl || LITE ? L : THREE.NearestFilter;
    this.rtH = new THREE.WebGLRenderTarget(S, S, { count: 2, type: F, format: THREE.RGBAFormat, minFilter: lf, magFilter: lf, depthBuffer: true }); this.rtH.textures[1].type = THREE.UnsignedByteType; this.rtH.textures[1].minFilter = this.rtH.textures[1].magFilter = L; const o = { type: F, format: THREE.RGFormat, minFilter: lf, magFilter: lf, depthBuffer: false }; this.p0 = new THREE.WebGLRenderTarget(S, S, o); this.p1 = new THREE.WebGLRenderTarget(S, S, o);
    const arr = (type, format, f) => { const t = new THREE.WebGLArrayRenderTarget(S, S, 3, { depthBuffer: false }), x = t.texture; x.type = type; x.format = format; x.minFilter = x.magFilter = f; x.wrapS = x.wrapT = C; return t; }; this.aH = arr(F, THREE.RGFormat, lf); this.aA = arr(THREE.UnsignedByteType, THREE.RGBAFormat, L); this.aT = arr(THREE.UnsignedByteType, THREE.RGBAFormat, L);
    this.cu = { tH: u(null), tPr: u(null), uStep: u(new THREE.Vector2()), uDrop: u(0), uFirst: u(0), uCo: u(0), uTo: u(new THREE.Vector4()), uTx: u(1), uPx: u(1 / S) }; this.mSh = g.mk(SHF, {}, this.cu); this.mAo = g.mk(LITE ? AOF.replace('i<10', 'i<6').replace('*.62832', '*1.0472').replace('k<8', 'k<6').replace('r*=1.62', 'r*=1.9').replace('A/=10.', 'A/=6.') : AOF, {}, this.cu); this.mCp = g.mk(CPY, {}, this.cu); this.cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); g.pre.push(() => this.clip()); for (let l = 0; l < 3; l++) for (const t of [this.aH, this.aA, this.aT]) { g.r.setRenderTarget(t, l); g.r.clear(); }
  }
  clip(force) {
    const c = this.cam, g = this.g, S = this.S; if (!c || !this.tiles.size) return; const Lt = g.lightDir; let up = -1; const low = clamp((c[1] - 3000) / 9000, 0, 1);
    for (let l = 2; l >= 0; l--) { const v = this.lv[l], d = max(abs(c[0] - v.c[0]), abs(c[2] - v.c[1])), age = this.tick - (v.t || 0); if (d > v.h * 0.6) v.ok = false; /* a jump to another place: refresh every level at once */ const need = !this.old && (force || !v.ok || d > v.h * (l ? 0.16 : 0.12) || (this.fresh && age > (LITE ? l ? 150 : 45 : l ? 40 : 14))); const sun = v.L.distanceToSquared(Lt) > 9e-6; if (need && (force || up < 0 || !v.ok)) { this.draw(l); up = max(up, l); } else if (sun || up > l) { this.shade(l); } }
    if (up === 0 || force) this.fresh = false; const H = U.uHL.value; for (let l = 0; l < 3; l++) { const v = this.lv[l], w = 2 * v.h; H[l].set((c[0] - v.c[0]) / w + 0.5, (c[2] - v.c[1]) / w + 0.5, v.ok ? 1 / w : 0, [3, 14, 70][l]); } U.tHS.value = this.aH.texture; U.tAO.value = this.aA.texture; U.tTD.value = this.aT.texture;
  }
  draw(l) { // redraw one map around the camera from the loaded tiles
    const g = this.g, r = g.r, c = this.cam, v = this.lv[l], S = this.S, tx = 2 * v.h / S, m = this.cam2; v.c = [round(c[0] / (tx * 8)) * tx * 8, round(c[2] / (tx * 8)) * tx * 8]; v.ok = true; v.t = this.tick; v.L.set(9, 9, 9); const sh = []; const pick = t => { const inside = t.x < v.c[0] + v.h && t.x + t.s > v.c[0] - v.h && t.z < v.c[1] + v.h && t.z + t.s > v.c[1] - v.h; if (!inside) return; const h = t.s / 2, want = t.s / this.N > tx * 1.6 && t.s > this.minS; if (want) { const k = [[0, 0], [h, 0], [0, h], [h, h]].map(([a, b]) => this.tiles.get(h + ':' + (t.x + a) + ':' + (t.z + b))); if (k.every(q => q?.mesh)) { k.forEach(pick); return; } } if (t.mesh) sh.push(t); }; const R = this.root, X = floor(c[0] / R), Z = floor(c[2] / R); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const t = this.tiles.get(R + ':' + (X + i) * R + ':' + (Z + j) * R); if (t) pick(t); }
    const vis = new Map(); for (const q of this.grp.children) { vis.set(q, q.visible); q.visible = false; } for (const t of sh) { t.mesh.visible = true; t.mesh.material = this.cmat; this.place(t, c); t.mesh.layers.enable(19); } const ox = v.c[0] - c[0], oz = v.c[1] - c[2]; m.left = m.top = v.h; m.right = m.bottom = -v.h; /* mirrored: u runs with +x, v with +z */ m.near = 10; m.far = 12000; m.up.set(0, 0, 1); m.position.set(ox, 8000 - c[1], oz); m.lookAt(ox, -c[1], oz); m._reversedDepth = GLX.rev; m.updateProjectionMatrix(); m.updateMatrixWorld(); m.layers.set(19); this.uE.uClipD.value = [260, 2600, 20000][l]; r.setRenderTarget(this.rtH); r.setClearColor(0, 0); r.clear(); r.render(g.scene, m); for (const t of sh) { t.mesh.material = this.mat; t.mesh.layers.disable(19); } for (const [q, s] of vis) q.visible = s;
    const C = this.cu; C.tH.value = this.rtH.textures[1]; g.pass(this.mCp, this.aT, l); this.shade(l, true);
  }
  shade(l, ao) {
    const g = this.g, C = this.cu, v = this.lv[l], S = this.S, w = 2 * v.h, tx = w / S, L = g.lightDir; v.L.copy(L); const el = max(L.y, 0.012), hl = hypot(L.x, L.z) || 1e-6, sx = L.x / hl, sz = L.z / hl, tan = el / hl; const src = ao ? this.rtH.textures[0] : null; const co = l < 2 && this.lv[l + 1].ok ? l + 1 : 0; C.uCo.value = co; C.tPr.value = this.aH.texture; if (co) { const p = this.lv[co], W = 2 * p.h; C.uTo.value.set((v.c[0] - v.h - p.c[0] + p.h) / W, (v.c[1] - v.h - p.c[1] + p.h) / W, w / W, w / W); }
    if (!ao) { C.tH.value = this.keep?.[l]?.texture || null; } const k = this.keep = this.keep || []; if (ao) { k[l] = k[l] || new THREE.WebGLRenderTarget(S, S, { type: LITE ? THREE.HalfFloatType : THREE.FloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); C.tH.value = src; g.pass(this.mCp, k[l]); }
    C.tH.value = k[l].texture; C.uFirst.value = 1; g.pass(this.mSh, this.p0); C.uFirst.value = 0; let a = this.p0, b = this.p1; const n = ceil(log2(S)); for (let i = 0; i < n; i++) { const d = 2 ** i * 1.0; C.tH.value = a.texture; C.uStep.value.set(sx * d / S, sz * d / S); C.uDrop.value = d * tx * tan; g.pass(this.mSh, b); [a, b] = [b, a]; } if (ao) { C.tH.value = a.texture; C.uTx.value = tx; g.pass(this.mAo, this.aA, l); } C.tH.value = a.texture; g.pass(this.mCp, this.aH, l);
  }
}
