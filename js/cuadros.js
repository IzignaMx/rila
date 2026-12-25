'use strict';
/* ===== Ciudad por cuadros de 1024 m: se cargan y se sueltan alrededor de la bici =====
 Coordenadas locales: las del mapa menos el origen O, que se fija al empezar cada recorrido.
 Etapas de un cuadro: calles (st 1), reglas de cruce (r) y muros (m). Todo corre por partes, con tope de tiempo por cuadro de imagen. */
const TT=1024,TL=new Map(),RAW=new Map(),LEV=new Map(),O_=[0,0],DATOS='datos/',tk=(i,j)=>(i+512)*2048+j+512,tI=x=>Math.floor(x/TT);
const MG={};// mapa general: contorno, alcaldías, avenidas y relieve lejano
C.names=[];C.N={};C.E=new Set();C.rg=[];C.lm={};C.bus=[];C.eco=[];const NMI=new Map();
const nombre=s=>{s=s.replace(/^Avenida (?=Paseo|Eje |Calzada)/,'').replace(/^Avenida /,'Av. ').replace(/^Calzada /,'Calz. ').replace(/^(Boulevard|Bulevar) /,'Blvd. ').replace(/^Privada /,'Priv. ').replace(/^Cerrada /,'Cda. ').replace(/^Calle (?=\D)/,'');let i=NMI.get(s);if(i===undefined){NMI.set(s,i=C.names.length);C.names.push(s)}return i};
async function lee(r){const b=await new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(),n=new DataView(b).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o=(4+n+3)&~3,A={},K={b:Int8Array,B:Uint8Array,h:Int16Array,H:Uint16Array,I:Uint32Array};for(const[k,t,p,l]of h.a)A[k]=new K[t](b,o+p,l);return{h,A}}
const pide=async(u,n=4)=>{for(let i=0;;i++)try{const r=await fetch(DATOS+u);if(!r.ok)throw Error(u+' '+r.status);return await(u.endsWith('.json')?r.json():lee(r))}catch(e){if(i>=n)throw e;await new Promise(q=>setTimeout(q,400*2**i))}};
const pols=(A,k,s,ox,oz)=>{const N=A[k+'n'],X=A[k+'x'],Y=A[k+'y'],r=[];let i=0;for(const n of N){const p=[];let x=0,y=0;for(let j=0;j<n;j++,i++){x+=X[i];y+=Y[i];p.push([x*s+ox,y*s+oz])}r.push(p)}return r};
const RAW_={n:260};
/* descarga con reintentos; guarda los 260 cuadros más recientes en crudo */
function crudo(i,j){const k=tk(i,j);let q=RAW.get(k);if(q){RAW.delete(k);RAW.set(k,q);return q}q=MG.hay.has(k)?pide(`t/${i}_${j}.bin`).then(v=>q.v=v,e=>{RAW.delete(k);q.mal=1;q.t=performance.now()}):Promise.resolve();q.k=k;q.n0=performance.now();if(!MG.hay.has(k))q.v=null;RAW.set(k,q);if(RAW.size>RAW_.n)for(const[a,b]of RAW){if(!TL.has(a)&&!LEV.has(a)&&performance.now()-b.n0>9000){RAW.delete(a);if(RAW.size<=RAW_.n-40)break}}return q}
/* ---------- versión ligera: solo la red de calles. La usan el motor, las rutas y el mapa ---------- */
function leve(i,j){const k=tk(i,j);let L=LEV.get(k);if(L)return L;const q=crudo(i,j);if(!q.v)return null;const{h,A}=q.v,ox=i*TT-O_[0],oz=j*TT-O_[1],nm=h.n.map(nombre),E=[],ti=((i-MG.caja[0])*64+j-MG.caja[1])*4096;
 pols(A,'e',.1,ox,oz).forEach((P,n)=>{const f=A.ef[n],c0=A.ec[n],e={i:ti+n,a:A.ni[A.ea[n]],b:A.ni[A.eb[n]],c:c0===5?2:c0===6?0:c0,ow:A.eo[n],ln:A.eo[n]?A.el[n]:A.el[n]*2,hw:A.eh[n]/10,nm:A.em[n]<0?-1:nm[A.em[n]],gl:f&4?1:0,lk:f&16?1:0,vr:c0===5?1:0,sv:c0===6?1:0,nb:A.en_[n],lay:A.ey_[n],kb:A.ek[n],mv:A.ev[n],P,tr:[0,0],stp:[],bx:[0,0],sl:[1.2,1.2],cul:[0,0]};
  e.cu=[0];for(let q=1;q<P.length;q++)e.cu.push(e.cu[q-1]+Math.hypot(P[q][0]-P[q-1][0],P[q][1]-P[q-1][1]));e.L=e.cu[P.length-1];if(e.L<.5||f&2&&(e.vr||e.L>260))return;e.up=f&1&&e.lay>0&&(c0===1||c0===2||c0===5)?1:0;e.li=e.L;E.push(e)});
 L={i,j,ox,oz,h,A,E};LEV.set(k,L);return L}
/* red de calles entre dos puntos: elipse de cuadros. Devuelve cuando está lista */
const RG={k:new Set(),n:new Map(),x:new Map()};
function redCuadros(ax,az,bx,bz,fa){const d=Math.hypot(ax-bx,az-bz),R=d*(fa||(d>9000?1.07:1.22))+2000,S=[];const a=tI((ax+bx)/2+O_[0]),b=tI((az+bz)/2+O_[1]),n=Math.ceil(R/2/TT)+1;for(let i=a-n;i<=a+n;i++)for(let j=b-n;j<=b+n;j++){const x=(i+.5)*TT-O_[0],z=(j+.5)*TT-O_[1];if(MG.hay.has(tk(i,j))&&Math.hypot(x-ax,z-az)+Math.hypot(x-bx,z-bz)<R+TT*.8)S.push([i,j])}return S}
function redMete(i,j){const k=tk(i,j);if(RG.k.has(k))return true;const L=leve(i,j);if(!L)return!MG.hay.has(k);RG.k.add(k);const{A,ox,oz}=L;for(let n=0;n<A.ni.length;n++)RG.x.set(A.ni[n],[A.nx[n]/10+ox,A.ny[n]/10+oz]);for(const e of L.E)for(const n of[e.a,e.b]){let q=RG.n.get(n);if(!q)RG.n.set(n,q=[]);q.push(e)}return true}
async function red(ax,az,bx,bz,fa){if(RG.k.size>420)podaRed(G.rt||{n:[]});const S=redCuadros(ax,az,bx,bz,fa);RAW_.n=Math.max(260,S.length+80);await Promise.all(S.map(([i,j])=>crudo(i,j)));let t=performance.now();for(const[i,j]of S){redMete(i,j);if(performance.now()-t>8){await new Promise(r=>setTimeout(r));t=performance.now()}}}
/* tras trazar una ruta larga, conserva solo la red a menos de 1.3 km de ella */
function podaRed(rt){const ok=new Set();for(let i=0;i<rt.n.length;i+=6){const a=tI(rt.n[i][0]+O_[0]),b=tI(rt.n[i][1]+O_[1]);for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)ok.add(tk(a+u,b+v))}const k0=[...RG.k].filter(k=>ok.has(k)||TL.has(k));RG.k.clear();RG.n.clear();RG.x.clear();for(const k of k0)redMete(Math.floor(k/2048)-512,k%2048-512);for(const k of[...LEV.keys()])if(!RG.k.has(k)&&!TL.has(k))LEV.delete(k);RAW_.n=260}
const redCalles=(...a)=>red(...a);// alias: el mapa usa «red» para redibujar
/* calle más cercana en la versión ligera; exige que los cuadros vecinos ya estén descargados */
function cerca(x,z,o={}){let b=null,bs=1e9;const a=tI(x+O_[0]),c=tI(z+O_[1]);for(let i=a-1;i<=a+1;i++)for(let j=c-1;j<=c+1;j++){if(Math.hypot(Math.max(0,i*TT-O_[0]-x,x-(i+1)*TT+O_[0]),Math.max(0,j*TT-O_[1]-z,z-(j+1)*TT+O_[1]))>(o.R||420))continue;const L=leve(i,j);if(L)for(const e of L.E){if(e.up||e.L<9||o.car&&e.c>2||o.bici&&(e.nb||e.vr))continue;const P_=e.P,pe=(o.car||e.c<3?0:14)+(e.sv?o.car?45:10:0);for(let q=1;q<P_.length;q++){const A=P_[q-1],B=P_[q],dx=B[0]-A[0],dz=B[1]-A[1],t=clamp(((x-A[0])*dx+(z-A[1])*dz)/(dx*dx+dz*dz||1),0,1),px=A[0]+dx*t,pz=A[1]+dz*t,d=Math.hypot(x-px,z-pz)+pe;if(d<bs&&(!o.cov||inCov(px,pz,o.cov))){bs=d;b={e,s:e.cu[q-1]+t*(e.cu[q]-e.cu[q-1]),px,pz,d}}}}}return b||o.R?b:cerca(x,z,{...o,R:1500})}
const cercaYa=async(x,z,o)=>{const a=tI(x+O_[0]),c=tI(z+O_[1]),L=[];for(let i=a-1;i<=a+1;i++)for(let j=c-1;j<=c+1;j++)L.push(crudo(i,j));await Promise.all(L);return cerca(x,z,o)||cerca(x,z,{...o,R:1500})};
/* ---------- mapa general ---------- */
async function loadCity(){const[m,l]=await Promise.all([pide('mapa.bin'),pide('cuadros.json')]),{h,A}=m,s=h.paso;MG.hay=new Set(l.map(q=>tk(q[0],q[1])));MG.den=new Set(l.filter(q=>q[3]).map(q=>tk(q[0],q[1])));MG.caja=h.caja;MG.alc=h.alc;MG.h=h;MG.A=A;MG.s=s;
 MG.c=pols(A,'c',s,0,0)[0];MG.al=pols(A,'a',s,0,0).map((P,i)=>({P,i:A.ai[i],b:bbox(P)}));const[rx,rz,nx,ny,st]=h.rel,r=new Float32Array(nx*ny);for(let j=0;j<ny;j++){let v=0;for(let i=0;i<nx;i++){v+=A.r[j*nx+i];r[j*nx+i]=v-Y0}}MG.r={rx,rz,nx,ny,st,r};
 const[gx,gy,mp,W_,H_]=h.geo;C.ll=(x,z)=>{x+=O_[0];z+=O_[1];const X=(x/mp+W_/2+gx)/(256*131072),Y=(z/mp+H_/2+gy)/(256*131072);return[Math.atan(Math.sinh(PI*(1-2*Y)))*180/PI,X*360-180]};C.xz=(la,lo)=>{const r=la*PI/180,X=(lo+180)/360*256*131072-gx,Y=(.5-Math.log(Math.tan(r)+1/Math.cos(r))/TAU)*256*131072-gy;return[(X-W_/2)*mp-O_[0],(Y-H_/2)*mp-O_[1]]};C.isRF=e=>C.names[e.nm]==='Paseo de la Reforma';
 pide('lugares.json').then(v=>{MG.lug=v;const g=MG.cg=new Map();v.colonias.forEach((c,i)=>{if(c[0]==='Pequeño Seúl'||c[0]==='Zona Rosa')return;const k=tk(Math.floor(c[2]/1200),Math.floor(c[3]/1200));let a=g.get(k);a?a.push(c):g.set(k,[c])})}).catch(()=>{})}
const relLejos=(x,z)=>{const q=MG.r,u=clamp((x+O_[0]-q.rx)/q.st,0,q.nx-1.001),v=clamp((z+O_[1]-q.rz)/q.st,0,q.ny-1.001),i=u|0,j=v|0,f=u-i,g=v-j,k=j*q.nx+i,r=q.r;return lerp(lerp(r[k],r[k+1],f),lerp(r[k+q.nx],r[k+q.nx+1],f),g)};
/* alcaldía y colonia de un punto */
const alcC=new Map(),alcAt=(x,z)=>{x+=O_[0];z+=O_[1];const k=tk(Math.floor(x/160),Math.floor(z/160));let v=alcC.get(k);if(v===undefined){v=-1;for(const a of MG.al)if(x>=a.b[0]&&x<=a.b[2]&&z>=a.b[1]&&z<=a.b[3]&&pip(a.P,x,z)){v=a.i;break}alcC.set(k,v)}return v};
function colonia(x,z){x+=O_[0];z+=O_[1];if(!MG.cg)return'';let b='',bd=1300;const a=Math.floor(x/1200),c=Math.floor(z/1200);for(let i=a-1;i<=a+1;i++)for(let j=c-1;j<=c+1;j++)for(const q of MG.cg.get(tk(i,j))||[]){const d=Math.hypot(q[2]-x,q[3]-z);if(d<bd){bd=d;b=q[0]}}return b}
/* dentro de la ciudad, con margen m (negativo: basta que alguna orilla toque) */
const dentro=(x,z)=>MG.den.has(tk(tI(x),tI(z)))||pip(MG.c,x,z);
function inCov(x,z,m=0){x+=O_[0];z+=O_[1];if(!m)return dentro(x,z);const a=dentro(x-m,z)+dentro(x+m,z)+dentro(x,z-m)+dentro(x,z+m);return m>0?a===4&&dentro(x,z):a>0||dentro(x,z)}
/* ---------- zonas: definen fachadas, colores y cuánta gente hay ---------- */
const ZAL={'Azcapotzalco':3,'Benito Juárez':2,'Coyoacán':2,'Cuajimalpa de Morelos':2,'Cuauhtémoc':3,'Miguel Hidalgo':1,'Álvaro Obregón':3};
const zC=new Map();function zona(x,z){const k=tk(Math.floor((x+O_[0])/64),Math.floor((z+O_[1])/64));let v=zC.get(k);if(v===undefined){const[la,lo]=C.ll(x,z);if(la>19.4243&&la<19.4455&&lo>-99.1475&&lo<-99.1235)v=0;else if(la>19.408&&la<19.4268&&lo<-99.1768&&lo>-99.205)v=5;else if(la>19.4&&la<19.4243&&lo<=-99.1540&&lo>-99.1768)v=2;else if(la>=19.4243&&la<19.4390&&lo<=-99.1475&&lo>-99.1768)v=(la-19.4236)*.0267<(lo+99.1757)*.0114?1:4;else{const a=alcAt(x,z);v=a<0?6:ZAL[MG.alc[a]]??6;if(MG.alc[a]==='Tlalpan'&&la>19.27)v=2;if(MG.alc[a]==='Miguel Hidalgo'&&la>19.447)v=3}zC.set(k,v)}return v}
/* ---------- relieve ---------- */
let hT_=null,hi=1e9,hj=1e9;const Tde=(x,z)=>{const i=Math.floor(x/TT),j=Math.floor(z/TT);if(i!==hi||j!==hj){hi=i;hj=j;hT_=TL.get(tk(i+O_[0]/TT,j+O_[1]/TT));if(!hT_||!hT_.HG){hi=1e9;return null}}return hT_};
const HN=TT/GC+1;function Hg(x,z){const T=Tde(x,z);if(!T)return relLejos(x,z);const u=(x-T.ox)/GC,v=(z-T.oz)/GC,i=Math.min(u|0,HN-2),j=Math.min(v|0,HN-2),f=u-i,g=v-j,q=j*HN+i,H=T.HG,a=H[q],b=H[q+1],c=H[q+HN],d=H[q+HN+1];return f>=g?a+(b-a)*f+(d-b)*g:a+(d-c)*f+(c-a)*g}
function water0(x,z){const T=Tde(x,z);if(!T)return-1;const u=(x-T.ox)/GC,v=(z-T.oz)/GC,i=Math.min(u|0,HN-2),j=Math.min(v|0,HN-2),f=u-i,g=v-j,q=j*HN+i,H=T.HB;return lerp(lerp(H[q],H[q+1],f),lerp(H[q+HN],H[q+HN+1],f),g)-Hg(x,z)}
const vn=(x,z,c)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(hash(i,j,c),hash(i+1,j,c),u),lerp(hash(i,j+1,c),hash(i+1,j+1,c),u),v)-.5};
/* ---------- puentes: altura sobre el terreno a lo largo de la calle ---------- */
const RMP=.085;function elev(e,s){const h=e.hz;if(!h)return 0;const a=h[0],b=h[1];return e.up?Math.min(h[2],a+s*RMP,b+(e.L-s)*RMP):Math.max(0,a-s*h[2],b-(e.L-s)*h[2])}
function enE(e,x,z){let bd=1e9,s=0;for(let j=1;j<e.P.length;j++){const a=e.P[j-1],b=e.P[j],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);if(d<bd){bd=d;s=e.cu[j-1]+t*(e.cu[j]-e.cu[j-1])}}return[s,bd]}
/* superficie elevada bajo la bici, según la altura que ya trae */
function piso(x,z,el){let b=null;for(const[e]of rGrid.at(x,z)){if(!e.hz)continue;const[s,d]=enE(e,x,z);if(d>e.hw+.2)continue;const h=elev(e,s);if(h>=el+.9||h<=.02)continue;if(!b||h>b.h+.35||h>b.h-.35&&d-e.hw<b.d-b.e.hw)b={e,s,d,h}}return b}
/* ---------- decodifica un cuadro ---------- */
function*calles(T,L){const{h,A}=L,ox=T.ox,oz=T.oz,ax=T.i*TT,az=T.j*TT;const g=new Float32Array(1089);for(let j=0;j<33;j++){let v=0;for(let i=0;i<33;i++){v+=A.hz[j*33+i];g[j*33+i]=(v+h.h0)/10-Y0}}T.g32=g;const HG=new Float32Array(HN*HN),HB=new Float32Array(HN*HN);
 for(let j=0;j<HN;j++){for(let i=0;i<HN;i++){const u=i/4,v=j/4,a=Math.min(u|0,31),b=Math.min(v|0,31),f=u-a,k=v-b,q=b*33+a,y=lerp(lerp(g[q],g[q+1],f),lerp(g[q+33],g[q+34],f),k),x=ax+i*GC,z=az+j*GC;HG[j*HN+i]=y+vn(x/29,z/29,1)*.15+vn(x/13,z/13,2)*.055;HB[j*HN+i]=y+vn(x/95,z/95,3)*.12}if(j%16===15)yield}
 T.HG=HG;T.HB=HB;hi=1e9;T.E=L.E;
 for(let n=0;n<A.ni.length;n++){const id=A.ni[n];let N=C.N[id];if(!N)N=C.N[id]={id,x:A.nx[n]/10+ox,z:A.ny[n]/10+oz,sig:A.ns[n],e:[],fq:[],u:0,h:0};N.u++}yield;let c=0;
 for(const e of T.E){C.E.add(e);C.N[e.a].e.push(e);C.N[e.b].e.push(e);for(let j=1;j<e.P.length;j++){const a=e.P[j-1],b=e.P[j];rGrid.add(Math.min(a[0],b[0])-14,Math.min(a[1],b[1])-14,Math.max(a[0],b[0])+14,Math.max(a[1],b[1])+14,[e,j])}if(++c%60===0)yield}yield;
 const H=pols(A,'h',.1,ox,oz);T.BL=pols(A,'m',.1,ox,oz).map((P,i)=>{const u=A.mt[i];return{P,u,t:u===1?1:u===2||u===5||u===6||u===9?2:0,h:[],b:bbox(P),i:(T.i*131+T.j*7919+i)|0,T}});H.forEach((p,i)=>T.BL[A.hi[i]].h.push(p));
 for(const b of T.BL){let m=0,pe=0;b.an=0;b.P.forEach((p,i)=>{const q=b.P[(i+1)%b.P.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(orilla(T,p,q))return;pe+=l;if(l>m){m=l;b.an=Math.atan2(q[1]-p[1],q[0]-p[0])}});b.ar=Math.abs(area2(b.P));b.an2=2*b.ar/(pe||1);if(!b.t&&b.an2<7.5)b.t=3;b.bl=0;const x=(b.b[0]+b.b[2])/2,z=(b.b[1]+b.b[3])/2;b.zn=zona(x,z);kGrid.add(...b.b,b);if(++c%40===0)yield}yield;
 const capa=(k,gr)=>{const l=pols(A,k,.1,ox,oz).map(P=>({P,b:bbox(P),h:[]}));pols(A,k+'h',.1,ox,oz).forEach((p,i)=>l[A[k+'i'][i]].h.push(p));for(const o of l){o.big=o.b[2]-o.b[0]>32||o.b[3]-o.b[1]>32;gr&&gr.add(...o.b,o)}return l};T.G=capa('g',gGrid);T.W=capa('w',wGrid);T.S=capa('s');yield;
 const pts=k=>Array.from(A[k+'x'],(x,i)=>[x/10+ox,A[k+'y'][i]/10+oz]);T.tr=pts('tr');T.bu=pts('bu');T.ec=pts('ec');T.to=pts('to');T.tw=pts('tw');T.me=pts('me');T.ga=pts('ga');T.an_=pols(A,'p',.1,ox,oz);vias(T,A);for(const t of T.tr)C.tg.add(t[0]-5,t[1]-5,t[0]+5,t[1]+5,t);T.st=1}
C.tg=new Grid(16);
/* lados de una manzana que coinciden con la orilla del cuadro: no llevan guarnición ni casas */
const orilla=(T,p,q)=>{const e=.12,x0=T.ox,z0=T.oz,x1=x0+TT,z1=z0+TT;return Math.abs(p[0]-x0)<e&&Math.abs(q[0]-x0)<e||Math.abs(p[0]-x1)<e&&Math.abs(q[0]-x1)<e||Math.abs(p[1]-z0)<e&&Math.abs(q[1]-z0)<e||Math.abs(p[1]-z1)<e&&Math.abs(q[1]-z1)<e};
/* ---------- edificios: huellas de OpenStreetMap, Google y Microsoft; al frente de los predios, bardas ---------- */
const mide=(b)=>{b.b=bbox(b.P);b.c=cen(b.P);let g=1e9,m=-1e9;for(const p of b.P){const h=Hg(p[0],p[1]);g=Math.min(g,h);m=Math.max(m,h)}b.g=g+.15;b.H+=Math.min(4,(m-g)*.7);return b};
function*casas(T,L){const{A,h}=L,bn=h.bn||{},P=pols(A,'b',.1,T.ox,T.oz),id=(T.i*977+T.j*31)*8192|0;T.B=[];let n=0;
 for(let i=0;i<P.length;i++){const b=mide({P:P[i],H:A.bh[i]/10,i:id+i,n:bn[i]||'',k:A.bk[i]&15,co:A.bk[i]>>5&1,T});b.z=zona(...b.c);T.B.push(b);bGrid.add(...b.b,b);const q=blkAt(...b.c);if(q)q.bl+=Math.abs(area2(b.P));if(++n%40===0)yield}
 yield*bardas(T,id+4e6);yield*bardasO(T,id+5e6);
 for(const b of T.BL)if(!b.t&&b.ar>3e4&&b.bl<b.ar*.12&&b.u!==7&&b.u!==3&&b.u!==4&&b.u!==23){b.t=2;b.u=5}
 T.st=2}
/* ---------- reglas de un cuadro: recortes de esquina, nombres, puentes y preferencias ---------- */
const raiz=N=>{let g=N;while(g.g&&g.g!==g)g=g.g;return g};
function*reglas(T){let n=0;const E=T.E,NS=new Set();for(const e of E){NS.add(C.N[e.a]);NS.add(C.N[e.b])}
 for(let it=0;it<4;it++){for(const e of E){if(e.nm>=0||e.c>2||e.sv)continue;let bs=it<2?.93:.74,b=-1;for(const n of[e.a,e.b]){const d=endDir(e,n);for(const f of C.N[n].e){if(f===e||f.nm<0||f.c!==e.c)continue;const g=endDir(f,n),k=-(d[0]*g[0]+d[1]*g[1]);if(k>bs){bs=k;b=f.nm}}}if(b>=0)e.nm=b}yield}
 // alturas de los puentes
 const U_=E.filter(e=>e.up);if(U_.length){for(const e of U_)for(const n of[e.a,e.b]){const N=C.N[n],H=5.8*Math.max(1,Math.max(...N.e.map(f=>f.up?f.lay:0))),su=N.e.filter(f=>!f.up&&f.c<3);if(!su.length){N.h=N.e.filter(f=>f.c<3).length>1?H:0;continue}const f=su[0];N.h=0;if(su.length===1&&f.L>24&&f.c>0&&N.e.filter(q=>q.up).length===1){N.h=Math.min(H,.07*(f.L-8))}}
  for(let k=0;k<5;k++)for(const e of U_){const a=C.N[e.a],b=C.N[e.b];a.h=Math.min(a.h,b.h+RMP*e.L);b.h=Math.min(b.h,a.h+RMP*e.L)}
  for(const e of U_){const a=C.N[e.a],b=C.N[e.b];e.hz=[a.h,b.h,Math.max(5.8*Math.max(1,e.lay),a.h,b.h)];for(const N of[a,b])if(N.h>0)for(const f of N.e)if(!f.up&&f.c<3){const g=f.hz||[0,0,.07],k=f.a===N.id?0:1;g[k]=N.h;g[2]=Math.max(.05,N.h/Math.max(8,f.L-6));f.hz=g}}}
 for(const e of E){base(e);if(++n%80===0)yield}
 // los semáforos a menos de 40 m comparten ciclo
 for(const e of E){const a=C.N[e.a],b=C.N[e.b];if(e.c<3&&a.sig&&b.sig&&e.L<40){const p=raiz(a),q=raiz(b);if(p!==q){p.g=q;q.ref=undefined;(q.mm=q.mm||[q]).push(...(p.mm||[p]))}}}yield;
 for(const N of NS){N.k=0;N.ring=false;N.mx=0;for(const e of N.e){if(e.c>2)continue;N.k++;if(e.gl)N.ring=true;base(e);N.mx=Math.max(N.mx,e.rk)}if(++n%120===0)yield}
 for(const e of E){recorta(e);const ga=raiz(C.N[e.a]),gb=raiz(C.N[e.b]);e.li=e.L-e.tr[0]-e.tr[1];{const k=e.L<18||e.li<11?1.2:5.6;e.sl=[k,k]}e.in=e.c<3&&e.li<9&&(ga===gb||e.li<5)?1:0;e.bx=[0,0];if(e.c<3)for(const k of[0,1])if(C.N[k?e.b:e.a].sig&&(k||!e.ow)&&e.li>36&&(e.c>0||e.dl)&&!e.vr){e.bx[k]=1;e.sl[k]=9.2}if(++n%60===0)yield}
 for(const p of T.bu){const n=findRoad(p[0],p[1]);if(!n||n.d>n.e.hw+9)continue;const e=n.e,q=onE(e,n.s),dir=e.ow||((p[0]-q.x)*-q.dz+(p[1]-q.z)*q.dx)>0?1:-1,s=dir>0?n.s:e.L-n.s,a=e.tr[dir>0?0:1]+16,b=e.L-e.tr[dir>0?1:0]-13;if(b>a)e.stp.push({s:clamp(s,a,b),dir})}
 for(const p of T.to){const n=nearRoad(p[0],p[1]);if(n&&n.d<n.e.hw+3&&n.s>9&&n.s<n.e.L-9&&!n.e.vr)n.e.tope=n.s}yield;
 for(let k=0,ch=1;ch&&k<8;k++){ch=0;for(const e of E)if(e.c<3)for(const d of e.ow?[1]:[0,1])if(!e.cul[d]){const N=C.N[d?e.b:e.a];if(inCov(N.x,N.z,60)&&!options({e,dir:d?1:-1,ty:0,k:0}).length){e.cul[d]=1;ch=1}}yield}
 T.r=1}
function recorta(e){e.tr=[trim(e,e.a),trim(e,e.b)];if(e.tr[0]+e.tr[1]>e.L*.86){const k=e.L*.86/(e.tr[0]+e.tr[1]);e.tr[0]*=k;e.tr[1]*=k}}
/* datos propios de cada calle: límite de velocidad, jerarquía y ciclovía */
const PRIM=/Reforma|Insurgentes|Av\. Chapultepec|Av\. Cuauhtémoc|Eje |Av\. Juárez|Av\. Hidalgo|Bucareli|20 de Noviembre|Pino Suárez|Izazaga|Arcos de Belén|Circuito Interior|Calz\. de Tlalpan|Viaducto|Periférico/,CICL=new Set(['Av. Juárez','20 de Noviembre','José María Pino Suárez','Av. Insurgentes Sur','Av. Insurgentes Centro','Av. Chapultepec','Av. Bucareli','5 de Febrero','Isabel la Católica','Av. Cuauhtémoc','Av. Balderas']);
function base(e){if(e.rk)return;const nm=C.names[e.nm]||'',q=onE(e,e.L/2),z=zona(q.x,q.z),p=e.c===2||e.c===1&&PRIM.test(nm),rf=C.isRF(e),lat=rf&&e.hw<=3.7;e.z=z;e.bk=e.c<3&&!e.gl&&!e.vr&&!e.sv&&e.L>26&&e.hw>=3.5?(e.kb&1?1:e.kb&2?(e.ow?-1:1):rf&&z!==6?(e.ln<=2?-1:0):CICL.has(nm)&&z<5&&Math.abs(q.z+O_[1])<1700?1:0):0;e.dl=e.bk?2.1:0;if(e.dl&&e.ow)e.ln=Math.max(1,Math.min(e.ln,Math.floor((e.hw*2-(e.c===0&&e.hw>=4.1?4:2.1))/2.7)));
 e.kmh=e.vr?80:p&&!lat?50:e.c===1?40:e.sv?20:z===3||z===5?40:30;e.vm=e.kmh/3.6;e.mb=/Insurgentes/.test(nm)&&e.ow&&e.ln>2&&e.c===2?1:0;e.rk=(e.vr?40:p?30:e.c===1?20:e.sv?4:10)+Math.min(9,e.hw)+(e.ow?0:.5)}
/* ---------- soltar lo que quedó lejos ---------- */
function suelta(T){const k=tk(T.i,T.j);TL.delete(k);hi=1e9;if(T.mesh)freeMesh(T.mesh);if(T.suelo)freeMesh(T.suelo);if(T.lm){freeMesh(T.lm);MD.lmR=MD.lmR.filter(g=>g.m!==T.lm)}C.rg=C.rg.filter(r=>r.T!==T);T.mc=null;sueltaV(T);
 for(const e of T.E||[]){C.E.delete(e);for(const n of[e.a,e.b]){const N=C.N[n];if(N){const i=N.e.indexOf(e);if(i>=0)N.e.splice(i,1)}}for(let j=1;j<e.P.length;j++){const a=e.P[j-1],b=e.P[j];rGrid.rem(Math.min(a[0],b[0])-14,Math.min(a[1],b[1])-14,Math.max(a[0],b[0])+14,Math.max(a[1],b[1])+14,o=>o[0]===e)}e.rk=0;e.hz=null;e.cul=[0,0];e.stp=[];e.tr=[0,0];e.tope=0}
 if(T.st>0){const L=RAW.get(k);if(L&&L.v)for(const id of L.v.A.ni){const N=C.N[id];if(N&&--N.u<=0)delete C.N[id]}}
 for(const b of T.BL||[])kGrid.rem(...b.b,o=>o===b);for(const b of T.B||[])bGrid.rem(...b.b,o=>o===b);for(const o of T.G||[])gGrid.rem(...o.b,q=>q===o);for(const o of T.W||[])wGrid.rem(...o.b,q=>q===o);for(const t of T.tr||[])C.tg.rem(t[0]-5,t[1]-5,t[0]+5,t[1]+5,q=>q===t)}
Grid.prototype.rem=function(x0,z0,x1,z1,f){for(let i=Math.floor(x0/this.s);i<=Math.floor(x1/this.s);i++)for(let j=Math.floor(z0/this.s);j<=Math.floor(z1/this.s);j++){const k=this.k(i*this.s,j*this.s),a=this.m.get(k);if(a){const b=a.filter(o=>!f(o));b.length?this.m.set(k,b):this.m.delete(k)}}};
/* fija el origen local cerca de un punto del mapa y vacía la memoria si cambió */
function origen(la,lo){const p=C.xz(la,lo),i=tI(p[0]+O_[0])*TT,j=tI(p[1]+O_[1])*TT;if(TL.size&&Math.hypot(i-O_[0],j-O_[1])<5000)return;vacia();O_[0]=i;O_[1]=j;C.lm={};for(const n in LMF)C.lm[n]=C.xz(...LMF[n])}
function vacia(){TJ=null;JOB=null;for(const[,c]of CH)for(const m of[c.g,c.d,c.t,c.w])freeMesh(m);CH.clear();for(const T of[...TL.values()])suelta(T);LEV.clear();RG.k.clear();RG.n.clear();RG.x.clear();zC.clear();alcC.clear();for(const g of[bGrid,kGrid,rGrid,gGrid,wGrid,C.tg,vGrid,cG])g.m.clear();VE.clear();TRN.length=0;C.N={};C.E.clear();C.rg=[];if(MD.hz){freeMesh(MD.hz);MD.hz=null}}
const LMF={'Ángel de la Independencia':[19.42701,-99.16766],'Diana Cazadora':[19.42446,-99.17173],'Glorieta del Ahuehuete':[19.42946,-99.16220],'Glorieta de los Insurgentes':[19.42337,-99.16245],'Fuente de Cibeles':[19.41967,-99.16650],'Glorieta de las Mujeres que Luchan':[19.43374,-99.15298]};
/* ---------- administración: qué cuadros hacen falta y en qué orden ---------- */
let TJ=null;const RWL={bajo:520,medio:760,alto:1150,ultra:1600},dT=(T,x,z)=>Math.hypot(Math.max(0,T.ox-x,x-T.ox-TT),Math.max(0,T.oz-z,z-T.oz-TT));
const vecinos=(i,j,f)=>{for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const k=tk(i+a,j+b);if(!MG.hay.has(k))continue;const T=TL.get(k);if(!T||!f(T))return false}return true};
function pideT(i,j){const k=tk(i,j);let T=TL.get(k);if(!T&&MG.hay.has(k)){T={i,j,k,ox:i*TT-O_[0],oz:j*TT-O_[1],st:0,r:0,m:0,E:null};TL.set(k,T);crudo(i,j)}return T}
/* un paso de trabajo; ms = tope de tiempo. Devuelve lo que falta cerca */
function streamTiles(px,pz,ms){const t0=performance.now(),RW=RWL[G.ql]||760,ci=tI(px+O_[0]),cj=tI(pz+O_[1]),n=Math.ceil((RW+200)/TT)+1,L=[];let falta=0;
 for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++){const k=tk(i,j);if(!MG.hay.has(k))continue;const d=Math.hypot(Math.max(0,i*TT-O_[0]-px,px-(i+1)*TT+O_[0]),Math.max(0,j*TT-O_[1]-pz,pz-(j+1)*TT+O_[1]));if(d<RW+260)L.push([d,i,j])}
 L.sort((a,b)=>a[0]-b[0]);const NR=Q.near+430;for(const[d,i,j]of L){const T=pideT(i,j);if(d<NR&&!T.r)for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)pideT(i+a,j+b);if(!T.m&&d<RW||!T.r&&d<NR)falta++}
 if(!TJ){let b=null,bp=1e9;for(const T of TL.values()){const d=dT(T,px,pz);let p=1e9,f=null;if(!T.st){const q=RAW.get(T.k)||crudo(T.i,T.j);if(q.mal&&performance.now()-q.t>1500)crudo(T.i,T.j);if(q.v){p=d;f=calles}}else if(!T.r&&d<NR&&vecinos(T.i,T.j,v=>v.st>0)){p=d+1;f=reglas}else if(T.st<2&&d<RW){p=d+40;f=casas}else if(T.st>1&&!T.m&&d<RW){p=d+41;f=muros}if(f&&p<bp){bp=p;b=[T,f]}}if(b){const L=leve(b[0].i,b[0].j);if(L)TJ=b[1](b[0],L)}}
 while(TJ){if(TJ.next().done){TJ=null;break}if(performance.now()-t0>ms)break}
 if(!TJ)for(const T of TL.values())if(dT(T,px,pz)>RW+1500&&!CARS.some(v=>v.e.P&&T.E&&T.E.includes(v.e))){suelta(T);LEV.size>120&&[...LEV.keys()].slice(0,40).forEach(k=>!TL.has(k)&&!RG.k.has(k)&&LEV.delete(k));break}
 return falta}
/* suelo sencillo hasta donde llegan los muros, y la silueta de los cerros */
function sueloT(T){const m=new MB(1200),V_=[],g=T.g32;m.mat=0;for(let j=0;j<33;j++)for(let i=0;i<33;i++){const x=T.ox+i*32,z=T.oz+j*32,b=blkAt(clamp(x,T.ox+.5,T.ox+TT-.5),clamp(z,T.oz+.5,T.oz+TT-.5));m.col=b&&(b.t===1||b.t===2)?b.u===5||b.u===9?[150,138,96,255]:[84,104,58,255]:b?[150,146,138,255]:[96,96,98,255];const k=(a,c)=>g[clamp(c,0,32)*33+clamp(a,0,32)],N=V.norm([k(i-1,j)-k(i+1,j),64,k(i,j-1)-k(i,j+1)]);V_.push(m.v(x,g[j*33+i]-.75,z,...N,x/8,z/8))}for(let j=0;j<32;j++)for(let i=0;i<32;i++){const a=j*33+i;m.q(V_[a],V_[a+33],V_[a+34],V_[a+1])}T.suelo=m.mesh()}
let hzC='';function horizonte(px,pz){const q=MG.r,i0=tI(px+O_[0]),j0=tI(pz+O_[1]),k=i0+'_'+j0;if(k===hzC&&MD.hz)return;hzC=k;const m=new MB(30000),s=Q.near>200?1:2,W=((q.nx-1)/s|0)+1,Z=((q.ny-1)/s|0)+1,V_=[],R=(RWL[G.ql]||760)+250;m.mat=0;const at=(i,j)=>q.r[clamp(j,0,q.ny-1)*q.nx+clamp(i,0,q.nx-1)];
 for(let j=0;j<Z;j++)for(let i=0;i<W;i++){const a=i*s,b=j*s,y=at(a,b),N=V.norm([at(a-s,b)-at(a+s,b),2*s*q.st,at(a,b-s)-at(a,b+s)]);const h=y+Y0,f=clamp((h-2330)/260,0,1);m.col=[lerp(138,62,f),lerp(134,84,f),lerp(126,50,f),255];V_.push(m.v(q.rx+a*q.st-O_[0],y-3,q.rz+b*q.st-O_[1],...N,i,j))}
 for(let j=0;j<Z-1;j++)for(let i=0;i<W-1;i++){const x=q.rx+(i+.5)*s*q.st-O_[0],z=q.rz+(j+.5)*s*q.st-O_[1];if(TL.size&&[...[0,1]].every(()=>{const T=TL.get(tk(tI(x+O_[0]),tI(z+O_[1])));return T&&T.suelo}))continue;if(Math.hypot(x-px,z-pz)<R-300)continue;const a=j*W+i;m.q(V_[a],V_[a+W],V_[a+W+1],V_[a+1])}if(MD.hz)freeMesh(MD.hz);MD.hz=m.mesh()}
