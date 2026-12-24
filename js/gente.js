'use strict';
/* ===== Personas: cuerpo continuo con mezcla de huesos en el shader y rasgos por semilla =====
 aN.w hueso: 0 tronco, 1 cabeza, 2/3 pierna izq/der, 4/5 pie, 6/7 brazo. aU: peso en cadera u hombro y en rodilla o codo.
 aC.a prenda: 0 piel, 1 playera, 2 pantalón, 3 pelo, 4 zapato, 5 mochila, 6 gorra, 7 melena, 8 falda, 9 bolsa, 10 ojos/orejas */
const headPt=(f,t,ex=0)=>{const st=Math.sin(t),G=(a,s)=>Math.exp(-(a/s)*(a/s));let x=Math.sin(f)*st*.0735,y=Math.cos(t)*.115,z=Math.cos(f)*st*.093;const d=clamp(-y/.115,0,1);x*=1-.30*d*d;if(z<0)z*=1-.30*d*d;x*=1+.05*G(y+.004,.030);
 if(z>0&&!ex){const a=Math.abs(x),p=y>-.029?sst(.036,-.021,y):sst(-.043,-.030,y);z+=.025*p*G(x,.0082+.006*p);z-=.0105*G(a-.031,.0135)*G(y-.012,.0125);z+=.0055*G(y-.031,.0095)*sst(.062,.03,a);z+=.0055*G(y+.053,.0075)*G(x,.020)-.0035*G(y+.066,.005)*G(x,.02);z+=.0095*G(y+.090,.015)*G(x,.022)}
 return[x*(1+ex),y*(1+ex*.8)+1.632,z*(1+ex)+.010]};
function pedMesh(hi){const m=new MB(hi?9000:1600),nT=hi?18:8,nL=hi?13:6,nB=hi?11:5;
 const sk=(S,b,c,wf,sh,cl=true)=>{const n=S.length,k=S[0].length,I=[];m.mat=b;for(let i=0;i<n;i++){I.push([]);for(let j=0;j<k;j++){const p=S[i][j],a=S[Math.max(0,i-1)][j],q=S[Math.min(n-1,i+1)][j],l=S[i][cl?(j+k-1)%k:Math.max(0,j-1)],r=S[i][cl?(j+1)%k:Math.min(k-1,j+1)];let N=V.cross(V.sub(r,l),V.sub(q,a));if(V.len(N)<1e-10)N=[0,i<n/2?-1:1,0];N=V.norm(N);const w=wf?wf(p,i):[0,0];m.col=[(sh?clamp(sh(p),0,1):1)*254,255,255,c];I[i].push(m.v(...p,...N,w[0],w[1]))}}for(let i=0;i<n-1;i++)for(let j=0;j<(cl?k:k-1);j++){const e=(j+1)%k;m.q(I[i][j],I[i][e],I[i+1][e],I[i+1][j])}};
 const rg=(y,w,f,b,x=0,z=0,n=nT,e=1)=>Array.from({length:n},(_,i)=>{const a=(i+.5)/n*TAU,c=Math.cos(a),s=Math.sin(a);return[x+Math.sign(c)*Math.abs(c)**e*w,y,z+(s>0?f:b)*Math.sign(s)*Math.abs(s)**e]}),few=A=>hi?A:A.filter((_,i)=>i%2===0||i===A.length-1);
 // tronco: playera por fuera del pantalón
 sk(few([[.866,.156,.117,.123],[.93,.157,.117,.122],[1.0,.149,.111,.109],[1.08,.143,.107,.100],[1.16,.147,.111,.103],[1.24,.158,.118,.110],[1.31,.171,.119,.115],[1.36,.181,.110,.114],[1.396,.178,.098,.106],[1.424,.150,.084,.094],[1.445,.114,.070,.080],[1.458,.080,.060,.068]]).map(a=>rg(...a,0,0,nT,.88)),0,1,null,p=>.82+.18*sst(.86,.96,p[1]));
 if(hi)sk([rg(1.446,.090,.066,.073),rg(1.468,.0705,.0605,.0625,0,.002),rg(1.472,.0625,.054,.056,0,.002),rg(1.450,.057,.050,.052,0,.002)],0,1,null,p=>p[1]>1.46?.95:.6);
 sk(few([[.785,.040,.040,.060],[.825,.116,.086,.103],[.872,.146,.101,.116],[.94,.142,.100,.110],[1.0,.132,.095,.095]]).map(a=>rg(...a,0,0,nT,.9)),0,2,null,p=>.72+.28*sst(.79,.86,p[1]));
 // piernas y zapatos
 for(const s of[1,-1]){const o=s>0?0:1;sk(few([[.965,.074,.078,.090,.075],[.90,.083,.088,.100,.080],[.84,.085,.087,.094,.085],[.76,.080,.081,.086,.088],[.68,.074,.075,.078,.089],[.60,.067,.069,.069,.09],[.54,.062,.066,.061,.09],[.48,.060,.066,.057,.09],[.42,.058,.060,.061,.09],[.35,.058,.055,.067,.09],[.27,.055,.052,.063,.09],[.19,.051,.050,.055,.09],[.115,.050,.052,.053,.09],[.070,.053,.062,.055,.09]]).map(([y,w,f,b,x])=>rg(y,w,f,b,s*x,0,nL)),2+o,2,p=>[sst(.955,.85,p[1]),sst(.555,.405,p[1])],p=>.78+.22*sst(.0,.05,Math.abs(p[0])));
  const F=few([[-.090,.018,.014,.044],[-.082,.034,.002,.074],[-.05,.040,0,.094],[-.01,.0415,0,.100],[.04,.044,0,.082],[.09,.048,0,.060],[.135,.047,0,.047],[.165,.037,.004,.038],[.181,.014,.012,.027]]).map(([z,w,y0,y1])=>{const n=hi?12:6,R=[];for(let i=0;i<n;i++){const a=(i+.5)/n*TAU,c=Math.cos(a),q=Math.sin(a);R.push([s*.092+c*w*(q<0?1.05:.96),q<0?lerp((y0+y1)*.42,y0,Math.abs(q)**.5):lerp((y0+y1)*.42,y1,q**.8),z])}return R});sk(F,4+o,4,()=>[1,1]);
  // brazo: de la clavícula a la muñeca
  const C=few([[.098,1.408,0,.030,.044],[.140,1.406,0,.043,.054],[.172,1.388,0,.052,.059],[.192,1.350,0,.0545,.059],[.204,1.28,0,.051,.055],[.212,1.20,0,.047,.051],[.213,1.12,0,.043,.047],[.213,1.04,.002,.042,.044],[.213,.96,.004,.035,.037],[.213,.885,.006,.027,.030]]),A=C.map((c,i)=>{const a=C[Math.max(0,i-1)],b=C[Math.min(C.length-1,i+1)],T=V.norm([b[0]-a[0],b[1]-a[1],0]),e=[-T[1],T[0],0];return Array.from({length:nB},(_,j)=>{const q=(j+.5)/nB*TAU;return[s*(c[0]+e[0]*Math.cos(q)*c[3]),c[1]+e[1]*Math.cos(q)*c[3],c[2]+Math.sin(q)*c[4]]})});
  sk(A,6+o,1,p=>[sst(.120,.185,Math.abs(p[0])),sst(1.185,1.055,p[1])],p=>.80+.2*sst(1.30,1.18,p[1])+.2*sst(1.33,1.42,p[1]));
  // mano: palma, dedos juntos y pulgar
  const wj=()=>[1,1];sk(few([[.895,.0225,.027,0],[.862,.0195,.034,.002],[.83,.0185,.042,.004],[.80,.0175,.043,.006],[.775,.0165,.040,.008],[.745,.0145,.036,.012],[.715,.0125,.032,.018],[.692,.0095,.024,.024],[.684,.003,.010,.026]]).map(([y,w,d,z])=>rg(y,w,d,d,s*(.213-.010*sst(.80,.69,y)),z+.004,hi?9:5)),6+o,0,wj);
  if(hi)sk([[.206,.850,.030,.012],[.198,.822,.046,.0125],[.194,.792,.054,.011],[.194,.766,.055,.009],[.195,.755,.055,.003]].map(([x,y,z,r])=>Array.from({length:6},(_,j)=>{const q=j/6*TAU;return[s*x+Math.cos(q)*r,y,z+Math.sin(q)*r]})),6+o,0,wj)}
 // cabeza con rasgos, orejas, cabello
 sk([rg(1.440,.060,.056,.058,0,-.004,nB),rg(1.485,.052,.050,.054,0,.0,nB),rg(1.535,.050,.050,.058,0,.004,nB),rg(1.565,.050,.050,.058,0,.004,nB)],1,0,null,p=>.62+.38*sst(1.56,1.49,p[1])*sst(1.44,1.47,p[1])+.1);
 const nf=hi?24:9,nr=hi?19:7,FI=j=>{const u=(j+.5)/nf*TAU-PI;return hi?u-.62*Math.sin(u):u};sk(Array.from({length:nr+1},(_,i)=>{const v=i/nr,t=PI*(v+(hi?.035*Math.sin(v*TAU):0));return Array.from({length:nf},(_,j)=>headPt(FI(j),clamp(t,.001,PI-.001)))}).reverse(),1,0,null,p=>.80+.2*sst(1.51,1.56,p[1]));
 const HL=[[0,.064],[38,.062],[58,.036],[74,.0],[90,-.012],[102,.004],[116,-.045],[180,-.080]],hc=hi?20:9,hr=hi?6:3,dome=(ex,line,c,shade)=>sk(Array.from({length:hr+1},(_,i)=>Array.from({length:hc},(_,j)=>{const f=(j+.5)/hc*TAU-PI,a=Math.abs(f)*180/PI,th=Math.acos(clamp(line(a)/.115,-1,1)),t=i/hr;return headPt(f,Math.max(.001,th*t),ex*Math.pow(1-t**5,.5)+.018)})),1,c,null,shade);
 dome(.105,a=>pl(HL,a),3,p=>.75+.25*sst(1.62,1.72,p[1]));dome(.150,a=>a<60?.040:.034,6);
 if(hi){for(const s of[1,-1]){m.mat=1;m.col=[235,255,255,0];m.ell([s*.0755,1.628,-.002],[.0085,.027,.0155],7,6)}}
 sk((hi?[.055,.075,.095]:[.05,.10]).map((r,i,A)=>Array.from({length:hi?9:5},(_,j)=>{const a=lerp(-1.05,1.05,j/(hi?8:4)),k=i/(A.length-1);return[Math.sin(a)*(.068+k*.014),1.688-k*.034-.008*Math.sin(a)**2,.052+Math.cos(a)*(.044+k*.070)]})),1,6,null,p=>.8,false);
 // melena, falda, mochila y bolsa
 const nh=hi?13:7;sk(few([[1.735,.055,.060],[1.70,.082,.098],[1.64,.093,.108],[1.57,.096,.104],[1.50,.097,.096],[1.43,.102,.092],[1.37,.098,.082],[1.335,.080,.066]]).map(([y,w,d],i)=>Array.from({length:nh},(_,j)=>{const a=lerp(-.62*PI,.62*PI,j/(nh-1)),k=y<1.55?.018:0;return[Math.sin(a)*w,y,.0-Math.cos(a)*d-k+ (Math.abs(a)>1.6&&y<1.60?.018:0)]})),1,7,null,p=>.72+.28*sst(1.36,1.66,p[1]),false);
 sk(few([[1.0,.130,.094,.096],[.93,.148,.107,.112],[.866,.153,.114,.120],[.80,.170,.134,.140],[.70,.184,.150,.154],[.585,.198,.166,.168]]).map(a=>rg(...a)),0,8,p=>[.62*sst(.97,.66,p[1])*sst(.0,.10,Math.abs(p[0])),0],p=>.82+.18*sst(.6,.8,p[1]));
 {const R=(y,w,z0,z1)=>Array.from({length:hi?12:6},(_,i)=>{const n=hi?12:6,a=(i+.5)/n*TAU,c=Math.cos(a),s=Math.sin(a),e=.42;return[Math.sign(c)*Math.abs(c)**e*w,y,(z0+z1)/2+Math.sign(s)*Math.abs(s)**e*(z1-z0)/2]});sk(few([[1.015,.05,-.17,-.12],[1.02,.125,-.235,-.105],[1.06,.140,-.250,-.100],[1.22,.142,-.250,-.100],[1.36,.130,-.225,-.100],[1.425,.095,-.185,-.100],[1.44,.03,-.15,-.12]]).map(a=>R(...a)),0,5,null,p=>.85);if(hi){sk([[1.04,.03,-.262,-.24],[1.045,.098,-.284,-.235],[1.19,.100,-.284,-.235],[1.215,.085,-.262,-.235]].map(a=>R(...a)),0,5,null,()=>.62);for(const s of[1,-1])sk([[.085,1.445,-.09],[.092,1.462,.0],[.098,1.405,.092],[.112,1.27,.128],[.128,1.13,.085],[.140,1.07,-.05]].map((c,i,A)=>{const a=A[Math.max(0,i-1)],b=A[Math.min(5,i+1)],T=V.norm(V.sub(b,a)),e=V.norm(V.cross(T,[1,0,0]));return Array.from({length:6},(_,j)=>{const q=j/6*TAU,u=Math.cos(q)*.021,w=Math.sin(q)*.006;return[s*(c[0]+u),c[1]+e[1]*w,c[2]+e[2]*w]})}),0,5,null,()=>.55)}
  sk([[.80,.02,-.10,.10],[.805,.038,-.135,.135],[.92,.040,-.140,.140],[1.03,.034,-.130,.130],[1.04,.01,-.10,.10]].map(a=>R(...a).map(p=>[p[0]-.215,p[1],p[2]])),0,9,null,()=>.9);if(hi)sk([[-.205,1.03,.10],[-.13,1.14,.118],[-.02,1.28,.128],[.08,1.40,.088],[.115,1.455,.0],[.08,1.40,-.115],[-.05,1.24,-.125],[-.19,1.04,-.10]].map((c,i,A)=>{const a=A[Math.max(0,i-1)],b=A[Math.min(7,i+1)],T=V.norm(V.sub(b,a)),n=V.norm([c[0]*.6,0,c[2]||.1]),e=V.norm(V.cross(T,n));return Array.from({length:5},(_,j)=>{const q=j/5*TAU,u=Math.cos(q)*.014,w=Math.sin(q)*.004;return[c[0]+e[0]*u+n[0]*w,c[1]+e[1]*u,c[2]+e[2]*u+n[2]*w]})}),0,9,null,()=>.7)}
 return m}
/* esqueleto: caminar con giro de cadera y hombros, flexión en el paso y pie que apoya el talón y despega la punta */
GLSL.pedV=`layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;layout(location=4)in vec4 aI0;layout(location=5)in vec4 aI1;layout(location=6)in vec4 aI2;
#ifdef SH
uniform mat4 uSM;
#endif
out vec3 vW,vN,vP;out float vA;flat out int vM;flat out vec4 vF;flat out vec3 vC1,vC2;
vec3 rx(vec3 p,vec3 o,float a){p-=o;float c=cos(a),s=sin(a);p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z);return p+o;}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x);return p;}
void main(){vec3 p=aP,n=normalize(aN.xyz),z=vec3(0);int b=int(aN.w+.5),c=int(aC.a*255.+.5);float q=aI1.w,ph=aI1.z,sp=clamp(aI1.y,0.,1.6),mv=min(sp,1.),run=smoothstep(1.05,1.6,sp);
 float fe=step(.52,h11(q*2.7+.3)),g=h11(q*4.9+1.);bool cap=h11(q*7.7+2.)<.15,lg=fe>.5&&h11(q*3.1+4.)<.72,sk=fe>.5&&h11(q*11.3)<.26,bp=h11(q*21.)<.26,bg=!bp&&h11(q*23.)<.24;
 vP=aP;vM=c;vA=aC.r;vF=vec4(q,fe,g,sk?1.:0.);vC1=unp(aI2.x);vC2=unp(aI2.y);
 // complexión: hombros, cintura, cadera, busto y panza
 float y=p.y,bt=smoothstep(.80,.95,y)*smoothstep(1.47,1.30,y),s0=p.x<0.?-1.:1.,wx=bt*(.17*g-.05)-fe*(.075*smoothstep(1.2,1.4,y)*step(y,1.5)+.075*exp(-pow((y-1.09)/.09,2.))-.055*exp(-pow((y-.90)/.09,2.)));
 if(b==0){p.x*=1.+wx;p.z*=1.+bt*(.40*g-.10);if(p.z>0.){p.z+=.045*g*g*exp(-pow((y-1.05)/.11,2.));p.z+=fe*.034*exp(-pow((y-1.262)/.058,2.)-pow((abs(p.x)-.072)/.05,2.));}}
 if(b>=6)p.x+=s0*.19*(.5*(.17*g-.05)-fe*.075);
 bool bare=(b==2||b==3)&&c==2&&(sk?y<.99:h11(q*13.1)<.10&&y<.53);if(bare){vec2 o=vec2(s0*.09,0.);p.xz=o+(p.xz-o)*.80;}
 if(c==3)p+=n*((h11(q*5.7)-.55)*.016+(lg?.004:0.));if(b==1&&fe>.5&&c==0){p.x*=.96;p.z=.01+(p.z-.01)*.97;}
 float sd=(b==2||b==4||b==6)?1.:-1.,s=sin(ph)*sd,cs=cos(ph)*sd,am=.46*mv+.28*run,th=-s*am-.05*run,kn=.05+max(0.,cs)*(.92*mv+.55*run)+.10*mv*max(0.,s)*max(0.,-cs),ar=s*am*.80,el=-(.20+.18*mv*(1.-s)*.5+run*1.1);int k=int(aI2.w+.5);
 if(k==1&&b==6){ar=-.62;el=-1.78;}if(k==2&&b>=6){ar=-1.05;el=-.42;}
 if(b>=2&&b<6){vec3 K=vec3(.09*sd,.48,0.),H=vec3(.09*sd,.92,0.);if(b>3){float fp=mv*(.62*smoothstep(-.35,-1.,s)-.26*smoothstep(.45,1.,s)+.20*max(0.,cs));p=rx(p,vec3(.092*sd,.075,-.01),fp-th-kn);n=rx(n,z,fp-th-kn);}vec3 a=rx(p,H,th),d=rx(rx(p,K,kn),H,th),e=rx(n,z,th),f=rx(n,z,kn+th);p=mix(p,mix(a,d,aU.y),aU.x);n=mix(n,mix(e,f,aU.y),aU.x);}
 if(b==0&&aU.x>0.){float t2=-sin(ph)*s0*am;p=mix(p,rx(p,vec3(.09*s0,.92,0.),t2),aU.x);n=mix(n,rx(n,z,t2),aU.x);}
 if(b>=6){vec3 E=vec3(.213*sd,1.12,0.),S=vec3(.188*sd,1.405,0.),a=rx(p,S,ar),d=rx(rx(p,E,el),S,ar),e=rx(n,z,ar),f=rx(n,z,ar+el);p=mix(p,mix(a,d,aU.y),aU.x);n=mix(n,mix(e,f,aU.y),aU.x);if(k==0||b==7){float u=aU.x*.05;p.x+=sd*u*(1.42-min(p.y,1.42))*.9;}}
 float tw=.11*sin(ph)*mv,up=smoothstep(.96,1.30,p.y);if(b==0||b>=6){p=ry(p,tw*up-tw*.6*(1.-up));n=ry(n,tw*up);}else if(b>=2){p=ry(p,-tw*.6*aU.x+0.*up-tw*.6*(1.-aU.x));}
 p.y+=(abs(cos(ph))*.034-.028)*mv+.03*run;p.x+=.014*cos(ph)*mv*smoothstep(.0,.9,p.y);if(b<2||b>=6){float l=.035*mv+run*.15;p=rx(p,vec3(0,.95,0),l);n=rx(n,z,l);}
 n=normalize(n);p*=aI1.x;float cy=cos(aI0.w),sy=sin(aI0.w);mat2 Y=mat2(cy,-sy,sy,cy);p.xz=Y*p.xz;n.xz=Y*n.xz;vW=p+aI0.xyz;vN=n;
 if(c==5&&!bp||c==9&&!bg||c==6&&!cap||c==7&&!lg||c==8&&!sk||c==3&&h11(q*3.7)<.05&&fe<.5)vW=vec3(0,-90,0);
#ifdef SH
 gl_Position=uSM*vec4(vW,1.);gl_Position.z=max(gl_Position.z,-1.);
#else
 gl_Position=uVP*vec4(vW,1.);
#endif
}`;
GLSL.pedF=`in vec3 vW,vN,vP;in float vA;flat in int vM;flat in vec4 vF;flat in vec3 vC1,vC2;out vec4 o;uniform sampler2DArray uDecA;
void main(){if(uQ.w>.5&&vW.y<uQ.z)discard;vec3 N=normalize(vN),Vd=normalize(uCam.xyz-vW);if(dot(N,Vd)<0.)N=-N;float q=vF.x,fe=vF.y,D=length(uCam.xyz-vW),fd=smoothstep(26.,9.,D);vec3 p=vP;
 float tn=h11(q*13.7);vec3 sk=mix(vec3(.60,.38,.26),vec3(.26,.145,.085),tn*tn*.9+tn*.1),hr=mix(vec3(.018,.013,.010),vec3(.085,.045,.022),pow(h11(q*5.1),3.));if(h11(q*3.3)>.87)hr=vec3(.33,.32,.31);
 float ro=.88,h=0.;int c=vM;vec3 a=vC1;float ag=abs(p.x)>.12&&c==1?abs(p.x):0.;
 vec4 nz=.68*sno(vec2(p.x*.95+p.z*.75+p.y*.62+q*.37,p.y*.95-p.x*.52+p.z*.2+q),4)+.32*sno(vec2(p.x*1.1-p.y*.8+p.z*.6+q,p.y*.9+p.x*.7),3),nf=texture(uNoise,vec2(p.x*4.1-p.z*3.3,p.y*5.3)+q);
 bool lon=h11(q*8.1)<.48,jac=h11(q*17.3)<.24&&lon,sho=h11(q*13.1)<.10;
 if(c==1){float cut=lon?.905:mix(1.255,1.215,h11(q*9.4));bool arm=abs(p.x)>.150&&p.y<1.42&&vA>-.5&&length(vec2(abs(p.x)-.205,p.y-min(p.y,1.36)))<.075&&p.y<1.38&&abs(p.x)>.160;
   if(arm&&p.y<cut){c=0;a=sk;}else{float w=h11(q*31.);if(w<.13)a=mix(a,vec3(.86)-a*.7,step(.5,fract(p.y*17.))*.85);else if(w<.22){float g=step(.72,fract(p.y*13.))+step(.72,fract((p.x+p.z*.6)*13.));a*=1.-.33*g;}else if(w<.36&&!jac){vec2 u=(p.xy-vec2(0.,1.262))/.058;float dq=length(u),md=h11(q*41.),aa=.04;float gm=md<.35?smoothstep(1.,1.-aa,dq)*smoothstep(.62,.62+aa,dq)+smoothstep(.30,.30-aa,dq):md<.7?smoothstep(1.+aa,1.,max(abs(u.x)*.75,abs(u.y)*2.2))*step(.32,fract(u.y*2.1+.5)):smoothstep(1.+aa,1.,abs(u.x)+max(-u.y*.9,u.y*1.4));if(p.z>0.)a=mix(a,vec3(.86)-a*.62,clamp(gm,0.,1.)*.9);}
    if(jac&&p.z>0.&&p.y<1.47&&abs(p.x)<.030+.030*smoothstep(1.0,1.42,p.y)){a=vec3(.80,.79,.76)*(.92+.1*nz.r);h-=.004;}if(jac)a*=.72;h+=(nz.r-.5)*.056+(nz.g-.5)*.030;}}
 if(c==2){a=vC2;bool bare=vF.w>.5?p.y<.99:sho&&p.y<.53;if(bare){c=0;a=sk;}else{h+=(nz.r-.5)*.052+(nz.b-.5)*.026;a*=.82+.36*nf.g;a=mix(a,a*1.35+.012,smoothstep(.25,.0,abs(p.y-.66))*.30*smoothstep(-.02,.05,p.z));float sm=abs(p.z+.003);if(abs(abs(p.x)-.10)>.03)a*=mix(1.,.72,smoothstep(.0045,.0015,sm)*fd);}}
 if(c==3||c==7){a=hr;ro=.62;h+=(texture(uNoise,vec2(p.x*7.+p.z*2.,p.y*.9)).r-.5)*.016;a*=.7+.7*texture(uNoise,vec2(p.x*9.,p.y*.7+p.z*5.)).g;}
 if(c==4){float u=h11(q*9.);a=mix(vec3(.018),u>.72?vec3(.62):u>.55?vec3(.16,.08,.04):vec3(.025),step(.4,u));ro=.55;if(p.y<.019){a=u>.45?vec3(.62):vec3(.05);}else if(p.y>.055&&abs(abs(p.x)-.092)<.020&&p.z>.0&&p.z<.085)a*=mix(1.,1.9,step(.55,fract(p.z*62.)));}
 if(c==5||c==9){a=mix(vec3(.030,.034,.045),vC2*.8+.02,step(.5,h11(q*6.6)));ro=.75;h+=(nz.g-.5)*.012;}if(c==6){a=mix(vC2,vec3(.55,.03,.05),step(.6,h11(q*4.4)));ro=.8;}
 if(c==8){a=mix(vC2,vC1*.6,step(.5,h11(q*14.)));h+=sin((atan(p.x,p.z))*15.)*.0035*smoothstep(.98,.7,p.y)+(nz.r-.5)*.014;}
 if(c==0){ro=.52;a=sk;a*=.94+.12*nf.r;if(p.y>1.50){// rostro
   if(p.z>.03&&fd>.02){vec2 u=vec2(p.x/.150+.5,(p.y-1.520)/.205);float fi=floor(h11(q*19.)*2.)+fe*2.;if(u.y>0.&&u.y<1.&&abs(p.x)<.074){vec4 t=texture(uDecA,vec3((u*.96+.02+vec2(mod(fi,2.),floor(fi*.5)))*.5,43.));vec3 tc=t.rgb*t.rgb;float hu=step(t.g*1.6,t.r)*step(.25,t.r);tc=mix(tc,sk*vec3(1.02,.52,.50),hu*.75);if(t.r<.22)tc=mix(tc,hr,.5);a=mix(a,tc,t.a*smoothstep(.03,.055,p.z));}}
   a*=mix(1.,.80,smoothstep(1.56,1.52,p.y)*step(p.z,.08));}else if(p.y<.775&&p.y>.6&&abs(p.x)>.15)a*=1.-.30*smoothstep(.0035,.0,min(min(abs(p.z-.004),abs(p.z-.024)),abs(p.z+.014)))*fd;}
 a*=vA>.02?vA:1.;
 // pliegues: relieve por derivadas en pantalla
 if(fd>.02&&abs(h)>0.){vec3 dx=dFdx(vW),dy=dFdy(vW),r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);vec3 M=normalize(max(abs(dt),1e-7)*N-g*fd);if(dot(M,Vd)>-.2)N=M;}
 a*=1.-.25*clamp(-h*28.,-.3,1.);float w=uW.x*.5;a*=mix(1.,.70,c==0||c==3?0.:w);
 float sh=shadow(vW,N);vec3 cc=lit(vW,N,Vd,a,ro,0.,clamp(.62+.30*N.y+.1,.3,1.),sh);if(c==0)cc+=a*vec3(.9,.25,.12)*uSunC.rgb*uSun.w*sh*.10*pow(1.-max(dot(N,Vd),0.),2.);else if(c!=4)cc+=a*(uAmbU.rgb*.35+uSunC.rgb*uSun.w*sh*.05)*pow(1.-max(dot(N,Vd),0.),3.);o=vec4(fogc(cc,vW),1.);}`;
