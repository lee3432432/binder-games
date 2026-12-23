import * as THREE from 'three';
/* ───────── 공통 수학 ───────── */
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hash=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
export function vnoise(x,y){const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
  return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)}
const fbm=(x,y,o=4)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*vnoise(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5}return s};
const ridge=(x,y)=>{let s=0,a=.55,w=1;for(let i=0;i<5;i++){let n=1-Math.abs(vnoise(x,y)*2-1);n*=n;s+=n*a*w;w=clamp(n*1.6,0,1);x=x*2.1+5;y=y*2.1+13;a*=.5}return s};

/* ───────── 지형 ───────── */
export const coast=x=>2400+420*Math.sin(x*.00055+.6)+160*Math.sin(x*.0017+1.3);
const HILLS=[[-2500,-1500,520,210],[-1700,900,330,95],[1500,-2700,620,250],[4300,-900,560,190],[5700,1300,700,240],[-5000,2100,800,170],[-6400,-3300,1100,320],[3300,-4700,900,330]];
const ISLES=[[1200,5600,420,150],[-2600,6900,700,190],[4700,6300,560,170],[-5600,5200,380,120],[8200,8800,1100,260],[-900,10500,900,210]];
export const GROUND=4.2;
export function H(x,z){
  const d=coast(x)-z;let h=d<0?Math.max(-34,d*.045):Math.min(GROUND,d*.035);
  if(d>0){
    for(const [a,b,r,k] of HILLS){const q=((x-a)**2+(z-b)**2)/(r*r);if(q<4){const g=Math.exp(-q*1.15)-.12;if(g>0)h+=g*k*(.78+.5*fbm(x*.004,z*.004,3))}}
    const m=sst(-5000,-9800,z+500*Math.sin(x*.0006));if(m>0)h+=m*(ridge(x*.00026+3,z*.00026)*1250+60);
    const e=sst(7400,11500,x)*sst(-300,1500,d);if(e>0)h+=e*ridge(x*.0003+9,z*.0003+4)*800;
    const w=sst(-4300,-5400,x)*sst(200,900,d);if(w>0)h+=w*fbm(x*.0011,z*.0011,3)*26;
  }else for(const [a,b,r,k] of ISLES){const q=((x-a)**2+(z-b)**2)/(r*r);if(q<3){const g=Math.exp(-q*1.5)-.2;if(g>-.05)h=Math.max(h,g*k*(.7+.6*fbm(x*.005,z*.005,3)))}}
  return h;
}
/* ───────── 도시 구획 ───────── */
export const CX0=-4080,CZ0=-4320,CS=480,CNX=20,CNZ=15;
const cellType=new Uint8Array(CNX*CNZ);// 0 없음 1 주택 2 아파트 3 초고층 4 공원 5 운동장
{const r=rng(77);for(let j=0;j<CNZ;j++)for(let i=0;i<CNX;i++){
  const x=CX0+(i+.5)*CS,z=CZ0+(j+.5)*CS,d=coast(x)-z;let t=0;
  if(d>330){
    const n=vnoise(i*.55+4,j*.55+2),q=r();
    t=n>.6?2:1;if(t==1&&q<.13)t=2;if(q>.95)t=4;else if(q>.915)t=5;
    if(x>500&&x<3100&&d<1150)t=3;
    if(x<-3400&&q>.5)t=1;
  }
  cellType[j*CNX+i]=t}}
export const typeAt=(x,z)=>{const i=Math.floor((x-CX0)/CS),j=Math.floor((z-CZ0)/CS);return i<0||j<0||i>=CNX||j>=CNZ?0:cellType[j*CNX+i]};

export const G={time:{value:0},noise:{value:null},cells:{value:null},cam:{value:new THREE.Vector3()},sun:{value:new THREE.Vector3(.52,.62,.42).normalize()}};
export const FOG=new THREE.Color(.40,.60,.87);
THREE.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
THREE.ShaderChunk.fog_vertex='#ifdef USE_FOG\nvFogW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogW;\n#endif';
THREE.ShaderChunk.fog_fragment=`#ifdef USE_FOG
{vec3 fv=vFogW-cameraPosition;float fd=length(fv);float hf=exp(-max(0.,vFogW.y)*.00075);
float f=1.-exp(-fd*fd*fogDensity*fogDensity-fd*.000016);f*=mix(.62,1.,hf);
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*mix(1.,1.12,hf),clamp(f,0.,1.));}
#endif`;
const GL_NOISE=`uniform sampler2D uNoise;
float n1(vec2 p){return texture2D(uNoise,p).r;}
float fb(vec2 p){return n1(p)*.5+n1(p*2.13+.31)*.27+n1(p*4.7+.7)*.15+n1(p*9.7)*.08;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float coastZ(float x){return 2400.+420.*sin(x*.00055+.6)+160.*sin(x*.0017+1.3);}`;

export function makeNoise(){
  const N=256,a=new Uint8Array(N*N*4),r=rng(5);
  const g=(P,seed)=>{const q=rng(seed),t=new Float32Array(P*P).map(()=>q());return(x,y)=>{x=x/N*P;y=y/N*P;const i=x|0,j=y|0;let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const A=(p,o)=>t[(o%P)*P+p%P];return lerp(lerp(A(i,j),A(i+1,j),u),lerp(A(i,j+1),A(i+1,j+1),u),v)}};
  const n8=g(8,1),n16=g(16,2),n32=g(32,3),n64=g(64,4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=(y*N+x)*4,v=n8(x,y)*.45+n16(x,y)*.28+n32(x,y)*.17+n64(x,y)*.1;
    a[k]=clamp((v-.5)*1.7+.5,0,1)*255;a[k+1]=n64(x,y)*255;a[k+2]=n16(x,y)*255;a[k+3]=r()*255}
  const t=new THREE.DataTexture(a,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;G.noise.value=t;
  const c=new THREE.DataTexture(new Uint8Array([...cellType].flatMap(v=>[v*40,0,0,255])),CNX,CNZ);c.needsUpdate=true;G.cells.value=c;
}

export function makeTerrain(low){
  const N=low?210:320,W=u=>Math.sign(u)*(Math.abs(u)*11500+Math.abs(u)**4*15000),pos=new Float32Array((N+1)**2*3),idx=new Uint32Array(N*N*6);
  let k=0;for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=W(i/N*2-1),z=W(j/N*2-1);pos[k++]=x;pos[k++]=H(x,z);pos[k++]=z}
  k=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx[k++]=a;idx[k++]=c;idx[k++]=b;idx[k++]=b;idx[k++]=c;idx[k++]=d}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals();
  const m=new THREE.MeshLambertMaterial();
  m.onBeforeCompile=s=>{s.uniforms.uNoise=G.noise;s.uniforms.uCells=G.cells;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec3 vWN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vWN=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;varying vec3 vWN;uniform sampler2D uCells;${GL_NOISE}
vec3 ground(){
  vec2 p=vW.xz;float d=coastZ(p.x)-p.y;float n=fb(p*.0011),m=fb(p*.0067+.3),f=n1(p*.031);
  float slope=1.-normalize(vWN).y;
  vec3 forest=mix(vec3(.030,.082,.018),vec3(.095,.19,.035),m*.75+f*.35);
  float crown=texture2D(uNoise,p*.017).g;forest*=.55+.85*crown;
  vec3 grass=mix(vec3(.13,.23,.045),vec3(.23,.31,.075),m);
  vec3 c=mix(grass,forest,smoothstep(.36,.5,n+smoothstep(6.,30.,vW.y)*.6));
  /* 농지 */
  float farm=smoothstep(-4350.,-4500.,p.x)*smoothstep(40.,26.,vW.y)*step(-6000.,p.y)*smoothstep(380.,460.,d);
  if(farm>0.){vec2 q=mat2(.94,-.34,.34,.94)*p;q.x+=q.y*.08;vec2 id=floor(q/vec2(210.,130.));float h=h21(id+3.);vec2 e=abs(fract(q/vec2(210.,130.))-.5);
    vec3 fc=h<.3?vec3(.16,.30,.05):h<.55?vec3(.30,.36,.09):h<.74?vec3(.42,.33,.15):h<.86?vec3(.31,.20,.10):forest*1.2;
    fc*=.88+.2*sin(q.x*(h>.5?1.1:.7))*smoothstep(3000.,500.,distance(p,cameraPosition.xz))+f*.14;
    fc=mix(fc,vec3(.40,.35,.25),smoothstep(.478,.487,max(e.x,e.y)));c=mix(c,fc,farm*step(n,.62));}
  /* 바위산 */
  vec3 rock=mix(vec3(.21,.20,.20),vec3(.42,.40,.385),fb(p*.004+vW.y*.003));
  c=mix(c,rock,smoothstep(.2,.42,slope+(m-.5)*.22)*smoothstep(60.,240.,vW.y));c=mix(c,rock*1.1,smoothstep(520.,900.,vW.y+m*260.));
  /* 도시 바닥 */
  vec2 cc=(p-vec2(${CX0}.,${CZ0}.))/${CS}.;
  if(cc.x>0.&&cc.y>0.&&cc.x<${CNX}.&&cc.y<${CNZ}.&&vW.y<8.){
    float t=texture2D(uCells,(floor(cc)+.5)/vec2(${CNX}.,${CNZ}.)).r*255./40.;
    if(t>.5){vec2 l=fract(cc)*${CS}.;vec2 e=min(l,${CS}.-l);float r=min(e.x,e.y);
      vec3 g=(t>4.5?vec3(.46,.38,.27):vec3(.30,.295,.28))*(.8+.35*f);
      if(t<1.5){vec2 a=mod(l-15.,75.);float rd=min(min(a.x,75.-a.x),min(a.y,75.-a.y));g=mix(vec3(.165,.17,.178),g,smoothstep(2.6,3.4,rd));}
      else if(t<2.5){g=mix(vec3(.12,.21,.05),vec3(.25,.25,.25),step(.52,n1(p*.009)));vec2 k=fract(p/vec2(2.7,16.));g=mix(g,vec3(.5),step(.93,k.x)*step(.52,n1(p*.009))*.5*smoothstep(900.,200.,distance(p,cameraPosition.xz)));}
      else if(t<3.5)g=mix(vec3(.36,.35,.33),vec3(.13,.23,.06),step(.6,n1(p*.007)));
      else if(t<4.5){g=mix(grass,forest,smoothstep(.45,.6,m));float pth=abs(sin(length(l-240.)*.035+n*5.));g=mix(vec3(.45,.38,.28),g,smoothstep(.04,.09,pth));}
      else{vec2 q=(l-240.)/vec2(120.,70.);float o=length(max(abs(q)-vec2(.55,0.),0.));g=o<.98?(o<.7?mix(vec3(.10,.30,.06),vec3(.14,.37,.08),step(.5,fract(l.x*.05))):vec3(.55,.17,.08)):g;if(o>.7&&o<.98)g=mix(g,vec3(.8),step(.9,fract(o*25.))*.5);}
      vec3 road=vec3(.10,.104,.112)*(.9+.25*f);float along=e.x<e.y?l.y:l.x;
      road=mix(road,vec3(.62,.47,.07),step(r,.45));road=mix(road,vec3(.62),step(abs(r-6.),.22)*step(.5,fract(along/12.)));
      vec3 walk=vec3(.40,.385,.37);g=mix(walk,g,smoothstep(16.,17.,r));g=mix(road,g,smoothstep(12.4,13.,r));c=g;}
  }
  /* 활주로 */
  vec2 rw=p-vec2(-6900.,-700.);if(abs(rw.y)<46.&&abs(rw.x)<1250.){c=vec3(.125,.13,.14)*(.9+.2*f);c=mix(c,vec3(.78),step(abs(rw.y),1.3)*step(.45,fract(rw.x/62.)));c=mix(c,vec3(.75),step(abs(abs(rw.y)-41.),.9));}
  /* 모래 */
  float sw=130.+30.*sin(p.x*.004);vec3 sand=mix(vec3(.66,.53,.35),vec3(.80,.68,.48),f*.6+m*.4);sand*=.93+.1*texture2D(uNoise,p*.06).g;sand=mix(vec3(.40,.31,.20),sand,smoothstep(4.,34.,d));
  float si=smoothstep(sw+14.,sw,d);if(d<0.)si=smoothstep(7.,3.,vW.y);c=mix(c,sand,si);
  if(d>sw&&d<sw+26.&&vW.y<9.)c=mix(vec3(.42,.40,.38),vec3(.12,.125,.13),step(sw+9.,d));
  return c;}`).replace('#include <color_fragment>','diffuseColor.rgb=ground();');
  };
  const t=new THREE.Mesh(g,m);t.receiveShadow=true;t.frustumCulled=false;return t;
}

/* ───────── 바다 ───────── */
export function makeSea(){
  const g=new THREE.CircleGeometry(46000,96);g.rotateX(-Math.PI/2);
  const m=new THREE.ShaderMaterial({transparent:true,fog:true,uniforms:{fogColor:{value:FOG},fogDensity:{value:0},uNoise:G.noise,uT:G.time,uSun:G.sun},
  vertexShader:`varying vec3 vW;
#include <fog_pars_vertex>
void main(){vec3 transformed=position;vW=(modelMatrix*vec4(position,1.)).xyz;
#include <fog_vertex>
gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
  fragmentShader:`varying vec3 vW;uniform float uT;uniform vec3 uSun;${GL_NOISE}
#include <fog_pars_fragment>
void main(){vec2 p=vW.xz;float d=p.y-coastZ(p.x);vec3 V=cameraPosition-vW;float D=length(V);V/=D;
 float t=uT;vec2 a=texture2D(uNoise,p*.0125+vec2(t*.021,t*.013)).rg,b=texture2D(uNoise,p*.0047-vec2(t*.009,-t*.007)).rg,c=texture2D(uNoise,p*.043+vec2(-t*.05,t*.03)).rg;
 float k=mix(1.,.22,smoothstep(300.,5000.,D));vec3 N=normalize(vec3(((a.r-.5)*.34+(b.r-.5)*.3+(c.g-.5)*.17)*k,1.,((a.g-.5)*.3+(b.g-.5)*.3+(c.r-.5)*.17)*k));
 float dn=d+(n1(p*.0016)-.5)*170.;
 vec3 col=mix(vec3(.10,.50,.46),vec3(.015,.27,.33),smoothstep(10.,260.,dn));col=mix(col,vec3(.006,.095,.22),smoothstep(200.,900.,dn));col=mix(col,vec3(.004,.055,.16),smoothstep(900.,3600.,dn));
 col*=.8+.5*b.r;
 float F=.025+.75*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 sky=mix(vec3(.50,.70,.93),vec3(.07,.24,.66),pow(R.y,.55));
 col=mix(col,sky,F);float s=max(dot(R,uSun),0.);col+=vec3(1.,.93,.78)*(pow(s,380.)*5.+pow(s,60.)*.22);
 float w=sin(d*.085+t*.75+n1(p*.004)*9.);float foam=smoothstep(.72,1.,w)*smoothstep(95.,8.,d)*smoothstep(.3,.62,n1(p*.02+t*.01)+.12);
 foam=max(foam,smoothstep(9.+4.*sin(t*.8+p.x*.02),0.,d)*.9);foam=max(foam,smoothstep(.70,.84,a.r*.6+c.r*.45)*.28*smoothstep(3500.,200.,D));
 col=mix(col,vec3(.93,.97,1.),foam);
 gl_FragColor=vec4(col,mix(.45,1.,smoothstep(0.,70.,d)));
 if(d<-40.)discard;
#include <fog_fragment>
}`});
  const s=new THREE.Mesh(g,m);s.frustumCulled=false;s.renderOrder=1;return s;
}

/* ───────── 하늘 + 구름 ───────── */
export function makeSky(){
  const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:{uNoise:G.noise,uSun:G.sun,uT:G.time},
  vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:`varying vec3 vD;uniform vec3 uSun;uniform float uT;${GL_NOISE}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(vec3(.47,.68,.93),vec3(.085,.29,.78),smoothstep(0.,.22,y));c=mix(c,vec3(.010,.075,.40),smoothstep(.10,.8,y));
 vec2 q=d.xz/(d.y+.09);float a=fb(q*vec2(.05,.16)+vec2(.2,uT*.0004)),b=fb(q*vec2(.11,.42)+.5+a*.25);float ci=smoothstep(.56,.88,a*.55+b*.5)*smoothstep(.04,.3,y);c=mix(c,vec3(.80,.88,1.),ci*.42);
 float s=max(dot(d,uSun),0.);c+=vec3(1.,.9,.7)*(pow(s,1800.)*22.+pow(s,90.)*.35+pow(s,9.)*.10);
 gl_FragColor=vec4(c,1.);}`});
  const s=new THREE.Mesh(new THREE.SphereGeometry(10,48,24),m);s.frustumCulled=false;s.renderOrder=-10;return s;
}
/* 구름을 GPU로 한 번만 레이마칭해 아틀라스에 저장 */
export function bakeClouds(renderer){
  const W=2048,HH=1024,rt=new THREE.WebGLRenderTarget(W,HH,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,depthBuffer:false});
  const m=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,blending:THREE.NoBlending,vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 vU;
float h(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float S;float P;
float den(vec3 p,int o){float r=-9.;
 if(P>.5)r=.62-length(p);
 else{for(int i=0;i<9;i++){float a=float(i);vec3 q=vec3((h(vec3(a,S,1.))-.5)*1.25,0.,(h(vec3(a,S,3.))-.5)*.5);float R=.13+.23*h(vec3(a,S,5.))*(1.-abs(q.x)*.8);q.y=-.38+R*.6+(h(vec3(a,S,2.)))*.5*(1.-abs(q.x)*1.3);float v=R-length((p-q)*vec3(1.,1.05,1.));r=max(r,v);}
  r=min(r,(p.y+.42)*1.2);}
 float f=0.,a=.5;vec3 q=p*4.2+S*7.;for(int i=0;i<o;i++){f+=a*abs(n(q)*2.-1.);q=q*2.13+3.1;a*=.52;}
 return clamp((r*1.0+.16-f*.42)*9.,0.,1.);}
void main(){vec2 g=vU*vec2(4.,2.);vec2 id=floor(g);vec2 u=fract(g)*2.-1.;S=id.x+id.y*4.+2.;P=(id.y<.5&&id.x>1.5)?1.:0.;
 if(max(abs(u.x),abs(u.y))>.985){gl_FragColor=vec4(0.);return;}
 vec3 L=normalize(vec3(.45,.85,.5));float T=1.;vec3 C=vec3(0.);float dz=1.7/44.;
 for(int i=0;i<44;i++){vec3 p=vec3(u*.95,.85-dz*float(i));float d=den(p,5);if(d>.01){float s=0.;for(int j=1;j<6;j++)s+=den(p+L*.065*float(j),3);
   float e=exp(-s*.62)*.86+.14*exp(-s*.15);float pw=1.-exp(-d*3.);vec3 li=mix(vec3(.46,.56,.74),vec3(1.12,1.06,.98),e)*(.72+.28*pw);li*=mix(.74,1.,smoothstep(-.5,.1,p.y));float a=1.-exp(-d*dz*26.);C+=T*a*li;T*=1.-a;if(T<.02)break;}}
 float A=1.-T;gl_FragColor=vec4(C,A);}`});
  const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);q.frustumCulled=false;const s=new THREE.Scene();s.add(q);renderer.setRenderTarget(rt);renderer.render(s,new THREE.Camera());renderer.setRenderTarget(null);m.dispose();return rt.texture;
}
export function makeClouds(tex){
  const N=150,r=rng(21),g=new THREE.InstancedBufferGeometry();g.index=new THREE.BufferAttribute(new Uint16Array([0,1,2,2,1,3]),1);
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),3));
  const L=[];for(let i=0;i<N;i++){const far=i>46,a=r()*6.283,R=far?11000+r()*13000:Math.sqrt(r())*10500,s=far?1100+r()*2100:320+r()*r()*1000;
    L.push([Math.cos(a)*R,(far?1150+r()*650+s*.35:1500+r()*1500),Math.sin(a)*R-600,s,Math.floor(r()*6),r()<.5?-1:1])}
  const A=new THREE.InstancedBufferAttribute(new Float32Array(N*4),4),B=new THREE.InstancedBufferAttribute(new Float32Array(N*2),2);g.setAttribute('iA',A);g.setAttribute('iB',B);g.instanceCount=N;
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uTex:{value:tex},uFog:{value:FOG}},
  vertexShader:`attribute vec4 iA;attribute vec2 iB;varying vec2 vU;varying float vF;varying float vN;
void main(){vec3 d=iA.xyz-cameraPosition;float D=length(d);vec3 f=normalize(vec3(d.x,d.y*.35,d.z));vec3 r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);vec3 w=iA.xyz+(r*position.x*iB.y+u*position.y)*iA.w;
 float t=iB.x;vec2 c=t<2.?vec2(t,0.):vec2(t-2.,1.);vU=(c+position.xy*.49+.5)/vec2(4.,2.);vF=1.-exp(-D*D*1.1e-9-D*.000012);vN=smoothstep(120.,700.,D);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader:`uniform sampler2D uTex;uniform vec3 uFog;varying vec2 vU;varying float vF;varying float vN;void main(){vec4 c=texture2D(uTex,vU);c.rgb*=1.12;c.rgb=mix(c.rgb,uFog*1.15*c.a,vF*.75);gl_FragColor=c*vN;}`});
  const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=2;let last=new THREE.Vector3(1e9,0,0);
  o.userData.sort=c=>{if(last.distanceTo(c)<150)return;last.copy(c);for(const l of L)l.d=(l[0]-c.x)**2+(l[1]-c.y)**2+(l[2]-c.z)**2;L.sort((a,b)=>b.d-a.d);L.forEach((l,i)=>{A.setXYZW(i,l[0],l[1],l[2],l[3]);B.setXY(i,l[4],l[5])});A.needsUpdate=B.needsUpdate=true};
  return o;
}

/* ───────── 건물 (인스턴싱 + 파괴) ───────── */
export const B={n:0,x:null,z:null,w:null,h:null,d:null,c:null,s:null,t:null,hp:null,ch:null,ix:null,p:null};
const CELL=60,GX=170,GZ=130,GOX=-4600,GOZ=-4600;const grid=Array.from({length:GX*GZ},()=>[]);
const cellOf=(x,z)=>{const i=Math.floor((x-GOX)/CELL),j=Math.floor((z-GOZ)/CELL);return i<0||j<0||i>=GX||j>=GZ?-1:j*GX+i};
const EMPTY=[];
export function hitBuilding(x,y,z,pad=0){const k=cellOf(x,z);if(k<0||y>330)return -1;for(const b of grid[k]){if(B.p[b]>0)continue;if(y>GROUND+B.h[b]+pad)continue;const dx=x-B.x[b],dz=z-B.z[b],u=dx*B.c[b]-dz*B.s[b],v=dx*B.s[b]+dz*B.c[b];if(Math.abs(u)<B.w[b]/2+pad&&Math.abs(v)<B.d[b]/2+pad)return b}return -1}
export function buildingsNear(x,z,r,out=[]){const s=new Set();for(let i=-Math.ceil(r/CELL);i<=Math.ceil(r/CELL);i++)for(let j=-Math.ceil(r/CELL);j<=Math.ceil(r/CELL);j++){const k=cellOf(x+i*CELL,z+j*CELL);for(const b of k<0?EMPTY:grid[k])if(!s.has(b)&&B.p[b]===0&&Math.hypot(B.x[b]-x,B.z[b]-z)<r+Math.min(B.w[b],B.d[b])*.5){s.add(b);out.push(b)}}return out}
const chunks=[];
export function setCollapse(b,p){B.p[b]=p;const c=chunks[B.ch[b]];c.misc.array[B.ix[b]*4+2]=p;c.misc.needsUpdate=true}

export function makeCity(low,reserve){
  const r=rng(1234),L=[];const free=(x,z,q)=>reserve.every(e=>Math.hypot(e[0]-x,e[1]-z)>e[2]+q);
  const add=(x,z,w,h,d,rot,t,col,roof)=>{if(H(x,z)>GROUND+.6||coast(x)-z<200||!free(x,z,Math.max(w,d)*.5))return;L.push({x,z,w,h,d,rot,t,col,roof,s:r()})};
  const HC=[[.60,.55,.47],[.68,.64,.58],[.42,.20,.13],[.50,.27,.18],[.55,.42,.32],[.70,.69,.66],[.47,.45,.43],[.62,.50,.40]],
        RC=[[.17,.42,.29],[.20,.47,.34],[.13,.37,.27],[.45,.44,.42],[.55,.53,.50],[.50,.19,.10],[.60,.27,.14],[.38,.36,.35],[.62,.60,.57],[.14,.28,.48]];
  const pick=a=>a[r()*a.length|0],jit=(c,k=.12)=>{const q=1+(r()-.5)*k*2;return c.map(v=>v*q)};
  for(let j=0;j<CNZ;j++)for(let i=0;i<CNX;i++){const t=cellType[j*CNX+i],x0=CX0+i*CS,z0=CZ0+j*CS;
    if(t==1){for(let a=0;a<6;a++)for(let b=0;b<6;b++){const bx=x0+15+a*75+3.5,bz=z0+15+b*75+3.5,n=low?2:3,pz=68/n;
        for(let u=0;u<n;u++)for(let v=0;v<n;v++){if(r()<.05)continue;const w=pz*(.68+r()*.24),d=pz*(.68+r()*.24);let h=6+r()*8;if(r()<.07)h=18+r()*16;
          add(bx+(u+.5)*pz,bz+(v+.5)*pz,w,h,d,0,0,jit(pick(HC)),jit(pick(RC)))}}}
    else if(t==2){const h0=42+r()*42,tone=pick([[.80,.78,.73],[.84,.83,.80],[.76,.71,.62],[.80,.80,.82]]),rot=(r()<.7?0:Math.PI/2)+(r()-.5)*.12,rows=5,cols=4;
        const c=Math.cos(rot),s=Math.sin(rot);for(let a=0;a<rows;a++)for(let b=0;b<cols;b++){if(r()<.06)continue;const u=(b-(cols-1)/2)*102+(a%2)*14-7,v=(a-(rows-1)/2)*84;
          const x=x0+240+u*c+v*s,z=z0+240-u*s+v*c;if(Math.abs(x-x0-240)>196||Math.abs(z-z0-240)>205)continue;add(x,z,62+r()*22,h0+(r()*3|0)*5.8,13.5,rot,1,jit(tone,.04),[.42,.44,.42])}
        for(let q=0;q<5;q++)add(x0+40+r()*400,z0+(r()<.5?26:454),30,8,14,0,0,jit(pick(HC)),jit(pick(RC)))}
    else if(t==3){const n=3;for(let a=0;a<n;a++)for(let b=0;b<n;b++){const h=130+r()*r()*170,w=30+r()*12,k=r(),col=k<.5?[.16,.27,.38]:k<.75?[.30,.36,.42]:[.30,.20,.15];
          const x=x0+95+a*145+(r()-.5)*24,z=z0+95+b*145+(r()-.5)*24,rot=(r()*4|0)*.3;add(x,z,w,h,w*(.75+r()*.3),rot,2,jit(col),[.35,.36,.38]);add(x+(r()-.5)*8,z+(r()-.5)*8,w*1.65,14,w*1.5,rot,0,[.62,.61,.60],[.33,.42,.33])}
        }
    else if(t==5){add(x0+240,z0+70,150,16,16,0,1,[.78,.70,.55],[.2,.44,.32]);add(x0+90,z0+240,16,16,110,0,0,[.75,.62,.5],[.2,.44,.32])}
  }
  const N=B.n=L.length;for(const k of['x','z','w','h','d','c','s','hp','p'])B[k]=new Float32Array(N);B.t=new Uint8Array(N);B.ch=new Uint16Array(N);B.ix=new Uint32Array(N);
  /* 청크 분할 */
  const map=new Map();L.forEach((o,i)=>{const k=Math.floor((o.x+20000)/960)*100+Math.floor((o.z+20000)/960);if(!map.has(k))map.set(k,[]);map.get(k).push(i);
    B.x[i]=o.x;B.z[i]=o.z;B.w[i]=o.w;B.h[i]=o.h;B.d[i]=o.d;B.c[i]=Math.cos(o.rot);B.s[i]=Math.sin(o.rot);B.t[i]=o.t;B.hp[i]=o.t==0?(o.h>16?6:3):o.t==1?16:34;
    const R=Math.hypot(o.w,o.d)/2,seen=new Set();for(let a=-R;a<=R+CELL;a+=CELL)for(let b=-R;b<=R+CELL;b+=CELL){const c=cellOf(Math.min(o.x+a,o.x+R),Math.min(o.z+b,o.z+R));if(c>=0&&!seen.has(c)){seen.add(c);grid[c].push(i)}}});
  /* 기본 형태: 몸통 + 옥탑 */
  const P=[],Nn=[],I=[];const box=(x0,x1,y0,y1,z0,z1)=>{const f=(a,b,c,d,n)=>{const k=P.length/3;P.push(...a,...b,...c,...d);for(let q=0;q<4;q++)Nn.push(...n);I.push(k,k+1,k+2,k,k+2,k+3)};
    f([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]);f([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1]);f([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0]);f([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]);f([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0])};
  box(-.5,.5,0,1,-.5,.5);box(-.32,-.02,1,2,-.36,-.02);
  const num=document.createElement('canvas');num.width=1024;num.height=128;{const c=num.getContext('2d');c.fillStyle='#fff';c.font='900 84px Arial';c.textAlign='center';c.textBaseline='middle';for(let i=0;i<8;i++)c.fillText(String(101+i),64+i*128,66)}
  const nt=new THREE.CanvasTexture(num);nt.anisotropy=4;
  const VS=`attribute vec4 iP;attribute vec4 iD;attribute vec4 iM;attribute vec3 iC;attribute vec3 iR;varying vec3 vL;varying vec3 vNl;varying vec3 vDm;varying vec4 vM;varying vec3 vC;varying vec3 vR;varying vec3 vWp;`;
  const POS=`float th=iD.w<.5?3.2:iD.w<1.5?5.:7.;vec3 q=vec3(position.x*iD.x,position.y<=1.?position.y*iD.y:iD.y+(position.y-1.)*th,position.z*iD.z);vL=q;vNl=normal;vDm=iD.xyz;vM=vec4(iD.w,iM.x,iM.z,position.y);vC=iC;vR=iR;
 float col=iM.z;float ln=col*(1.-col*.4)*.38*(iM.x-.5);q.x+=q.y*ln;q.z+=q.y*ln*.7;q.y=q.y*(1.-col*.25)-col*col*(iD.y*.75+th);q.y=max(q.y,-6.);
 vec3 transformed=vec3(q.x*iP.w+q.z*iM.y,q.y,-q.x*iM.y+q.z*iP.w)+iP.xyz;vWp=transformed;`;
  const mat=new THREE.MeshLambertMaterial();
  mat.onBeforeCompile=s=>{s.uniforms.uNoise=G.noise;s.uniforms.uNum={value:nt};s.uniforms.uSunD=G.sun;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VS).replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(normal.x*iP.w+normal.z*iM.y,normal.y,-normal.x*iM.y+normal.z*iP.w);').replace('#include <begin_vertex>',POS);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vL;varying vec3 vNl;varying vec3 vDm;varying vec4 vM;varying vec3 vC;varying vec3 vR;varying vec3 vWp;uniform sampler2D uNum;uniform vec3 uSunD;${GL_NOISE}
float bx(float v,float a,float b,float w){return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}
vec3 facade(){float t=vM.x,s=vM.y;vec3 c;vec3 V=normalize(cameraPosition-vWp);
 if(vNl.y>.5){vec2 e=vDm.xz*.5-abs(vL.xz);float m=min(e.x,e.y);c=vR*(.78+.42*n1(vWp.xz*.05+s));if(vM.w<1.5){c=mix(c,vC*1.12,1.-smoothstep(.45,.75,m));c*=mix(.72,1.,smoothstep(.7,1.6,m));}
   if(t>.5&&vM.w<1.5){vec2 g=fract(vL.xz/vec2(9.,6.));c*=.86+.2*step(.3,g.x)*step(.3,g.y);}return c;}
 float u=(abs(vNl.x)>.5?vL.z:vL.x),W=(abs(vNl.x)>.5?vDm.z:vDm.x),v=vL.y;u+=W*.5;
 if(vM.w>1.)return vC*.92;
 vec3 sky=mix(vec3(.62,.76,.92),vec3(.14,.30,.62),.4+.3*V.y);
 if(t<.5){float nf=max(1.,floor(vDm.y/3.1)),nb=max(2.,floor(W/3.4));vec2 g=vec2(u/W*nb,v/vDm.y*nf);vec2 f=fract(g),w=fwidth(g);float lod=smoothstep(.75,.25,max(w.x,w.y));
   float win=bx(f.x,.2,.8,w.x)*bx(f.y,.32,.8,w.y);win=mix(.27,win,lod);vec3 gl=mix(vec3(.06,.08,.11),sky*.55,h21(floor(g)+s*9.)*.7);
   c=vC*(.9+.2*n1(vec2(u,v)*.06+s));c=mix(c,c*.72,bx(f.y,-.1,.07,w.y)*lod);if(v<3.2)c=mix(c,vec3(.2,.2,.21),.45);c=mix(c,gl,win);}
 else if(t<1.5){if(abs(vNl.z)>.5){float nf=floor(vDm.y/2.9),nb=max(3.,floor(W/6.6));vec2 g=vec2(u/W*nb,v/vDm.y*nf);vec2 f=fract(g),w=fwidth(g);float lod=smoothstep(.8,.3,max(w.x,w.y));
     float win=vNl.z>0.?bx(f.x,.07,.93,w.x)*bx(f.y,.30,.93,w.y):bx(f.x,.25,.75,w.x)*bx(f.y,.42,.85,w.y);win=mix(vNl.z>0.?.5:.2,win,lod);float mull=1.-.5*bx(fract(g.x*4.),-.1,.08,w.x*4.)*lod;
     vec3 gl=mix(vec3(.075,.095,.12),sky*.5,h21(floor(g*vec2(2.,1.))+s*7.)*.6)*mull;c=vC;c=mix(c,vC*.62,bx(f.y,.93,1.1,w.y)*lod*.7);c=mix(c,gl,win);
     float st=step(fract(u/W*2.+.03),.06);c=mix(c,vC*.78,st);}
   else{c=vC*(.96+.06*n1(vec2(u,v)*.03));vec3 ac=s<.33?vec3(.14,.33,.55):s<.66?vec3(.62,.27,.12):vec3(.17,.42,.31);c=mix(c,ac,bx(u/W,.0,.16,.01)*step(vDm.y*.12,v));
     vec2 q=vec2((vNl.x>0.?W-u:u)/W,(vDm.y-4.-v)/8.5);if(q.y>0.&&q.y<1.&&q.x>.18&&q.x<.95){float id=floor(s*7.99);float a=texture2D(uNum,vec2((id+(q.x-.18)/.77)/8.,1.-q.y)).a;c=mix(c,ac*.8,a);}}}
 else{float nf=floor(vDm.y/3.7),nb=floor(W/1.9);vec2 g=vec2(u/W*nb,v/vDm.y*nf);vec2 f=fract(g),w=fwidth(g);float lod=smoothstep(.8,.3,max(w.x,w.y));
   vec3 R=reflect(-V,normalize(vNl));float F=.28+.6*pow(1.-abs(dot(V,normalize(vNl))),3.);vec3 gl=mix(vC*.75,sky*1.05,F*(.65+.5*h21(floor(g*vec2(.5,1.))+s*5.)));
   float fr=max(bx(f.y,-.1,.16,w.y),bx(f.x,-.1,.10,w.x)*.7);c=mix(gl,vC*1.5+.08,mix(.2,fr,lod));float cor=min(u,W-u);c=mix(vC*1.9+.1,c,smoothstep(1.2,1.6,cor));c=mix(c,vec3(.75),step(vDm.y-5.,v)*.5);}
 c*=mix(.52,1.,smoothstep(0.,t<.5?7.:26.,v));if(vM.z>0.)c=mix(c,vec3(.33,.30,.27)*(.6+n1(vec2(u,v)*.05)),min(1.,vM.z*1.6));return c;}`).replace('#include <color_fragment>','diffuseColor.rgb=facade();');
  };
  const dep=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});dep.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VS).replace('#include <begin_vertex>',POS)};
  const grp=new THREE.Group(),bp=new THREE.Float32BufferAttribute(P,3),bn=new THREE.Float32BufferAttribute(Nn,3);
  for(const list of map.values()){const n=list.length,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',bp);g.setAttribute('normal',bn);g.setIndex(I);
    const mk=(k,s)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(n*s),s);g.setAttribute(k,a);return a};const iP=mk('iP',4),iD=mk('iD',4),iM=mk('iM',4),iC=mk('iC',3),iR=mk('iR',3);iM.setUsage(THREE.DynamicDrawUsage);
    let mx=1e9,Mx=-1e9,mz=1e9,Mz=-1e9,Mh=0;list.forEach((b,k)=>{const o=L[b];iP.setXYZW(k,o.x,GROUND-.4,o.z,B.c[b]);iD.setXYZW(k,o.w,o.h,o.d,o.t);iM.setXYZW(k,o.s,B.s[b],0,0);iC.setXYZ(k,...o.col);iR.setXYZ(k,...o.roof);B.ch[b]=chunks.length;B.ix[b]=k;mx=Math.min(mx,o.x);Mx=Math.max(Mx,o.x);mz=Math.min(mz,o.z);Mz=Math.max(Mz,o.z);Mh=Math.max(Mh,o.h)});
    g.instanceCount=n;g.boundingSphere=new THREE.Sphere(new THREE.Vector3((mx+Mx)/2,Mh/2,(mz+Mz)/2),Math.hypot(Mx-mx,Mz-mz,Mh)/2+50);
    const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=true;m.customDepthMaterial=dep;grp.add(m);chunks.push({misc:iM})}
  return grp;
}

/* ───────── 나무 ───────── */
export function makeTrees(low){
  const r=rng(9),N=low?7000:26000,map=new Map();let n=0,tr=0;
  while(n<N&&tr++<N*14){let x,z;const q=r();if(q<.42){const h=HILLS[r()*HILLS.length|0],a=r()*6.28,R=Math.sqrt(r())*h[2]*1.35;x=h[0]+Math.cos(a)*R;z=h[1]+Math.sin(a)*R}else if(q<.72){x=-9000+r()*4700;z=-4200+r()*6000}else{x=CX0+r()*CNX*CS;z=CZ0+r()*CNZ*CS}
    const d=coast(x)-z,t=typeAt(x,z),y=H(x,z);if(d<190)continue;
    if(y<7&&t&&t!=4&&t!=2)continue;if(t==2){const lx=((x-CX0)%CS+CS)%CS,lz=((z-CZ0)%CS+CS)%CS;if(Math.min(lx,lz,CS-lx,CS-lz)>30||Math.min(lx,lz,CS-lx,CS-lz)<17||hitBuilding(x,6,z,3)>=0)continue}
    if(Math.abs(z+700)<110&&Math.abs(x+6900)<1450)continue;if(!t&&x<-4300&&vnoise(x*.0035,z*.0035)<.56)continue;
    const k=Math.floor((x+20000)/1600)*100+Math.floor((z+20000)/1600);if(!map.has(k))map.set(k,[]);map.get(k).push([x,y,z,3+r()*r()*5.5,r()]);n++}
  const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const s=.82+.36*hash(Math.round(p.getX(i)*50),Math.round(p.getY(i)*50+p.getZ(i)*170));p.setXYZ(i,p.getX(i)*s,p.getY(i)*s*1.15+.8,p.getZ(i)*s)}{const q=g.attributes.normal;for(let i=0;i<p.count;i++){const v=new THREE.Vector3(p.getX(i),p.getY(i)-.5,p.getZ(i)).normalize();q.setXYZ(i,v.x,v.y,v.z)}}
  const m=new THREE.MeshLambertMaterial({color:0xffffff}),grp=new THREE.Group(),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),c=new THREE.Color();
  for(const l of map.values()){const im=new THREE.InstancedMesh(g,m,l.length);l.forEach((t,i)=>{Q.setFromAxisAngle({x:0,y:1,z:0},t[4]*6);M.compose(new THREE.Vector3(t[0],t[1],t[2]),Q,new THREE.Vector3(t[3],t[3]*(.9+t[4]*.4),t[3]));im.setMatrixAt(i,M);
      t[4]>.965?c.setRGB(.36,.19,.03):c.setRGB(.05+.09*t[4],.14+.11*t[4],.025);im.setColorAt(i,c)});im.computeBoundingSphere();im.castShadow=im.receiveShadow=true;grp.add(im)}
  return grp;
}
