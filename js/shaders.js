'use strict';
/* ===== Shaders GLSL ES 3.00 ===== */
const GLSL={};
GLSL.common=`
layout(std140) uniform F{mat4 uVP,uV,uIVP;mat4 uSh[3];vec4 uCam,uSun,uSunC,uAmbU,uAmbD,uZen,uHor,uGlow,uW,uQ,uSplit,uShB,uRes,uWind,uHead,uHeadD;vec4 uLamp[12];};
const float PI=3.14159265;
float h11(float p){p=fract(p*.1031);p*=p+33.33;return fract(p*(p+p));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 lin(vec3 c){return c*c*(c*.305306+.682171)+c*.012523;}
vec3 unp(float f){return lin(vec3(floor(f/65536.),floor(mod(f,65536.)/256.),mod(f,256.))/255.);}
`;
GLSL.light=`
uniform sampler2DArrayShadow uShadow;uniform samplerCube uEnv;uniform sampler2D uNoise;
/* ruido con interpolación suave: sirve de relieve sin facetas */
vec4 sno(vec2 u,int L){vec2 s=vec2(textureSize(uNoise,L));u=u*s+.5;vec2 i=floor(u),f=fract(u);f=f*f*f*(f*(f*6.-15.)+10.);return textureLod(uNoise,(i+f-.5)/s,float(L));}
vec3 skyG(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHor.rgb,uZen.rgb,1.-exp(-h*uHor.w));float s=max(dot(d,uSun.xyz),0.);return c+uGlow.rgb*(pow(s,8.)*.35+pow(s,64.)*.6)*uSun.w;}
vec3 fogc(vec3 c,vec3 wp){vec3 v=wp-uCam.xyz;float L=length(v);v/=max(L,.001);float hf=uGlow.w,q=v.y*hf*L;float a=uZen.w*exp(-max(uCam.y,0.)*hf)*L*(abs(q)<.001?1.:(1.-exp(-q))/q);float t=1.-exp(-a);vec3 f=uHor.rgb+uGlow.rgb*pow(max(dot(v,uSun.xyz),0.),6.)*.38*uSun.w;return mix(c,f,t);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
const vec2 PD[8]=vec2[](vec2(-.33,-.94),vec2(.94,-.21),vec2(-.86,.42),vec2(.32,.89),vec2(-.72,-.38),vec2(.51,-.62),vec2(-.12,.31),vec2(.63,.35));
float shadow(vec3 wp,vec3 n){
#ifdef NOSH
 return 1.;
#else
 vec3 dv=wp-uCam.xyz;float z=length(dv);if(uSun.w<.01||z>uSplit.z)return 1.;int c=z<uSplit.x?0:z<uSplit.y?1:2;float bs=c==0?uShB.x:c==1?uShB.y:uShB.z;
 vec4 s=uSh[c]*vec4(wp+n*bs*1.6,1.);vec3 p=s.xyz*.5+.5;if(p.z>1.)return 1.;float a=ign(gl_FragCoord.xy)*6.283,ca=cos(a),sa=sin(a);mat2 R=mat2(ca,sa,-sa,ca)*uQ.x;float r=0.;
 for(int i=0;i<SHN;i++)r+=texture(uShadow,vec4(p.xy+R*PD[i]*(c==0?1.3:1.),float(c),p.z-.00025));r/=float(SHN);return c==2?mix(r,1.,smoothstep(uSplit.z*.8,uSplit.z,z)):r;
#endif
}
float ggx(vec3 N,vec3 Vd,vec3 L,float ro){vec3 H=normalize(Vd+L);float nh=max(dot(N,H),0.),a=max(ro*ro,.003),a2=a*a,d=nh*nh*(a2-1.)+1.;float nl=max(dot(N,L),0.),nv=max(dot(N,Vd),.02),k=a*.5;return min(a2/(d*d)/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)),60.);}
vec3 lit(vec3 wp,vec3 N,vec3 Vd,vec3 alb,float ro,float me,float ao,float sh){
 float nl=max(dot(N,uSun.xyz),0.),nv=max(dot(N,Vd),.001);vec3 F0=mix(vec3(.04),alb,me),df=alb*(1.-me);
 vec3 c=vec3(0);float s=nl*sh*uSun.w;if(s>.001)c+=(df+ggx(N,Vd,uSun.xyz,ro)*F0*1.2)*s*uSunC.rgb;
 vec3 am=mix(uAmbD.rgb,uAmbU.rgb,N.y*.5+.5)+uGlow.rgb*.1*max(dot(N.xz,uSun.xz),0.)*uSun.w;c+=df*am*ao;
 vec3 Fa=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
#ifndef NOENV
 c+=textureLod(uEnv,reflect(-Vd,N),ro*5.5).rgb*Fa*ao;
#else
 c+=skyG(reflect(-Vd,N))*Fa*ao*.6;
#endif
#ifndef NOLAMP
 if(uAmbD.w>.02){for(int i=0;i<NLAMP;i++){vec3 l=uLamp[i].xyz-wp;float d2=dot(l,l),w=uLamp[i].w;if(w<.01||d2>900.)continue;l*=inversesqrt(d2);float at=max(l.y,0.);at=at*at*w/(1.+d2*.045)*(1.-d2/900.);c+=(df*max(dot(N,l)*.85+.15,0.)+F0*ggx(N,Vd,l,max(ro,.12))*.6*max(dot(N,l),0.))*vec3(1.,.72,.42)*at*7.*uAmbD.w;}
  if(uHead.w>.01){vec3 l=uHead.xyz-wp;float d2=dot(l,l);l*=inversesqrt(d2);float k=smoothstep(uHeadD.w,1.,dot(-l,uHeadD.xyz));k*=k*.5+.5;c+=(df+F0*ggx(N,Vd,l,max(ro,.1))*.5)*max(dot(N,l)*.8+.2,0.)*k*uHead.w*17./(1.+d2*.10)*vec3(.95,.97,1.);}}
#endif
 return c;}
float rip(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float t=uCam.w*1.6+h21(i)*9.;float k=floor(t);vec2 o=(h22(i+k*7.1)-.5)*.6;float r=length(f-o),a=fract(t);return sin((r-a*.48)*42.)*smoothstep(.09,.0,abs(r-a*.48))*(1.-a);}
vec3 ripN(vec2 p,float k){float e=.02;p*=2.1;float a=rip(p)+rip(p*1.7+3.3);float b=rip(p+vec2(e,0))+rip(p*1.7+3.3+vec2(e*1.7,0)),c=rip(p+vec2(0,e))+rip(p*1.7+3.3+vec2(0,e*1.7));return normalize(vec3((a-b)*k,1.,(a-c)*k));}
`;
/* ---------- texturas de materiales (GPU) ---------- */
GLSL.fsV=`out vec2 vT;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vT=p*.5+.5;gl_Position=vec4(p,0,1);}`;
GLSL.matF=`uniform int uL;uniform float uPx;in vec2 vT;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
float vn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h21(mod(i,P)),b=h21(mod(i+vec2(1,0),P)),c=h21(mod(i+vec2(0,1),P)),d=h21(mod(i+1.,P));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fb(vec2 u,float P,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*vn(u*P+float(i)*0.,P);P*=2.;a*=.5;}return s/(1.-a*2.+.0001);}
vec3 vo(vec2 u,float P){u*=P;vec2 i=floor(u),f=fract(u);float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=mod(i+g,P);float d=length(g+h22(q)-f);if(d<a){b=a;a=d;id=h21(q+7.);}else if(d<b)b=d;}return vec3(a,b,id);}
vec4 blk(vec2 u,vec2 n,float off,float m){vec2 p=u*n;float r=floor(p.y);p.x+=mod(r,2.)*off;vec2 c=vec2(mod(floor(p.x),n.x),r),f=fract(p);vec2 e=min(f,1.-f)/n;float d=min(e.x,e.y);return vec4(smoothstep(m*.4,m,d),h21(c+.5),d,h21(c+9.));}
struct S{vec3 c;float h,r;};
S m(vec2 u){S s;float f1=fb(u,4.,5),f2=fb(u+.37,16.,4),f3=vn(u*256.,256.);
 if(uL<=1){vec3 v=vo(u,132.),w=vo(u+.3,210.);float g=smoothstep(.55,.1,v.x),st=h11(v.z*91.);s.h=g*.15+smoothstep(.5,.1,w.x)*.12+f3*.10;s.c=mix(vec3(.098,.098,.101),mix(vec3(.15,.147,.14),vec3(.26,.25,.235),st*st),g*.5)*(.80+.36*f1)*(.88+.24*f2);s.r=.93-.1*g;
  if(uL==1){vec2 q=u+(vec2(fb(u,8.,4),fb(u+.5,8.,4))-.5)*.10;vec3 k=vo(q,5.),k2=vo(q+.11,17.);float al=smoothstep(.42,.62,fb(u+.2,4.,3));float cr=smoothstep(.022,.0,(k.y-k.x)/5.*3.2)*smoothstep(.30,.55,fb(u+.8,5.,3))+al*smoothstep(.040,.0,(k2.y-k2.x)/17.*6.);cr=min(cr,1.);s.h-=cr*1.2;s.c*=mix(1.06,.42,cr);s.c=mix(s.c,s.c*1.25+.012,al*.5);}return s;}
 if(uL==2){vec4 b=blk(u,vec2(2),0.,.006);float ag=smoothstep(.5,.1,vo(u,110.).x);s.h=b.x*.9+ag*.10+f3*.06;s.c=vec3(.262,.254,.240)*(.70+.36*f1)*(.86+.24*b.y)*(.9+.2*f2)*mix(.42,1.,b.x);float gum=smoothstep(.02,.012,length(fract(u*3.+h22(floor(u*3.)))-.5)/3.);s.c*=1.-.45*gum*step(.6,h21(floor(u*3.)+3.));s.r=.86;return s;}
 if(uL==3){vec4 b=blk(u,vec2(8,16),.5,.0045);s.h=b.x*(.8+.3*b.y)+f3*.10+f2*.15;s.c=mix(vec3(.17,.165,.17),vec3(.29,.27,.25),b.y)*(.6+.7*f2)*mix(.35,1.,b.x);s.r=.8;return s;}
 if(uL==4){float g=fb(u*vec2(1.,1.),64.,3),b=vn(u*vec2(210,90),1e4);s.h=g+.5*b;s.c=mix(vec3(.045,.085,.022),vec3(.17,.23,.06),g*.8+b*.25)*(.55+.8*f1);s.c=mix(s.c,vec3(.24,.19,.10),smoothstep(.58,.8,fb(u+.6,6.,4))*.6);s.r=.95;return s;}
 if(uL==5){vec3 v=vo(u,34.);float lf=smoothstep(.45,.2,v.x);s.h=f2+lf*.4;s.c=mix(vec3(.10,.075,.05),mix(vec3(.27,.17,.07),vec3(.17,.13,.05),v.z),lf*.65)*(.5+.9*f1);s.r=.95;return s;}
 if(uL==6){float p=smoothstep(.52,.66,fb(u+.17,5.,5));s.h=f3*.12+f2*.35-p*.3;s.c=vec3(.80)*(.90+.16*f2)*(.93+.10*f1);s.c=mix(s.c,vec3(.60,.57,.53),p*.35);s.r=.92;return s;}
 if(uL==7){vec4 b=blk(u,vec2(8,24),.5,.0035);s.h=b.x+f3*.15;s.c=mix(vec3(.52,.49,.45),mix(vec3(.45,.17,.10),vec3(.62,.29,.18),b.y),b.x)*(.72+.45*f2);s.r=.9;return s;}
 if(uL==8){vec4 b=blk(u,vec2(3,6),.5,.006);s.h=b.x*.9+f2*.35+f3*.1;s.c=mix(vec3(.36,.33,.29),mix(vec3(.60,.55,.47),vec3(.74,.68,.59),b.y),b.x)*(.74+.42*f2);s.r=.88;return s;}
 if(uL==9){vec4 b=blk(u+vec2(f2*.012),vec2(5,9),.5,.007);float pit=smoothstep(.34,.10,vo(u,58.).x);s.h=b.x*.8+f2*.5-pit*.55;s.c=mix(vec3(.50,.44,.38),mix(vec3(.21,.085,.075),vec3(.36,.16,.13),b.y),b.x)*(.62+.6*f2)*(1.-.45*pit);s.r=.95;return s;}
 if(uL==10){vec4 b=blk(u,vec2(2,2),0.,.004);vec2 q=fract(u*4.)-.5;float ho=smoothstep(.055,.035,length(q));s.h=b.x*.7+f3*.12+f2*.2-ho*.6;s.c=vec3(.47,.46,.44)*(.66+.5*f1)*(.9+.2*f2)*mix(.55,1.,b.x)*(1.-.55*ho);float dr=smoothstep(.55,.8,fb(vec2(u.x,.3+u.y*.06),24.,4));s.c*=1.-.28*dr;s.r=.85;return s;}
 if(uL==11){s.h=f2*.4+f3*.1;s.c=mix(vec3(.46,.17,.12),vec3(.42,.40,.38),smoothstep(.45,.62,f1))*(.7+.5*f2);s.r=.9;return s;}
 if(uL==12){vec4 b=blk(u,vec2(3,3),0.,.0035);s.h=b.x*.8+f3*.08+f2*.12;s.c=mix(vec3(.27,.258,.245),vec3(.37,.35,.325),b.y)*(.72+.4*f1)*mix(.5,1.,b.x);s.r=.78;return s;}
 float bk=fb(u*vec2(1.,.25)+f2*.03,28.,4);s.h=bk*1.5;s.c=mix(vec3(.10,.075,.055),vec3(.30,.25,.20),bk)*(.7+.5*f1);s.r=.95;return s;}
void main(){float e=1./uPx;S a=m(vT);float x=m(vT+vec2(e,0)).h-m(vT-vec2(e,0)).h,y=m(vT+vec2(0,e)).h-m(vT-vec2(0,e)).h;float k=uL<=1?1.1:uL==4||uL==5?1.2:1.5;vec3 n=normalize(vec3(-x*k,-y*k,1.));o0=vec4(sqrt(clamp(a.c,0.,1.)),clamp(a.h*.5+.25,0.,1.));o1=vec4(n.xy*.5+.5,a.r,1.);}`;
/* ---------- objetos (estáticos e instanciados) ---------- */
GLSL.objV=`layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;
#ifdef INST
layout(location=4)in vec4 aI0;layout(location=5)in vec4 aI1;layout(location=6)in vec4 aI2;
#endif
uniform mat4 uM;out vec3 vW,vN;out vec2 vU;out vec4 vC;flat out int vM;flat out vec4 vE;
#ifdef CAR
out vec3 vL,vQ;flat out mat3 vB;flat out vec3 vC1,vC2;
#endif
#define RT(v) v.xy=mat2(cz,sz,-sz,cz)*v.xy;v.yz=mat2(cx,sx,-sx,cx)*v.yz;v.xz=Y*v.xz;
void main(){vec3 p=aP,n=normalize(aN.xyz);vM=int(aN.w+.5);vU=aU;vC=vec4(lin(aC.rgb),aC.a);vE=vec4(0);
#ifdef INST
 if(vM==1||vM==19)vC.rgb=unp(aI2.x);if(vM==17||vM==8)vC.rgb=unp(aI2.y);vE=vec4(aI2.zw,aI1.w,0.);if(vM==11)vE.y=aI2.w>1.5||aI2.w*aP.x>.01?1.:0.;
 #ifdef WHEEL
 float sa=sin(aI2.z),ca=cos(aI2.z);p.yz=mat2(ca,sa,-sa,ca)*p.yz;n.yz=mat2(ca,sa,-sa,ca)*n.yz;sa=sin(aI2.w);ca=cos(aI2.w);p.xz=mat2(ca,-sa,sa,ca)*p.xz;n.xz=mat2(ca,-sa,sa,ca)*n.xz;
 #endif
 p*=aI1.x;float cx=cos(aI1.y),sx=sin(aI1.y),cz=cos(aI1.z),sz=sin(aI1.z);
 #ifdef SWAY
 float sw=max(aP.y-1.5,0.);p.xz+=uWind.xy*sw*.012*uWind.z*(sin(uWind.w*1.3+aI0.x*.3+aI0.z*.2)+.6);
 #endif
 float cy=cos(aI0.w),sy=sin(aI0.w);mat2 Y=mat2(cy,-sy,sy,cy);RT(p)RT(n)vW=p+aI0.xyz;vN=n;
 #ifdef CAR
 vec3 ex=vec3(1,0,0),ey=vec3(0,1,0),ez=vec3(0,0,1);RT(ex)RT(ey)RT(ez)vB=mat3(ex,ey,ez);vL=aP;vQ=aN.xyz;vC1=unp(aI2.x);vC2=unp(aI2.y);
 #endif
#else
 vW=(uM*vec4(p,1.)).xyz;vN=mat3(uM)*n;
#endif
 gl_Position=uVP*vec4(vW,1.);}`;
GLSL.objF=`in vec3 vW,vN;in vec2 vU;in vec4 vC;flat in int vM;flat in vec4 vE;out vec4 o;uniform sampler2DArray uDecA,uMatA,uMatN;
const float RO[20]=float[](.82,.30,.06,.28,.72,.2,.25,.4,.80,.7,.95,.3,.45,.8,.3,.9,.6,.5,.35,.55);const float ME[20]=float[](0.,0.,0.,1.,0.,0.,0.,0.,0.,0.,0.,0.,0.,0.,0.,0.,0.,0.,.9,0.);
#ifdef CAR
/* piel del vehículo: elige la vista técnica por la normal local y devuelve color, luces, vidrio y relieve */
in vec3 vL,vQ;flat in mat3 vB;flat in vec3 vC1,vC2;uniform sampler2DArray uVehA,uVehN;uniform vec4 uVw[5],uVy;uniform vec2 uLy;
void piel(out vec4 A,out vec4 B,out vec3 N){vec3 n=normalize(vQ),a=abs(n),gx=dFdx(vL),gy=dFdy(vL);vec2 m,dx,dy;float s=vL.x<0.?-1.:1.,v=1.-(vL.y-uVy.x)*uVy.y;int k;
 if(a.x>a.z*1.02&&a.x>a.y*.80){k=vL.x>0.?0:1;m=vec2(vL.z/uVy.z+.5,v);dx=vec2(gx.z/uVy.z,gx.y*uVy.y);dy=vec2(gy.z/uVy.z,gy.y*uVy.y);}
 else if(a.y>a.z*1.10){k=2;m=vec2(vL.z/uVy.z+.5,abs(vL.x)*uVy.w);dx=vec2(gx.z/uVy.z,gx.x*uVy.w);dy=vec2(gy.z/uVy.z,gy.x*uVy.w);}
 else{k=n.z>0.?3:4;m=vec2(abs(vL.x)*uVy.w,v);dx=vec2(gx.x*uVy.w,gx.y*uVy.y);dy=vec2(gy.x*uVy.w,gy.y*uVy.y);}
 vec4 r=uVw[k];if(r.w<=0.){A=vec4(1);B=vec4(.5,.5,0.,0.);}else{vec3 uv=vec3(r.xy+clamp(m,.002,.998)*r.zw,uLy.x);A=textureGrad(uVehA,uv,dx*r.zw,dy*r.zw);B=textureGrad(uVehN,uv,dx*r.zw,dy*r.zw);}
 vec2 g=B.xy*2.-1.;g*=step(.012,abs(g));if(k<2)n+=vec3(0.,-g.y,g.x);else if(k==2)n+=vec3(g.y*s,0.,g.x);else n+=vec3(g.x*s,-g.y,0.);N=normalize(vB*normalize(n));}
#endif
void main(){if(uQ.w>.5&&uQ.w<1.5&&vW.y<uQ.z-.02)discard;
 vec3 N=dot(vN,vN)>1e-6?normalize(vN):vec3(0,1,0),Vd=normalize(uCam.xyz-vW);if(dot(N,Vd)<0.)N=-N;vec3 a=vC.rgb,em=vec3(0);int mi=min(vM,19);float ro=RO[mi],me=ME[mi],on=max(uAmbD.w,uW.y*.8);vec2 vu=vU;bool vd=vM==2;
 #ifdef GLASS
 if(vM!=30)discard;
 #endif
 #ifdef CAR
 float pw=0.,gl=0.,kc=1.;
 if(vM==30){vec4 A,B;vec3 Nb;piel(A,B,Nb);gl=B.w;
  #ifdef GLASS
  if(gl<.5)discard;vec3 Rg=reflect(-Vd,N);float fg=.045+.955*pow(1.-max(dot(N,Vd),0.),4.6);vec3 rg=textureLod(uEnv,Rg,.3).rgb;float ag=.40+fg*.60;vec3 cg=(vec3(.010,.014,.013)*(uAmbU.rgb+.02)*.40*(1.-fg)+rg*fg)/ag+ggx(N,Vd,uSun.xyz,.05)*.05*uSunC.rgb*uSun.w*shadow(vW,N)*max(dot(N,uSun.xyz),0.);o=vec4(fogc(cg,vW),ag);return;
  #endif
  if(gl>.5){if(uLy.y>.5&&uQ.w<.5)discard;vd=true;ro=.06;a=vec3(.02);}
  else{N=dot(Nb,Vd)<-.2?-Nb:Nb;vec3 q=A.rgb*A.rgb;pw=A.a;kc=smoothstep(.02,.45,dot(q,vec3(.333)));float la=smoothstep(.70,.92,B.z),p2=clamp(1.-abs(B.z-.502)*4.,0.,1.),lu=dot(q,vec3(.333));vec4 nz=texture(uNoise,vW.xy*.31+vE.z);
   a=mix(q,q*mix(vC1,vC2,p2),pw);a*=1.+pw*(nz.r-.5)*.10;ro=mix(mix(.70,.22,smoothstep(.08,.55,lu)),.36,pw);me=(1.-pw)*(1.-la)*smoothstep(.34,.48,lu)*(1.-smoothstep(.70,.82,lu));
   float du=smoothstep(.95,.15,vL.y)*(.25+.75*nz.g);a=mix(a,vec3(.165,.14,.115),du*.34*(1.-la));ro=mix(ro,.8,du*.3*(1.-la));
   if(la>.25){ro=.10;me=0.;float rd=step(q.g*3.2,q.r),am=step(.28,q.r)*step(q.b*3.5,q.g)*(1.-rd),bk=vE.y>1.5||vE.y*vL.x>0.?1.:0.;em=la*(rd>.5?vec3(1.,.022,.008)*(on*1.1+vE.x*5.5)*(.25+q.r*q.r):am>.5?vec3(1.,.36,.02)*bk*7.:vec3(1.,.96,.88)*on*8.*step(0.,vL.z));}}}
 #endif
 if(vM==16){float dl=floor(vC.a*255.+.5);if(dl==41.){float h=h11(vE.z*7.3+vE.z);vu=(vec2(floor(h*4.),floor(fract(h*37.)*4.))+vU)*.25;}vec4 t=texture(uDecA,vec3(vu,dl));if(t.a<.4)discard;a=t.rgb*t.rgb;em=a*uAmbD.w*.35;}
 else if(vM==20){vec4 t=texture(uDecA,vec3(vU,43.));vec3 tc=t.rgb*t.rgb;a=mix(a,mix(tc,a*vec3(1.02,.52,.50),step(t.g*1.6,t.r)*step(.25,t.r)*.75),t.a);ro=.55;}
 else if(vM==9||vM==13){vec4 t=texture(uMatA,vec3(vU,13.));a*=t.rgb*t.rgb*4.;}
 else if(vM==15){a*=.75+.5*texture(uNoise,vW.xz*.7+vW.y).r;}
 if(vM==10){float D=length(uCam.xyz-vW);if(D<14.){vec3 dx=dFdx(vW),dy=dFdy(vW);float le=length(dx)/max(length(dFdx(vU)),1e-6),h=(sno(vU*vec2(1.1,.8)+vU.yx*.5+vC.rg,3).r-.5)*.034*clamp((le-.12)*3.,0.,1.);vec3 r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2),M=normalize(max(abs(dt),1e-7)*N-g*smoothstep(14.,7.,D));if(dot(M,Vd)>0.)N=M;a*=.88+.24*texture(uNoise,vU*le*7.).g;}}
 float up=smoothstep(.3,.9,N.y);
#ifdef DIRT
 a=mix(a,vec3(.16,.14,.12),(vM==1||vM==8)?DIRT*smoothstep(.75,.15,vU.x*0.+fract(vC.a)*0.+vW.y-floor(vW.y))*0.:0.);
#endif
 if(vM==1||vM==17){float d=texture(uNoise,vW.xy*.31+vE.z).g;a=mix(a,vec3(.17,.15,.13),.10*d);}
 float w=uW.x*up;if(w>.02&&!vd){a*=mix(1.,.62,w);ro=mix(ro,.12,w*.8);}
 if(vM==5){em=vec3(1.,.95,.85)*on*9.;a=vec3(.7);}if(vM==6){em=vec3(1.,.03,.01)*(on*1.3+vE.x*5.);a=vec3(.35,.01,.01);}if(vM==7){em=vec3(1.,.74,.42)*uAmbD.w*22.;}
 if(vM==11){em=vec3(1.,.35,.02)*vE.y*5.;a=vec3(.5,.2,.02);}
 if(vM==14){float st=vE.x,l=floor(vU.x*4.+.1);vec3 c=l<.5?vec3(1.,.04,.02):l<1.5?vec3(1.,.5,.03):vec3(.05,1.,.35);em=c*(abs(st-l)<.5?6.:.02);a=c*.06;}
 float ao=clamp(.55+.45*N.y+.25*clamp((vW.y-uCam.y+1.6)*.8,0.,1.),.35,1.);
 float sh=shadow(vW,N);
 #ifdef CAR
 if(vM==30)ao*=mix(.45,1.,smoothstep(.12,.80,vL.y));
 #endif
 vec3 c=lit(vW,N,Vd,a,ro,me,vd?1.:ao,sh)+em;
 #ifndef NOENV
 if(vM==1||vM==17){float f=.04+.75*pow(1.-max(dot(N,Vd),0.),5.);vec3 R=reflect(-Vd,N);c=mix(c,textureLod(uEnv,R,.6).rgb,f);}
 #ifdef CAR
 if(pw>.05){float f=(.04+.96*pow(1.-max(dot(N,Vd),0.),5.))*pw*kc;c=mix(c,textureLod(uEnv,reflect(-Vd,N),.35).rgb,f)+ggx(N,Vd,uSun.xyz,.10)*.045*pw*uSunC.rgb*uSun.w*sh*max(dot(N,uSun.xyz),0.);}
 #endif
 if(vd){float f=.10+.85*pow(1.-max(dot(N,Vd),0.),4.);c=mix(vec3(.012,.014,.016)+em,textureLod(uEnv,reflect(-Vd,N),.3).rgb,f)+ggx(N,Vd,uSun.xyz,.08)*.04*uSunC.rgb*uSun.w*sh*max(dot(N,uSun.xyz),0.);}
 #endif
 o=vec4(uQ.w>1.5?c:fogc(c,vW),1.);}`;
/* sombras */
GLSL.shF=`void main(){}`;
GLSL.shV=`layout(location=0)in vec3 aP;uniform mat4 uSM;void main(){gl_Position=uSM*vec4(aP,1.);gl_Position.z=max(gl_Position.z,-1.);}`;
/* ---------- suelo ---------- */
GLSL.gndF=`in vec3 vW,vN;in vec2 vU;in vec4 vC;flat in int vM;flat in vec4 vE;out vec4 o;uniform sampler2DArray uMatA,uMatN,uDecA,uDecN;uniform sampler2D uRefl;
const float TS[14]=float[](2.6,4.1,2.4,1.6,3.1,3.,2.6,1.7,1.8,1.9,3.6,5.,2.7,1.);
void main(){if(uQ.w>.5&&uQ.w<1.5)discard;vec3 Vd=uCam.xyz-vW;float D=length(Vd);Vd/=D;int m=vM;vec2 uv=vU/TS[min(m,13)];vec4 A,B;float al=1.;vec3 nt;float wet=uW.x,film=0.;
 float n1=texture(uNoise,vW.xz/83.).r,n2=texture(uNoise,vW.xz/19.).g,n3=texture(uNoise,vW.zx/4.7).b;
#ifdef DECAL
 float pa=0.;
 if(m>=20){ // pintura: desgaste por ruido
  float w=texture(uNoise,vW.xz/1.9).g*.55+texture(uNoise,vW.xz/.37).r*.45;pa=smoothstep(.30,.52,w+(m==21?.9:vC.a)*.5-.12);if(m==21){pa*=texture(uDecA,vec3(vU,floor(vC.a*255.+.5))).a;A=vec4(vC.r>.9&&vC.g<.8?vec3(1.,.74,.10):vec3(.92),.5);}else A=vec4(sqrt(vC.rgb),.5);
  if(pa<.03)discard;A.rgb*=.86+.2*n3;B=vec4(.5,.5,.62,1.);al=pa*.93;if(m==22){A=vec4(vec3(.055),0.);al=vC.a*(.35+.65*n2)*(1.-pow(abs(vU.x*2.-1.),2.));B.b=.6;}if(m==23){A=vec4(sqrt(vC.rgb),.5);al=vC.a*(.75+.25*w);B.b=.85;}
 }else{float l=float(m);vec2 qu=vU;
  if(m<3&&D<16.){ // profundidad real del bache por trazado en el mapa de altura
   mat2 J=mat2(dFdx(vU),dFdy(vU))*inverse(mat2(dFdx(vW.xz),dFdy(vW.xz)));vec2 dv=J*(-Vd.xz/max(Vd.y,.20))*.12*smoothstep(16.,9.,D);float h=0.;for(int i=0;i<12;i++){float q=(.95-textureLod(uDecN,vec3(qu,l),0.).a)*1.1;if(q<=h)break;h+=1./12.;qu=vU+dv*h;}}
  A=texture(uDecA,vec3(qu,l));B=texture(uDecN,vec3(qu,l));al=A.a*vC.a;if(al<.02)discard;A.rgb*=vC.rgb;}
#else
 A=texture(uMatA,vec3(uv,float(m)));B=texture(uMatN,vec3(uv,float(m)));
 if(m==0){float k=smoothstep(.56,.74,n1*.55+n2*.45)*.9;vec2 u2=vW.xz/TS[1];A=mix(A,texture(uMatA,vec3(u2,1.)),k);B=mix(B,texture(uMatN,vec3(u2,1.)),k);A.rgb*=.80+.42*n2;film=1.;}
 else{A.rgb*=.80+.4*n1*.6+.4*n2*.4;film=m==2||m==12||m==3?.75:0.;}
 A.rgb*=vC.rgb;
#endif
 nt=vec3(B.xy*2.-1.,0.);nt.z=sqrt(max(1.-dot(nt.xy,nt.xy),.05));vec3 N0=normalize(vN),T=normalize(cross(vec3(0,0,1),N0)),Bt=cross(N0,T);
 float dt=clamp(1.-D/60.,.0,1.);nt.xy*=.35+.65*dt;vec3 N=normalize(T*nt.x+Bt*nt.y+N0*nt.z);if(N0.y<.5)N=N0;
 vec3 alb=A.rgb*A.rgb;float ro=B.b,ao=mix(1.,.6+.8*A.a,.5);
 // agua: mojado, charcos someros y anillos de lluvia
 float pud=0.;vec3 Nw=N;if(wet>.01&&N0.y>.5){float g=film>0.||m>=0?1.:0.;float por=film>0.?1.:.55;alb*=mix(1.,.50,wet*por);ro=mix(ro,.34,wet*.8*por);
  float th=mix(.86,.47,wet);pud=smoothstep(th,th+.07,n2*.62+n1*.28+(1.-A.a)*.18)*wet*max(film,.0);
  #ifdef DECAL
  pud=smoothstep(.55,.35,A.a)*0.+wet*(m<3?smoothstep(.62,.42,B.a):0.);if(m>=20)pud=wet*.35*smoothstep(.5,.7,n2);
  #endif
  vec3 up=vec3(0,1,0);if(uW.y>.02&&D<28.)up=ripN(vW.xz,.16*uW.y);Nw=normalize(mix(N,up,clamp(pud*1.4,0.,.97)));alb*=mix(1.,.55,pud);ro=mix(ro,.05,pud);}
 float sh=shadow(vW,N0);vec3 c=lit(vW,Nw,Vd,alb,ro,0.,ao,sh);
 if(uQ.y>.5&&wet>.02&&N0.y>.5){float nv=max(dot(Nw,Vd),0.),f=(.02+.98*pow(1.-nv,5.))*mix(.42*wet*(film>0.?1.:.3),1.,pud);vec2 s=gl_FragCoord.xy*uRes.zw+(Nw.xz-N0.xz)*vec2(.05,.09);float ld=mix(3.2,.3,pud);vec3 r=textureLod(uRefl,s,ld).rgb*.6+textureLod(uRefl,s+vec2(0,.02),ld+.7).rgb*.4;vec3 e=textureLod(uEnv,reflect(-Vd,N0),ro*5.5).rgb*(.04+.96*pow(1.-nv,5.));c=mix(c,r,clamp(f,0.,1.));}
 o=vec4(uQ.w>1.5?c:fogc(c,vW),al);}`;
/* ---------- lámina de agua (encharcamiento) ---------- */
GLSL.watF=`in vec3 vW,vN;in vec2 vU;in vec4 vC;flat in int vM;flat in vec4 vE;out vec4 o;uniform sampler2D uRefl;uniform sampler2D uWake;
void main(){float d=vU.x+uW.z+ (texture(uNoise,vW.xz/6.3).r-.5)*.07+(texture(uNoise,vW.xz/1.3).g-.5)*.02;if(vM==1)d=.6;if(d<.002)discard;vec3 Vd=uCam.xyz-vW;float D=length(Vd);Vd/=D;
 float t=uCam.w;vec2 w1=texture(uNoise,vW.xz/3.1+t*vec2(.03,.02)).rg-.5,w2=texture(uNoise,vW.xz/1.1-t*vec2(.05,.03)).gb-.5;float k=.05+.06*uWind.z;vec3 N=normalize(vec3((w1.x+w2.x)*k,1.,(w1.y+w2.y)*k));if(uW.y>.02&&D<30.){vec3 r=ripN(vW.xz,.22*uW.y);N=normalize(N+vec3(r.x,0,r.z));}
 float nv=max(dot(N,Vd),0.),f=.025+.975*pow(1.-nv,5.);vec2 s=gl_FragCoord.xy*uRes.zw+N.xz*vec2(.07,.13);vec3 r=vM==1?textureLod(uEnv,reflect(-Vd,N),.5).rgb:uQ.y>.5?textureLod(uRefl,s,.6).rgb:textureLod(uEnv,reflect(-Vd,N),.5).rgb;
 vec3 mud=(vM==1?vec3(.03,.055,.035):vec3(.105,.088,.062))*(uAmbU.rgb+uSunC.rgb*uSun.w*.35*shadow(vW,vec3(0,1,0)));float foam=smoothstep(.02,.0,d)*.12;
 float a=clamp(smoothstep(0.,.05,d)*(1.-exp(-d*13.))*1.05+f*.9*smoothstep(0.,.012,d),0.,1.);vec3 c=mix(mud+foam*uAmbU.rgb,r,f)+ggx(N,Vd,uSun.xyz,.09)*uSunC.rgb*uSun.w*.03;o=vec4(fogc(c,vW),max(a,f*step(.004,d)));}`;
/* ---------- fachadas ---------- */
GLSL.facV=`uniform vec3 uT;layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aU;layout(location=3)in vec4 aC;layout(location=7)in vec4 aX;
out vec3 vW;out vec2 vU;flat out vec3 vN;flat out vec4 vD;flat out vec3 vT;flat out ivec4 vS;
void main(){vW=aP*.1+uT;vN=normalize(vec3(aN.x,0.,aN.y));if(aN.z>.5)vN=vec3(0,1,0);vU=vec2(aU.z-aU.x,aU.y)*.1;vD=vec4(aU.zw*.1,aN.w,aX.w);vT=lin(aC.rgb);vS=ivec4(aX.xyz+.5,int(aC.a*255.+.5));gl_Position=uVP*vec4(vW,1.);}`;
GLSL.facF=`in vec3 vW;in vec2 vU;flat in vec3 vN;flat in vec4 vD;flat in vec3 vT;flat in ivec4 vS;out vec4 o;uniform sampler2DArray uMatA,uMatN,uFacA,uFacN;uniform vec4 uOp[40];uniform vec4 uFs[12];uniform vec4 uGs[12];
// uOp: abertura x0,y0,x1,y1 | uFs: ancho bahía, alto piso, alto PB, material muro | uGs: capa sup A, capa sup B, prof, prof PB
void main(){if(uQ.w>.5&&uQ.w<1.5&&vW.y<uQ.z-.02)discard;vec3 Vd=uCam.xyz-vW;float D=length(Vd);Vd/=D;
 if(vN.y>.5){vec4 A=texture(uMatA,vec3(vW.xz/5.,11.));vec3 a=A.rgb*A.rgb*mix(vec3(1),vT*1.6,.3);a*=mix(1.,.6,uW.x);vec3 c=lit(vW,vN,Vd,a,mix(.9,.3,uW.x),0.,1.,shadow(vW,vN));o=vec4(uQ.w>1.5?c:fogc(c,vW),1.);return;}
 int st=vS.x;float sd=float(vS.y)*.37+float(vS.z)*7.13;bool blank=(vS.w&1)==1,street=(vS.w&2)==2,bar=(vS.w&4)==4,com=(vS.w&8)==8;vec3 N=vN,T=vec3(N.z,0.,-N.x);if(dot(N,Vd)<0.&&false)N=-N;
 vec4 fs=uFs[st],gs=uGs[st];float W=vD.x,H=vD.y,gh=min(fs.z,H-.9),pr=.9;float nB=max(1.,floor(W/fs.x+.5)),cw=W/nB,nF=max(1.,floor((H-gh-pr)/fs.y+.5)),ch=(H-gh-pr)/nF;if(H-gh-pr<1.5)nF=0.;
 vec2 U=vU,cl=vec2(cw,ch),cv,id;float ly=-1.,dp=gs.z;float zone=0.;vec4 op;
 if(bar){float mw=max(W/max(1.,floor(W/7.5+.5)),3.);id=vec2(floor(U.x/mw),0.);float h=h21(id+sd),x=U.x-id.x*mw-mw*.5+1.55;ly=-1.;cv=U/3.;if(h<.46&&W>4.5&&x>0.&&x<3.1&&U.y>0.){cl=vec2(3.1,H/.8);cv=vec2(x,U.y)/cl;ly=h<.34?12.:14.;dp=.12;zone=1.;}}
 else if(blank||W<1.4){ly=-1.;cv=U/3.;}
 else if(U.y<gh){float mw=street?cw*(st<=1||cw>3.4?1.:min(nB,2.)):cw;float nm=max(1.,floor(W/max(mw,3.)+.5));mw=W/nm;cl=vec2(mw,gh);cv=vec2(U.x/mw,U.y/gh);id=vec2(floor(cv.x),0.);float h=h21(id+sd);
  float h2=h21(id+sd+3.);if(!street)ly=17.;else if(st==5||st==6||st==9)ly=16.;else if(st<=1)ly=h<.26?18.:h<.38?14.+step(.5,h2):20.+floor(h2*11.99);else if(st==7||st==3)ly=h<.18?12.:h<.40?13.:h<.60?17.:h<.76?14.+step(.5,h2):20.+floor(h2*11.99);else ly=h<.12?12.:h<.30?13.:h<.38?16.:h<.48?15.:20.+floor(h2*11.99);if(street&&!com&&ly>19.5&&st!=0&&h2<.62)ly=h2<.2?12.:h2<.36?13.:h2<.5?17.:14.;if(street&&com&&ly<15.5)ly=20.+floor(h2*11.99);dp=gs.w;zone=1.;}
 else if(U.y<gh+nF*ch){cv=vec2(U.x/cw,(U.y-gh)/ch);id=floor(cv)+vec2(0,1);float h=h21(id+sd);ly=h<.62?gs.x:gs.y;}
 vec4 A=vec4(.8,.8,.8,0.),B=vec4(.5,.5,.9,1.);vec3 Nn=N;float ao=1.,rev=0.,sunIn=1.;vec2 dx=dFdx(cv),dy=dFdy(cv);
 if(ly>=0.){vec2 p=fract(cv)*cl;op=uOp[int(ly)]*cl.xyxy;vec3 v=-Vd;vec3 vt=vec3(dot(v,T),v.y,dot(v,-N));float ins=step(op.x,p.x)*step(p.x,op.z)*step(op.y,p.y)*step(p.y,op.w);dp*=smoothstep(170.,90.,D);
  if(ins>.5&&dp>.015&&vt.z>.01){float tz=dp/vt.z;vec2 q=p+vt.xy*tz;float tx=vt.x>0.?(op.z-p.x)/vt.x:vt.x<0.?(op.x-p.x)/vt.x:1e9,ty=vt.y>0.?(op.w-p.y)/vt.y:vt.y<0.?(op.y-p.y)/vt.y:1e9;float ts=min(tx,ty),z;
   if(ts<tz){rev=1.;z=ts*vt.z;q=p+vt.xy*ts;Nn=tx<ty?-sign(vt.x)*T:vec3(0,-sign(vt.y),0);ao=1.-.55*z/dp;}else{z=dp;vec2 e=min(q-op.xy,op.zw-q);ao=.55+.45*clamp(min(e.x,e.y)/(dp*1.2),0.,1.);p=q;}
   vec3 s=vec3(dot(uSun.xyz,T),uSun.y,dot(uSun.xyz,N));if(s.z>.02){vec2 h=q+s.xy*(z/s.z);sunIn=step(op.x,h.x)*step(h.x,op.z)*step(op.y,h.y)*step(h.y,op.w);}else sunIn=0.;
   if(rev<.5)cv=floor(cv)+p/cl;}
  if(rev<.5){A=textureGrad(uFacA,vec3(cv,ly),dx,dy);B=textureGrad(uFacN,vec3(cv,ly),dx,dy);A.rgb*=A.rgb;}else{A=vec4(.62,.62,.62,0.);B.w=1.;}}
 float gls=A.a,ti=B.w;int wm=int(fs.w);vec4 wa=texture(uMatA,vec3(vU/(wm==6?2.6:wm==10?3.6:1.8),float(wm))),wn=texture(uMatN,vec3(vU/(wm==6?2.6:wm==10?3.6:1.8),float(wm)));
 float n1=texture(uNoise,vec2(vU.x*.11+sd,vU.y*.013)).r,n2=texture(uNoise,vU*.07+sd).g;
 vec3 wall=wa.rgb*wa.rgb*(wm==6||wm==10?vT*1.35:mix(vec3(1),vT*1.5,.45));float grime=smoothstep(.45,.85,n1)*.42+smoothstep(2.2,0.,vU.y)*.30*(.4+n2);wall*=1.-grime;
 if(blank){float k=h21(vec2(sd,2.7));vec2 b=vec2(vU.x/.4+.5*mod(floor(vU.y/.2),2.),vU.y/.2),f=abs(fract(b)-.5);float ju=max(smoothstep(.455,.49,f.x),smoothstep(.41,.47,f.y))*smoothstep(60.,14.,D),ca=mod(vU.x+.15,3.6);vec3 tb=(k<.62?vec3(.245,.238,.225):vec3(.33,.155,.095))*(.72+.34*h21(floor(b)+sd)+.35*n2)*(1.-.42*ju);tb=mix(tb,vec3(.29,.285,.27)*(.75+.5*n2),step(ca,.3)*.85);wall=k<.80?tb*(1.-grime*.8):mix(wall,vec3(.30,.29,.27)*(.7+.6*n2),.45);}
 if(bar&&ly<0.){float k=h21(vec2(sd,2.7));if(k<.45){vec2 b=vec2(vU.x/.4+.5*mod(floor(vU.y/.2),2.),vU.y/.2),f=abs(fract(b)-.5);wall*=1.-.34*max(smoothstep(.455,.49,f.x),smoothstep(.41,.47,f.y))*smoothstep(60.,14.,D);}wall*=mix(.8,1.,step(vU.y,H-.12));}
 vec3 alb=mix(A.rgb*(ly>=0.?1.:0.)+(ly<0.?wall:vec3(0)),wall*A.rgb*1.5,ly<0.?0.:ti);
 vec3 nt=vec3(B.xy*2.-1.,0.);if(ly<0.)nt=vec3(0);nt.xy+=(wn.xy*2.-1.)*(ly<0.?1.:ti)*.8*smoothstep(70.,10.,D);if(rev<.5){nt.z=sqrt(max(1.-dot(nt.xy,nt.xy),.1));Nn=normalize(T*nt.x+vec3(0,1,0)*nt.y+N*nt.z);}
 float ro=mix(ly<0.?wn.z:B.z,wn.z,ti);ro=mix(ro,.4,uW.x*.5*(1.-gls));alb*=mix(1.,.72,uW.x*(1.-gls));
 float ec=smoothstep(0.,.5,min(vU.x,W-vU.x));ao*=mix(.86,1.,ec)*mix(.72,1.,smoothstep(0.,1.6,vU.y));
 float sh=dot(N,uSun.xyz)>0.?shadow(vW,N)*sunIn:0.;
 vec3 c=lit(vW,Nn,Vd,alb,ro,0.,ao,sh);
 if(gls>.03){float r=h21(id*1.7+sd);vec3 Ng=normalize(N+(vec3(h21(id+sd+1.),h21(id+sd+2.),h21(id+sd+4.))-.5)*(st==5||st==9?.022:.05));vec3 R=reflect(-Vd,Ng);float nv=max(dot(Ng,Vd),0.),f=(st==5||st==9?.36:.07)+.6*pow(1.-nv,4.);
  vec3 e;
  #ifndef NOENV
  e=textureLod(uEnv,R,st==5?.4:.9).rgb;
  #else
  e=skyG(R);
  #endif
  vec3 inn=A.rgb*(uAmbU.rgb*.40*ao+uSunC.rgb*uSun.w*.10*sh);inn*=st==5?vec3(.35,.5,.58):vec3(.8);
  float on=zone>.5?step(.22,r)*step(15.5,ly):step(st==5||st==6?.45:.62,r);vec3 lc=mix(vec3(1.,.62,.30),vec3(.9,.95,1.),step(.72,h21(id+sd+8.)));inn+=A.rgb*lc*on*uAmbD.w*(zone>.5?2.6:1.25)+(zone>.5?A.rgb*lc*.25*(1.-uAmbD.w):vec3(0));
  vec3 gc=mix(inn,e,clamp(f,0.,1.));gc+=ggx(Ng,Vd,uSun.xyz,.05)*uSunC.rgb*uSun.w*sh*.02;c=mix(c,gc,gls);}
 o=vec4(uQ.w>1.5?c:fogc(c,vW),1.);}`;
/* ---------- follaje ---------- */
GLSL.folV=`layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;layout(location=4)in vec4 aI0;layout(location=5)in vec4 aI1;layout(location=6)in vec4 aI2;
#ifdef SH
uniform mat4 uSM;
#endif
out vec3 vW,vN;out vec2 vU;out vec3 vC;out float vA;flat out float vL;
void main(){vec3 p=aP*aI1.x;p.y*=aI1.y;float cy=cos(aI0.w),sy=sin(aI0.w);mat2 Y=mat2(cy,-sy,sy,cy);p.xz=Y*p.xz;vec3 n=normalize(aN.xyz);n.xz=Y*n.xz;float ph=uWind.w*1.7+aI0.x*.21+aI0.z*.17;float sw=max(p.y-1.5,0.)*.012*uWind.z;p.xz+=uWind.xy*sw*(sin(ph)+.6);p+=vec3(sin(ph*2.3+aP.x*3.),sin(ph*2.9+aP.z*3.)*.6,cos(ph*2.1+aP.y*3.))*.022*uWind.z*aC.a;
 vW=p+aI0.xyz;vN=n;vU=aU;vA=aC.r;vL=aI1.w;vC=unp(aI2.x)*(.55+.9*aC.g);
#ifdef SH
 gl_Position=uSM*vec4(vW,1.);gl_Position.z=max(gl_Position.z,-1.);
#else
 gl_Position=uVP*vec4(vW,1.);
#endif
}`;
GLSL.folF=`in vec3 vW,vN;in vec2 vU;in vec3 vC;in float vA;flat in float vL;out vec4 o;uniform sampler2DArray uLeaf;
void main(){vec4 t=texture(uLeaf,vec3(vU,vL));
#ifdef SH
 if(t.a<.42)discard;o=vec4(1);
#else
 if(uQ.w>.5&&uQ.w<1.5&&vW.y<uQ.z)discard;vec2 sz=vec2(textureSize(uLeaf,0).xy);vec2 dx=dFdx(vU*sz),dy=dFdy(vU*sz);float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));float a=(t.a-.42*max(.35,1.-lod*.18))/max(fwidth(t.a),.0001)+.5;
 #ifndef A2C
 if(a<.5)discard;
 #else
 if(a<=.01)discard;
 #endif
 vec3 Vd=normalize(uCam.xyz-vW),N=normalize(vN);vec3 al=vC*t.rgb*t.rgb*1.75;al=mix(vec3(dot(al,vec3(.3,.6,.1))),al,.80);float sh=shadow(vW,N*0.);float nl=dot(N,uSun.xyz),ao=mix(.30,1.,vA);
 float tr=pow(max(dot(-Vd,uSun.xyz),0.),3.);vec3 c=al*uSunC.rgb*uSun.w*sh*(max(nl*.7+.3,0.)+tr*1.3*vec3(1.1,1.05,.5));c+=al*mix(uAmbD.rgb,uAmbU.rgb,N.y*.5+.5)*ao*1.15;c+=uSunC.rgb*uSun.w*sh*pow(max(dot(N,normalize(Vd+uSun.xyz)),0.),18.)*.05;
 if(uAmbD.w>.02)for(int i=0;i<NLAMP;i++){vec3 l=uLamp[i].xyz-vW;float d2=dot(l,l);if(uLamp[i].w<.01||d2>300.)continue;c+=al*vec3(1.,.72,.42)*uLamp[i].w*uAmbD.w*2.6/(1.+d2*.2);}
 o=vec4(uQ.w>1.5?c:fogc(c,vW),clamp(a,0.,1.));
#endif
}`;
/* ---------- cielo ---------- */
GLSL.skyV=`out vec3 vD;uniform mat4 uSkyM;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,1.,1.);vec4 a=uSkyM*vec4(p,1.,1.);vD=a.xyz/a.w-uCam.xyz;}`;
GLSL.skyF=`in vec3 vD;out vec4 o;
float cd(vec2 p){float t=uCam.w*.0022;vec4 a=texture(uNoise,p*.11+t),b=texture(uNoise,p*.29-t*.6+a.rg*.05),c=texture(uNoise,p*.83+t*1.7);float d=a.r*.55+b.g*.29+c.b*.16;float cv=uSunC.w;return smoothstep(.72-cv*.52,.95-cv*.38,d);}
float g(float x,float c,float w){x=mod(x-c+180.,360.)-180.;return exp(-x*x/(w*w));}
void main(){vec3 d=normalize(vD);vec3 c=skyG(d);float s=dot(d,uSun.xyz);
 float nt=uAmbD.w;if(nt>.3&&d.y>.02){vec2 q=d.xz/(d.y+.3)*90.;float st=step(.992,h21(floor(q)))*smoothstep(.5,.0,length(fract(q)-.5));c+=st*nt*.5*(1.-uSunC.w);}
 c+=uSunC.rgb*uSun.w*(smoothstep(.99985,.99996,s)*22.+pow(max(s,0.),900.)*.8);
 if(d.y>.0){vec2 p=d.xz/(d.y+.10)*1.4;float a=cd(p);if(a>.003){vec2 l=normalize(uSun.xz+.0001)*.16;float b=cd(p+l)*.6+cd(p+l*2.4)*.4;float th=uW.y*.55+uSunC.w*.18;vec3 lt=uSunC.rgb*max(uSun.w,.0)*(.42*exp(-b*1.9)+.55*pow(max(s,0.),10.)*(1.-a*.8))+uAmbU.rgb*mix(1.25,.62,clamp(a*uSunC.w+th,0.,1.));lt=mix(lt,uHor.rgb*.9,.25);c=mix(c,lt,a*smoothstep(.015,.16,d.y)*.97);}}
 // sierra real alrededor del valle: Popocatépetl, Iztaccíhuatl, Ajusco, Las Cruces, Guadalupe
 float az=degrees(atan(d.x,-d.z)),el=degrees(asin(clamp(d.y,-1.,1.)));float r=texture(uNoise,vec2(az*.021,.3)).r*.55+texture(uNoise,vec2(az*.09,.7)).g*.22;float m=2.6*pow(g(az,128.,5.4),.8)+2.1*g(az,115.,5.)+1.5*g(az,111.,3.)+1.7*g(az,121.,11.)+4.1*g(az,205.,15.)+2.6*g(az,232.,24.)+2.7*g(az,265.,34.)+2.2*g(az,354.,14.)+.5;m=m*.86+r*.8-.35;
 if(el<m){float sn=smoothstep(2.0,2.4,el)*max(g(az,128.,3.),g(az,115.,3.4));vec3 mc=mix(uZen.rgb*.35+uHor.rgb*.40,vec3(.9)*uAmbU.rgb,sn*.7);float vis=clamp(1.-uZen.w*900.,0.,.8);c=mix(c,mix(uHor.rgb,mc,vis),smoothstep(m,m-.14,el));}
 if(d.y<0.)c=mix(c,uHor.rgb*.72,smoothstep(0.,-.06,d.y));o=vec4(c,1.);}`;
/* ---------- lluvia, salpicaduras, polvo ---------- */
GLSL.rainV=`out float vA;out vec2 vQ;uniform vec4 uCv;void main(){int i=gl_VertexID/6,k=gl_VertexID%6;vec2 q=vec2(k==1||k==2||k==4?1.:0.,k==2||k==4||k==5?1.:0.);float f=float(i);vec3 r=vec3(h11(f*1.31+.7),h11(f*2.17+3.1),h11(f*3.73+5.9));vec3 B=vec3(22.,13.,22.);float sp=11.+4.*r.x;vec3 v=vec3(uWind.x*uWind.z*2.2,-sp,uWind.y*uWind.z*2.2);
 vec3 o=r*B+v*uCam.w;vec3 c=uCam.xyz+uCv.xyz*.25;o=mod(o-c+B*.5,B)-B*.5+c;vec3 dv=normalize(v-uCv.xyz*.9);float L=.34+.2*r.y;vec3 tc=normalize(o-uCam.xyz),sd=normalize(cross(dv,tc));vec3 p=o+dv*L*(q.y-.5)+sd*(q.x-.5)*.0085*(1.+length(o-uCam.xyz)*.16);float d=length(o-uCam.xyz);vA=smoothstep(.4,1.6,d)*smoothstep(13.,6.,d)*uW.y;vQ=q;gl_Position=uVP*vec4(p,1.);}`;
GLSL.rainF=`in float vA;in vec2 vQ;out vec4 o;void main(){float a=vA*(1.-abs(vQ.x*2.-1.))*sin(vQ.y*3.14)*.34;o=vec4(uHor.rgb*1.15+uAmbU.rgb*.35+vec3(1.,.75,.45)*uAmbD.w*.25,a);}`;
/* partículas genéricas: aI0 xyz,tam  aI1 rgba  (aI2.x tipo) */
GLSL.parV=`layout(location=0)in vec3 aP;layout(location=4)in vec4 aI0;layout(location=5)in vec4 aI1;layout(location=6)in vec4 aI2;out vec2 vQ;out vec4 vC;out vec3 vW;flat out float vK;void main(){vQ=aP.xy;vec3 r=vec3(uV[0].x,uV[1].x,uV[2].x),u=vec3(uV[0].y,uV[1].y,uV[2].y);if(aI2.x>1.5&&aI2.x<2.5){r=vec3(1,0,0);u=vec3(0,0,1);}vW=aI0.xyz+(r*aP.x+u*aP.y*aI2.y)*aI0.w;vC=aI1;vK=aI2.x;gl_Position=uVP*vec4(vW,1.);}`;
GLSL.parF=`in vec2 vQ;in vec4 vC;in vec3 vW;flat in float vK;out vec4 o;void main(){float r=length(vQ);if(r>1.)discard;float a=vC.a;vec3 c=vC.rgb;if(vK<.5){a*=(1.-r)*(.6+.4*texture(uNoise,vQ*.2+vW.xz*.1).r);c*=uAmbU.rgb*.9+uSunC.rgb*uSun.w*.3;}else if(vK<1.5){a*=pow(1.-r,2.2);}else{a*=1.-smoothstep(.2,1.,r);}o=vec4(vK<.5?fogc(c,vW):c,a);}`;
/* ---------- posproceso ---------- */
GLSL.aoF=`in vec2 vT;out vec4 o;uniform sampler2D uDepth;uniform vec4 uPr;float ld(vec2 u){float z=texture(uDepth,u).r*2.-1.;return uPr.w/(z+uPr.z);}
vec3 vp(vec2 u){float d=ld(u);return vec3((u*2.-1.)*uPr.xy*d,d);}
void main(){vec3 p=vp(vT);if(p.z>70.){o=vec4(1);return;}vec2 px=uRes.zw;vec3 a=vp(vT+vec2(px.x,0))-p,b=p-vp(vT-vec2(px.x,0)),c=vp(vT+vec2(0,px.y))-p,d=p-vp(vT-vec2(0,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));if(n.z>0.)n=-n;float r=ign(gl_FragCoord.xy)*6.283,s=0.;float R=.55+p.z*.012;vec2 k=R/(p.z*uPr.xy)*.5;
 for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,t=r+float(i)*2.4;vec2 u=vT+vec2(cos(t),sin(t))*sqrt(f)*k;vec3 q=vp(u)-p;float l=length(q);s+=max(dot(q/max(l,.001),n)-.08,0.)*smoothstep(R*1.6,R*.2,l);}o=vec4(mix(clamp(1.-s*.22,0.,1.),1.,smoothstep(22.,68.,p.z)));}`;
GLSL.dnF=`in vec2 vT;out vec4 o;uniform sampler2D uT0;uniform vec4 uK;void main(){vec2 p=uK.xy;vec3 c=texture(uT0,vT).rgb*.25;for(int i=0;i<4;i++){vec2 s=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);c+=texture(uT0,vT+s*p).rgb*.125+texture(uT0,vT+s*p*vec2(2.,0.)*float((i&1))+s*p*vec2(0.,2.)*float(1-(i&1))).rgb*.0625;}if(uK.z>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-uK.z,0.)/max(l,.001);c=min(c,vec3(12.));}o=vec4(c,1.);}`;
GLSL.upF=`in vec2 vT;out vec4 o;uniform sampler2D uT0;uniform vec4 uK;void main(){vec2 p=uK.xy;vec3 c=texture(uT0,vT).rgb*4.;c+=(texture(uT0,vT+vec2(p.x,0)).rgb+texture(uT0,vT-vec2(p.x,0)).rgb+texture(uT0,vT+vec2(0,p.y)).rgb+texture(uT0,vT-vec2(0,p.y)).rgb)*2.;c+=texture(uT0,vT+p).rgb+texture(uT0,vT-p).rgb+texture(uT0,vT+vec2(p.x,-p.y)).rgb+texture(uT0,vT+vec2(-p.x,p.y)).rgb;o=vec4(c/16.*uK.z,1.);}`;
GLSL.postF=`in vec2 vT;out vec4 o;uniform sampler2D uT0,uT1,uT2,uDepth;uniform vec4 uPr,uP1,uP2;// uP1: bloom, vel-blur, gotas, golpe | uP2: calor, saturación, viñeta, fundido
vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
vec3 drops(vec2 u,float k){float as=uRes.x*uRes.w;vec3 r=vec3(0);for(int l=0;l<3;l++){float sc=l==0?11.:l==1?18.:34.;vec2 q=u*vec2(as,1.)*sc;float t=uCam.w*(l==2?0.:.35);q.y+=l<2?t*(.4+h11(floor(q.x)+float(l)*7.)):0.;vec2 i=floor(q),f=fract(q)-.5;vec2 h=h22(i+float(l)*13.);if(h.x>k*(l==2?.5:.22))continue;vec2 c=(h22(i+3.1)-.5)*.6;float life=l==2?smoothstep(0.,.3,fract(uCam.w*.12+h.y))*smoothstep(1.,.5,fract(uCam.w*.12+h.y)):1.;float rd=(.10+.17*h.y)*life;vec2 d=(f-c)*vec2(1.,l<2?.78:1.);float a=length(d);if(a<rd){float z=a/rd;r+=vec3(d/rd*z*z*.055/sc*8.,smoothstep(1.,.8,z));}}return r;}
void main(){vec2 u=vT;vec3 dr=vec3(0);if(uP1.z>.01){dr=drops(u,uP1.z);u-=dr.xy;}
 float z=texture(uDepth,vT).r*2.-1.,dst=uPr.w/(z+uPr.z);if(uP2.x>.01){float b=smoothstep(35.,160.,dst)*smoothstep(.75,.45,vT.y)*uP2.x;vec2 n=texture(uNoise,vec2(vT.x*1.6,vT.y*7.-uCam.w*.22)).rg-.5;u+=n*b*vec2(.0045,.0075);}
 vec2 ct=u-.5;vec3 c;float mb=uP1.y;if(mb>.002){float w=smoothstep(.12,.62,length(ct*vec2(1.,.8)));c=vec3(0);float j=ign(gl_FragCoord.xy);for(int i=0;i<6;i++){float f=(float(i)+j)/6.;c+=texture(uT0,u-ct*f*mb*w).rgb;}c/=6.;}
 else c=texture(uT0,u).rgb;
 float ao=texture(uT2,u).r;float lm=dot(c,vec3(.3,.6,.1));c*=mix(ao,1.,smoothstep(.6,3.,lm)*.6);
 c+=texture(uT1,u).rgb*uP1.x;c*=uAmbU.w;
 vec3 g=aces(c);float l=dot(g,vec3(.2126,.7152,.0722));g=mix(vec3(l),g,uP2.y);g=mix(g,g*g*(3.-2.*g),.05);
 g*=1.-uP2.z*dot(ct,ct)*1.25;g=mix(g,vec3(g.r*.9+.25,g.g*.35,g.b*.32),uP1.w*smoothstep(.15,.75,length(ct)));g=pow(max(g,0.),vec3(1./2.2));g+=(h21(gl_FragCoord.xy+fract(uCam.w)*91.)-.5)*.018;o=vec4(g*(1.-uP2.w),1.);}`;
GLSL.blurF=`in vec2 vT;out vec4 o;uniform sampler2D uT0;uniform vec4 uK;void main(){float s=0.;for(int y=-1;y<3;y++)for(int x=-1;x<3;x++)s+=texture(uT0,vT+(vec2(x,y)-.5)*uK.xy).r;o=vec4(s/16.);}`;
