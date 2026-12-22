/* Body core. No screen, no phone, no browser: only numbers in, numbers out.
   Runs in a browser, on a server, on a watch bridge or in glasses. The rules and their sources live in knowledge.json. */
const BodyCore=(()=>{
const R=Math.PI/180,sin=x=>Math.sin(x*R),cos=x=>Math.cos(x*R),D=x=>x/R;
let K={rules:[]};const rule=id=>K.rules.find(r=>r.id==id)||{params:{},src:[]},P=id=>rule(id).params;
/* Average share of body height, joint to joint (Drillis and Contini, in Winter 2009). sd: how much people differ */
const SEG={th:.245,sh:.246,tr:.288,ua:.186,fa:.146,sw:.259,ft:.152},SEG_SD=.045;
/* ---- Measurements. Every source (phone tilt, camera, tape, later glasses or a scanner) writes the same record:
   {m:'ankle_df',v:38,side:'l'|'r'|'',by:'tilt',e:4,t:1700000000000} e = expected error ---- */
const METRIC={height:{u:'cm',lo:120,hi:220},th:{u:'cm',lo:25,hi:65},sh:{u:'cm',lo:25,hi:60},tr:{u:'cm',lo:30,hi:75},ua:{u:'cm',lo:18,hi:48},fa:{u:'cm',lo:14,hi:40},sw:{u:'cm',lo:24,hi:60},ankle_df:{u:'°',lo:5,hi:65},hip_flex:{u:'°',lo:60,hi:160},hip_abd:{u:'°',lo:10,hi:85},shoulder_flex:{u:'°',lo:80,hi:195}};
const okRec=r=>METRIC[r?.m]&&r.v>=METRIC[r.m].lo&&r.v<=METRIC[r.m].hi&&r.t>0;
/* Newer and more exact measurements count more. A joint range fades towards "not sure" over months */
function estimate(recs,m,side,now=Date.now()){const L=recs.filter(r=>r.m==m&&okRec(r)&&(!side||!r.side||r.side==side)).slice(-12);if(!L.length)return null;let w=0,s=0;for(const r of L){const age=(now-r.t)/864e5,range=METRIC[m].u=='°',e=Math.max(.5,r.e||4)*(range?1+age/45:1),k=1/(e*e);w+=k;s+=k*r.v}return{v:s/w,e:Math.sqrt(1/w),n:L.length,t:Math.max(...L.map(r=>r.t))}}
const band=age=>age>=45?'45':'20';
/* The whole body: measured where measured, average where not. Limb lengths lean on the average until the measurement is good */
function body(p={},now){const recs=p.rec||[],sex=p.sex=='f'?'female':'male',h=estimate(recs,'height','',now)?.v||p.h||(sex=='female'?163:176),N=P('norm.rom')?.[sex]?.[band(p.age||30)]||{},o={h,sex,known:{},seg:{},rom:{}};
for(const k in SEG){const mean=SEG[k]*h,sd=mean*SEG_SD,x=estimate(recs,k,'',now);if(x){const a=1/(sd*sd),b=1/(x.e*x.e);o.seg[k]=(mean*a+x.v*b)/(a+b);o.known[k]=x}else o.seg[k]=mean}
const T=P('ankle.test'),dflt={ankle_df:T.typical||40,hip_flex:N.hip_flex||130,hip_abd:45,shoulder_flex:N.shoulder_flex||168};
for(const k in dflt){const l=estimate(recs,k,'l',now),r=estimate(recs,k,'r',now),x=l&&r?(l.v<r.v?l:r):l||r;o.rom[k]=x?x.v:dflt[k];if(x){o.known[k]=x;if(l&&r&&recs.some(q=>q.m==k&&q.side=='l')&&recs.some(q=>q.m==k&&q.side=='r'))o.known[k]={...x,l:l.v,r:r.v}}}
o.typical=dflt;return o}
const bis=(f,a,b)=>{let fa=f(a);for(let i=0;i<40;i++){const m=(a+b)/2,fm=f(m);if((fm>0)==(fa>0)){a=m;fa=fm}else b=m}return(a+b)/2};
/* ---- Squat seen from the side. shin and thigh from vertical, load kept over the middle of the foot; the torso has to tip until it balances ---- */
const heelDeg=(b,cm)=>D(Math.atan((cm||0)/(b.seg.ft*.7)));
function squatAt(b,{thigh=90,shin,bar=[-9,2],splay=22}){const s=b.seg,u=b.h/175,c=cos(splay),hx=s.sh*c*sin(shin)-s.th*c*sin(thigh),hy=s.sh*cos(shin)+s.th*cos(thigh),mid=5*u,t=bis(t=>hx+(s.tr+bar[1]*u)*sin(t)+bar[0]*u*cos(t)-mid,-25,89);
const bx=mid,kx=s.sh*c*sin(shin),hipArm=Math.abs(bx-hx),kneeArm=Math.abs(kx-bx);return{shin,thigh,knee:shin+thigh,lean:t,hipFlex:t+thigh,hx,hy,hipArm,kneeArm,hipShare:hipArm/(hipArm+kneeArm)}}
/* What this body can do, and which joint stops it first */
function squat(b,o={}){const Q=P('squat.depth.limits'),bar=(P('squat.bar').bar||{})[o.bar||'low']||[-9,2],splay=o.splay??P('squat.stance').splay_normal??22,free=b.rom.ankle_df+heelDeg(b,o.heel),shin=Math.min((Q.shin_pref||38)+heelDeg(b,o.heel)*.5,free*(Q.shin_use||.9)),lim=Q.lean_max||55;
let deep=null,stop='depth';for(let th=50;th<=112;th+=1){const x=squatAt(b,{thigh:th,shin:shin*Math.min(1,.55+.45*th/90),bar,splay});if(x.lean>lim){stop='lean';break}if(x.hipFlex>b.rom.hip_flex+(Q.hip_reserve||0)+12){stop='hip';break}deep=x}
const par=squatAt(b,{thigh:90,shin,bar,splay});par.rounds=par.hipFlex>b.rom.hip_flex;par.reach=!!deep&&deep.thigh>=90;return{par,deep:deep||squatAt(b,{thigh:50,shin,bar,splay}),stop,shin,bar:o.bar||'low',splay,heel:o.heel||0,ankleLimits:free*(Q.shin_use||.9)<(Q.shin_pref||38)-2}}
/* Try each change on this body and keep what really helps */
function squatPlan(b){const now=squat(b),avg=squat(body({h:b.h,sex:b.sex=='female'?'f':'m'})),H=P('squat.heel'),S=P('squat.stance'),tests=[['heel',{heel:H.lift_cm||2.5},H.min_gain],['wide',{splay:S.splay_wide||34},S.min_gain],['high',{bar:'high'},3],['ankle',null,3]],out=[];
for(const [id,o,min] of tests){let x;if(id=='wide'&&b.rom.hip_abd<40)continue;if(id=='ankle'){if(b.rom.ankle_df>=P('ankle.test').stiff)continue;x=squat({...b,rom:{...b.rom,ankle_df:b.rom.ankle_df+5}})}else x=squat(b,o);const gain=now.par.lean-x.par.lean,deeper=x.deep.thigh-now.deep.thigh;if(gain>=(min||3)||deeper>=4)out.push({id,gain,deeper,x})}
out.sort((a,z)=>z.gain+z.deeper-a.gain-a.deeper);const why=now.ankleLimits?'ankle':b.seg.th/b.seg.sh>1.08||b.seg.th/b.seg.tr>.92?'long_thighs':now.par.rounds?'hip':'none';return{now,avg,try:out,why}}
/* ---- Deadlift start: straight arms, bar over mid-foot ---- */
function deadlift(b,style='conventional'){const s=b.seg,u=b.h/175,wide=style=='sumo',c=wide?.72:.96,arm=s.ua+s.fa+3*u,by=22.5-8*u,mid=5*u,f=t=>{const sx=mid+8*u*sin(t),sy=by+Math.sqrt(arm*arm-(8*u*sin(t))**2),hx=sx-s.tr*sin(t),hy=sy-s.tr*cos(t);return{hx,hy,leg:Math.hypot(hx/c,hy)}};
/* shin touches the bar: find the torso angle where the shin leans about 12 degrees */
const want=wide?6:12,t=bis(t=>{const q=f(t),L=Math.min(q.leg,s.th+s.sh-.5),k=D(Math.acos((s.sh**2+L*L-s.th**2)/(2*s.sh*L))),g=D(Math.atan2(q.hx/c,q.hy));return g+k-want},20,88),q=f(t);return{lean:t,hipH:q.hy+8*u,style,knee:180-D(Math.acos(Math.max(-1,Math.min(1,(s.th**2+s.sh**2-Math.min(q.leg,s.th+s.sh-.5)**2)/(2*s.th*s.sh)))))}}
/* ---- Bench: hands where the forearms are upright at the chest ---- */
function bench(b){const g=P('bench.grip'),w=b.seg.sw+2*b.seg.ua*sin(g.abduction||60)*.9,max=b.seg.sw*(g.max_biacromial||2);return{grip:Math.min(w,max),capped:w>max}}
function overhead(b){const n=P('overhead.range').need||165;return{have:b.rom.shoulder_flex,need:n,ok:b.rom.shoulder_flex>=n-4}}
/* ---- Reading a movement. frames: [{t, p:{sh,hip,knee,ankle,heel,toe,wrist,...:[x,y]}}], y up, any unit ---- */
const ang=(a,b,c)=>{const u=[a[0]-b[0],a[1]-b[1]],v=[c[0]-b[0],c[1]-b[1]];return D(Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/((Math.hypot(...u)*Math.hypot(...v))||1)))))},fromUp=(a,b)=>D(Math.atan2(Math.abs(b[0]-a[0]),b[1]-a[1]));
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]},smooth=(a,n=2)=>a.map((_,i)=>med(a.slice(Math.max(0,i-n),i+n+1)));
function pose2(p){const face=Math.sign((p.toe?.[0]??p.knee[0])-(p.heel?.[0]??p.ankle[0]))||1;return{knee:180-ang(p.hip,p.knee,p.ankle),hip:180-ang(p.sh,p.hip,p.knee),lean:D(Math.atan2((p.sh[0]-p.hip[0])*face,p.sh[1]-p.hip[1])),shin:D(Math.atan2((p.knee[0]-p.ankle[0])*face,p.knee[1]-p.ankle[1])),thigh:D(Math.atan2((p.knee[0]-p.hip[0])*face,p.hip[1]-p.knee[1])),hipY:p.hip[1]}}
/* Squat or hinge from a side video: find the reps, then the few things that matter */
function reps(frames){const F=frames.filter(f=>f.p?.hip&&f.p.knee&&f.p.ankle&&f.p.sh);if(F.length<12)return{reps:[],F:[]};const A=F.map(f=>({t:f.t,p:f.p,...pose2(f.p)}));for(const k of['knee','hip','lean','shin','thigh','hipY']){const s=smooth(A.map(x=>x[k]));A.forEach((x,i)=>x[k]=s[i])}
const leg=med(F.map(f=>Math.hypot(f.p.hip[0]-f.p.knee[0],f.p.hip[1]-f.p.knee[1])))*2,Y=A.map(x=>x.hipY),top=[...Y].sort((a,b)=>b-a)[Math.floor(Y.length*.1)],low=Math.min(...Y),R=[];if(top-low<leg*.12)return{reps:[],F:A};
const hi=top-(top-low)*.25,lo=top-(top-low)*.6;let s=-1,b=-1;for(let i=0;i<A.length;i++){if(Y[i]>hi){if(b>=0&&s>=0){R.push([s,b,i]);b=-1}s=i}else if(Y[i]<lo&&(b<0||Y[i]<Y[b]))b=i}return{reps:R.map(([a,m,z])=>{let s=a;while(s>0&&Y[s]<top-(top-low)*.04)s--;return{a,m,z,s}}),F:A,leg}}
function readSquat(frames,b){const{reps:R,F,leg}=reps(frames);if(!R.length)return{n:0};const E=P('camera.error'),L=R.map(r=>{const d=F[r.m],g=F.slice(r.a,r.z+1),h0=F[r.a].p.heel?.[1],h1=Math.max(...F.slice(r.a,r.z+1).map(x=>x.p.heel?.[1]??-1e9)),up=F.slice(r.m,r.z+1),rs=Math.max(...up.slice(0,Math.ceil(up.length*.6)).map(x=>x.lean)),s0=F[r.a].p,dx=g.map(x=>x.p.sh[0]);return{t:d.t,depth:d.thigh,lean:d.lean,knee:d.knee,shin:d.shin,heel:h0==null?0:(h1-h0)/leg,good:rs-d.lean,drift:(Math.max(...dx)-Math.min(...dx))/leg,down:d.t-F[r.s].t,up:F[r.z].t-d.t}}),m=k=>med(L.map(x=>x[k])),o={n:L.length,L,depth:m('depth'),lean:m('lean'),knee:m('knee'),shin:m('shin'),heel:m('heel'),rise:m('good'),down:m('down'),up:m('up')},find=[],pl=b&&squat(b);
if(o.heel>.05)find.push({id:'heel',w:3+o.heel*20});if(o.depth<90-(E.knee||6)-4)find.push({id:'depth',w:2+(90-o.depth)/12,can:!pl||pl.deep.thigh>=88});if(o.rise>(E.trunk||6)+3)find.push({id:'rise',w:2+o.rise/6});if(pl&&o.lean>pl.par.lean+(E.trunk||6)+6)find.push({id:'lean',w:1.5+(o.lean-pl.par.lean)/12,expect:pl.par.lean});if(o.down<900)find.push({id:'fast',w:1.2});const last=L.at(-1),first=L[0];if(L.length>2&&last.lean-first.lean>10)find.push({id:'fade',w:1});find.sort((a,z)=>z.w-a.w);return{...o,find,expect:pl?.par.lean}}
return{load(k){if(k?.schema?.startsWith('strength-coach/knowledge@1')&&Array.isArray(k.rules)&&k.rules.every(r=>r.id&&r.params&&Array.isArray(r.src)))K=k;return K==k},rule,get knowledge(){return K},SEG,METRIC,okRec,estimate,body,squatAt,squat,squatPlan,deadlift,bench,overhead,pose2,reps,readSquat,heelDeg,fromUp,ang}})();
if(typeof module!='undefined')module.exports=BodyCore;
