import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng} from './world.js';
function camo(cols,mark){const S=1024,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),r=rng(31);x.fillStyle=cols[0];x.fillRect(0,0,S,S);
  const P=10;for(let k=1;k<cols.length;k++)for(let b=0;b<70;b++){let u=r()*S/P|0,v=r()*S/P|0;x.fillStyle=cols[k];const n=20+r()*60;for(let i=0;i<n;i++){x.fillRect((u%103)*P,(v%103)*P,P*(1+(r()*3|0)),P*(1+(r()*2|0)));r()<.5?u+=r()<.5?1:-1:v+=r()<.5?1:-1;u=(u+103)%103;v=(v+103)%103}}
  x.globalAlpha=.16;x.strokeStyle='#0b1a22';x.lineWidth=2;for(let i=0;i<15;i++){x.beginPath();x.moveTo(0,i*70+20);x.lineTo(S,i*70+20);x.stroke();x.beginPath();x.moveTo(i*70+34,0);x.lineTo(i*70+34,S);x.stroke()}x.globalAlpha=1;
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const UV=(g,f)=>{const p=g.attributes.position,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const q=f(p.getX(i),p.getY(i),p.getZ(i));u[i*2]=q[0];u[i*2+1]=q[1]}g.setAttribute('uv',new THREE.BufferAttribute(u,2));return g};
const top=(x,y,z)=>[x/14+.5+y*.03,z/14+.5],side=(x,y,z)=>[y/14+.2,z/14+.5];
function loft(sec,n=20){const P=[],I=[];sec.forEach(([z,cx,cy,w,ht,hb,pw=2])=>{for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),e=2/pw;P.push(cx+Math.sign(c)*Math.abs(c)**e*w,cy+Math.sign(s)*Math.abs(s)**e*(s>0?ht:hb),z)}});
  for(let j=0;j<sec.length-1;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;I.push(a,a+1,b,b,a+1,b+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return UV(g,top)}
/* 두께가 끝으로 갈수록 얇아지는 날개판. pts:[x,z,두께] 시계방향 */
function plate(root,tip,th,tt,y0=0,y1=0){const P=[],I=[],S=6;const prof=[[0,0],[.12,.75],[.4,1],[.75,.6],[1,.05]];
  for(let k=0;k<=S;k++){const t=k/S,x=root[0]+(tip[0]-root[0])*t,a=root[1]+(tip[1]-root[1])*t,b=root[2]+(tip[2]-root[2])*t,h=th+(tt-th)*t,y=y0+(y1-y0)*t;for(const [u,v] of prof)P.push(x,y+v*h,a+(b-a)*u);for(const [u,v] of [...prof].reverse())P.push(x,y-v*h,a+(b-a)*u)}
  const n=10;for(let k=0;k<S;k++)for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n,c=a+n,d=b+n;I.push(a,c,b,b,c,d)}const e=S*n;for(let i=1;i<n-1;i++)I.push(e,e+i+1,e+i);
  let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g=g.toNonIndexed();g.computeVertexNormals();return g}
const mir=g=>{g=g.clone();const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){p.setX(i,-p.getX(i));n.setX(i,-n.getX(i))}if(g.index){const a=g.index.array;for(let i=0;i<a.length;i+=3){const t=a[i];a[i]=a[i+1];a[i+1]=t}}else for(const at of Object.values(g.attributes)){const s=at.itemSize,a=at.array;for(let i=0;i<at.count;i+=3)for(let k=0;k<s;k++){const t=a[i*s+k];a[i*s+k]=a[(i+1)*s+k];a[(i+1)*s+k]=t}}return g};
const NI=g=>{g=g.index?g.toNonIndexed():g;for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);return g};
const M=l=>mergeGeometries(l.map(NI));
let parts;
function build(){
  const body=[loft([[-10.2,0,-.12,.02,.02,.02],[-9.7,0,-.1,.17,.15,.15],[-8.8,0,-.06,.37,.34,.34],[-7.6,0,0,.57,.52,.52],[-6.2,0,.04,.74,.68,.66],[-4.6,0,.06,.88,.8,.76],[-3,0,.06,1.0,.92,.8,2.3],[-1,0,.05,1.15,.98,.75,2.5],[2,0,.02,1.15,.86,.7,2.5],[5,0,0,.95,.6,.6,2.4],[7.4,0,0,.42,.26,.3],[8.4,0,0,.12,.1,.1]],26)];
  const nac=loft([[-3.5,1.42,-.28,.62,.62,.62,5],[-3,1.42,-.28,.68,.68,.68,5],[-1,1.36,-.22,.78,.76,.74,4],[2,1.2,-.1,.88,.8,.8,3],[5,1.06,0,.9,.82,.82,2.3],[6.6,1.02,0,.84,.8,.8]],22);body.push(nac,mir(nac));
  const wing=UV(plate([1.7,-1.5,4.1],[6.5,2.7,4.4],.17,.05,.12,-.02),top);body.push(wing,mir(wing));
  const lerx=UV(plate([.7,-6.1,-1],[2.0,-1.7,.4],.11,.06,.2,.14),top);body.push(lerx,mir(lerx));
  const fill=UV(plate([.9,-1.7,5.4],[1.9,-1.3,5],.3,.2,.12,.12),top);body.push(fill,mir(fill));
  const stab=UV(plate([1.6,5.3,8.1],[4.7,7.7,9.2],.1,.04,-.05,-.12),top);body.push(stab,mir(stab));
  const tail=plate([0,3.6,7.1],[3.35,6.1,7.9],.12,.045);UV(tail,(x,y,z)=>[x/14+.62,z/14+.5]);tail.rotateZ(Math.PI/2-.42);tail.translate(1.55,.5,0);body.push(tail,mir(tail));
  const dark=[],metal=[];
  const inn=new THREE.PlaneGeometry(1.12,1.12);inn.rotateY(Math.PI);inn.translate(1.42,-.28,-3.47);dark.push(inn,mir(inn));
  const noz=new THREE.LatheGeometry([[.80,0],[.83,.35],[.78,.8],[.70,1.25],[.62,1.6],[.55,1.55],[.60,1.0],[.62,.3]].map(p=>new THREE.Vector2(...p)),28);noz.rotateX(Math.PI/2);noz.translate(1.02,0,6.5);metal.push(noz,mir(noz));
  for(let i=0;i<14;i++){const a=i/14*6.283,b=new THREE.BoxGeometry(.05,.05,1.15);b.translate(0,.775,.75);b.rotateX(0);b.rotateZ(a);b.translate(1.02,0,6.5);dark.push(b,mir(b))}
  const mis=(x,y,z,s=1)=>{const a=[];const b=new THREE.CylinderGeometry(.085*s,.085*s,2.7*s,10);b.rotateX(Math.PI/2);a.push(b);const n=new THREE.ConeGeometry(.085*s,.36*s,10);n.rotateX(-Math.PI/2);n.translate(0,0,-1.53*s);a.push(n);for(let i=0;i<4;i++){const f=new THREE.BoxGeometry(.5*s,.02,.34*s);f.rotateZ(i*Math.PI/2+.785);f.translate(0,0,1.1*s);a.push(f);const h=new THREE.BoxGeometry(.3*s,.02,.2*s);h.rotateZ(i*Math.PI/2+.785);h.translate(0,0,-.75*s);a.push(h)}const m=M(a);m.translate(x,y,z);return m};
  const ms=[mis(3,-.42,2.2),mis(4.3,-.38,2.9),mis(6.6,-.02,3.1,.9)];const white=[...ms,...ms.map(mir)];
  for(const x of[3,4.3]){const p=new THREE.BoxGeometry(.09,.34,1.5);p.translate(x,-.18,x==3?2.1:2.8);dark.push(p,mir(p))}
  const can=loft([[-7.35,0,.42,.05,.04,.1],[-6.9,0,.44,.27,.28,.1],[-6.1,0,.5,.45,.52,.2],[-5.1,0,.55,.52,.66,.2],[-4,0,.6,.5,.62,.2],[-2.9,0,.64,.38,.42,.2],[-2.2,0,.66,.12,.2,.2]],20);
  const fr=new THREE.TorusGeometry(.53,.035,6,20,Math.PI);fr.scale(1,1.22,1);fr.translate(0,.56,-5.75);dark.push(fr);
  parts={body:M(body),dark:M(dark),metal:M(metal),white:M(white),can:NI(can),mis:mis(0,0,0,1.5)};
}
export function makeJet(enemy){if(!parts)build();const g=new THREE.Group();
  const S=(o)=>new THREE.MeshStandardMaterial(o);const tex=enemy?camo(['#5a2f2c','#3a2220','#7c4a3c','#26201f']):camo(['#6f9dab','#3f6b7a','#a5c3c8','#274857','#5a8894']);
  const add=(ge,m)=>{const o=new THREE.Mesh(ge,m);o.castShadow=true;o.receiveShadow=!enemy;g.add(o);return o};
  add(parts.body,S({map:tex,roughness:.5,metalness:.28,side:THREE.DoubleSide,envMapIntensity:.9}));
  add(parts.dark,S({color:0x11161b,roughness:.7,metalness:.3,side:THREE.DoubleSide}));add(parts.metal,S({color:0x74665c,roughness:.34,metalness:.95,side:THREE.DoubleSide}));add(parts.white,S({color:0xd5d9da,roughness:.5,side:THREE.DoubleSide}));
  add(parts.can,S({color:0x1c2a33,roughness:.05,metalness:.9,transparent:true,opacity:.86,envMapIntensity:1.8}));
  const cv=document.createElement('canvas');cv.width=512;cv.height=128;const x=cv.getContext('2d');x.fillStyle=enemy?'#e2b13c':'#eef4f6';x.font='900 86px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(enemy?'▲ 07':'SG · 23',256,66);const dt=new THREE.CanvasTexture(cv);dt.colorSpace=THREE.SRGBColorSpace;
  for(const s of[1,-1]){const d=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.48),new THREE.MeshBasicMaterial({map:dt,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide,color:0xb8c4c8}));
    d.rotation.set(-Math.PI/2,0,0);d.position.set(s*3.9,.33,2.6);g.add(d)}
  /* 애프터버너 */
  const fm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{uP:{value:.5},uT:{value:0}},vertexShader:'varying vec2 vU;uniform float uP;void main(){vU=uv;vec3 p=position;p.z=8.+(p.z-8.)*(.25+uP*.62);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:'varying vec2 vU;uniform float uP,uT;void main(){float t=clamp(1.-vU.y,0.001,.999);float d=.65+.35*sin(t*34.-uT*3.);float a=pow(1.-t,1.7)*(.5+uP*.9)*mix(1.,d,uP);vec3 c=mix(vec3(1.,.36,.20),vec3(1.,.78,.62),pow(1.-t,3.));c=mix(c,vec3(.75,.45,1.),smoothstep(.3,.9,t)*.6);gl_FragColor=vec4(max(c*a*1.35,0.),1.);}'});
  for(const s of[1,-1])for(const k of[1,.55]){const c=new THREE.CylinderGeometry(.5*k,.06*k,7*k+1,18,8,true);c.rotateX(-Math.PI/2);c.translate(s*1.02,0,7.9+(7*k+1)/2);const o=new THREE.Mesh(c,fm);o.renderOrder=5;g.add(o)}
  const glow=new THREE.MeshBasicMaterial({color:new THREE.Color(3.4,1.3,.7)});for(const s of[1,-1]){const c=new THREE.Mesh(new THREE.CircleGeometry(.56,20),glow);c.position.set(s*1.02,0,7.6);g.add(c)}
  g.userData={flame:fm.uniforms,glow};return g}
export const missileGeo=()=>{if(!parts)build();return parts.mis};

/* ───────── 조종석 ───────── */
export function makeCockpit(){
  const g=new THREE.Group(),S=o=>new THREE.MeshStandardMaterial(o),dk=S({color:0x24282c,roughness:.75,metalness:.25}),md=S({color:0x4a4543,roughness:.6,metalness:.3}),bl=S({color:0x0d0f11,roughness:.5});
  const add=(ge,m,x=0,y=0,z=0,rx=0)=>{const o=new THREE.Mesh(ge,m);o.position.set(x,y,z);o.rotation.x=rx;g.add(o);return o};
  const bow=new THREE.TorusGeometry(.62,.016,10,48,Math.PI);bow.scale(1,.98,1);add(bow,bl,0,-.27,-.98,-.16);
  for(const a of[-.42,0,.42]){const m=add(new THREE.BoxGeometry(.13,.05,.025),S({color:0x9fb3c0,roughness:.12,metalness:1}),Math.sin(a)*.6,-.27+Math.cos(a)*.6-.012,-1.05);m.rotation.z=-a}
  for(const s of[1,-1]){const r=add(new THREE.BoxGeometry(.2,.09,1.7),dk,s*.72,-.42,-.55);r.rotation.z=s*.35;add(new THREE.BoxGeometry(.05,.05,1.7),bl,s*.63,-.335,-.55)}
  /* 계기판 상단 후드 */
  const hood=new THREE.CylinderGeometry(.5,.56,.42,36,1,false,Math.PI/2,Math.PI);hood.rotateX(Math.PI/2);hood.scale(1,.34,1);hood.rotateZ(0);const hd=add(hood,dk,0,-.46,-1.02);hd.rotation.x=.0;
  add(new THREE.BoxGeometry(1.06,.44,.05),md,0,-.60,-.83,-.28);
  const cv=document.createElement('canvas');cv.width=1200;cv.height=440;const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;
  add(new THREE.BoxGeometry(.86,.33,.02),bl,0,-.592,-.805,-.28);add(new THREE.PlaneGeometry(.82,.3),new THREE.MeshBasicMaterial({map:tx}),0,-.589,-.792,-.28);
  const kn=new THREE.CylinderGeometry(.017,.02,.03,14);kn.rotateX(Math.PI/2);for(const s of[1,-1])for(let i=0;i<4;i++)add(kn,bl,s*.475,-.485-i*.07,-.835+i*.02);
  add(new THREE.BoxGeometry(.24,.085,.04),md,0,-.385,-.85,-.35);add(new THREE.PlaneGeometry(.18,.026),new THREE.MeshBasicMaterial({color:0x7dbb6a}),0,-.365,-.824,-.35);for(let i=0;i<12;i++)add(new THREE.BoxGeometry(.023,.013,.01),bl,-.08+(i%6)*.032,-.39-(i/6|0)*.019,-.826,-.35);
  const gl=add(new THREE.PlaneGeometry(.36,.42),new THREE.MeshBasicMaterial({color:0x9fd8c8,transparent:true,opacity:.07,depthWrite:false}),0,-.13,-1.02,-.12);
  for(const s of[1,-1])add(new THREE.BoxGeometry(.006,.42,.012),bl,s*.182,-.13,-1.02,-.12);
  for(const o of g.children)if(o.position.y<-.36)o.position.y+=.085;g.userData={cv,tx,x:cv.getContext('2d')};return g}
