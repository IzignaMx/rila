'use strict';
/* ===== Matemáticas y utilidades WebGL2 (sin dependencias) ===== */
const PI=Math.PI,TAU=PI*2,clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const hash=(a,b=0,c=0)=>{let h=(a*374761393+b*668265263+c*1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
function rng(s){s=(s|0)||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296}}
const angd=(a,b)=>{let d=(a-b)%TAU;return d>PI?d-TAU:d<-PI?d+TAU:d};
const V={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2]),norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]};
const M4={id:()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),
 mul(a,b){const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)o[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];return o},
 persp(f,as,n,r){const t=1/Math.tan(f/2),o=new Float32Array(16);o[0]=t/as;o[5]=t;o[10]=(r+n)/(n-r);o[11]=-1;o[14]=2*r*n/(n-r);return o},
 ortho(l,r,b,t,n,f){const o=new Float32Array(16);o[0]=2/(r-l);o[5]=2/(t-b);o[10]=-2/(f-n);o[12]=-(r+l)/(r-l);o[13]=-(t+b)/(t-b);o[14]=-(f+n)/(f-n);o[15]=1;return o},
 look(e,c,u){const z=V.norm(V.sub(e,c)),x=V.norm(V.cross(u,z)),y=V.cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,e),-V.dot(y,e),-V.dot(z,e),1])},
 inv(m){const o=new Float32Array(16),a=m,b00=a[0]*a[5]-a[1]*a[4],b01=a[0]*a[6]-a[2]*a[4],b02=a[0]*a[7]-a[3]*a[4],b03=a[1]*a[6]-a[2]*a[5],b04=a[1]*a[7]-a[3]*a[5],b05=a[2]*a[7]-a[3]*a[6],b06=a[8]*a[13]-a[9]*a[12],b07=a[8]*a[14]-a[10]*a[12],b08=a[8]*a[15]-a[11]*a[12],b09=a[9]*a[14]-a[10]*a[13],b10=a[9]*a[15]-a[11]*a[13],b11=a[10]*a[15]-a[11]*a[14];const d=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
  o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d;o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d;o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d;o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d;o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d;o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d;o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d;o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d;o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d;o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d;o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d;o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d;o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d;return o},
 trs(x,y,z,yaw=0,pitch=0,roll=0,s=1){const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  // R = Ry*Rx*Rz
  return new Float32Array([(cy*cz+sy*sx*sz)*s,cx*sz*s,(-sy*cz+cy*sx*sz)*s,0,(-cy*sz+sy*sx*cz)*s,cx*cz*s,(sy*sz+cy*sx*cz)*s,0,sy*cx*s,-sx*s,cy*cx*s,0,x,y,z,1])},
 pt:(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]],
 // base ortonormal que lleva el eje +Y local de a->b (huesos, tubos)
 bone(a,b,ref=[0,0,1],s=1){const y=V.norm(V.sub(b,a));let x=V.norm(V.cross(y,ref));const z=V.cross(x,y);return new Float32Array([x[0]*s,x[1]*s,x[2]*s,0,y[0]*s,y[1]*s,y[2]*s,0,z[0]*s,z[1]*s,z[2]*s,0,a[0],a[1],a[2],1])}};
function frustum(m){const p=[];for(let i=0;i<3;i++)for(const s of[1,-1]){const q=[m[3]+s*m[i],m[7]+s*m[4+i],m[11]+s*m[8+i],m[15]+s*m[12+i]],l=Math.hypot(q[0],q[1],q[2]);p.push(q.map(v=>v/l))}return p}
const inFr=(f,x,y,z,r)=>{for(const p of f)if(p[0]*x+p[1]*y+p[2]*z+p[3]<-r)return false;return true};
let gl,EXT={};
const UNITS={uMatA:0,uMatN:1,uFacA:2,uFacN:3,uDecA:4,uDecN:5,uShadow:6,uEnv:7,uRefl:8,uNoise:9,uLeaf:10,uVehA:2,uVehN:3,uDepth:11,uT0:12,uT1:13,uT2:14,uT3:15};
const progs=[];
function prog(vs,fs,def=''){
 const mk=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
 const h='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler2DArrayShadow;precision highp samplerCube;\n'+def+'\n';
 const p=gl.createProgram(),a=mk(gl.VERTEX_SHADER,h+'#define VS\n'+GLSL.common+vs),b=mk(gl.FRAGMENT_SHADER,h+GLSL.common+GLSL.light+fs);gl.attachShader(p,a);gl.attachShader(p,b);
 ['aP','aN','aU','aC','aI0','aI1','aI2','aX'].forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);
 const o={p,a,b,u:{},ok:false};progs.push(o);o.fin=()=>{if(o.ok)return o;if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const e=(gl.getShaderInfoLog(a)||'')+(gl.getShaderInfoLog(b)||'')+(gl.getProgramInfoLog(p)||'');throw Error('Shader: '+e)}
  const i=gl.getUniformBlockIndex(p,'F');if(i!==gl.INVALID_INDEX)gl.uniformBlockBinding(p,i,0);gl.useProgram(p);
  const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let k=0;k<n;k++){const f=gl.getActiveUniform(p,k),nm=f.name.replace('[0]',''),l=gl.getUniformLocation(p,f.name);if(l){o.u[nm]=l;if(nm in UNITS)gl.uniform1i(l,UNITS[nm])}}o.ok=true;return o};return o}
let curP=null;const use=o=>{if(!o.ok)o.fin();if(curP!==o){gl.useProgram(o.p);curP=o}return o.u};
function tex(target,unit,t){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(target,t)}
function mkTex(w,h,ifmt,fmt,type,data,o={}){const t=gl.createTexture(),T=o.arr?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D;gl.activeTexture(gl.TEXTURE0+15);gl.bindTexture(T,t);const lv=o.mip?Math.floor(Math.log2(Math.max(w,h)))+1:1;
 if(o.arr)gl.texStorage3D(T,lv,ifmt,w,h,o.arr);else if(data)gl.texImage2D(T,0,ifmt,w,h,0,fmt,type,data);else gl.texStorage2D(T,lv,ifmt,w,h);
 gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,o.near?gl.NEAREST:o.mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,o.near?gl.NEAREST:gl.LINEAR);const w_=o.clamp?gl.CLAMP_TO_EDGE:gl.REPEAT;gl.texParameteri(T,gl.TEXTURE_WRAP_S,w_);gl.texParameteri(T,gl.TEXTURE_WRAP_T,w_);
 if(o.mip&&EXT.aniso)gl.texParameterf(T,EXT.aniso.TEXTURE_MAX_ANISOTROPY_EXT,o.an||4);if(data&&o.mip)gl.generateMipmap(T);return t}
/* Constructor de mallas: formato único de 28 bytes  pos3f uv2f normal+mat color */
class MB{constructor(n=4096){this.cap=n;this.n=0;this.b=new ArrayBuffer(n*28);this.f=new Float32Array(this.b);this.i8=new Int8Array(this.b);this.u8=new Uint8Array(this.b);this.ic=n*2;this.ix=new Uint32Array(this.ic);this.k=0;this.col=[255,255,255,255];this.mat=0;this.tf=null}
 v(x,y,z,nx,ny,nz,u=0,v=0){if(this.n>=this.cap){this.cap*=2;const b=new ArrayBuffer(this.cap*28);new Uint8Array(b).set(this.u8);this.b=b;this.f=new Float32Array(b);this.i8=new Int8Array(b);this.u8=new Uint8Array(b)}
  if(this.tf){const m=this.tf,a=x,b=y,c=z,d=nx,e=ny,g=nz;x=m[0]*a+m[4]*b+m[8]*c+m[12];y=m[1]*a+m[5]*b+m[9]*c+m[13];z=m[2]*a+m[6]*b+m[10]*c+m[14];nx=m[0]*d+m[4]*e+m[8]*g;ny=m[1]*d+m[5]*e+m[9]*g;nz=m[2]*d+m[6]*e+m[10]*g;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l}
  const o=this.n*7,q=this.n*28;this.f[o]=x;this.f[o+1]=y;this.f[o+2]=z;this.f[o+3]=u;this.f[o+4]=v;this.i8[q+20]=nx*127;this.i8[q+21]=ny*127;this.i8[q+22]=nz*127;this.i8[q+23]=this.mat;const c=this.col;this.u8[q+24]=c[0];this.u8[q+25]=c[1];this.u8[q+26]=c[2];this.u8[q+27]=c[3]===undefined?255:c[3];return this.n++}
 t(a,b,c){if(this.k+3>this.ic){this.ic*=2;const n=new Uint32Array(this.ic);n.set(this.ix);this.ix=n}this.ix[this.k++]=a;this.ix[this.k++]=b;this.ix[this.k++]=c}
 q(a,b,c,d){this.t(a,b,c);this.t(a,c,d)}
 quad(p,n,uv){const r=p.map((a,i)=>this.v(a[0],a[1],a[2],n[0],n[1],n[2],uv?uv[i][0]:(i==1||i==2)?1:0,uv?uv[i][1]:i>1?1:0));this.q(...r)}
 box(x0,y0,z0,x1,y1,z1,skip=''){const f=(p,n)=>this.quad(p,n);
  if(!skip.includes('x'))f([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0]);if(!skip.includes('X'))f([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0]);
  if(!skip.includes('y'))f([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0]);if(!skip.includes('Y'))f([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0]);
  if(!skip.includes('z'))f([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1]);if(!skip.includes('Z'))f([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1])}
 // tubo a->b con radios ra,rb
 tube(a,b,ra,rb=ra,s=8,cap=true){if(MB.q<1)s=Math.max(3,Math.round(s*MB.q));const d=V.norm(V.sub(b,a)),r=Math.abs(d[1])>.9?[1,0,0]:[0,1,0],x=V.norm(V.cross(d,r)),y=V.cross(d,x),A=[],B=[];const sl=(ra-rb)/(V.len(V.sub(b,a))||1);
  for(let i=0;i<=s;i++){const t=i/s*TAU,c=Math.cos(t),n=Math.sin(t),q=[x[0]*c+y[0]*n,x[1]*c+y[1]*n,x[2]*c+y[2]*n],w=[q[0]+d[0]*sl,q[1]+d[1]*sl,q[2]+d[2]*sl];A.push(this.v(a[0]+q[0]*ra,a[1]+q[1]*ra,a[2]+q[2]*ra,...w,i/s,0));B.push(this.v(b[0]+q[0]*rb,b[1]+q[1]*rb,b[2]+q[2]*rb,...w,i/s,1))}
  for(let i=0;i<s;i++)this.q(A[i],A[i+1],B[i+1],B[i]);
  if(cap)for(const[p,k,R,e]of[[a,-1,ra,A],[b,1,rb,B]]){if(R<.002)continue;const c=this.v(...p,d[0]*k,d[1]*k,d[2]*k),g=[];for(let i=0;i<=s;i++){const o=e[i]*7;g.push(this.v0(o,d,k))}for(let i=0;i<s;i++)k>0?this.t(c,g[i],g[i+1]):this.t(c,g[i+1],g[i])}}
 v0(o,d,k){const T=this.tf;this.tf=null;const m=T?[T[0]*d[0]+T[4]*d[1]+T[8]*d[2],T[1]*d[0]+T[5]*d[1]+T[9]*d[2],T[2]*d[0]+T[6]*d[1]+T[10]*d[2]]:d,l=Math.hypot(...m)||1,r=this.v(this.f[o],this.f[o+1],this.f[o+2],m[0]*k/l,m[1]*k/l,m[2]*k/l);this.tf=T;return r}
 path(P,r,s=6){for(let i=0;i<P.length-1;i++){const R=Array.isArray(r)?r:null;this.tube(P[i],P[i+1],R?R[i]:r,R?R[i+1]:r,s,i==0||i==P.length-2)}}
 // elipsoide
 ell(c,r,su=12,sv=8,v0=0,v1=1){if(MB.q<1){su=Math.max(5,Math.round(su*MB.q));sv=Math.max(3,Math.round(sv*MB.q))}const g=[];for(let j=0;j<=sv;j++){const t=(v0+(v1-v0)*j/sv)*PI,st=Math.sin(t),ct=Math.cos(t);for(let i=0;i<=su;i++){const p=i/su*TAU,x=st*Math.cos(p),z=st*Math.sin(p),n=V.norm([x/r[0],ct/r[1],z/r[2]]);g.push(this.v(c[0]+x*r[0],c[1]+ct*r[1],c[2]+z*r[2],...n,i/su,j/sv))}}for(let j=0;j<sv;j++)for(let i=0;i<su;i++){const a=j*(su+1)+i;this.q(g[a],g[a+1],g[a+su+2],g[a+su+1])}}
 // toro en plano YZ (rueda), eje X
 torus(c,R,r,su=28,sv=8,ax=0){if(MB.q<1){su=Math.max(10,Math.round(su*MB.q));sv=Math.max(3,Math.round(sv*MB.q))}const g=[];for(let i=0;i<=su;i++){const a=i/su*TAU,ca=Math.cos(a),sa=Math.sin(a);for(let j=0;j<=sv;j++){const b=j/sv*TAU,cb=Math.cos(b),sb=Math.sin(b),q=R+r*cb;let p=[r*sb,q*ca,q*sa],n=[sb,cb*ca,cb*sa];if(ax==2){p=[p[1],p[2],p[0]];n=[n[1],n[2],n[0]]}if(ax==1){p=[p[1],p[0],p[2]];n=[n[1],n[0],n[2]]}g.push(this.v(c[0]+p[0],c[1]+p[1],c[2]+p[2],...n,i/su,j/sv))}}for(let i=0;i<su;i++)for(let j=0;j<sv;j++){const a=i*(sv+1)+j;this.q(g[a],g[a+1],g[a+sv+2],g[a+sv+1])}}
 // superficie por secciones: S[i]=[[x,y,z],...]; suaviza normales; fm(i,j)->[mat,col]
 loft(S,fm,close=false){const n=S.length,m=S[0].length,N=[];for(let i=0;i<n;i++){N.push([]);for(let j=0;j<m;j++){const a=S[Math.max(0,i-1)][j],b=S[Math.min(n-1,i+1)][j],c=S[i][close?(j+m-1)%m:Math.max(0,j-1)],d=S[i][close?(j+1)%m:Math.min(m-1,j+1)];const x=V.cross(V.sub(d,c),V.sub(b,a));N[i].push(V.len(x)>1e-9?V.norm(x):null)}}
  for(let i=0;i<n;i++)for(let j=0;j<m;j++)if(!N[i][j])N[i][j]=(N[i+1]&&N[i+1][j])||(N[i-1]&&N[i-1][j])||N[i][j-1]||[0,1,0];// polos degenerados
  const m2=close?m:m-1;for(let i=0;i<n-1;i++)for(let j=0;j<m2;j++){const k=(j+1)%m,r=fm?fm(i,j):null;if(r===false)continue;if(r){this.mat=r[0];this.col=r[1]}
   const P=[S[i][j],S[i][k],S[i+1][k],S[i+1][j]];let Q=[N[i][j],N[i][k],N[i+1][k],N[i+1][j]];if(r&&r[2]){const f=V.norm(V.cross(V.sub(P[1],P[0]),V.sub(P[3],P[0])));Q=[f,f,f,f]}
   const g=P.map((p,q)=>this.v(...p,...Q[q],(i+(q>1))/n,(j+(q==1||q==2))/m));this.q(...g)}}
 mesh(){const o={vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer(),n:this.k,nv:this.n};gl.bindVertexArray(o.vao);gl.bindBuffer(gl.ARRAY_BUFFER,o.vb);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(this.b,0,this.n*28),gl.STATIC_DRAW);attrs();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.ib);o.t=this.n<65536?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,this.n<65536?new Uint16Array(this.ix.subarray(0,this.k)):this.ix.subarray(0,this.k),gl.STATIC_DRAW);gl.bindVertexArray(null);return o}}
MB.q=1;// factor de detalle para niveles lejanos
function attrs(){gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.FLOAT,false,28,12);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,false,28,20);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,28,24)}
const freeMesh=m=>{if(m){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.vb);gl.deleteBuffer(m.ib);if(m.inst)gl.deleteBuffer(m.inst)}};
/* Instancias: 3 vec4 -> [x,y,z,yaw] [sx,pitch,roll,seed] [rgb empaquetado, rgb2, extra, extra] */
function instanced(m,cap=256){m.cap=cap;m.data=new Float32Array(cap*12);m.cnt=0;m.inst=gl.createBuffer();gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.inst);gl.bufferData(gl.ARRAY_BUFFER,m.data.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(4+i);gl.vertexAttribPointer(4+i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(4+i,1)}gl.bindVertexArray(null);return m}
/* geometría sencilla que reutiliza las instancias de otra malla (sombras) */
function shareI(g,src){const o={vao:gl.createVertexArray(),n:g.n,t:g.t,get cnt(){return src.cnt}};gl.bindVertexArray(o.vao);gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);attrs();gl.bindBuffer(gl.ARRAY_BUFFER,src.inst);for(let i=0;i<3;i++){gl.enableVertexAttribArray(4+i);gl.vertexAttribPointer(4+i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(4+i,1)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib);gl.bindVertexArray(null);return o}
function addI(m,x,y,z,yaw,s=1,pitch=0,roll=0,seed=0,c1=0xffffff,c2=0,e1=0,e2=0){if(m.cnt>=m.cap){const d=new Float32Array(m.cap*24);d.set(m.data);m.data=d;m.cap*=2;m.re=1}const o=m.cnt++*12,d=m.data;d[o]=x;d[o+1]=y;d[o+2]=z;d[o+3]=yaw;d[o+4]=s;d[o+5]=pitch;d[o+6]=roll;d[o+7]=seed;d[o+8]=c1;d[o+9]=c2;d[o+10]=e1;d[o+11]=e2}
function upI(m){if(!m.cnt)return;gl.bindBuffer(gl.ARRAY_BUFFER,m.inst);if(m.re){gl.bufferData(gl.ARRAY_BUFFER,m.data.byteLength,gl.DYNAMIC_DRAW);m.re=0}gl.bufferSubData(gl.ARRAY_BUFFER,0,m.data,0,m.cnt*12)}
let ST={dc:0,tri:0};
function draw(m,a=0,n=m.n){if(!n)return;gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,n,m.t,a*(m.t===gl.UNSIGNED_INT?4:2));ST.dc++;ST.tri+=n/3}
function drawI(m,k=m.n){const n=m.cnt;if(!n)return;gl.bindVertexArray(m.vao);gl.drawElementsInstanced(gl.TRIANGLES,k,m.t,0,n);ST.dc++;ST.tri+=k/3*n}
function earcut(P){ // P=[[x,z],...]  oreja simple O(n²) suficiente para polígonos chicos
 const n=P.length,ix=[];let A=0;for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];A+=a[0]*b[1]-b[0]*a[1]}for(let i=0;i<n;i++)ix.push(A>0?i:n-1-i);const T=[];let g=0,i=0;
 const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 while(ix.length>3&&g<ix.length*2+4){const m=ix.length,a=ix[(i+m-1)%m],b=ix[i%m],c=ix[(i+1)%m],A_=P[a],B=P[b],C=P[c],k=cr(A_,B,C);let ok=k>1e-9;if(ok)for(let j=0;j<m;j++){const q=ix[j];if(q===a||q===b||q===c)continue;const p=P[q];if(cr(A_,B,p)>=-1e-9&&cr(B,C,p)>=-1e-9&&cr(C,A_,p)>=-1e-9&&!((p[0]===A_[0]&&p[1]===A_[1])||(p[0]===C[0]&&p[1]===C[1]))){ok=false;break}}
  if(ok||(Math.abs(k)<=1e-9)){if(ok)T.push(a,b,c);ix.splice(i%m,1);g=0;if(i>=ix.length)i=0}else{i=(i+1)%m;g++}}
 if(ix.length===3)T.push(ix[0],ix[1],ix[2]);return T}
