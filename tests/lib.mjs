import {FDM,KT,FT,R2D,D2R,clamp} from '../src/fdm.js'; import {AIRCRAFT} from '../src/aircraft.js';
export const DT=1/120;
export const env={ground:(x,z,o)=>{o.h=0;o.nx=0;o.ny=1;o.nz=0;o.mu=.8;o.roll=.02;o.vx=o.vz=0;o.water=false;return o}};
export const mk=(id,o={})=>{const f=new FDM(AIRCRAFT[id]);f.startEngines(o.thr??.5);return f};
// 1 kt/s deceleration, altitude held with elevator, power idle: the certification stall technique
export function stall(id,flap=0){const d=AIRCRAFT[id],f=mk(id);const V=(flap?d.test.vs0:d.test.vs)*1.35*KT;const t=f.trim({tas:V,alt:1000,env,flap,gear:flap?1:0});f.fbw.on=false;f.ctl.trim=0;
 let el=t.elev,vmin=1e9,I=el,peak=0;const e0=f.out.ias;let v0=e0;for(let i=0;i<120*60;i++){const T=i*DT;const vt=e0-T*KT; // speed schedule
  f.eng.forEach((e,j)=>f.ctl.thr[j]=clamp((f.ctl.thr[j]||0)+(vt-f.out.ias)*.004,0,.35));
  const pc=clamp(-f.out.vs*.012,-.08,.08),err=clamp((pc-Math.sin(f.out.pitch-f.out.alpha)),-.1,.1);const nzc=1+err*6;I=clamp(I+(nzc-f.out.nz)*.5*DT,-1,1);f.ctl.elev=clamp(I+(nzc-f.out.nz)*.08-f.w[0]*.6,-1,1);
  f.ctl.ail=clamp(-f.out.roll*2+f.w[2]*.8,-.4,.4);f.ctl.rud=clamp(-f.out.beta*-2+f.w[1]*1,-.5,.5);f.step(DT,env);
  if(f.out.ias<vmin&&f.out.vs>-2.5)vmin=f.out.ias;if(f.out.vs<-5)return{v:vmin/KT,alpha:f.out.alpha*R2D,t:T,roll:f.out.roll*R2D}}return{v:vmin/KT,alpha:f.out.alpha*R2D,never:1}}
export function bestGlide(id){const d=AIRCRAFT[id];let b={ld:0};for(let k=1.05;k<2.4;k+=.05){const f=mk(id);const t=f.trim({tas:d.test.vs*k*KT,alt:300,env,glide:true,gear:0});if(t.ok){const ld=-1/Math.tan(t.gamma);if(ld>b.ld)b={ld,v:f.out.ias/KT}}}return b}
export function climb(id){const d=AIRCRAFT[id],f=mk(id);const t=f.trim({tas:d.test.climbV*KT,alt:150,env,thr:1,gear:0});return{fpm:t.vs/FT*60,err:t.err,rpm:f.eng[0].rpm,T:f.eng[0].T}}
export function takeoff(id,flap){const d=AIRCRAFT[id],f=mk(id,{thr:.05});const ymin=Math.min(...f.gear.map(g=>g.p[1]));f.pos=[0,-ymin-.03,0];f.vel=[0,0,0];f.act.flap=f.ctl.flap=flap??(id==='c172'?.33:id==='a320'?.5:id==='hornet'?.5:id==='cub'?.75:0);const tw=f.gear.some(g=>g.tailw);
 f.ctl.park=1;for(let i=0;i<360;i++)f.step(DT,env);f.ctl.park=0;f.eng.forEach((e,j)=>f.ctl.thr[j]=1);let x0=f.pos[2],roll=0,d50=0,maxy=0,hs=[];const h0=f.pos[1];f.ctl.trim=tw?0:.1;
 for(let i=0;i<120*90;i++){const o=f.out,v=o.ias/KT;const rot=v>d.speeds.vr;const tgt=rot?(tw?8:id==='a320'?13:id==='hornet'?11:9)*D2R:tw?(v>d.speeds.vr*.5?2*D2R:11*D2R):0;
  f.ctl.elev=clamp((tgt-o.pitch)*(rot?4:3)-f.w[0]*1.2+(rot?.15:0),-1,1);if(!tw&&!rot)f.ctl.elev=0;
  const he=((o.hdg+Math.PI)%(2*Math.PI))-Math.PI;f.ctl.rud=clamp(-he*5+f.w[1]*2.2-f.pos[0]*.02,-1,1);f.ctl.ail=clamp(-o.roll*3+f.w[2],-1,1);f.step(DT,env);if(f.crashed)return{crash:f.crashed};
  if(!roll&&!o.onGround&&f.airT>.4)roll=x0-f.pos[2];if(f.pos[1]-h0>15.2){d50=x0-f.pos[2];break}maxy=Math.max(maxy,Math.abs(f.pos[0]))}return{roll,d50,dev:maxy,v:f.out.ias/KT}}
export function spin(id,dir=1){const d=AIRCRAFT[id],f=mk(id);f.trim({tas:d.test.vs*1.15*KT,alt:3000,env,gear:0});f.fbw.on=false;f.ctl.trim=0;let turns=0,rec=null,r0,al=0,n=0,rate=0;const y0=f.pos[1];
 for(let i=0;i<120*40;i++){const T=i*DT;f.eng.forEach((e,j)=>f.ctl.thr[j]=0);
  if(T<14){f.ctl.elev=Math.min(1,T*.8);f.ctl.rud=dir*(T>1.2?1:0);f.ctl.ail=0;f.ctl.spin=1}
  else if(rec===null){f.ctl.rud=-dir;f.ctl.elev=T>14.5?-.6:.5;f.ctl.ail=0}else{f.ctl.rud=0;f.ctl.elev=clamp((1.8-f.out.nz)*.1,0,.35);f.ctl.ail=clamp(-f.out.roll+f.w[2],-.5,.5)}
  f.step(DT,env);const yr=-f.vel[1]>0?f.w[1]*Math.cos(f.out.pitch)+f.w[2]*0:0;const R=f.matrix();const wy=R[3]*f.w[0]+R[4]*f.w[1]+R[5]*f.w[2];if(T<14)turns+=-wy*dir*DT/(2*Math.PI);
  if(T>8&&T<14){al+=f.out.alpha;rate+=-wy*dir;n++}if(T>=14&&rec===null){r0=(r0||0)+-wy*dir*DT/(2*Math.PI);if(Math.abs(wy)<.5&&Math.abs(f.out.alpha)*R2D<(d.surfaces[0].foil.as)){rec=T-14}}
  if(f.crashed)break;if(rec!==null&&f.out.vs>-3)break}
 return{turns,alpha:al/n*R2D,rate:rate/n*R2D,rec,recTurns:r0,lost:y0-f.pos[1],broken:[...f.broken].join()}}
export function level(id,v,secs=60,alt=1000){const f=mk(id);const t=f.trim({tas:v*KT,alt,env,gear:0});const y=f.pos[1],V=f.out.tas;let dy=0;for(let i=0;i<120*secs;i++){f.step(DT,env);dy=Math.max(dy,Math.abs(f.pos[1]-y))}return{ok:t.ok,dy,dv:(f.out.tas-V)/KT,roll:f.out.roll*R2D,hdg:((f.out.hdg*R2D+180)%360)-180,t}}
export function vmax(id,alt=300){const d=AIRCRAFT[id];let vm=0,rp=0;for(let v=d.test.cruise*.6;v<d.test.cruise*1.8;v+=2){const f=mk(id);const t=f.trim({tas:v*KT,alt,env,gear:0});if(t.ok){vm=v;rp=f.eng[0].rpm}}return{vm,rp}}
export function rollRate(id,v){const f=mk(id);f.trim({tas:v*KT,alt:1500,env,gear:0});let m=0;for(let i=0;i<360;i++){f.ctl.ail=1;f.step(DT,env);m=Math.max(m,-f.w[2])}return m*R2D}

// 1-g minimum speed for the fly-by-wire jets: lowest speed at which level trim exists
export function minSpeed(id,flap=0){const d=AIRCRAFT[id];let v=(flap?d.test.vs0||d.test.vs:d.test.vs)*1.4,last=null;for(;v>50;v-=1){const f=mk(id);const t=f.trim({tas:v*KT,alt:300,env,flap,gear:flap?1:0});if(!t.ok||Math.abs(t.elev)>1)break;last={v:f.out.ias/KT,alpha:t.alpha*R2D,elev:t.elev,thr:t.thr}}return last}
