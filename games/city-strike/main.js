import * as THREE from 'three';
import {clamp,lerp,sst,rng,G,FOG,H,coast,GROUND,B,makeNoise,makeTerrain,makeSea,makeSky,bakeClouds,makeClouds,makeCity,makeTrees,hitBuilding,buildingsNear,setCollapse} from './world.js';
import {makeJet,makeCockpit,missileGeo} from './jet.js';
const $=i=>document.getElementById(i),V3=THREE.Vector3,R=Math.random,TOUCH=matchMedia('(pointer:coarse)').matches,LOW=TOUCH;
if(TOUCH)document.body.classList.add('touch');
const qs=new URLSearchParams(location.search),TEST=qs.has('test');
/* ───────── 렌더러 ───────── */
const renderer=new THREE.WebGLRenderer({canvas:$('c'),powerPreference:'high-performance',antialias:false});
renderer.toneMapping=THREE.NoToneMapping;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.autoClear=false;
let PR=Math.min(devicePixelRatio||1,LOW?1.25:1.5);
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(FOG,.000052);
const cam=new THREE.PerspectiveCamera(62,1,2.5,42000);
const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:LOW?2:4,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
const post=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:rt.texture},uB:{value:0},uC:{value:new THREE.Vector2(.5,.5)},uH:{value:0},uA:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`varying vec2 u;uniform sampler2D t;uniform float uB,uH,uA;uniform vec2 uC;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 d=u-uC;float r=length(d*vec2(uA,1.));float k=uB*smoothstep(.34,1.05,r)*smoothstep(uC.y+.16,uC.y-.25,u.y);vec3 c=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);
 if(k>.001){for(int i=0;i<9;i++)c+=texture2D(t,u-d*k*(float(i)+j)/9.).rgb;c/=9.;}else c=texture2D(t,u).rgb;
 vec3 b=vec3(0.);for(int i=0;i<4;i++){float l=2.+float(i)*1.3;vec2 o=exp2(l)/vec2(textureSize(t,0));for(int q=0;q<4;q++){vec2 e=vec2(q<2?-.5:.5,(q==0||q==2)?-.5:.5);b+=max(textureLod(t,u+e*o,l).rgb-1.05,0.);}}c+=min(b/16.,vec3(6.))*.75;
 c*=1.06;c=aces(c*.92);float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,1.16);c=mix(c,vec3(.7,.05,.02),uH*smoothstep(.35,.95,length(u-.5)*1.3));
 c*=1.-.16*smoothstep(.5,1.,length(u-.5)*1.25);gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}`});
const pq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),post);pq.frustumCulled=false;const pscene=new THREE.Scene();pscene.add(pq);const pcam=new THREE.Camera();
const hud=$('h'),hx=hud.getContext('2d');let W=1,Hh=1,UI=1;
function size(){W=innerWidth;Hh=innerHeight;renderer.setPixelRatio(PR);renderer.setSize(W,Hh,false);rt.setSize(W*PR|0,Hh*PR|0);cam.aspect=ckCam.aspect=W/Hh;const q=Math.min(devicePixelRatio||1,2);hud.width=W*q;hud.height=Hh*q;hx.setTransform(q,0,0,q,0,0);UI=clamp(Math.min(W,Hh)/760,.68,1.25);post.uniforms.uA.value=Math.min(W/Hh,1.45)}
/* ───────── 빛 ───────── */
const sun=new THREE.DirectionalLight(0xffecd0,4.7);sun.castShadow=true;sun.shadow.mapSize.set(LOW?1024:2048,LOW?1024:2048);{const c=sun.shadow.camera,s=1100;c.left=c.bottom=-s;c.right=c.top=s;c.near=10;c.far=6000;sun.shadow.bias=-.0006;sun.shadow.normalBias=1.2}
scene.add(sun,sun.target,new THREE.HemisphereLight(0xa9cdf6,0x6b6a55,1.5));
const boom=new THREE.PointLight(0xffa050,0,900,1.2);scene.add(boom);
/* ───────── 임무 데이터 ───────── */
const FAC=[['무선 중계소',-2650,250,'mast'],['탄약 창고',-1050,-560,'depot'],['전방 지휘소',-250,900,'hq'],['레이더 기지',620,-900,'radar'],['유류 저장소',2350,-1500,'fuel']];
const HQ=['점령군 총사령부',1780,1720,'tower'];
const AA=[[-2500,420],[-1250,-380],[-60,1060],[820,-1060],[2540,-1320],[1560,1500],[2050,1560]];
const reserve=[...FAC.map(f=>[f[1],f[2],78]),[HQ[1],HQ[2],70],...AA.map(a=>[a[0],a[1],16])];

makeNoise();
const terrain=makeTerrain(LOW),sea=makeSea(),sky=makeSky();scene.add(terrain,sea,sky);
sea.material.uniforms.fogDensity.value=scene.fog.density;
const ctex=bakeClouds(renderer),clouds=makeClouds(ctex);scene.add(clouds);
scene.add(makeCity(LOW,reserve),makeTrees(LOW));
{const es=new THREE.Scene(),s2=makeSky();s2.material.depthTest=false;es.add(s2);const gr=new THREE.Mesh(new THREE.CircleGeometry(9,32),new THREE.MeshBasicMaterial({color:0x4d5647}));gr.rotation.x=-Math.PI/2;gr.position.y=-1.2;es.add(gr);const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,.02,.1,30).texture;pm.dispose()}

/* ───────── 입자 ───────── */
const FX=(()=>{const N=LOW?900:2200,g=new THREE.InstancedBufferGeometry();g.index=new THREE.BufferAttribute(new Uint16Array([0,1,2,2,1,3]),1);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),3));
  const mk=(k,s)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(N*s),s);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a},A=mk('iA',4),C=mk('iC',4),D=mk('iD',3);
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uT:{value:ctex}},
  vertexShader:`attribute vec4 iA,iC;attribute vec3 iD;varying vec2 vU,vP;varying vec4 vC;varying float vK;void main(){float c=cos(iD.x),s=sin(iD.x);vec2 p=mat2(c,-s,s,c)*position.xy;vec4 v=viewMatrix*vec4(iA.xyz,1.);float n=smoothstep(3.,22.,-v.z);v.xy+=p*iA.w;vP=position.xy;vU=(vec2(iD.y,0.)+position.xy*.49+.5)/vec2(4.,2.);vC=iC;vC.a*=n;vK=iD.z;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform sampler2D uT;varying vec2 vU,vP;varying vec4 vC;varying float vK;void main(){if(vK>1.5){float r=length(vP);float a=pow(max(0.,1.-r),2.2)*vC.a;gl_FragColor=vec4(vC.rgb*a,0.);return;}
   vec4 t=texture2D(uT,vU);float a=t.a*vC.a;if(vK>.5){float h=pow(t.a,1.5)*(.45+t.g*.75);vec3 f=mix(vec3(1.,.16,.02),vec3(1.,.78,.32),smoothstep(.35,.95,h*vC.r));gl_FragColor=vec4(f*h*vC.g*vC.a,a*.55);}else gl_FragColor=vec4(t.rgb*vC.rgb*vC.a,a);}`});
  const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=6;scene.add(o);const P=[];
  return{add(p){if(P.length>=N)P.shift();p.t=0;p.r=R()*6.28;p.vr=(R()-.5)*1.2;p.tile=2+(R()*2|0);P.push(p)},
   step(dt){for(let i=P.length-1;i>=0;i--){const p=P[i];p.t+=dt;if(p.t>p.l){P.splice(i,1);continue}const k=Math.exp(-(p.drag||0)*dt);p.vx*=k;p.vy=p.vy*k+(p.g||0)*dt;p.vz*=k;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.vr*dt}},
   draw(){let n=0;for(const p of P){const u=p.t/p.l,s=lerp(p.s0,p.s1,1-(1-u)**2.2);A.setXYZW(n,p.x,p.y,p.z,s);if(p.k==1)C.setXYZW(n,1.5-u*1.4,3.6*(1-u)**1.4,0,Math.min(1,(1-u)*2));else C.setXYZW(n,p.c[0],p.c[1],p.c[2],(p.a??1)*Math.min(1,u*12)*(1-u)**(p.pw||1.2));D.setXYZ(n,p.r,p.tile,p.k||0);n++}g.instanceCount=n;A.needsUpdate=C.needsUpdate=D.needsUpdate=true}}})();
const puff=(p,v,s0,s1,l,c,a,o={})=>FX.add({x:p.x,y:p.y,z:p.z,vx:v.x||0,vy:v.y||0,vz:v.z||0,s0,s1,l,c,a,k:0,drag:1.2,...o});
const deb=(()=>{const N=260,m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:0x8b8176}),N);m.frustumCulled=false;scene.add(m);const L=[],M=new THREE.Matrix4(),E=new THREE.Euler(),Q=new THREE.Quaternion(),S=new V3(),P=new V3();m.count=0;
  return{add(x,y,z,n,sp,sz){for(let i=0;i<n&&L.length<N;i++){const a=R()*6.28,u=R();L.push({x,y,z,vx:Math.cos(a)*sp*u,vy:sp*(.4+R()*.9),vz:Math.sin(a)*sp*u,s:sz*(.3+R()),r:R()*6,w:(R()-.5)*12,t:0})}},
  step(dt){for(let i=L.length-1;i>=0;i--){const d=L[i];d.t+=dt;d.vy-=26*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;d.r+=d.w*dt;if(d.y<0||d.t>5)L.splice(i,1)}m.count=L.length;L.forEach((d,i)=>{E.set(d.r,d.r*.7,0);M.compose(P.set(d.x,d.y,d.z),Q.setFromEuler(E),S.set(d.s,d.s*.6,d.s*1.3));m.setMatrixAt(i,M)});m.instanceMatrix.needsUpdate=true}}})();
let shake=0,flash=0;
function explode(p,s=1,ground=false){const d=p.distanceTo(P.pos),q=LOW?.6:1;
  FX.add({x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0,s0:30*s,s1:80*s,l:.22,c:[9,6,3.4],a:1,k:2});
  for(let i=0;i<15*q;i++){const a=R()*6.28,e=R()*2-(ground?.2:1),v=(16+R()*34)*s;FX.add({x:p.x,y:p.y,z:p.z,vx:Math.cos(a)*v,vy:e*v*.8+6,vz:Math.sin(a)*v,s0:6*s,s1:(17+R()*15)*s,l:.55+R()*.75,k:1,drag:3})}
  for(let i=0;i<14*q;i++){const a=R()*6.28,v=(8+R()*22)*s,g=.13+R()*.16;puff(p,{x:Math.cos(a)*v,y:10+R()*26*s,z:Math.sin(a)*v},8*s,(26+R()*22)*s,2.4+R()*2.6,[g,g*.95,g*.9],.8,{drag:1.5,g:3})}
  for(let i=0;i<20*q;i++){const a=R()*6.28,v=(40+R()*90)*s;FX.add({x:p.x,y:p.y,z:p.z,vx:Math.cos(a)*v,vy:R()*v,vz:Math.sin(a)*v,s0:2.2*s,s1:.6,l:.5+R()*.8,c:[7,3.2,.8],a:1,k:2,g:-60})}
  deb.add(p.x,p.y,p.z,14*q,46*s,3*s);boom.position.copy(p);boom.position.y+=20;boom.intensity=2600*s;shake=Math.max(shake,clamp(1.5*s*(1-d/1100),0,1.6));SND.boom(clamp(1-d/3500,.06,1)*Math.min(1,s))}

/* ───────── 소리 ───────── */
const SND=(()=>{let c,eng,en2,out,nb;const f={init(){if(c){c.resume();return}try{c=new(window.AudioContext||window.webkitAudioContext)()}catch{return}out=c.createDynamicsCompressor();const v=c.createGain();v.gain.value=.5;out.connect(v).connect(c.destination);
  nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const d=nb.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){b=b*.86+(R()*2-1)*.14;d[i]=b*2.6}
  const n=c.createBufferSource();n.buffer=nb;n.loop=true;const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=700;const g=c.createGain();g.gain.value=.0;n.connect(lp).connect(g).connect(out);n.start();eng={lp,g};
  const o=c.createOscillator();o.type='sawtooth';o.frequency.value=68;const g2=c.createGain();g2.gain.value=0;const l2=c.createBiquadFilter();l2.frequency.value=260;o.connect(l2).connect(g2).connect(out);o.start();en2={o,g:g2}},
  eng(p,on){if(!c)return;const t=c.currentTime;eng.g.gain.setTargetAtTime(on?.16+p*.26:0,t,.1);eng.lp.frequency.setTargetAtTime(420+p*1500,t,.15);en2.g.gain.setTargetAtTime(on?.05+p*.05:0,t,.1);en2.o.frequency.setTargetAtTime(56+p*46,t,.15)},
  ns(v,f0,f1,l,ty='lowpass'){if(!c||v<.01)return;const t=c.currentTime,s=c.createBufferSource();s.buffer=nb;s.playbackRate.value=.8+R()*.4;const q=c.createBiquadFilter();q.type=ty;q.frequency.setValueAtTime(f0,t);q.frequency.exponentialRampToValueAtTime(f1,t+l);const g=c.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+l);s.connect(q).connect(g).connect(out);s.start(t,R());s.stop(t+l)},
  tone(fr,l,v,ty='square'){if(!c)return;const t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type=ty;o.frequency.value=fr;g.gain.setValueAtTime(v,t);g.gain.setValueAtTime(v,t+l*.7);g.gain.linearRampToValueAtTime(0,t+l);o.connect(g).connect(out);o.start();o.stop(t+l)},
  boom(v){f.ns(v*1.7,1500,60,1.7)},gun(){f.ns(.42,2600,420,.07)},mis(){f.ns(.7,3200,500,.9)}};return f})();

/* ───────── 플레이어 ───────── */
const P={pos:new V3(),q:new THREE.Quaternion(),f:new V3(0,0,-1),yaw:0,pit:0,rol:0,yr:0,pr:0,v:270,thr:.55,hp:100,g:1,mis:8,misT:0,fl:6,flT:0,dead:0,inv:0};
const jet=makeJet(false);scene.add(jet);const cock=makeCockpit(),ckScene=new THREE.Scene(),ckCam=new THREE.PerspectiveCamera(68,1,.02,10);ckScene.add(cock);ckScene.environment=scene.environment;const ckSun=new THREE.DirectionalLight(0xfff0d8,3);ckScene.add(ckSun,new THREE.AmbientLight(0xbcd3ee,.7));let ck=false;
const st={on:false,phase:0,money:0,combo:0,comboT:0,comboM:0,bld:0,kills:0,t:0,lives:3,msg:'',msgT:0,rad:'',radT:0,pop:0,over:false};
const E=[],MS=[],BL=[],FLR=[],COL=[];
/* 적 시설 */
const mt=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.75,...o}),mCon=mt(0xb9b4a8),mPad=mt(0x77746b),mOl=mt(0x59624a),mDk=mt(0x2d3134),mRed=mt(0xc23a25),mWh=mt(0xe4e4de,{roughness:.4,metalness:.3}),mGl=mt(0x24384a,{roughness:.12,metalness:.7});
function facMesh(k){const g=new THREE.Group(),a=(ge,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(ge,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o},bx=(w,h,d,m,x=0,z=0,y=0)=>a(new THREE.BoxGeometry(w,h,d),m,x,y+h/2,z);
  if(k!='aa'&&k!='ship'){bx(120,1,120,mPad);for(const s of[1,-1]){bx(120,4,1.5,mDk,0,59*s);bx(1.5,4,120,mDk,59*s)}}
  if(k=='mast'){bx(40,12,24,mCon,-18,10);const m=new THREE.CylinderGeometry(.7,3.4,88,4,14,true);a(m,new THREE.MeshStandardMaterial({color:0xd34a30,wireframe:true}),16,44,-10);a(new THREE.CylinderGeometry(.6,1,88,6),mRed,16,44,-10);for(let i=0;i<4;i++){const d=a(new THREE.SphereGeometry(4.5,20,10,0,6.3,0,1.1),mWh,16+Math.cos(i*1.6)*3,48+i*9,-10+Math.sin(i*1.6)*3);d.rotation.set(1.57,i*1.6,0)}}
  if(k=='depot'){for(let i=0;i<4;i++){a(new THREE.CylinderGeometry(11,11,42,24,1,false,0,Math.PI).rotateZ(Math.PI/2).rotateY(Math.PI/2),mOl,-40+i*27,.5,0);bx(9,8,.8,mDk,-40+i*27,21.4)}for(let i=0;i<14;i++)bx(5,4,5,mOl,-50+i*7.4,-42+(i%2)*7)}
  if(k=='hq'){bx(62,20,34,mCon,0,0);bx(40,12,26,mOl,0,0,20);for(let i=0;i<3;i++)bx(62.6,3,34.6,mGl,0,0,4+i*5.5);bx(2,30,2,mDk,14,0,32);const d=a(new THREE.SphereGeometry(7,20,10,0,6.3,0,1.2),mWh,-10,40,0);d.rotation.x=-.9;for(let i=0;i<5;i++)bx(4.4,3.4,9,mOl,-40+i*18,40)}
  if(k=='radar'){bx(34,14,34,mCon);a(new THREE.SphereGeometry(17,28,18),mWh,0,27,0);bx(16,10,14,mOl,-38,30);a(new THREE.SphereGeometry(8,20,12),mWh,36,14,-30);bx(12,8,12,mCon,36,-30)}
  if(k=='fuel')for(let i=0;i<6;i++){const x=-36+(i%3)*36,z=i<3?-24:24;a(new THREE.CylinderGeometry(14,14,18,30),i%2?mWh:mCon,x,10,z);a(new THREE.SphereGeometry(14.05,24,8,0,6.3,0,.5),mWh,x,6.8,z);a(new THREE.TorusGeometry(14.2,.4,6,30),mRed,x,17,z).rotation.x=1.57}
  if(k=='tower'){bx(66,20,66,mCon);bx(42,250,42,mGl,0,0,20);for(let i=0;i<24;i++)bx(43.4,1.6,43.4,mDk,0,0,28+i*10);for(const s of[1,-1])for(const q of[1,-1])bx(5,262,5,mDk,20*s,20*q,18);bx(30,16,30,mRed,0,0,270);bx(2.4,46,2.4,mWh,0,0,286);const d=a(new THREE.SphereGeometry(8,20,10,0,6.3,0,1.2),mWh,8,290,8);d.rotation.x=-.8}
  if(k=='aa'){bx(11,3,11,mCon);bx(6,3.4,7,mOl,0,0,3);for(const s of[1,-1]){const b=a(new THREE.CylinderGeometry(.3,.4,9,8),mDk,s*1.1,8.6,-3);b.rotation.x=-.8}}
  if(k=='ship'){const s=new THREE.Shape();s.moveTo(-11,-62);s.lineTo(11,-62);s.lineTo(11,40);s.quadraticCurveTo(9,62,0,76);s.quadraticCurveTo(-9,62,-11,40);const h=new THREE.ExtrudeGeometry(s,{depth:11,bevelEnabled:false});h.rotateX(-Math.PI/2);a(h,mDk,0,-2,0);bx(20,.8,126,mRed,0,0,8.6);bx(18,16,16,mWh,0,46,9);bx(14,6,9,mGl,0,43,25);bx(5,10,5,mRed,0,52,25);const cs=[0xb5462f,0x2f6c94,0x4c7d4a,0xc99a3a];for(let i=0;i<5;i++)for(let j=0;j<3;j++)bx(5.6,5+5*(i*7+j*3)%3*2.5,13,mt(cs[(i+j*2)%4]),-6+j*6,-46+i*15,9.4)}
  return g}
function addE(o){o.maxhp=o.hp;o.alive=true;o.p=o.p||new V3();o.lab=o.lab||o.name;if(o.mesh){o.mesh.position.copy(o.base||o.p);scene.add(o.mesh)}E.push(o);return o}
const mkFac=(f,hp,req)=>{const g=facMesh(f[3]),t=f[3]=='tower';return addE({kind:'fac',name:f[0],base:new V3(f[1],GROUND,f[2]),p:new V3(f[1],GROUND+(t?150:20),f[2]),r:t?40:50,rh:t?160:44,hp,req,mesh:g,val:t?900000000:120000000,cool:4})};
const mkAA=a=>addE({kind:'aa',name:'대공포',base:new V3(a[0],GROUND,a[1]),p:new V3(a[0],GROUND+8,a[1]),r:13,rh:14,hp:40,mesh:facMesh('aa'),val:8000000,cool:R()*3,burst:0});
const mkShip=(x,z)=>addE({kind:'ship',name:'적 보급선',base:new V3(x,0,z),p:new V3(x,14,z),r:60,rh:34,hp:110,req:true,mesh:facMesh('ship'),val:210000000,cool:3+R()*4,burst:0});
const mkJet=(x,y,z,n,req)=>{const m=makeJet(true);return addE({kind:'jet',name:n,p:new V3(x,y,z),r:17,rh:17,hp:60,req,mesh:m,val:350000000,f:new V3(-1,0,0),rol:0,v:255,cool:5+R()*5,way:new V3(),wt:0})};
/* ───────── 미사일·탄 메시 ───────── */
const mPool=[];{const m=mt(0xe8eaea,{roughness:.4}),fl=new THREE.MeshBasicMaterial({color:new THREE.Color(8,4,1.6)});for(let i=0;i<20;i++){const g=new THREE.Group();g.add(new THREE.Mesh(missileGeo(),m));const f=new THREE.Mesh(new THREE.ConeGeometry(.35,3.4,10),fl);f.rotation.x=Math.PI/2;f.position.z=3.8;g.add(f);g.visible=false;scene.add(g);mPool.push(g)}}
const tr=new THREE.InstancedMesh(new THREE.BoxGeometry(.32,.32,1),new THREE.MeshBasicMaterial(),240);tr.frustumCulled=false;tr.count=0;tr.setColorAt(0,new THREE.Color());scene.add(tr);
/* 날개끝 비행운 */
const vap=[1,-1].map(s=>{const N=46,g=new THREE.BufferGeometry(),p=new Float32Array(N*6),a=new Float32Array(N*2),ix=[];for(let i=0;i<N-1;i++)ix.push(i*2,i*2+1,i*2+2,i*2+2,i*2+1,i*2+3);g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('a',new THREE.BufferAttribute(a,1).setUsage(THREE.DynamicDrawUsage));g.setIndex(ix);
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'varying float v;void main(){gl_FragColor=vec4(vec3(1.),v);}'}));m.frustumCulled=false;m.renderOrder=4;scene.add(m);return{s,N,g,p,a,L:[]}});
function vapStep(dt){for(const v of vap){const t=new V3(v.s*6.6,0,4.2).applyQuaternion(P.q).add(P.pos);v.L.unshift({p:t,a:clamp((P.g-3.4)/4.5,0,1)*.62});if(v.L.length>v.N)v.L.pop();const up=new V3();for(let i=0;i<v.N;i++){const q=v.L[Math.min(i,v.L.length-1)],w=.09+i*.016;up.copy(cam.up).multiplyScalar(w);v.p.set([q.p.x+up.x,q.p.y+w,q.p.z+up.z,q.p.x-up.x,q.p.y-w,q.p.z-up.z],i*6);v.a[i*2]=v.a[i*2+1]=q.a*(1-i/v.N)}v.g.attributes.position.needsUpdate=v.g.attributes.a.needsUpdate=true}}

/* ───────── 입력 ───────── */
const K={},M={x:0,y:0,gun:false,src:0};let sx=0,sy=0;
addEventListener('keydown',e=>{if(!st.on)return;if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.repeat)return;K[e.code]=1;if(e.code=='KeyF')fire();if(e.code=='KeyX')flare();if(e.code=='KeyV'||e.code=='KeyC')ck=!ck});
addEventListener('keyup',e=>{K[e.code]=0});addEventListener('blur',()=>{for(const k in K)K[k]=0;M.gun=false});addEventListener('contextmenu',e=>e.preventDefault());
if(!TOUCH){addEventListener('mousemove',e=>{const s=Math.min(W,Hh)*.42;M.x=clamp((e.clientX-W/2)/s,-1,1);M.y=clamp(-(e.clientY-Hh/2)/s,-1,1)});
  addEventListener('mousedown',e=>{if(!st.on)return;if(e.button==0)M.gun=true;if(e.button==2)fire()});addEventListener('mouseup',e=>{if(e.button==0)M.gun=false})}
let tid=null,tox=0,toy=0;$('h').style.pointerEvents='none';
$('c').addEventListener('pointerdown',e=>{if(e.pointerType=='mouse'||!st.on)return;if(tid===null){tid=e.pointerId;tox=e.clientX;toy=e.clientY}});
addEventListener('pointermove',e=>{if(e.pointerId===tid){M.x=clamp((e.clientX-tox)/75,-1,1);M.y=clamp(-(e.clientY-toy)/75,-1,1)}});
for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(e.pointerId===tid){tid=null;M.x=M.y=0}});
const hold=(i,a,b)=>{const o=$(i);o.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();o.classList.add('on');a()});for(const n of['pointerup','pointercancel','pointerleave'])o.addEventListener(n,()=>{o.classList.remove('on');b&&b()})};
hold('bG',()=>M.gun=true,()=>M.gun=false);hold('bM',()=>fire());hold('bF',()=>flare());hold('bB',()=>K.KeyW=1,()=>K.KeyW=0);hold('bV',()=>ck=!ck);

/* ───────── 전투 ───────── */
const T1=new V3(),T2=new V3(),T3=new V3();let lock=null,lockT=0,aimD=1200;
const say=(m,t=3)=>{st.msg=m;st.msgT=t},radio=(m,t=5)=>{st.rad=m;st.radT=t},won=n=>'₩'+Math.round(n).toLocaleString('ko-KR');
function earn(n,isB){st.money+=n;if(isB){st.combo++;st.bld++;st.comboM+=n}else st.comboM+=n;st.comboT=3.2;st.pop=1}
function wreck(b,by=true){if(B.p[b]>0)return;setCollapse(b,.001);COL.push({b,t:0,l:B.t[b]==0?.9:1.5+B.h[b]*.011});const h=B.h[b],s=clamp(Math.sqrt(B.w[b]*B.d[b])/15,.8,2.6),n=(LOW?3:5)+(h>30?7:0);
  for(let i=0;i<n;i++){const a=R()*6.28,v=8+R()*20*s,g=.62+R()*.2;puff(new V3(B.x[b]+(R()-.5)*B.w[b],GROUND+R()*h*.5,B.z[b]+(R()-.5)*B.d[b]),{x:Math.cos(a)*v,y:3+R()*10,z:Math.sin(a)*v},7*s,(19+R()*17)*s,2.6+R()*3,[g,g*.93,g*.84],.72)}
  deb.add(B.x[b],h*.6,B.z[b],h>30?16:5,24,3.4);if(by)earn((B.t[b]==0?38000:B.t[b]==1?210000:640000)*(1+R()*.3|0||1)*Math.max(1,h/10|0)*10,true)}
function blast(p,r,dmg){for(const b of buildingsNear(p.x,p.z,r)){if(p.y>GROUND+B.h[b]+r)continue;B.hp[b]-=dmg*(B.t[b]?.5:1);if(B.hp[b]<=0)wreck(b)}}
function hurtE(e,d){if(!e.alive)return;e.hp-=d;e.hit=.15;if(e.hp>0)return;e.alive=false;const big=e.kind=='fac'||e.kind=='ship';
  const n=e.rh>100?9:big?5:1;for(let i=0;i<n;i++)setTimeout(()=>explode(new V3(e.p.x+(R()-.5)*e.r*(n>1?1.3:0),(e.rh>100?R()*250:e.p.y+R()*10),e.p.z+(R()-.5)*e.r*(n>1?1.3:0)),big?1.7:1.15,true),TEST?0:i*170);
  st.kills++;st.combo=st.combo||0;earn(e.val);say(e.name+' 파괴',2.4);if(big)blast(e.p,95,30);
  if(e.kind=='ship'||e.rh>100)e.sink=0;else e.mesh.visible=false;if(e.kind=='fac'&&e.rh<100)e.burn=1;check()}
function fire(){if(!st.on||P.dead||P.mis<=0)return;P.mis--;const s=P.mis%2?1:-1,o=new V3(s*3.4,-.7,1).applyQuaternion(P.q).add(P.pos);launch(o,P.f.clone(),P.v+60,lock&&lockT>.35?lock:null,true);SND.mis()}
function launch(p,f,v,t,mine){const m=mPool.find(m=>!m.visible);if(!m)return;m.visible=true;MS.push({m,p,f,v,t,mine,l:mine?7:9.5,tr:0,d0:1e9})}
function flare(){if(!st.on||P.fl<=0||P.dead)return;P.fl--;for(let i=0;i<9;i++){const a=(i-4)*.32;FLR.push({p:P.pos.clone(),v:P.f.clone().multiplyScalar(P.v*.55).add(new V3(Math.sin(a)*44,-6+R()*16,0).applyQuaternion(P.q)),t:0})}
  let n=0;for(const m of MS)if(!m.mine&&m.t==='P'&&m.p.distanceTo(P.pos)<2600){m.t=FLR[FLR.length-1-(R()*9|0)];n++}if(n)say('미사일 회피 성공',1.6);SND.ns(.5,5000,1200,.5,'highpass')}
function hurtP(d){if(P.inv>0||P.dead||!st.on)return;P.hp-=d;P.hitT=0;flash=Math.min(1,flash+d/40);shake=Math.max(shake,.4+d/60);if(P.hp<=0)die()}
function die(){if(P.dead)return;P.dead=2.6;explode(P.pos.clone(),1.6);jet.visible=false;st.lives--;say(st.lives>0?`격추됨 · 남은 기체 ${st.lives}`:'작전 실패',2.6)}
function crashFx(){}
function spawnP(first){P.pos.set(first?-5900:clamp(P.pos.x-700,-6000,5000),first?230:520,first?-330:clamp(P.pos.z,-3000,2200));P.yaw=-Math.PI/2;P.pit=0;P.rol=P.yr=P.pr=0;P.v=275;P.hp=100;P.mis=8;P.fl=6;P.dead=0;P.inv=3;P.hitT=9;jet.visible=true;camR.set(0,0,0);lock=null;for(const v of vap)v.L.length=0}

/* ───────── 임무 진행 ───────── */
const goal=()=>{const a=E.filter(e=>e.req);return[a.filter(e=>!e.alive).length,a.length]};
function phase(n){st.phase=n;for(const e of E)e.req=false;
  if(n==1){for(const f of FAC)mkFac(f,130,true);for(const a of AA)mkAA(a);radio('<적 관제> 공습이다! 대공포 전원 사격 개시!',6)}
  if(n==2){for(const [x,z] of[[-600,4300],[1300,4700],[2900,4200]])mkShip(x,z);mkJet(4200,800,-500,'요격기',false);mkJet(4600,900,200,'요격기',false);say('다음 임무 · 적 보급선 격침',4);radio('<적 관제> 요격기 이륙! 하늘을 막아라!',6)}
  if(n==3){for(let i=0;i<4;i++)mkJet(P.pos.x+(i%2?-3200:3200),900+i*120,clamp(P.pos.z+(i<2?-1800:1800),-4000,4500),'에이스 '+(i+1),true);say('적 에이스 편대 접근',4);radio('<적 에이스> 저 기체는 내가 맡는다.',6)}
  if(n==4){const h=mkFac(HQ,520,true);h.sam=true;say('최종 목표 · 점령군 총사령부',4);radio('<적 관제> 사령부를 지켜라! 미사일 전부 발사!',6)}
}
function check(){const [a,b]=goal();if(b&&a==b&&!st.next&&st.on){st.next=true;P.mis=8;P.fl=6;P.hp=100;setTimeout(()=>{st.next=false;if(!st.on)return;st.phase<4?phase(st.phase+1):finish(true)},TEST?0:3600)}}
const OBJ=['','목표 건물','보급선','에이스','사령부'],TIP=['',['표시된 ','적 시설','을 무너뜨리십시오'],['바다의 ','적 보급선','을 격침하십시오'],['','적 에이스 편대','를 격추하십시오'],['','점령군 총사령부','를 파괴하십시오']],LV=['','시설 폭격','해상 차단','공중전','사령부 공격'];
function finish(ok){st.on=false;st.over=true;document.body.classList.remove('play');SND.eng(0,false);let best=0;try{best=+localStorage.csBest||0;if(st.money>best)localStorage.csBest=st.money}catch{}
  $('ot').textContent=ok?'작전 완료':'작전 실패';const m=st.t/60|0,s=st.t%60|0;$('sum').innerHTML=`<table><tr><td>총 전과</td><td>${won(st.money)}${st.money>best?' (최고 기록)':''}</td></tr><tr><td>무너뜨린 건물</td><td>${st.bld}채</td></tr><tr><td>격파한 목표</td><td>${st.kills}개</td></tr><tr><td>작전 시간</td><td>${m}분 ${s}초</td></tr></table>`;$('over').classList.remove('hide')}
function begin(){SND.init();for(const e of E)if(e.mesh)scene.remove(e.mesh);E.length=0;for(const m of MS)m.m.visible=false;MS.length=BL.length=FLR.length=COL.length=0;for(let b=0;b<B.n;b++)if(B.p[b]>0){setCollapse(b,0);B.hp[b]=B.t[b]==0?3:B.t[b]==1?16:34}
  Object.assign(st,{on:true,money:0,combo:0,comboT:0,comboM:0,bld:0,kills:0,t:0,lives:3,over:false,next:false});spawnP(true);phase(1);$('start').classList.add('hide');$('over').classList.add('hide');document.body.classList.add('play');M.x=M.y=0}
$('go').onclick=begin;$('again').onclick=begin;

/* ───────── 한 프레임 ───────── */
const EU=new THREE.Euler(0,0,0,'YXZ'),camR=new V3(),camP=new V3(),camQ=new THREE.Quaternion();let gunT=0,gunS=1,beep=0,warnM=null,pull=false;
const segHit=(e,p)=>{const y=p.y-(e.base?e.base.y:e.p.y-e.rh);if(e.kind=='jet')return p.distanceTo(e.p)<e.r;return Math.hypot(p.x-e.p.x,p.z-e.p.z)<e.r&&y>-6&&y<(e.rh>100?320:e.rh)};
function turn(f,to,max){const a=f.angleTo(to);if(a<1e-4)return;if(a<=max){f.copy(to);return}const k=max/a;T3.copy(to).sub(f).multiplyScalar(k*(a>2?1.6:1)).add(f);if(T3.lengthSq()<.01)T3.x+=.3;f.copy(T3.normalize())}
function step(dt){
  G.time.value+=dt;const on=st.on;
  if(on)st.t+=dt;
  /* 조종 */
  let ix=M.x,iy=M.y;const dz=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.05)/.95;ix=dz(ix);iy=dz(iy);
  if(K.ArrowLeft||K.KeyA)ix=-1;if(K.ArrowRight||K.KeyD)ix=1;if(K.ArrowUp)iy=1;if(K.ArrowDown)iy=-1;
  if(!on){ix=Math.sin(G.time.value*.22)*.42;iy=(260+Math.sin(G.time.value*.3)*50-P.pos.y)*.004}
  if(P.dead){P.dead-=dt;if(P.dead<=0){P.dead=0;if(st.lives>0)spawnP(false);else finish(false)}}
  else{
    ix=Math.sign(ix)*Math.abs(ix)**1.35;iy=Math.sign(iy)*Math.abs(iy)**1.35;sx+=(ix-sx)*(1-Math.exp(-7*dt));sy+=(iy-sy)*(1-Math.exp(-7*dt));
    const up=K.KeyW||K.ShiftLeft||K.ShiftRight,dn=K.KeyS;P.thr+=((up?1:dn?.12:.5)-P.thr)*(1-Math.exp(-2.2*dt));
    const tv=170+P.thr*250-Math.sin(P.pit)*45;P.v+=(tv-P.v)*(1-Math.exp(-.8*dt));
    const ag=1.12-.28*P.thr;P.yr+=(-sx*.92*ag-P.yr)*(1-Math.exp(-3.6*dt));P.pr+=(sy*.9*ag-P.pr)*(1-Math.exp(-4.5*dt));
    P.yaw+=P.yr*dt;P.pit=clamp(P.pit+P.pr*dt,-1.3,1.3);if(Math.abs(iy)<.03)P.pit*=Math.exp(-.35*dt);
    const tr_=-sx*1.42+P.yr*.12;P.rol+=(tr_-P.rol)*(1-Math.exp(-4.2*dt));
    P.g+=((1+8.7*Math.min(1,Math.hypot(P.yr/.92,P.pr/.9)))*(P.pr<-.2?.6:1)-P.g)*(1-Math.exp(-6*dt));
    EU.set(P.pit,P.yaw,P.rol);P.q.setFromEuler(EU);P.f.set(0,0,-1).applyQuaternion(P.q);P.pos.addScaledVector(P.f,P.v*dt);
    /* 작전구역 */
    if(on){const o=Math.abs(P.pos.x)>7600||P.pos.z<-5200||P.pos.z>7600;if(o){st.outT=(st.outT||0)+dt;say('작전구역 이탈 — 기수를 돌리십시오',.3);if(st.outT>2.2){const w=Math.atan2(P.pos.x,P.pos.z);let d=w-P.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));P.yaw+=clamp(d,-1.3*dt,1.3*dt)}}else st.outT=0}
    if(P.pos.y>3200)P.pit=Math.min(P.pit,P.pit*Math.exp(-2*dt));
    const gy=Math.max(0,H(P.pos.x,P.pos.z));P.agl=P.pos.y-gy;
    if(!on){if(P.agl<120){P.pos.y+=(120-P.agl)*dt*2}if(Math.abs(P.pos.x)>3300)P.yaw+=dt*.3}
    else{if(P.agl<2.6)die();else{const b=hitBuilding(P.pos.x,P.pos.y,P.pos.z,2);if(b>=0){wreck(b);if(P.inv>0||B.t[b]==0){hurtP(34);P.pit=Math.max(P.pit,.25)}else die()}
        for(const e of E)if(e.alive&&!P.dead&&e.kind!='jet'&&e.kind!='aa'&&segHit(e,P.pos)&&P.pos.y<(e.rh>100?290:26))die()}}
    /* 전방 지형 경고 */
    pull=false;if(on)for(let k=1;k<6;k++){T1.copy(P.pos).addScaledVector(P.f,P.v*.34*k);if(T1.y<Math.max(0,H(T1.x,T1.z))+4||hitBuilding(T1.x,T1.y,T1.z,3)>=0){pull=k<5;break}}
    /* 저고도 물보라·먼지 */
    if(P.agl<26&&R()<dt*50){const w=gy<.5;puff(new V3(P.pos.x+(R()-.5)*8,gy+1,P.pos.z+(R()-.5)*8),{x:P.f.x*40,y:8+R()*10,z:P.f.z*40},4,16+R()*8,.9,w?[1,1,1]:[.72,.66,.56],.45)}
  }
  P.inv=Math.max(0,P.inv-dt);P.hitT=(P.hitT||0)+dt;if(P.hitT>5&&P.hp<100)P.hp=Math.min(100,P.hp+9*dt);
  if(P.mis<8&&(P.misT+=dt)>2.4){P.mis++;P.misT=0}if(P.fl<6&&(P.flT+=dt)>7){P.fl++;P.flT=0}
  jet.position.copy(P.pos);jet.quaternion.copy(P.q);jet.userData.flame.uP.value=.18+P.thr*.95;jet.userData.flame.uT.value=G.time.value*20;
  /* 잠금 */
  let best=null,ba=.27;if(on&&!P.dead)for(const e of E){if(!e.alive)continue;T1.copy(e.p).sub(P.pos);const d=T1.length();if(d>4600)continue;const a=T1.divideScalar(d).angleTo(P.f)*(e.kind=='aa'?1.35:e.req?.75:1);if(a<ba){ba=a;best=e}}
  if(best!==lock){lock=best;lockT=0;if(best)SND.tone(1150,.05,.05)}else if(lock)lockT+=dt;
  aimD=1500;for(let d=80;d<1500;d+=22){T1.copy(P.pos).addScaledVector(P.f,d);if(T1.y<Math.max(0,H(T1.x,T1.z))||hitBuilding(T1.x,T1.y,T1.z)>=0){aimD=d;break}}
  /* 기관포 */
  gunT-=dt;const gun=on&&!P.dead&&(M.gun||K.Space);P.gun=gun;if(gun&&gunT<=0){gunT=.038;gunS=-gunS;const d=P.f.clone();if(lock){T1.copy(lock.p).sub(P.pos);const L=T1.length();if(lock.f)T1.addScaledVector(lock.f,lock.v*L/1500);T1.normalize();if(T1.angleTo(d)<.1)d.lerp(T1,.85).normalize()}
    d.x+=(R()-.5)*.006;d.y+=(R()-.5)*.006;d.z+=(R()-.5)*.006;BL.push({p:new V3(gunS*.95,.35,-5).applyQuaternion(P.q).add(P.pos),v:d.multiplyScalar(1450),l:1.35,mine:true});SND.gun();shake=Math.max(shake,.07)}
  for(let i=BL.length-1;i>=0;i--){const b=BL[i];b.l-=dt;let dead=b.l<0;const n=Math.max(1,Math.ceil(b.v.length()*dt/(b.mine?11:14)));for(let k=0;k<n&&!dead;k++){b.p.addScaledVector(b.v,dt/n);
      if(b.mine){for(const e of E)if(e.alive&&segHit(e,b.p)){hurtE(e,e.kind=='jet'?5:3);dead=true;spark(b.p);break}
        if(!dead){const q=hitBuilding(b.p.x,b.p.y,b.p.z);if(q>=0){dead=true;spark(b.p,1);if(--B.hp[q]<=0)wreck(q)}else if(b.p.y<Math.max(0,H(b.p.x,b.p.z))){dead=true;spark(b.p,1)}}}
      else if(b.p.distanceTo(P.pos)<7){dead=true;hurtP(4);spark(b.p)}}
    if(dead)BL.splice(i,1)}
  /* 적 */
  for(const e of E){e.hit=Math.max(0,(e.hit||0)-dt);
    if(!e.alive){if(e.sink!=null&&e.sink<1){e.sink+=dt*(e.rh>100?.28:.12);if(e.rh>100){e.mesh.position.y=GROUND-e.sink**2*300;e.mesh.rotation.z=e.sink*.12;if(R()<dt*26){const a=R()*6.28;puff(new V3(e.p.x+Math.cos(a)*30,10+R()*30,e.p.z+Math.sin(a)*30),{x:Math.cos(a)*50,y:12,z:Math.sin(a)*50},22,80,4,[.66,.61,.55],.8)}}else{e.mesh.position.y=-e.sink*34;e.mesh.rotation.x=e.sink*.3}if(e.sink>=1)e.mesh.visible=false}
      if((e.burn||e.kind=='ship'&&e.sink<1)&&e.p.distanceTo(P.pos)<6000&&R()<dt*7){const g=.1+R()*.08;puff(new V3(e.p.x+(R()-.5)*40,12,e.p.z+(R()-.5)*40),{x:9,y:26+R()*12,z:3},14,60+R()*30,8,[g,g,g],.75,{drag:.12});if(R()<.6)FX.add({x:e.p.x+(R()-.5)*50,y:9,z:e.p.z+(R()-.5)*50,vx:0,vy:14,vz:0,s0:10,s1:16,l:.9,k:1})}continue}
    const D=e.p.distanceTo(P.pos);e.dist=D;if(!on)continue;
    if(e.kind=='aa'||e.kind=='ship'){if(e.kind=='ship'){e.base.x+=dt*7;e.p.x=e.base.x;e.mesh.position.set(e.base.x,Math.sin(G.time.value*.7+e.base.z)*.5,e.base.z);e.mesh.rotation.y=Math.PI/2}
      e.cool-=dt;if(D<2300&&!P.dead){if(e.kind=='aa')e.mesh.rotation.y=Math.atan2(-(P.pos.x-e.p.x),-(P.pos.z-e.p.z));if(e.cool<0){e.burst=9;e.cool=2.2+R()*2.4}if(e.burst>0&&(e.bt=(e.bt||0)-dt)<0){e.bt=.085;e.burst--;const t=D/900;T1.copy(P.pos).addScaledVector(P.f,P.v*t).add(T2.set((R()-.5)*D*.05,(R()-.5)*D*.05,(R()-.5)*D*.05)).sub(e.p).normalize();BL.push({p:e.p.clone(),v:T1.clone().multiplyScalar(900),l:2.4,mine:false});
          if(R()<.3){const q=P.pos.clone().addScaledVector(P.f,260+R()*160).add(T2.set((R()-.5)*150,(R()-.5)*110,(R()-.5)*150));puff(q,{},4,15,1.8,[.1,.1,.1],.8);FX.add({...q,vx:0,vy:0,vz:0,s0:8,s1:3,l:.14,c:[6,4,2],a:1,k:2})}}}
      if(e.kind=='ship'&&D<3600&&(e.mc=(e.mc??5+R()*8)-dt)<0){e.mc=13+R()*6;launch(e.p.clone().add(new V3(0,20,0)),new V3(0,1,0),150,'P',false)}}
    if(e.sam&&!P.dead&&D<5200&&(e.cool-=dt)<0){e.cool=4.6;launch(new V3(e.p.x,300,e.p.z),new V3(0,1,0),160,'P',false)}
    if(e.kind=='jet'){e.wt-=dt;const lead=T2.copy(P.pos).addScaledVector(P.f,P.v*.8);if(e.wt<0){e.wt=4+R()*4;e.mode=D>1500?0:R()<.45?0:1;const a=R()*6.28;e.way.set(P.pos.x+Math.cos(a)*1700,clamp(P.pos.y+(R()-.3)*600,260,1900),P.pos.z+Math.sin(a)*1700)}
      if(!e.mode&&D<330){e.mode=1;e.wt=4;e.way.copy(P.pos).addScaledVector(e.f,1900);e.way.y=Math.max(320,P.pos.y+260)}
      T1.copy(e.mode?e.way:lead).sub(e.p).normalize();const gy=H(e.p.x+e.f.x*600,e.p.z+e.f.z*600);if(e.p.y<Math.max(0,gy)+190)T1.y=.5,T1.normalize();const of=T3.copy(e.f).clone();turn(e.f,T1,.62*dt);const tn=(of.x*e.f.z-of.z*e.f.x)/dt;e.rol+=(clamp(-tn*2.2,-1.3,1.3)-e.rol)*(1-Math.exp(-3*dt));
      e.v=lerp(e.v,D>1800?340:235,.01);e.p.addScaledVector(e.f,e.v*dt);e.mesh.position.copy(e.p);EU.set(Math.asin(clamp(e.f.y,-1,1)),Math.atan2(-e.f.x,-e.f.z),e.rol);e.mesh.quaternion.setFromEuler(EU);e.mesh.userData.flame.uP.value=.7;
      e.cool-=dt;T1.copy(P.pos).sub(e.p).normalize();const ang=T1.angleTo(e.f);if(!P.dead&&e.cool<0&&D<3200&&D>500&&ang<.5){e.cool=9+R()*6;launch(e.p.clone(),e.f.clone(),e.v+40,'P',false)}
      if(!P.dead&&D<900&&ang<.1&&R()<dt*12)BL.push({p:e.p.clone(),v:T1.clone().add(T2.set((R()-.5)*.05,(R()-.5)*.05,(R()-.5)*.05)).normalize().multiplyScalar(1200),l:1.2,mine:false})}
  }
  /* 미사일 */
  warnM=null;let wd=1e9;for(let i=MS.length-1;i>=0;i--){const m=MS[i];m.l-=dt;const top=m.mine?760:P.v*1.12+110;m.v=Math.min(top,m.v+(m.mine?620:300)*dt);
    let tp=null;if(m.t==='P'){tp=P.dead?null:P.pos;const d=m.p.distanceTo(P.pos);if(tp&&d<wd){wd=d;warnM=m}}else if(m.t&&m.t.alive)tp=m.t.p;else if(m.t&&m.t.v&&!m.t.name)tp=m.t.p;
    if(tp){const d=m.p.distanceTo(tp);T1.copy(tp);if(m.t.f)T1.addScaledVector(m.t.f,m.t.v*d/m.v*.8);if(m.t==='P')T1.addScaledVector(P.f,P.v*d/m.v*.55);else if(m.mine&&m.t.kind!='jet')T1.y+=clamp((d-170)*.38,0,260);T1.sub(m.p).normalize();turn(m.f,T1,(m.mine?3.1:m.t==='P'?1.02:4)*dt)}
    const dd=m.v*dt,n=Math.ceil(dd/7);let hit=m.l<0,at=null;for(let k=0;k<n&&!hit;k++){m.p.addScaledVector(m.f,dd/n);
      if(m.mine){for(const e of E)if(e.alive&&(segHit(e,m.p)||e===m.t&&m.p.distanceTo(e.p)<16)){hurtE(e,e.kind=='jet'?70:e.rh>100?55:70);hit=true;at=e;break}
        if(!hit&&hitBuilding(m.p.x,m.p.y,m.p.z)>=0){hit=true;at=1}}
      else if(m.t==='P'&&m.p.distanceTo(P.pos)<13){hurtP(38);hit=true;at=1}
      else if(m.t&&m.t!=='P'&&m.p.distanceTo(m.t.p)<14){hit=true;at=1}
      if(!hit&&m.p.y<Math.max(0,H(m.p.x,m.p.z))+1){hit=true;at=1}}
    m.tr-=dd;while(m.tr<0){m.tr+=LOW?16:8;const g=.86+R()*.1;puff(m.p.clone().addScaledVector(m.f,-m.tr),{x:(R()-.5)*3,y:(R()-.5)*3,z:(R()-.5)*3},1.3,4.6+R()*2,1.7,[g,g,g],.62,{pw:1.5})}
    m.m.position.copy(m.p);m.m.lookAt(T1.copy(m.p).sub(m.f));
    if(hit){if(at){explode(m.p.clone(),1,m.p.y<60);if(m.mine&&m.p.y<330)blast(m.p,46,26)}else explode(m.p.clone(),.5);m.m.visible=false;MS.splice(i,1)}}
  for(let i=FLR.length-1;i>=0;i--){const f=FLR[i];f.t+=dt;f.v.multiplyScalar(Math.exp(-1.1*dt));f.v.y-=20*dt;f.p.addScaledVector(f.v,dt);FX.add({x:f.p.x,y:f.p.y,z:f.p.z,vx:0,vy:0,vz:0,s0:4.4,s1:1,l:.16,c:[9,6,3],a:1,k:2});if(R()<dt*26)puff(f.p,{},.8,3.6,1.5,[.9,.9,.92],.5);if(f.t>2.6)FLR.splice(i,1)}
  for(let i=COL.length-1;i>=0;i--){const c=COL[i];c.t+=dt/c.l;setCollapse(c.b,Math.min(1,Math.max(.001,c.t)));if(c.t>=1)COL.splice(i,1)}
  FX.step(dt);deb.step(dt);boom.intensity*=Math.exp(-7*dt);shake*=Math.exp(-4.5*dt);flash*=Math.exp(-2.4*dt);
  st.msgT-=dt;st.radT-=dt;st.pop*=Math.exp(-7*dt);if(st.comboT>0&&(st.comboT-=dt)<=0)st.combo=st.comboM=0;
  beep-=dt;if(on&&!P.dead&&warnM&&beep<0){beep=clamp(wd/2600,.09,.5);SND.tone(1500,.05,.09)}else if(on&&pull&&beep<0){beep=.28;SND.tone(620,.14,.07)}
  SND.eng(P.thr,on&&!P.dead);
  /* 카메라 */
  const port=W<Hh,cd=(port?34:24.5)+P.thr*4.5;camR.x+=(P.yr-camR.x)*(1-Math.exp(-3*dt));camR.y+=(P.pr-camR.y)*(1-Math.exp(-3*dt));camR.z+=(P.rol*.36-camR.z)*(1-Math.exp(-5*dt));
  if(ck&&on){EU.set(P.pit,P.yaw,P.rol);camQ.setFromEuler(EU);cam.position.copy(P.pos).add(T1.set(0,1.1,-5.2).applyQuaternion(P.q))}
  else{EU.set(P.pit*.97-camR.y*.16-.045,P.yaw-camR.x*.22,camR.z);camQ.setFromEuler(EU);T1.set(-camR.x*2.6,5.6-camR.y*2.4,cd).applyQuaternion(camQ);camP.copy(P.pos).add(T1);const gy=Math.max(0,H(camP.x,camP.z))+3;if(camP.y<gy)camP.y=gy;cam.position.copy(camP)}
  if(!on&&!st.over){const a=G.time.value*.12+2.5;EU.set(0,P.yaw+a,0);T1.set(Math.sin(a+P.yaw)*24,5.5,Math.cos(a+P.yaw)*24);cam.position.copy(P.pos).add(T1);cam.up.set(0,1,0);const s=W>900?7:0;cam.lookAt(P.pos.x-Math.cos(a+P.yaw)*s,P.pos.y+(W>900?1:-6),P.pos.z+Math.sin(a+P.yaw)*s);camQ.copy(cam.quaternion)}
  const sh=shake*.012;EU.set((R()-.5)*sh,(R()-.5)*sh,(R()-.5)*sh*1.6);cam.quaternion.copy(camQ).multiply(new THREE.Quaternion().setFromEuler(EU));cam.up.set(0,1,0).applyQuaternion(cam.quaternion);
  const fv=(port?74:ck?70:58)+sst(.45,1,P.thr)*13;if(Math.abs(cam.fov-fv)>.01){cam.fov+=(fv-cam.fov)*(1-Math.exp(-4*dt));cam.updateProjectionMatrix()}
  vapStep(dt)}
function spark(p,d){FX.add({x:p.x,y:p.y,z:p.z,vx:0,vy:0,vz:0,s0:7,s1:2,l:.1,c:[6,3.6,1.4],a:1,k:2});if(d&&R()<.6)puff(p,{y:7},2,9,1.1,[.72,.67,.6],.6)}

/* ───────── 그리기 ───────── */
const TM=new THREE.Matrix4(),TQ=new THREE.Quaternion(),TS=new V3(),Z=new V3(0,0,1),TC1=new THREE.Color(7,4.4,1.5),TC2=new THREE.Color(8,1.6,.7);
function render(){
  sky.position.copy(cam.position);sky.updateMatrixWorld();sea.position.set(cam.position.x,0,cam.position.z);clouds.userData.sort(cam.position);
  const sq=2200/sun.shadow.mapSize.x*8;T1.copy(P.pos).addScaledVector(T2.set(P.f.x,0,P.f.z).normalize(),620);T1.set(Math.round(T1.x/sq)*sq,0,Math.round(T1.z/sq)*sq);sun.target.position.copy(T1);sun.position.copy(T1).addScaledVector(G.sun.value,2600);
  let n=0;for(const b of BL){if(n>=240)break;TQ.setFromUnitVectors(Z,T1.copy(b.v).normalize());TM.compose(b.p,TQ,TS.set(1,1,b.mine?16:13));tr.setMatrixAt(n,TM);tr.setColorAt(n++,b.mine?TC1:TC2)}tr.count=n;tr.instanceMatrix.needsUpdate=true;tr.instanceColor.needsUpdate=true;
  FX.draw();const inC=ck&&st.on;jet.visible=!P.dead&&!inC;
  renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,cam);
  if(inC&&!P.dead){drawMFD();const iq=P.q.clone().invert();ckSun.position.copy(G.sun.value).applyQuaternion(iq).multiplyScalar(5);ckCam.position.set((R()-.5)*shake*.004,(R()-.5)*shake*.004,0);ckCam.rotation.x=-.12;ckCam.fov=W<Hh?92:68;ckCam.updateProjectionMatrix();renderer.clearDepth();const sm=renderer.shadowMap.enabled;renderer.render(ckScene,ckCam)}
  renderer.setRenderTarget(null);const u=post.uniforms;u.uB.value=st.on?(sst(200,430,P.v)*.11+.03)*(1-sst(200,900,P.agl||0)*.75):.0;if(inC)u.uB.value=0;u.uH.value=flash*.7;
  T1.copy(P.pos).addScaledVector(P.f,2500).project(cam);u.uC.value.set(clamp(T1.x*.5+.5,.2,.8),clamp(T1.y*.5+.5,.25,.8));renderer.render(pscene,pcam);drawHud()}

const F=(s,w=800)=>`${w} ${s*UI}px Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
function tx(s,x,y,f,c='#fff',al='center'){hx.font=f;hx.textAlign=al;hx.lineJoin='round';hx.lineWidth=3.4*UI;hx.strokeStyle='rgba(8,22,40,.62)';hx.strokeText(s,x,y);hx.fillStyle=c;hx.fillText(s,x,y)}
const PV=new V3();function proj(p){PV.copy(p).project(cam);return{x:(PV.x*.5+.5)*W,y:(-PV.y*.5+.5)*Hh,b:PV.z>1}}
function ring(x,y,r,c,w=2){hx.strokeStyle='rgba(8,22,40,.45)';hx.lineWidth=(w+2)*UI;hx.beginPath();hx.arc(x,y,r,0,7);hx.stroke();hx.strokeStyle=c;hx.lineWidth=w*UI;hx.stroke()}
const RED='#ff5340',YEL='#ffd54a';
function drawHud(){hx.clearRect(0,0,W,Hh);if(!st.on)return;const cx=W/2,cy=Hh/2,port=W<Hh;
  const [a,b]=goal();const top=Math.max(26,Hh*.045);tx(`${OBJ[st.phase]} ${a} / ${b}`,cx,top+10*UI,F(19),'#fff3b8');tx(`경계 ${st.phase}단계  ${LV[st.phase]}`,cx,top+35*UI,F(14.5),'#ff9d8c');
  /* 목표 표시 */
  const ls=[];for(const e of E)if(e.alive&&(e.req||e.dist<(e.kind=='aa'?2600:6000)))ls.push(e);ls.sort((p,q)=>q.dist-p.dist);
  for(const e of ls){const q=proj(T1.set(e.p.x,e.p.y+(e.kind=='jet'?0:e.rh>100?165:e.kind=='aa'?18:46),e.p.z)),c=e===lock?YEL:RED;
    if(q.b||q.x<20||q.x>W-20||q.y<20||q.y>Hh-20){if(!e.req)continue;let dx=q.x-cx,dy=q.y-cy;if(q.b){dx=-dx;dy=-dy;if(Math.abs(dy)<1)dy=60}const m=Math.max(Math.abs(dx)/(W/2-34*UI),Math.abs(dy)/(Hh/2-60*UI));const x=cx+dx/m,y=cy+dy/m,t=Math.atan2(dy,dx);hx.save();hx.translate(x,y);hx.rotate(t);hx.fillStyle=RED;hx.strokeStyle='rgba(8,22,40,.6)';hx.lineWidth=2;hx.beginPath();hx.moveTo(12*UI,0);hx.lineTo(-7*UI,8*UI);hx.lineTo(-7*UI,-8*UI);hx.closePath();hx.stroke();hx.fill();hx.restore();continue}
    const s=6*UI;hx.fillStyle=c;hx.strokeStyle='rgba(8,22,40,.6)';hx.lineWidth=2;hx.beginPath();hx.moveTo(q.x,q.y-s);hx.lineTo(q.x+s,q.y);hx.lineTo(q.x,q.y+s);hx.lineTo(q.x-s,q.y);hx.closePath();hx.stroke();hx.fill();
    tx((e.dist/1000).toFixed(1)+'km',q.x,q.y-11*UI,F(13),c);tx(e.name,q.x,q.y-27*UI,F(14));if(e.hp<e.maxhp){const w=46*UI;hx.fillStyle='rgba(8,22,40,.6)';hx.fillRect(q.x-w/2-1,q.y+11*UI-1,w+2,5*UI+2);hx.fillStyle=e.hit>0?'#fff':RED;hx.fillRect(q.x-w/2,q.y+11*UI,w*e.hp/e.maxhp,5*UI)}}
  if(lock&&lock.alive){const q=proj(lock.p);if(!q.b){const L=lockT>.35,r=(L?20:20+(.35-lockT)*90)*UI;ring(q.x,q.y,r,L?RED:YEL,2.4);if(L)for(let i=0;i<4;i++){const t=i*Math.PI/2+G.time.value*1.4;hx.beginPath();hx.moveTo(q.x+Math.cos(t)*r,q.y+Math.sin(t)*r);hx.lineTo(q.x+Math.cos(t)*(r+8*UI),q.y+Math.sin(t)*(r+8*UI));hx.stroke()}}}
  if(!P.dead){const g=proj(T1.copy(P.pos).addScaledVector(P.f,Math.max(500,aimD)));ring(g.x,g.y,13*UI,P.gun?'#ffb13b':'rgba(255,255,255,.95)',2);hx.beginPath();for(const [x,y] of[[1,0],[-1,0],[0,1],[0,-1]]){hx.moveTo(g.x+x*9*UI,g.y+y*9*UI);hx.lineTo(g.x+x*19*UI,g.y+y*19*UI)}hx.stroke();hx.fillStyle='#fff';hx.fillRect(g.x-1,g.y-1,2.5,2.5);if(aimD<1500)tx((aimD/1000).toFixed(1)+'km',g.x,g.y+34*UI,F(12),YEL);
    if(!TOUCH){const s=Math.min(W,Hh)*.42;const mx=cx+M.x*s,my=cy-M.y*s;hx.globalAlpha=.8;ring(mx,my,8*UI,'#fff',1.8);hx.globalAlpha=1}
    else if(tid!==null){hx.globalAlpha=.55;ring(tox,toy,58,'#fff',2);hx.fillStyle='#fff';hx.beginPath();hx.arc(tox+M.x*50,toy-M.y*50,20,0,7);hx.fill();hx.globalAlpha=1}}
  /* 속도·고도 */
  const off=port?W*.36:Math.min(W*.23,330*UI),y0=port?Hh*.30:cy-26*UI,lx=cx-off,rx=cx+off,kmh=P.v*3.6;
  tx('속도 km/h',lx+22*UI,y0-26*UI,F(12.5),'#fff','right');tx(kmh.toFixed(0),lx+22*UI,y0+4*UI,F(31,900),'#fff','right');tx(`M ${(P.v/340).toFixed(2)}   ${P.g.toFixed(1)}G`,lx+22*UI,y0+24*UI,F(13),P.g>8?'#ffb45a':'#fff','right');
  hx.fillStyle='rgba(8,22,40,.5)';hx.fillRect(lx+31*UI,y0-36*UI,6*UI,62*UI);hx.fillStyle=P.thr>.8?'#ff7a3d':'#fff';const th=60*UI*P.thr;hx.fillRect(lx+32*UI,y0+25*UI-th,4*UI,th);
  tx('고도 m',rx-20*UI,y0-26*UI,F(12.5),'#fff','left');tx(P.pos.y.toFixed(0),rx-20*UI,y0+4*UI,F(31,900),P.agl<45?RED:'#fff','left');tx('지면 '+(P.agl||0).toFixed(0),rx-20*UI,y0+24*UI,F(13),'#fff','left');
  /* 경고 */
  let wy=Hh*.27;if(warnM&&!P.dead){const bl=Math.sin(G.time.value*22)>-.4;if(bl)tx(TOUCH?'미사일 접근 — 플레어':'미사일 접근 — X 플레어',cx,wy,F(20,900),RED);const v=T1.copy(warnM.p).sub(P.pos).applyQuaternion(TQ.copy(cam.quaternion).invert());const t=Math.atan2(-v.y,v.x);hx.strokeStyle=RED;hx.lineWidth=6*UI;const r=Math.min(W,Hh)*.2;hx.beginPath();hx.arc(cx,cy,r,t-.26,t+.26);hx.stroke();tx((warnM.p.distanceTo(P.pos)/1000).toFixed(1),cx+Math.cos(t)*(r+24*UI),cy+Math.sin(t)*(r+24*UI)+5,F(13),RED);wy+=28*UI}
  if(pull&&!P.dead)tx('기수를 올리십시오',cx,wy,F(20,900),RED);else if(st.msgT>0)tx(st.msg,cx,wy,F(22,900),'#fff');
  if(st.comboT>0&&st.comboM){const by=Hh*(port?.63:.69),k=1+st.pop*.28;hx.globalAlpha=Math.min(1,st.comboT*2);if(st.combo)tx('건물 파괴 ×'+st.combo,cx,by,F(15));tx('+'+won(st.comboM),cx,by+27*UI,F(25*k,900),YEL);hx.globalAlpha=1}
  /* 하단 */
  const by=ck?top+60*UI:Hh-(TOUCH&&port?250:26);if(st.radT>0)rich([[st.rad.split('> ')[0].slice(1)+'  ',RED],[st.rad.split('> ')[1],'#fff']],cx,by,16);else{const t=TIP[st.phase];rich([[t[0],'#fff'],[t[1],RED],[t[2],'#fff']],cx,by,16)}
  const mg=22*UI,bx=TOUCH?mg:W-mg,al=TOUCH?'left':'right',yy=TOUCH?top+(port?64*UI:10*UI):Hh-26;
  tx(`미사일 ${'▮'.repeat(P.mis)}${'▯'.repeat(8-P.mis)}`,bx,yy-(TOUCH?-0:24*UI),F(15),P.mis?'#fff':RED,al);tx(`플레어 ${'●'.repeat(P.fl)}${'○'.repeat(6-P.fl)}`,bx,yy+(TOUCH?24*UI:0),F(15),P.fl?'#fff':RED,al);
  const hy=TOUCH?yy+40*UI:Hh-74*UI,hw=150*UI,hx0=TOUCH?mg:W-mg-hw;hx.fillStyle='rgba(8,22,40,.55)';hx.fillRect(hx0-2,hy-2,hw+4,9*UI+4);hx.fillStyle=P.hp>50?'#8fe07a':P.hp>25?YEL:RED;hx.fillRect(hx0,hy,hw*Math.max(0,P.hp)/100,9*UI);if(!TOUCH)tx(`기체 ${'✈'.repeat(st.lives)}`,W-mg,hy-9*UI,F(13),'#fff','right');
  tx(won(st.money),TOUCH?W-mg-60:mg,TOUCH?top+10*UI:top+10*UI,F(20,900),'#fff',TOUCH?'right':'left');
  if(!TOUCH&&!(ck))radar(mg+74*UI,Hh-mg-74*UI,74*UI,hx,4200)}
function rich(p,x,y,s){hx.font=F(s);const w=p.reduce((a,[t])=>a+hx.measureText(t).width,0);let q=x-w/2;for(const [t,c] of p){tx(t,q,y,F(s),c,'left');q+=hx.measureText(t).width}}
function radar(x,y,r,c,rg){c.save();c.fillStyle='rgba(8,30,50,.5)';c.beginPath();c.arc(x,y,r,0,7);c.fill();c.strokeStyle='rgba(190,225,255,.35)';c.lineWidth=1.2;for(const k of[1,.5]){c.beginPath();c.arc(x,y,r*k,0,7);c.stroke()}c.beginPath();c.moveTo(x-r*.7,y-r*.7);c.lineTo(x,y);c.lineTo(x+r*.7,y-r*.7);c.stroke();c.clip();
  const cs=Math.cos(P.yaw),sn=Math.sin(P.yaw),pt=(px,pz)=>{const dx=(px-P.pos.x)/rg*r,dz=(pz-P.pos.z)/rg*r;return[x+dx*cs-dz*sn,y+dx*sn+dz*cs]};
  c.strokeStyle='rgba(120,220,255,.75)';c.beginPath();for(let i=-20;i<=20;i++){const wx=P.pos.x+i*rg/16;const q=pt(wx,coast(wx));i==-20?c.moveTo(...q):c.lineTo(...q)}c.stroke();
  for(const e of E)if(e.alive&&(e.req||e.kind!='fac')){let [a,b]=pt(e.p.x,e.p.z);const d=Math.hypot(a-x,b-y);if(d>r*.94){if(!e.req)continue;a=x+(a-x)/d*r*.94;b=y+(b-y)/d*r*.94}c.fillStyle=e.kind=='aa'?'#ffa04a':RED;const s=e.req?r*.05:r*.034;c.fillRect(a-s,b-s,s*2,s*2)}
  c.fillStyle='#fff';for(const m of MS)if(!m.mine){const [a,b]=pt(m.p.x,m.p.z);c.fillRect(a-2,b-2,4,4)}
  c.beginPath();c.moveTo(x,y-r*.09);c.lineTo(x+r*.06,y+r*.07);c.lineTo(x-r*.06,y+r*.07);c.fill();c.restore()}
let mfd=0;function drawMFD(){if(mfd++%4)return;const {x:c,tx:t}=cock.userData;c.fillStyle='#070b0d';c.fillRect(0,0,1200,440);c.fillStyle='#0c161a';c.fillRect(8,8,424,424);radar(220,228,188,c,5200);c.font='700 24px monospace';c.fillStyle='#66e08a';c.textAlign='left';c.fillText('TRK',18,36);c.textAlign='center';let hd=Math.round((-P.yaw*180/Math.PI%360+360)%360);c.fillText(String(hd).padStart(3,'0')+'°',220,36);
  c.save();c.beginPath();c.rect(440,8,330,424);c.clip();c.translate(605,220);c.rotate(P.rol);const py=P.pit*330;c.fillStyle='#2c6fd0';c.fillRect(-500,-900+py,1000,900);c.fillStyle='#8a4a22';c.fillRect(-500,py,1000,900);c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(-500,py);c.lineTo(500,py);for(let i=-4;i<=4;i++)if(i){const y=py-i*58;c.moveTo(-40,y);c.lineTo(40,y)}c.stroke();c.restore();c.strokeStyle='#ffd54a';c.lineWidth=5;c.beginPath();c.moveTo(520,220);c.lineTo(575,220);c.lineTo(590,234);c.moveTo(690,220);c.lineTo(635,220);c.lineTo(620,234);c.stroke();
  c.font='800 27px monospace';for(const [s,x] of[[(P.v*3.6).toFixed(0),484],[P.pos.y.toFixed(0),726]]){c.fillStyle='#04140a';c.fillRect(x-42,202,84,36);c.fillStyle='#7dff9d';c.textAlign='center';c.fillText(s,x,230)}
  c.fillStyle='#0c1216';c.fillRect(778,8,414,424);c.strokeStyle='#66e08a';c.lineWidth=3;c.beginPath();const J=[[0,-90],[10,-50],[14,-10],[82,34],[82,46],[16,36],[16,56],[40,78],[40,86],[0,72]];J.forEach(([a,b],i)=>i?c.lineTo(985+a,140+b):c.moveTo(985+a,140+b));[...J].reverse().forEach(([a,b])=>c.lineTo(985-a,140+b));c.stroke();c.fillStyle='#66e08a';c.font='800 26px monospace';c.textAlign='left';['AAM  '+P.mis,'FLR  '+P.fl,'GUN  ∞','G    '+P.g.toFixed(1)].forEach((s,i)=>c.fillText(s,800,290+i*36));
  [[P.thr,'#ffa52e'],[P.hp/100,P.hp>50?'#66e08a':'#ff5340'],[P.v/430,'#7cc6ff']].forEach(([v,k],i)=>{c.fillStyle='#1a262c';c.fillRect(1010+i*58,270,40,140);c.fillStyle=k;c.fillRect(1010+i*58,410-140*clamp(v,0,1),40,140*clamp(v,0,1))});t.needsUpdate=true}

/* ───────── 실행 ───────── */
addEventListener('resize',size);size();spawnP(true);P.pos.set(-1600,240,700);P.yaw=-1.9;$('go').disabled=false;$('go').textContent='출격하기';
let lt=0,fa=16,ft=0;
function loop(t){requestAnimationFrame(loop);const raw=t-lt;lt=t;const dt=Math.min(.05,raw/1000);if(document.hidden)return;let k=dt;while(k>0){const s=Math.min(k,.025);step(s);k-=s}render();
  fa+=(Math.min(raw,100)-fa)*.04;if((ft+=dt)>2.5){ft=0;if(fa>24&&PR>.7){PR=Math.max(.7,PR*.85);size()}}}
if(TEST)window.__g={step,render,P,st,E,B,M,K,MS,begin,fire,flare,phase,THREE,renderer,cam,wreck,hurtE,set ck(v){ck=v},hitBuilding};else requestAnimationFrame(t=>{lt=t;loop(t)});
