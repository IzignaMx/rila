'use strict';
/* ===== Tráfico conforme al Reglamento de Tránsito de la Ciudad de México =====
 Reglas programadas (texto consolidado con la reforma del 10 de octubre de 2025):
  art. 6 y 10  peatones primero, alto antes del cruce y del área ciclista, no bloquear intersecciones
  art. 7       claxon solo para evitar un hecho de tránsito
  art. 8       rebasar ciclistas por la izquierda con 1.50 m, direccionales, cambio de carril escalonado
  art. 9       50 km/h en vías primarias, 40 en secundarias, 30 en tránsito calmado
  art. 10      preferencia de la vía mayor y de quien ya está en la glorieta, alto total y "uno y uno",
               vuelta a la derecha en rojo solo de 23:00 a 5:00
  art. 11      no invadir ciclovías ni carril exclusivo, no dar vuelta en U
  art. 15 y 17 quien da vuelta cede al ciclista que sigue de frente; el ciclista puede ocupar el carril
  art. 21      las motos usan un carril y solo avanzan entre autos con el tránsito detenido
  art. 22 y 25 transporte público y carga por la extrema derecha, ascenso solo en paradas
 LEY es la fracción de conductores que cumple. Los demás manejan como antes. */
let LEY=1,TRAF=1;
const CARS=[],TRK=new Map(),TURN=[];let nearE=[],neT=0;const CO={};
/* semáforo: 0 rojo, 1 ámbar, 2 verde */
function light(N,g){const T=54,t=(R.time+(N.ph||0)*T)%T,h=T*.56;if(g===0)return t<h-4?2:t<h-1?1:0;return t<h?0:t<T-4?2:t<T-1?1:0}
/* preferencia sin semáforo: 1 hace alto y cede a la vía mayor, 2 uno y uno */
const prio=(N,e)=>N.sig||N.k<3||N.ring||e.c>2||e.gl||e.in?0:e.rk<N.mx-2.5?1:e.c===0?2:0;
const lanes=e=>e.ow?e.ln:Math.max(1,e.ln>>1),parks=e=>e.c===0&&e.hw>=4.1,endN=v=>C.N[v.dir>0?v.e.b:v.e.a];
/* datos legales de cada calle: límite, jerarquía, línea de alto, área de espera ciclista, carril exclusivo y paradas */
function buildRules(){const prim=/Reforma|Insurgentes|Av\. Chapultepec|Av\. Cuauhtémoc|Eje Central|Av\. Juárez|Av\. Hidalgo|Bucareli|20 de Noviembre|Pino Suárez|Izazaga|Arcos de Belén|Circuito Interior/;
 C.N.forEach((N,i)=>N.id=i);for(const N of C.N){N.k=N.e.filter(e=>e.c<3).length;N.ring=N.e.some(e=>e.gl);N.fq=[];N.mx=0;N.g=N}
 /* cruces compuestos: los semáforos a menos de 40 m comparten ciclo y orientación */
 const raiz=N=>{while(N.g!==N)N=N.g;return N};for(const e of C.E){const a=C.N[e.a],b=C.N[e.b];if(e.c<3&&a.sig&&b.sig&&e.L<40)raiz(a).g=raiz(b)}
 for(const N of C.N){const G=N.g=raiz(N);N.ph=hash(G.x|0,G.z|0);if(N.sig&&G.ref===undefined){let m=null;for(const M of C.N)if(raiz(M)===G)for(const f of M.e)if(f.c<3&&f.L>12&&(!m||f.c>m.c||f.c===m.c&&f.hw>m.hw))m=f;if(m){const g=endDir(m,m.a);G.ref=Math.atan2(g[1],g[0])}}}for(const N of C.N)if(N.sig&&N.g.ref!==undefined)N.ref=N.g.ref;
 for(const e of C.E){e.stp=[];e.bx=[0,0];e.li=e.L-e.tr[0]-e.tr[1];{const k=e.L<18||e.li<11?1.2:5.6;e.sl=[k,k]}e.in=e.c<3&&e.li<9&&(C.N[e.a].g===C.N[e.b].g||e.li<5)?1:0;if(e.c>2)continue;const nm=C.names[e.nm]||'',q=onE(e,e.L/2),z=zoneAt(q.x,q.z),p=e.c===2||e.c===1&&prim.test(nm),lateral=C.isRF(e)&&e.hw<=3.7;
  e.kmh=p&&!lateral?50:e.c===1||z===3||z===5?40:30;e.vm=e.kmh/3.6;e.mb=/Insurgentes/.test(nm)&&e.ow&&e.ln>2?1:0;e.rk=(p?30:e.c===1?20:10)+Math.min(9,e.hw)+(e.ow?0:.5);
  for(const k of[0,1]){const N=C.N[k?e.b:e.a];if(N.sig&&(k||!e.ow)&&e.L-e.tr[0]-e.tr[1]>36&&(e.c>0||e.dl)){e.bx[k]=1;e.sl[k]=9.2}N.mx=Math.max(N.mx,e.rk)}}
 for(const p of C.bus){const n=findRoad(p[0],p[1]);if(!n||n.d>n.e.hw+9)continue;const e=n.e,q=onE(e,n.s),dir=e.ow||((p[0]-q.x)*-q.dz+(p[1]-q.z)*q.dx)>0?1:-1,s=dir>0?n.s:e.L-n.s,a=e.tr[dir>0?0:1]+16,b=e.L-e.tr[dir>0?1:0]-13;if(b>a)e.stp.push({s:clamp(s,a,b),dir})}
 /* callejones sin salida legal dentro del mapa: nadie entra en ellos */
 for(const e of C.E)e.cul=[0,0];for(let k=0,ch=1;ch&&k<40;k++){ch=0;for(const e of C.E)if(e.c<3)for(const d of e.ow?[1]:[0,1])if(!e.cul[d]){const N=C.N[d?e.b:e.a];if(inCov(N.x,N.z,75)&&!options({e,dir:d?1:-1,ty:0,k:0}).length){e.cul[d]=1;ch=1}}}}
const TY={res:[[0,.27],[1,.2],[2,.10],[3,.17],[4,.05],[5,.05],[9,.02],[10,.14]],av:[[0,.29],[1,.16],[2,.06],[3,.19],[4,.04],[5,.05],[6,.035],[7,.03],[9,.02],[10,.125]]};
function spawnEdge(ini){if(!nearE.length)return;for(let t=0;t<7;t++){let r=Math.random()*nearE.W,e=null;for(const q of nearE){r-=q.w;if(r<=0){e=q.e;break}}if(!e)return;const dir=e.ow||e.cul[0]?1:e.cul[1]||Math.random()<.5?-1:1,s=e.tr[dir>0?0:1]+2+Math.random()*Math.max(1,e.L-e.tr[0]-e.tr[1]-12),p=onE(e,dir>0?s:e.L-s),d=Math.hypot(p.x-P.x,p.z-P.z),f=(p.x-P.x)*Math.sin(P.yaw)+(p.z-P.z)*Math.cos(P.yaw);if(d<(ini?13:f<0?42:Math.min(112,Q.near*.62)))continue;if(!inCov(p.x,p.z,14))continue;
  const cy=Math.random()<(e.dl?.2:.05);let ty=11;if(!cy){let q=Math.random();for(const[k,w]of e.c?TY.av:TY.res){q-=w;if(q<=0){ty=k;break}ty=0}if((C.isRF(e)&&e.ln>1||e.mb)&&Math.random()<(e.mb?.14:.05))ty=8}
  const n=lanes(e),k0=e.mb&&ty!==8?1:0,k=ty===8?(e.mb?0:n-1):ty===7||ty===6||ty===9?n-1:k0+(Math.random()*(n-k0)|0),L=ty===11?1.8:VT[ty].L,q=TRK.get(e.i*2+(dir>0?1:0));if(q&&q.some(o=>o.k===k&&Math.abs(o.s-s)<(o.L+L)/2+3.4))continue;
  const taxi=ty<2&&Math.random()<.24,c=taxi?0xd42a72:ty===6?0xeceae4:ty===7?(Math.random()<.5?0xf2f2ee:0x6a2b86):ty===8?0xb3141c:ty===9?pick(Math.random,[0xf0f0ee,0x2458a6,0xb5281e]):ty===11?pick(Math.random,[0x1f8a70,0xe04b3a,0x2b4c9b,0xf0b429,0x333333]):ty===10?pick(Math.random,[0x9c1b1b,0x1a1a1c,0x1d3f8a,0xd86a14]):carCol(Math.random);
  const c2=taxi?0xf4f4f1:ty===6?pick(Math.random,[0x1f7d4b,0x2a8f57,0x8a9096]):ty===7?(c===0xf2f2ee?0x6fae3a:0x6a2b86):ty===8?0xb3141c:ty===9?0xf0efe9:ty===10?pick(Math.random,[0xd21f2b,0xf07c1c,0x18a558,0x222222]):ty===11?pick(Math.random,[0xf4f4f0,0x111111,0xe03a7a]):c;
  const lg=Math.random()<LEY,v={ty,e,dir,k,s,L,W:ty===11?.6:VT[ty].W,v:2+Math.random()*4,c,c2,taxi,sd:Math.random()*99,lg,vd:lg?.86+Math.random()*.13:1+Math.random()*.28,mg:.35+Math.random()*.4,lat:0,lt:0,br:0,bl:0,x:p.x,z:p.z,y:0,yaw:0,wr:0,nx:null,tn:null,hn:0,bk:cy,st:0,sg:0,sgT:0,chg:0,alt:0,alN:null,slow:0,q:0};CARS.push(v);reg(v);place(v,0);return v}}
const reg=v=>{const k=v.e.i*2+(v.dir>0?1:0);let a=TRK.get(k);if(!a)TRK.set(k,a=[]);a.push(v);v.tk=k},unreg=v=>{const a=TRK.get(v.tk);if(a){const i=a.indexOf(v);if(i>=0)a.splice(i,1)}};
/* posición lateral del carril medida desde el eje de la calle */
function offs(v,e=v.e,k=v.k){if(v.bk)return e.dl?e.bk*(e.hw-1.02):v.dir*(e.hw-(parks(e)?2.9:.85));return laneO(e,k,v.dir)}
function place(v,dt){let x,z,dx,dz;if(v.tn){const t=clamp(v.s/v.tn.L,0,1),q=v.tn,u=1-t;x=u*u*u*q.a[0]+3*u*u*t*q.b[0]+3*u*t*t*q.c[0]+t*t*t*q.d[0];z=u*u*u*q.a[1]+3*u*u*t*q.b[1]+3*u*t*t*q.c[1]+t*t*t*q.d[1];dx=3*u*u*(q.b[0]-q.a[0])+6*u*t*(q.c[0]-q.b[0])+3*t*t*(q.d[0]-q.c[0]);dz=3*u*u*(q.b[1]-q.a[1])+6*u*t*(q.c[1]-q.b[1])+3*t*t*(q.d[1]-q.c[1])}
 else{const s=v.dir>0?v.s:v.e.L-v.s,p=onE(v.e,s,CO),o=offs(v)+v.lat*v.dir;let ex=p.dx,ez=p.dz;const x0=p.x,z0=p.z,q=onE(v.e,clamp(s+2.5*v.dir,0,v.e.L),CO);if(Math.abs(q.dx-ex)+Math.abs(q.dz-ez)>.02){ex=lerp(ex,q.dx,.5);ez=lerp(ez,q.dz,.5);const l=Math.hypot(ex,ez);ex/=l;ez/=l}x=x0-ez*o;z=z0+ex*o;dx=ex*v.dir;dz=ez*v.dir}
 const ty=Math.atan2(dx,dz)-(v.lv||0)*clamp(1/Math.max(v.v,2),0,.3),d=angd(ty,v.yaw);v.yr=dt?d/dt:0;v.yaw=dt?v.yaw+d*Math.min(1,dt*9):ty;v.x=x;v.z=z}
/* salidas permitidas del siguiente cruce: t = 1 derecha, -1 izquierda, 0 de frente. Sin contraflujo ni vuelta en U */
function options(v){const n=v.dir>0?v.e.b:v.e.a,h=endDir(v.e,n),hx=-h[0],hz=-h[1],O=[];for(const f of C.N[n].e){if(f===v.e||f.c>2||f.L<3)continue;let dir;if(f.a===n)dir=1;else if(!f.ow)dir=-1;else continue;if(f.cul&&f.cul[dir>0?1:0])continue;const g=endDir(f,n),c=hx*g[0]+hz*g[1],cr=hx*g[1]-hz*g[0];if(c<-.80)continue;const big=v.ty>=6&&v.ty<=9,p=onE(f,dir>0?Math.min(f.tr[0]+2.4,f.L/2):Math.max(f.L-f.tr[1]-2.4,f.L/2));
  O.push({e:f,dir,c,cr,t:c>.82?0:cr>0?1:-1,x:p.x,z:p.z,w:Math.exp((c-1)*1.7)*(f.c?1:.5)*(big&&!f.c?.05:1)*(f.nm===v.e.nm&&f.nm>=0?2.6:1)*(v.ty===8?(f.mb||C.isRF(f)?8:.05):1)})}return O}
/* con strict solo elige movimientos permitidos desde el carril actual (art. 8 y 11, fr. VII) */
function choose(v,strict){let O=options(v);if(!O.length)return null;if(strict&&!v.bk){const n=lanes(v.e),k0=v.e.mb&&v.ty!==8?1:0,q=O.filter(o=>!o.t||o.t>0&&v.k===n-1||o.t<0&&v.k===k0);if(q.length)O=q;else O.fz=1}let W=0,b=null;for(const o of O){W+=o.w;if(Math.random()*W<o.w)b=o}b=b||O[0];b.fz=O.fz||O.length<2;return b}
/* metros libres después del cruce siguiendo el movimiento x; atraviesa los tramos cortos entre calzadas */
function espacio(v,x,n=0){const y=x.e,xs=x.dir>0?y.tr[0]:y.tr[1],B=TRK.get(y.i*2+(x.dir>0?1:0));let fr=1e9,en=0,oc=0;if(B)for(const o of B)if(!o.bk){oc+=o.L+2;if(o.v<2.5)fr=Math.min(fr,o.s-o.L/2-xs)}for(const o of TURN)if(o!==v&&o.tn.e===y&&!o.bk)en+=o.L+2;const M=C.N[x.dir>0?y.b:y.a];
 if(y.li<50&&!y.in&&(fr<1e8||(M.sig?light(M,sgrp(M,y))!==2:oc+en>0))){const q=y.li-(oc+en)/lanes(y);if(q<v.L+1.2)return q}
 if(fr<1e8)return fr-en/lanes(y);if(y.li>v.L+4||n>2)return 1e9;
 if(!x.n2)x.n2=choose({e:y,dir:x.dir,k:x.t>0?lanes(y)-1:0,ty:v.ty,bk:v.bk})||0;for(const o of TURN)if(o.tn.fe===y&&o!==v&&!o.bk&&o.v<1.5)return 0;if(en)return Math.max(0,y.li-en);if(M.sig&&!y.in&&light(M,sgrp(M,y))!==2)return y.li;return x.n2?y.li+espacio(v,x.n2,n+1):1e9}
function beginTurn(v){const x=v.nx,e=x.e,n=lanes(e),k0=e.mb&&v.ty!==8?1:0,a=[v.x,v.z],o=v.e,big=v.ty>5&&v.ty<10;let nk=v.bk?0:v.ty===8?(e.mb?0:n-1):big||x.t>0?n-1:x.t<0?k0:Math.max(k0,Math.min(n-1,Math.round(v.k/Math.max(1,lanes(o)-1)*(n-1))));const od=[Math.sin(v.yaw),Math.cos(v.yaw)];
 const nd=x.dir,s1=nd>0?Math.min(e.tr[0],e.L*.45):Math.max(e.L-e.tr[1],e.L*.55),q=onE(e,s1),of=offs({...v,e,dir:nd,k:nk},e,nk),d=[q.x-q.dz*of,q.z+q.dx*of],dd=[q.dx*nd,q.dz*nd],l=Math.hypot(d[0]-a[0],d[1]-a[1]),k=l*.36;v.tn={a,b:[a[0]+od[0]*k,a[1]+od[1]*k],c:[d[0]-dd[0]*k,d[1]-dd[1]*k],d,n2:x.n2,L:Math.max(1,l*(1.02+.10*(1-x.c))),N:endN(v),e,dir:nd,k:nk,fe:o,t:x.t,fz:x.fz,h:od};unreg(v);v.s=0;v.lat=0;v.fl=0;TURN.push(v)}
/* ---------- consultas de preferencia ---------- */
// ¿viene alguien por una vía de mayor jerarquía en menos de T segundos?
function vienen(N,e,T,all){for(const f of N.e){if(f===e||f.c>2||!all&&f.rk<e.rk+1)continue;for(const dr of[0,1]){if((dr?f.b:f.a)!==N.id)continue;const A=TRK.get(f.i*2+dr);if(A)for(const o of A){const rm=f.L-f.tr[dr]-o.s-o.L/2;if(o.v>.8&&rm<o.v*T+4)return true}if(cicla(N,f,T))return true}}return false}
// ¿se acerca al cruce el ciclista (tú) por la calle f?
function cicla(N,f,T){const r=P.road;if(!r||r.e!==f||P.down||P.v<1.2)return false;const d=Math.hypot(N.x-P.x,N.z-P.z);return(N.x-P.x)*Math.sin(P.yaw)+(N.z-P.z)*Math.cos(P.yaw)>0&&d<P.v*T+f.hw+6}
// ¿hay alguien dentro del cruce cuyo movimiento estorbe?
function ocupado(N,v,x){const h=[Math.sin(v.yaw),Math.cos(v.yaw)];for(const o of TURN){const t=o.tn;if(o===v||!t||t.N!==N||t.fe===v.e||o.bk)continue;if(!t.t&&!x.t&&h[0]*t.h[0]+h[1]*t.h[1]<-.7)continue;if(o.s>t.L*.86&&t.e!==x.e)continue;return true}return false}
const enSentido=(e,v)=>{const A=TRK.get(e.i*2+(v.dir>0?0:1));if(A)for(const o of A){const d=e.L-o.s-v.s;if(d>-8&&d<28+o.v*4)return true}return false};// contraflujo ocupado
/* ¿hay sitio para desplazarse tl metros dentro de la calle? (rebase a ciclistas) */
function cabeLat(v,tl,rem,A){const e=v.e,W=v.W,pk=parks(e)?2.05:.22,x=offs(v)*v.dir+tl;let lim;if(e.ow)lim=-(e.hw-pk-(e.dl&&e.bk<0?2.2:0))+W/2+.05;else lim=(!v.lg||rem>30&&v.s>e.tr[v.dir>0?0:1]+8)&&!enSentido(e,v)?-(e.hw-pk)+W/2:W/2+.12;if(x<lim||x>e.hw-pk-(e.dl&&e.bk>0?2.2:0)-W/2)return false;
 const n=lanes(e);if(n>1&&Math.abs(tl)>laneW(e)/2-W/2+.2){const k=v.k+(tl<0?-1:1);if(k<(e.mb&&v.ty!==8?1:0))return false;if(k<n)for(const o of A)if(o!==v&&o.k===k&&!o.bk&&o.s-v.s<(o.L+v.L)/2+9&&v.s-o.s<(o.L+v.L)/2+4+o.v*.8)return false}return true}
/* ¿cabe el cambio al carril k sin estorbar? */
function cabe(v,k,A){for(const o of A){if(o===v||o.k!==k||o.bk)continue;const d=o.s-v.s,h=(o.L+v.L)/2;if(d>=0?d<h+3+Math.max(0,v.v-o.v)*1.6+v.v*.35:-d<h+3.5+Math.max(0,o.v-v.v)*2+o.v*.45)return false}for(const o of TURN)if(o.tn.e===v.e&&o.tn.k===k&&!o.bk&&v.s-v.e.tr[v.dir>0?0:1]<16)return false;return!plNear(v,(offs(v,v.e,k)-offs(v))*v.dir)}
const plNear=(v,d)=>{const rx=P.x-v.x,rz=P.z-v.z,sx=Math.sin(v.yaw),cz=Math.cos(v.yaw),al=rx*sx+rz*cz,la=-(rx*cz-rz*sx);return Math.abs(la-d)<v.W/2+1.8&&al>-9&&al<9};
/* ---------- paso de simulación ---------- */
function carsStep(dt){neT-=dt;if(neT<=0||!nearE.length){neT=1.2;nearE=[];nearE.W=0;const S=new Set(),Rn=Math.min(Q.near,168);for(let x=P.x-Rn;x<=P.x+Rn;x+=32)for(let z=P.z-Rn;z<=P.z+Rn;z+=32)for(const[e]of rGrid.at(x,z))if(e.c<3&&e.L>16&&!(e.cul[1]&&(e.ow||e.cul[0]))&&!S.has(e)){S.add(e);const q=onE(e,e.L/2),w=e.ln*e.L*[.5,1.25,1.5][e.c]*(e.nm>=0&&P.road&&C.names[e.nm]===C.names[P.road.e.nm]?1.7:1)*(1.25-Math.min(1,Math.hypot(q.x-P.x,q.z-P.z)/240));nearE.push({e,w});nearE.W+=w}}
 const tgt=Math.min(Q.car,Math.round(nearE.W/40*TRAF)),ini=CARS.length<tgt*.35;for(let i=0;i<(ini?6:1)&&CARS.length<tgt;i++)spawnEdge(ini&&R.time<3);
 const fx=Math.sin(P.yaw),fz=Math.cos(P.yaw),wetK=1-.22*ENV.wet-.2*ENV.rain,noche=ENV.hour>=23||ENV.hour<5,pr=P.road;
 // ciclistas a la vista de los conductores; "lane" indica que va protegido en su ciclovía
 const BK=[{x:P.x,z:P.z,vx:fx*P.v,vz:fz*P.v,pl:1,dn:P.down>0,lane:false}];if(pr&&pr.e.dl){const q=onE(pr.e,pr.s);BK[0].lane=Math.abs((P.x-q.x)*-q.dz+(P.z-q.z)*q.dx-pr.e.bk*(pr.e.hw-1.02))<1.2}
 for(const v of CARS)if(v.ty===11)BK.push({x:v.x,z:v.z,vx:Math.sin(v.yaw)*v.v,vz:Math.cos(v.yaw)*v.v,v,lane:!!(v.e.dl&&!v.tn)});
 for(let i=CARS.length-1;i>=0;i--){const v=CARS[i],dP=Math.hypot(v.x-P.x,v.z-P.z);v.q=v.v<.3?v.q+dt:0;if(v.q>75&&dP>32&&(v.x-P.x)*fx+(v.z-P.z)*fz<dP*.45)v.dead=1;if(dP>Math.min(Q.near,190)+26||v.dead){v.dead=1;unreg(v);const j=TURN.indexOf(v);if(j>=0)TURN.splice(j,1);CARS.splice(i,1);continue}
  const vt=v.ty===11?{}:VT[v.ty],W=v.W,big=v.ty>5&&v.ty<10,moto=v.ty===10,sx=Math.sin(v.yaw),cz=Math.cos(v.yaw);let vd=v.bk?4.6*Math.min(1,v.vd):(v.tn?Math.min(v.e.vm,v.tn.e.vm):v.e.vm)*v.vd*(big?.9:1)*wetK,gap=1e9,lv=vd,lead='',lt=0,pass=0,rem=1e3,A=null;
  const near=(g,s,w)=>{if(g<gap){gap=Math.max(.05,g);lv=s;lead=w}};v.bl=0;v.al='';
  if(!v.tn){const e=v.e,end=v.dir>0?1:0,n=lanes(e),k0=e.mb&&v.ty!==8?1:0,N=C.N[end?e.b:e.a];rem=e.L-e.tr[end]-v.s-v.L/2;A=TRK.get(v.tk)||[];
   if(!v.nx)v.nx=choose(v,rem<46)||{end:1,t:0};let x=v.nx;if(!x.end&&!v.bk&&x.t&&rem<34&&v.rc!==e&&v.k!==(x.t>0?n-1:k0)){v.rc=e;x=v.nx=choose(v,true)}
   // seguimiento del vehículo de adelante
   const my=offs(v)*v.dir+v.lat;for(const o of A){const ds=o.s-v.s;if(o===v||ds<=0||ds>75||o.bk&&!v.bk)continue;const dl=Math.abs(offs(o)*o.dir+o.lat-my);if(dl<(W+o.W)/2+(v.fl?.03:v.bk&&!o.bk?.75:.18)||o.k===v.k&&v.bk===o.bk&&!v.fl&&!o.fl)near(ds-(o.L+v.L)/2,o.v,o)}
   if(x.end)vd=Math.min(vd,Math.max(1.5,rem*.5));
   else if(rem<60){const st=rem-(v.fl||v.bk?5.6:e.sl[end]),rojo=N.sig&&!e.in?light(N,sgrp(N,e)):2;let h='';// h: motivo para esperar en la línea de alto
    for(const o of TURN)if(o.tn.fe===e&&o.k===v.k&&o.bk===v.bk){const g=rem+o.s-o.L/2;if(g>-2)near(g,o.v,o)}
    if(rojo===0){if(!(noche&&x.t>0&&v.alt>1&&!vienen(N,e,4,true)))h='rojo';if(st<1.5&&v.v<.4)v.alt+=dt}else if(rojo===1){if(st>v.v*v.v/4.6)h='ambar'}
    else if(e.in){if(N.k>2&&v.q<14&&vienen(N,e,2.6,true))h='cede'}
    else if(!N.sig&&N.k>2&&!v.bk){
     if(N.ring&&!e.gl){if(TURN.some(o=>o.tn.N===N&&o.tn.fe.gl)||N.e.some(f=>f.gl&&[0,1].some(d=>(d?f.b:f.a)===N.id&&(TRK.get(f.i*2+d)||[]).some(o=>f.L-f.tr[d]-o.s-o.L/2<o.v*2.4+6))))h='glorieta'}
     else if(rem<30){const pr=prio(N,e),menor=pr===1;
      if(pr){if(!v.lg)vd=Math.min(vd,3.6);else if(v.alN!==N){h='alto';if(st<1.6&&v.v<.4){v.alt+=dt;if(v.alt>.8){v.alN=N;v.alt=0;N.fq.push(v)}}}
       if(!h&&(menor?vienen(N,e,v.q>20?2:3.4):N.fq.length>1&&(N.fq=N.fq.filter(o=>!o.dead&&!o.tn&&o.alN===N))[0]!==v&&N.fq.includes(v)))h='cede'}}
     if(!h&&v.lg&&st>-1&&rem<20&&v.q<9&&N.e.some(f=>f!==e&&f.c<3&&cicla(N,f,2.2)))h='ciclista'}
    if(!h&&!v.bk){if(st<3&&ocupado(N,v,x))h='cruce';
     else if(x.t<0&&st<10&&N.e.some(f=>{if(f===e||f===x.e||f.c>2)return false;const d=(f.b===N.id&&f.a!==N.id)?1:0,g=endDir(f,N.id);if(sx*g[0]+cz*g[1]<.7)return false;return(TRK.get(f.i*2+d)||[]).some(o=>!o.bk&&(!o.nx||(o.nx.t|0)>=0)&&o.v>1.2&&f.L-f.tr[d]-o.s-o.L/2<o.v*3.2+5)}))h='vuelta';
     else if(x.e.w&&x.e.w!==v&&x.e.wT>R.time-.4&&v.q<x.e.w.q-3&&st>v.v*v.v/7)h='uno y uno';// quien lleva más tiempo esperando la misma salida pasa primero
     else if(espacio(v,x)<v.L+1.2){h='bloqueo';if(v.q>4){const y=x.e;if(!y.w||y.wT<R.time-.4||v.q>=y.w.q)y.w=v;if(y.w===v)y.wT=R.time}if(v.q>5&&!(v.rb>R.time)){v.rb=R.time+4;const y=choose(v,true);if(y&&y.e!==x.e&&espacio(v,y)>=v.L+1.2){v.nx=y;v.av=R.time+1.8}}}else if(v.av>R.time)h='avisa'}
    // peatones en el paso de cebra propio o en el de la calle a la que se dobla
    for(const p of XP){const px=p.x-v.x,pz=p.z-v.z,a2=px*sx+pz*cz-v.L/2,l2=-(px*cz-pz*sx),c=p.x0;if(c&&a2>rem-6.5&&a2<rem+1&&Math.abs(l2)<e.hw*2+1&&v.lg){const m=-((c[2]-c[0])*cz-(c[3]-c[1])*sx);if(l2*m<0||Math.abs(l2)<W/2+1.4)h=h||'peaton'}if(x.t&&v.lg&&Math.hypot(p.x-x.x,p.z-x.z)<x.e.hw+2)h=h||'peaton'}
    if(!N.sig&&v.lg&&st>v.v*v.v/7&&st<24&&v.q<12)for(const p of XW){const px=p.x-v.x,pz=p.z-v.z,a2=px*sx+pz*cz-v.L/2;if(a2>rem-6.5&&a2<rem+1&&Math.abs(px*cz-pz*sx)<e.hw*2+1)h=h||'peaton'}
    // al dar vuelta se cede al ciclista que sigue de frente
    if(x.t&&!v.bk&&v.lg&&st<14)for(const b of BK){const rx=b.x-v.x,rz=b.z-v.z,al=rx*sx+rz*cz,la=-(rx*cz-rz*sx),s=b.vx*sx+b.vz*cz;if((x.t>0?la>.4&&la<6:la<-.4&&la>-6)&&s>1.2&&al<v.L/2+2&&al>-(5+s*2.6))h=h||'ciclista'}
    if(h&&st>-1.8)near(st+1.75,0,h);v.al=h;
    if(x.t){if(rem<42)v.bl=x.t>0?-1:1;vd=Math.min(vd,(big?3.2:4.8)+Math.max(0,rem-1)*.5)}else if(x.c<.93)vd=Math.min(vd,7+Math.max(0,rem)*.5)}
   if(!v.bk){// carril: extrema derecha para carga y transporte público, y el extremo que corresponda antes de dar vuelta
    let wk=v.k;const lento=typeof lead==='object'&&lead&&lv<vd*.5&&gap<24||v.sigue>0;v.slow=lento&&rem>40?v.slow+dt:0;if(n>1&&!x.end){if(v.ty===8)wk=e.mb?0:n-1;else if(x.t>0)wk=n-1;else if(x.t<0)wk=k0;else if(big)wk=n-1;else if(v.k<k0)wk=k0;else if(v.slow>2&&v.k>k0)wk=v.k-1}
    if(wk!==v.k&&rem>12&&!(v.chg>R.time)){const d=wk>v.k?1:-1;v.bl=-d;v.sgT+=dt;if(v.sgT>(v.lg?1.6:.2)&&v.v>.6&&cabe(v,v.k+d,A)){const of=offs(v)*v.dir;v.k+=d;v.lat+=of-offs(v)*v.dir;v.chg=R.time+2.4;v.sgT=0;v.slow=0;v.sg=-d}}else{v.sgT=0;if(Math.abs(v.lat)>.6&&v.chg>R.time)v.bl=v.sg}
    // ascenso y descenso solo en paradas, junto a la acera
    if((v.ty===6||v.ty===7||v.ty===8&&!e.mb)&&v.k===n-1)for(const q of e.stp){const d=q.s-v.s-v.L/2+1;if(q.dir===v.dir&&v.lst!==q&&d>-2&&d<48){near(d+1.75,0,'parada');v.bl=-1;if(v.v<.3&&d<1.6){v.st+=dt;if(v.st>6+v.sd%5){v.lst=q;v.st=0}}}}
    // la moto solo avanza entre carriles con el tránsito detenido, hasta el área de espera
    if(moto){const alto=N.sig&&light(N,sgrp(N,e))===0;if(alto&&rem<70&&n-k0>1&&(v.fl||typeof lead==='object'&&lead&&lead.v<.4&&v.v<3)){v.fl=1;v.fs=v.fs||(v.k>k0?-1:1);if(v.k+v.fs<k0||v.k+v.fs>=n)v.fs=-v.fs;lt=v.fs*laneW(e)/2;pass=1;vd=Math.min(vd,3.6)}else if(v.fl&&!alto){v.fl=0;v.fs=0}}
    if(e.tope){const d=(v.dir>0?e.tope:e.L-e.tope)-v.s;if(d>-v.L*.5-1&&d<28)vd=Math.min(vd,2.7+Math.max(0,d-2.5)*.34)}}}
  else{const t=v.tn,s1=t.dir>0?Math.min(t.e.tr[0],t.e.L*.45):Math.min(t.e.tr[1],t.e.L*.45),ra=t.L-v.s,B=TRK.get(t.e.i*2+(t.dir>0?1:0));if(t.t){v.bl=t.t>0?-1:1;vd=Math.min(vd,big?3.3:5)}
   if(B&&!v.bk)for(const o of B){if(o.s-s1>16)continue;if(!o.bk&&o.k===t.k)near(ra+o.s-s1-(o.L+v.L)/2,o.v,o);else if(o.bk&&!t.e.dl&&Math.abs(offs(o)*o.dir-laneO(t.e,t.k,t.dir)*t.dir)<W/2+1.1)near(ra+o.s-s1-v.L/2-1.6,o.v,o)}
   // tramo corto a la salida: ve el alto y a quienes ya están en el cruce siguiente
   {const y=t.e,k=t.dir>0?1:0,M=C.N[k?y.b:y.a];if(y.li<40){if(M.sig&&!y.in&&!v.bk&&light(M,sgrp(M,y))!==2)near(ra+y.li-v.L/2-y.sl[k]+1.75,0,'rojo');for(const o of TURN)if(o.tn.fe===y&&o.k===t.k&&o.bk===v.bk){const g=ra+y.li+o.s-(o.L+v.L)/2;if(g>-2)near(g,o.v,o)}}}
   for(const o of TURN){if(o!==v&&o.tn.fe===t.fe&&o.k===v.k&&o.bk===v.bk&&o.tn.e!==t.e&&o.s>v.s&&o.s-v.s<(o.L+v.L)/2+3&&v.s<t.L*.6)near(o.s-v.s-(o.L+v.L)/2,o.v,o);if(o===v||o.tn.e!==t.e||o.tn.k!==t.k||o.bk!==v.bk)continue;const rb=o.tn.L-o.s;if(rb<ra||rb===ra&&o.sd<v.sd){const g=ra-rb-(o.L+v.L)/2;if(g>-2.5||o.v>.2)near(g,o.v,o)}}
   if(v.lg)for(const p of XP)if(Math.hypot(p.x-t.d[0],p.z-t.d[1])<t.e.hw+1.5&&ra>4.5)near(ra-3,0,'peaton')}
  // peatón justo enfrente, en cualquier parte
  for(const p of XP){const px=p.x-v.x,pz=p.z-v.z,a2=px*sx+pz*cz-v.L/2;if(a2>-.3&&a2<v.v*2.4+6&&Math.abs(px*cz-pz*sx)<W/2+.8)near(a2-1.1,0,'peaton')}
  // ciclistas: 1.50 m de separación o esperar detrás (art. 8, fr. V, y art. 17)
  v.sigue=0;for(const b of BK){if(b.v===v||b.lane&&!v.tn)continue;const rx=b.x-v.x,rz=b.z-v.z,al=rx*sx+rz*cz,la=-(rx*cz-rz*sx);if(al<-(v.L/2+3)||al>46||Math.abs(la)>7)continue;const bs=b.vx*sx+b.vz*cz,hl=v.L/2;
   if(v.bk||v.tn){if(al>0&&al<14&&Math.abs(la)<W/2+.8)near(al-hl-1.2,Math.max(0,bs),b);continue}
   if(b.dn){if(al>0&&al<24&&Math.abs(la)<W/2+1.6)near(al-hl-2.2,0,b);continue}
   const qt=bs<.4&&v.q>9||v.lento>R.time,nd=W/2+.3+(qt?(v.q>14||v.apr>R.time?.40:.85):v.lg?1.56:v.mg),izq=la>=-.2,tl=v.lat+la+(izq?-nd:nd);
   if(qt){if(v.q>9)v.lento=R.time+4;if(v.q>14)v.apr=R.time+4;vd=Math.min(vd,1.5)}
   if(al>hl+.7){if(Math.abs(la)<nd-.05){if(al<28&&!v.fl&&cabeLat(v,tl,rem,A)){lt=izq?Math.min(lt,tl):Math.max(lt,tl);pass=1}near(al-hl-(v.lg?2.4:1.3),Math.max(0,bs),b);if(al<18){v.sigue=1;if(!v.lg){v.w8p=(v.w8p||0)+dt;if(v.w8p>2.4&&v.hn<=0&&b.pl){v.hn=4+Math.random()*5;emit('horn',[v.x,v.z,v.ty])}}}}else{pass=1;lt=v.lt;if(al<20)vd=Math.min(vd,Math.max(bs,0)+6)}}
   else{pass=1;lt=v.lt;vd=Math.min(vd,Math.max(bs,0)+6);if(Math.abs(la)<nd-.3){if(cabeLat(v,tl,rem,A))lt=tl;else if(al>-hl*.5)vd=Math.min(vd,Math.max(.6,bs-1.4))}}
   if(b.pl){const cl=Math.abs(la)-W/2-.3;v.cl=cl;if(cl<1.05&&cl>-.1&&Math.abs(al)<hl+.6&&!(v.nm>R.time-6)&&Math.abs(v.v-bs)>2.6){v.nm=R.time;P.near++;P.adr=Math.min(1,P.adr+.22);P.score+=12*mult();emit('near',cl)}}}
  if(!v.sigue)v.w8p=0;v.lt=pass?lt:0;
  // conductor inteligente (IDM): distancia razonable con el de adelante (art. 8, fr. VII)
  v.ld=typeof lead==='object'?(lead.pl||lead.bk?'bici':'auto'):lead;const a0=big?1.1:moto?2.6:1.8,b0=2.8,s0=v.bk?1:moto?1.4:2,T=v.bk?1:v.lg?(big?1.7:moto?1.2:1.4):.95,u=v.v;let a=a0*(1-Math.pow(u/Math.max(vd,.1),4));if(gap<110){const ss=s0+Math.max(0,u*T+u*(u-lv)/(2*Math.sqrt(a0*b0)));a-=a0*(ss/Math.max(gap,.12))**2}a=clamp(a,-8.5,a0);
  if(a<-6.4&&u>4&&lead&&lead.pl&&!(v.hc>R.time)){v.hc=R.time+6;emit('horn',[v.x,v.z,v.ty])}// claxon: solo para evitar un choque
  v.v=Math.max(0,u+a*dt);v.br=lerp(v.br,a<-.7||v.v<.2&&gap<4?1:0,.2);v.s+=v.v*dt;v.wr+=v.v/(vt.rw||.33)*dt;v.hn-=dt;
  const l0=v.lat,lm=dt*(v.fl?.9:Math.min(1.25,.15+.24*v.v));v.lat+=clamp((v.lt-v.lat)*(1-Math.exp(-dt*2.2)),-lm,lm);if(v.v<.3&&!v.fl)v.lat=l0;v.lv=dt?(v.lat-l0)/dt:0;
  if(!v.tn){if(v.s>=v.e.L-v.e.tr[v.dir>0?1:0]-.05){if(!v.nx.end)beginTurn(v);else v.dead=1}}
  else if(v.s>=v.tn.L){const t=v.tn,j=TURN.indexOf(v);if(j>=0)TURN.splice(j,1);v.e=t.e;v.dir=t.dir;v.k=t.k;v.s=t.dir>0?Math.min(t.e.tr[0],t.e.L*.45):Math.min(t.e.tr[1],t.e.L*.45);v.tn=null;v.nx=t.n2||null;v.lt=0;v.lat=0;v.alN=null;v.alt=0;v.sgT=0;v.fs=0;reg(v)}
  place(v,dt);
  // choque con la bici
  if(!P.down&&P.stun<=0){const hx=P.x+fx*.35-v.x,hz=P.z+fz*.35-v.z,l=hx*sx+hz*cz,w=hx*cz-hz*sx;if(Math.abs(l)<v.L/2+.32&&Math.abs(w)<W/2+.20){const rv=Math.hypot(Math.sin(v.yaw)*v.v-fx*P.v,Math.cos(v.yaw)*v.v-fz*P.v);if(rv>2.4)crash('trafico',clamp(rv/7,.6,1.8));else{P.v*=.3;P.x+=(w>0?cz:-cz)*.06;P.z+=(w>0?-sx:sx)*.06}v.v=Math.min(v.v,1);if(!(v.hc>R.time)){v.hc=R.time+2.5;emit('horn',[v.x,v.z,v.ty])}}}}}
