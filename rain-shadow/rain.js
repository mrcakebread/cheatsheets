import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Sky} from 'three/addons/objects/Sky.js';
import {Water} from 'three/addons/objects/Water.js';

const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export function hsh(x,y,s){let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
function vn(x,y,s){const xi=Math.floor(x),yi=Math.floor(y);let fx=x-xi,fy=y-yi;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);return lerp(lerp(hsh(xi,yi,s),hsh(xi+1,yi,s),fx),lerp(hsh(xi,yi+1,s),hsh(xi+1,yi+1,s),fx),fy)}
function fbm(x,y,o,s){let a=.5,f=1,t=0,n=0;for(let i=0;i<o;i++){t+=a*vn(x*f,y*f,s+i*17);n+=a;a*=.5;f*=2}return t/n}
function ridged(x,y,o,s){let a=.5,f=1,t=0,n=0;for(let i=0;i<o;i++){const r=1-Math.abs(2*vn(x*f,y*f,s+i*13)-1);t+=a*r*r;n+=a;a*=.5;f*=2.05}return t/n}

/* ---------- the land: u runs with the wind, west to east; v runs north. Height = base + ridge × mountain height ---------- */
const SMALL=innerWidth<700,U0=-.3,U1=1.3,V0=-.35,V1=1.35,MW=SMALL?300:440,MH=SMALL?320:460,N=MW*MH;
export const SX=30,SZ=24,EY=.0015;  // km across, km north-south, world units per metre of height (relief ×1.5)
const toU=x=>U0+(x+.5)/MW*(U1-U0),toV=y=>V0+(y+.5)/MH*(V1-V0);
export const W3=(u,v,m)=>new THREE.Vector3((u-.5)*SX,m*EY,(.5-v)*SZ);
export const COAST=v=>.12+.025*Math.sin(v*7+1)+.012*Math.sin(v*19);
export const CREST=v=>.5+.03*Math.sin(v*4.3)+.015*Math.sin(v*11);
const RIVER=v=>.73+.03*Math.sin(v*6.2+.4)+.012*Math.sin(v*17);
const BASE=new Float32Array(N),RID=new Float32Array(N),VIN=new Float32Array(N),RIV=new Float32Array(N);
for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const k=y*MW+x,u=toU(x),v=toV(y),c=COAST(v),cr=CREST(v);
  let b;if(u<c){b=lerp(-260,-4,sst(c-.12,c,u))}else{b=lerp(4,160,sst(c,c+.12,u))+90*fbm(u*7,v*7,4,3)*sst(c,c+.05,u)}
  if(u>cr){b=lerp(b,240+60*fbm(u*5,v*5,3,8),sst(cr,cr+.15,u));b+=420*sst(.86,1.1,u)*(.6+.6*fbm(u*4,v*6,4,5))}
  const dr=Math.abs(u-RIVER(v)),rv=Math.exp(-((dr/.007)**2));b=lerp(b,Math.min(b,205),Math.exp(-((dr/.03)**2)));b-=10*rv;RIV[k]=rv;
  const d=u-cr,w=d<0?.2:.12,env=Math.exp(-(((d/w))**2)),pk=.55+.45*ridged(u*5.5,v*4.2,5,11),val=1-.35*Math.exp(-((((Math.sin(v*23+u*3)+1)*.5)**2))*6)*sst(.02,.12,Math.abs(d));
  RID[k]=Math.max(0,env*pk*val*(.85+.15*fbm(u*12,v*12,3,2))*sst(c+.02,c+.12,u));BASE[k]=b;
  const vm=sst(.15,.11,dr)*sst(.012,.02,dr)*sst(cr+.09,cr+.14,u)*sst(-.2,-.1,v)*sst(1.2,1.1,v)*sst(.2,.1,RID[k]);VIN[k]=vm>.5&&hsh(x>>3,y>>3,7)>.12?(((x&7)===0||(y&7)===0)?.15:1):0}
const kAt=(u,v)=>clamp(Math.floor((v-V0)/(V1-V0)*MH),0,MH-1)*MW+clamp(Math.floor((u-U0)/(U1-U0)*MW),0,MW-1);
export const ground=(u,v,Hm)=>{const k=kAt(u,v);return BASE[k]+RID[k]*Hm};

/* ---------- the physics: one parcel of air, stepped across the range ---------- */
const es=T=>6.112*Math.exp(17.67*T/(T+243.5)),pz=z=>1013.25*Math.exp(-z/8434),ws=(T,z)=>622*es(T)/(pz(z)-es(T));
export const NP=400,PU0=-.08,PU1=.84;
export function model(Hm,T0,RH0){const a=Math.log(RH0/100)+17.67*T0/(T0+243.5),Td=243.5*a/(17.67-a),lcl=Math.max(0,125*(T0-Td));
  const zp=new Float32Array(NP),T=new Float32Array(NP),w=new Float32Array(NP),RH=new Float32Array(NP),rain=new Float32Array(NP),sat=new Uint8Array(NP),uu=new Float32Array(NP);
  for(let i=0;i<NP;i++){const u=PU0+(PU1-PU0)*i/(NP-1);uu[i]=u;let m=0;for(let j=0;j<7;j++){const v=.38+j*.04;m=Math.max(m,ground(u,v,Hm))}zp[i]=Math.max(0,m)+120}
  for(let p=0;p<4;p++)for(let i=1;i<NP-1;i++)zp[i]=(zp[i-1]+2*zp[i]+zp[i+1])/4;
  let t=T0,q=ws(T0,0)*RH0/100,r=0;const w0=q;
  for(let i=0;i<NP;i++){const z=zp[i],dz=i?z-zp[i-1]:z;
    if(i===0){t=T0-9.8*z/1000}
    else if(dz>0){let t2=t-9.8*dz/1000;if(q>ws(t2,z)){t2=t-6*dz/1000;const s=ws(t2,z);if(q>s){r+=q-s;q=s}}t=t2}
    else t=t-9.8*dz/1000;
    T[i]=t;w[i]=q;RH[i]=Math.min(100,100*q/ws(t,z));rain[i]=r;sat[i]=RH[i]>=99.5?1:0}
  let ic=0;for(let i=0;i<NP;i++)if(zp[i]>zp[ic])ic=i;
  const il=NP-1,fz=(()=>{for(let i=0;i<=ic;i++)if(T[i]<=0)return zp[i];return 99999})();
  return{T0,RH0,Td,lcl,zp,T,w,RH,rain,sat,uu,w0,ic,crest:zp[ic]-120,frac:r/w0,Tlee:T[il],RHlee:RH[il],zlee:zp[il]-120,foehn:T[il]-(T0-9.8*zp[il]/1000),freeze:fz,Hm}}

/* ---------- renderer ---------- */
const stage=$('stage'),canvas=$('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
let DPR=Math.min(devicePixelRatio||1,SMALL?1:1.5);renderer.setPixelRatio(DPR);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.56;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(40,1,.05,4000);
const FOGC=new THREE.Color(0xbcc0c4);scene.fog=new THREE.FogExp2(FOGC,.019);
const SUN=new THREE.Vector3(-.35,.42,.7).normalize();
const sky=new Sky();sky.scale.setScalar(3000);const su=sky.material.uniforms;su.turbidity.value=5;su.rayleigh.value=1.4;su.mieCoefficient.value=.005;su.mieDirectionalG.value=.85;su.sunPosition.value.copy(SUN);
{const hc=FOGC.clone().convertLinearToSRGB();su.uHaze={value:new THREE.Vector3(hc.r,hc.g,hc.b)}}
sky.material.fragmentShader='uniform vec3 uHaze;\n'+sky.material.fragmentShader.replace('#include <colorspace_fragment>','#include <colorspace_fragment>\n\tgl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,exp(-max(direction.y,0.)*26.));');scene.add(sky);
{const pm=new THREE.PMREMGenerator(renderer),ss=new THREE.Scene(),s2=new Sky();s2.scale.setScalar(100);s2.material.uniforms.sunPosition.value.copy(SUN);['turbidity','rayleigh','mieCoefficient','mieDirectionalG'].forEach(k=>s2.material.uniforms[k].value=su[k].value);ss.add(s2);scene.environment=pm.fromScene(ss,.02).texture}
const sunL=new THREE.DirectionalLight(0xffe9cc,3.4),CEN=new THREE.Vector3(0,0,0);sunL.position.copy(SUN).multiplyScalar(40);scene.add(sunL,sunL.target);
sunL.castShadow=true;const sc=sunL.shadow.camera;sc.left=-24;sc.right=24;sc.top=24;sc.bottom=-24;sc.near=1;sc.far=90;sunL.shadow.mapSize.set(SMALL?1024:2048,SMALL?1024:2048);sunL.shadow.bias=-.0004;sunL.shadow.normalBias=.03;
scene.add(new THREE.HemisphereLight(0xaac2e6,0x5c5036,.5));

/* terrain textures: base height, ridge share, vineyard mask, river mask */
const td=new Float32Array(N*4);for(let k=0;k<N;k++){td[k*4]=BASE[k];td[k*4+1]=RID[k];td[k*4+2]=VIN[k];td[k*4+3]=RIV[k]}
const T0tex=new THREE.DataTexture(td,MW,MH,THREE.RGBAFormat,THREE.FloatType);T0tex.needsUpdate=true;
let FLIN=renderer.extensions.has('OES_texture_float_linear');T0tex.magFilter=T0tex.minFilter=FLIN?THREE.LinearFilter:THREE.NearestFilter;
export const U={tD:{value:T0tex},uMount:{value:1400},uEY:{value:EY},uTexel:{value:new THREE.Vector2(1/MW,1/MH)},uCell:{value:new THREE.Vector2((U1-U0)*SX/MW,(V1-V0)*SZ/MH)},
  uWet:{value:.5},uLeeRH:{value:.5},uSnow:{value:3000},uTime:{value:0},uForest:{value:.6},uRain:{value:.5},uCloudBase:{value:500},uIrr:{value:0},uCrestU:{value:.5}};
const NOISE=`float th(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y);}`;
const HGT=`float hAt(vec2 t){vec4 d=texture2D(tD,t);return (d.r+d.g*uMount)*uEY;}`;
function tVS(sh,nrm){Object.assign(sh.uniforms,U);
  sh.vertexShader='attribute vec2 tuv;varying vec2 vT;varying vec3 vWp,vN;varying float vHm;uniform sampler2D tD;uniform float uMount,uEY;uniform vec2 uTexel,uCell;\n'+HGT+'\n'+sh.vertexShader;
  if(nrm)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>',`float hL=hAt(tuv-vec2(uTexel.x,0.)),hR=hAt(tuv+vec2(uTexel.x,0.)),hD=hAt(tuv-vec2(0.,uTexel.y)),hU=hAt(tuv+vec2(0.,uTexel.y));
   vec3 objectNormal=normalize(vec3((hL-hR)/(2.*uCell.x),1.,(hU-hD)/(2.*uCell.y)));vN=objectNormal;`);
  sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`float hh=hAt(tuv);vec3 transformed=vec3(position.x,hh,position.z);vWp=transformed;vT=tuv;vHm=hh/uEY;`)}
const tMat=new THREE.MeshStandardMaterial({roughness:.95,metalness:0,envMapIntensity:.6});
tMat.onBeforeCompile=sh=>{tVS(sh,true);
  sh.fragmentShader=`varying vec2 vT;varying vec3 vWp,vN;varying float vHm;uniform sampler2D tD;uniform float uWet,uLeeRH,uSnow,uTime,uMount,uCrestU,uRain,uIrr;float vRow=0.,vWat=0.,vSn=0.;\n${NOISE}\n`+sh.fragmentShader
  .replace('#include <color_fragment>',`#include <color_fragment>
   vec4 D=texture2D(tD,vT);float n1=tn(vWp.xz*9.),n2=tn(vWp.xz*1.6),n3=tn(vWp.xz*40.),n4=tn(vWp.xz*.45);
   float u=vWp.x/${SX.toFixed(1)}+.5;float lee=smoothstep(uCrestU-.02,uCrestU+.06,u);float slope=1.-vN.y;
   float wet=mix(clamp(uWet,0.,1.),clamp(uLeeRH*1.3-.25,0.,1.),lee);
   vec3 lush=mix(vec3(.022,.06,.022),vec3(.05,.10,.03),n2),dry=mix(vec3(.36,.27,.13),vec3(.27,.22,.13),n2),grass=mix(vec3(.10,.15,.05),vec3(.16,.17,.06),n2);
   vec3 alb=mix(dry,mix(grass,lush,smoothstep(.45,.85,wet)),smoothstep(.15,.6,wet));
   alb=mix(alb,vec3(.18,.17,.16)*(.8+.4*n3),smoothstep(.35,.6,slope+(n1-.5)*.25));
   float sn=smoothstep(uSnow-120.,uSnow+80.,vHm+(n1-.5)*260.)*smoothstep(.5,.24,slope+(n3-.5)*.12);vSn=sn;alb=mix(alb,vec3(.85,.88,.92)*(.9+.2*n2),sn);
   alb*=.8+.3*n1+.15*(n3-.5)+.15*(n4-.5);alb*=1.-.45*uRain*(1.-lee)*smoothstep(.1,.22,u)*(.7+.3*n4);
   alb*=1.-.3*smoothstep(.6,.85,uLeeRH)*lee;
   float vm=smoothstep(.3,.55,D.b),area=smoothstep(.04,.1,D.b);
   if(area>.01){vec2 tx=vT*vec2(${MW}.,${MH}.);float pr=th(floor(tx/8.)+3.);float ang=pr*3.1416;vec2 d=vec2(cos(ang),sin(ang));
    float co=dot(vWp.xz,d)*60.;float f=fract(co),w=fwidth(co);float row=smoothstep(.2-w,.2+w,f)-smoothstep(.7-w,.7+w,f);row=mix(row,.7,smoothstep(.2,.6,w));
    float sick=smoothstep(.55,.8,uLeeRH)*smoothstep(.3,.6,tn(vWp.xz*2.5+pr*9.)+(pr-.5)*.5);
    vec3 soil=mix(vec3(.36,.29,.18),vec3(.15,.13,.08),smoothstep(.4,.8,uLeeRH));
    vec3 can=mix(vec3(.045,.21,.03)*(.75+.5*pr),vec3(.2,.16,.08),sick)*(.8+.4*n3);
    alb=mix(alb,soil,area);alb=mix(alb,mix(soil,can,row),vm);vRow=row*vm;
    float canal=area*(1.-vm)*uIrr;alb=mix(alb,vec3(.02,.07,.1),canal);vWat=max(vWat,canal*.9);}
   {float rw=smoothstep(.4,.8,D.a);alb=mix(alb,vec3(.02,.04,.045),rw);vWat=max(vWat,rw);}
   diffuseColor.rgb=alb;`)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(mix(roughness,.8,vRow),.08,vWat);roughnessFactor=mix(roughnessFactor,.55,vSn);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   {float e=.01;float a=tn(vWp.xz*60.),bx=tn((vWp.xz+vec2(e,0.))*60.),bz=tn((vWp.xz+vec2(0.,e))*60.);normal=normalize(normal+(viewMatrix*vec4((a-bx)*.5,0.,(a-bz)*.5,0.)).xyz*(1.-vWat));}`)};
const tDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});tDepth.onBeforeCompile=sh=>{tVS(sh,false);sh.fragmentShader='varying vec2 vT;varying vec3 vWp,vN;varying float vHm;\n'+sh.fragmentShader};
{const gw=MW,gh=MH,pos=new Float32Array(gw*gh*3),tuv=new Float32Array(gw*gh*2),idx=new Uint32Array((gw-1)*(gh-1)*6);
  for(let j=0,p=0;j<gh;j++)for(let i=0;i<gw;i++,p++){const u=toU(i),v=toV(j);pos[p*3]=i===0?-3000:i===gw-1?3000:(u-.5)*SX;pos[p*3+2]=j===0?3000:j===gh-1?-3000:(.5-v)*SZ;tuv[p*2]=(i+.5)/MW;tuv[p*2+1]=(j+.5)/MH}
  for(let j=0,q=0;j<gh-1;j++)for(let i=0;i<gw-1;i++){const a=j*gw+i;idx[q++]=a;idx[q++]=a+1;idx[q++]=a+gw;idx[q++]=a+1;idx[q++]=a+gw+1;idx[q++]=a+gw}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('tuv',new THREE.BufferAttribute(tuv,2));g.setIndex(new THREE.BufferAttribute(idx,1));
  const m=new THREE.Mesh(g,tMat);m.customDepthMaterial=tDepth;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}


/* the ocean */
function waveNormals(){const S=256,d=new Uint8Array(S*S*4),W=[];for(let i=0;i<34;i++){const kx=Math.round((hsh(i,1,77)-.5)*24),ky=Math.round((hsh(i,2,77)-.5)*24);if(!kx&&!ky)continue;W.push([kx,ky,1/Math.hypot(kx,ky)**1.15,hsh(i,3,77)*6.283])}
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){let gx=0,gy=0;for(const w of W){const ph=6.2832*(w[0]*x+w[1]*y)/S+w[3],c=Math.cos(ph)*w[2];gx+=c*w[0];gy+=c*w[1]}
    const n=new THREE.Vector3(-gx*.09,-gy*.09,1).normalize(),q=(y*S+x)*4;d[q]=(n.x*.5+.5)*255;d[q+1]=(n.y*.5+.5)*255;d[q+2]=(n.z*.5+.5)*255;d[q+3]=255}
  const t=new THREE.DataTexture(d,S,S);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
const water=new Water(new THREE.PlaneGeometry(6000,6000),{textureWidth:SMALL?256:512,textureHeight:SMALL?256:512,waterNormals:waveNormals(),sunDirection:SUN.clone(),sunColor:0xfff0d8,waterColor:0x0b3040,distortionScale:.9,fog:true});
water.rotation.x=-Math.PI/2;water.position.set(0,0,0);water.material.uniforms.size.value=2.2;scene.add(water);

/* plants: forest on the wet side, sagebrush on the dry side; their heights follow the mountain slider in the shader */
const PL=[];
function inst(list,geo,mat,cast,kind){const n=list.length,aB=new Float32Array(n*4);list.forEach((p,i)=>{aB.set([p.b,p.r,p.t,p.s],i*4)});geo.setAttribute('aB',new THREE.InstancedBufferAttribute(aB,4));
  const patch=m=>{m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.vertexShader='attribute vec4 aB;uniform float uMount,uEY,uForest,uLeeRH,uSnow;\n'+sh.vertexShader.replace('#include <begin_vertex>',
    `float hm=aB.x+aB.y*uMount;float vis=${kind===0?'step(aB.z,uForest)*smoothstep(uSnow-150.,uSnow-500.,hm)*step(hm,2200.)':kind===1?'step(aB.z,1.-uLeeRH*1.2)':'1.'};vec3 transformed=position*vis*aB.w;transformed.y+=hm*uEY;`)};return m};
  const mesh=new THREE.InstancedMesh(geo,patch(mat),n),dm=new THREE.Object3D();list.forEach((p,i)=>{dm.position.set(p.x,0,p.z);dm.rotation.set(0,p.a,0);dm.scale.setScalar(1);dm.updateMatrix();mesh.setMatrixAt(i,dm.matrix);if(p.c)mesh.setColorAt(i,p.c)});
  mesh.castShadow=cast;mesh.receiveShadow=true;mesh.customDepthMaterial=patch(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}));mesh.frustumCulled=false;mesh.layers.set(1);scene.add(mesh);PL.push(mesh);return mesh}
{const tr=[],sb=[],NT=SMALL?9000:20000;let t=0;
  while(tr.length<NT&&t<NT*6){t++;const u=lerp(.1,.56,hsh(t,1,5)),v=lerp(V0,V1,hsh(t,2,5)),k=kAt(u,v);if(u<COAST(v)+.01||u>CREST(v)+.02)continue;
    const p=W3(u,v,0);tr.push({x:p.x,z:p.z,b:BASE[k],r:RID[k],t:hsh(t,3,5)*(u<CREST(v)?1:1.6),s:.7+.6*hsh(t,4,5),a:hsh(t,5,5)*6.3,c:new THREE.Color().setHSL(.3+hsh(t,6,5)*.06,.5,.08+hsh(t,7,5)*.05)})}
  t=0;while(sb.length<(SMALL?5000:11000)&&t<90000){t++;const u=lerp(.55,1.25,hsh(t,1,6)),v=lerp(V0,V1,hsh(t,2,6)),k=kAt(u,v);if(u<CREST(v)+.05||VIN[k]>.05||RIV[k]>.2)continue;
    const p=W3(u,v,0);sb.push({x:p.x,z:p.z,b:BASE[k],r:RID[k],t:hsh(t,3,6),s:.6+.8*hsh(t,4,6),a:hsh(t,5,6)*6.3,c:new THREE.Color().setHSL(.17+hsh(t,6,6)*.08,.16,.13+hsh(t,7,6)*.07)})}
  inst(tr,new THREE.LatheGeometry([[.007,0],[.007,.035],[.058,.035],[.022,.11],[.044,.11],[.014,.185],[.03,.185],[0,.28]].map(p=>new THREE.Vector2(p[0],p[1])),7),new THREE.MeshStandardMaterial({color:0x8a9a86,roughness:.9,envMapIntensity:.3}),true,0);
  inst(sb,new THREE.IcosahedronGeometry(.022,0).scale(1,.6,1).translate(0,.011,0),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,envMapIntensity:.3}),false,1)}

{const wl=[];let t=0;while(wl.length<16&&t<4000){t++;const u=lerp(.62,.86,hsh(t,1,12)),v=lerp(-.05,1.05,hsh(t,2,12)),k=kAt(u,v);if(VIN[k]<.9)continue;const p=W3(u,v,0);wl.push({x:p.x,z:p.z,b:BASE[k],r:RID[k],t:0,s:.8+.5*hsh(t,3,12),a:hsh(t,4,12)*3})}
  inst(wl,new THREE.BoxGeometry(.2,.06,.09).translate(0,.03,0),new THREE.MeshStandardMaterial({color:0xe6d8bc,roughness:.85}),true,2);
  inst(wl,new THREE.CylinderGeometry(0,.07,.05,4,1).rotateY(Math.PI/4).scale(2.1,1,1).translate(0,.085,0),new THREE.MeshStandardMaterial({color:0x9a4a36,roughness:.8}),true,2)}
/* clouds: soft puffs that build where the rising air saturates */
const puff=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  for(let i=0;i<70;i++){const a=hsh(i,1,3)*6.283,d=Math.pow(hsh(i,2,3),.7)*72,x=128+Math.cos(a)*d*1.1,y=140+Math.sin(a)*d*.55-hsh(i,4,3)*22,r=14+hsh(i,3,3)*36,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.5)');gr.addColorStop(.55,'rgba(255,255,255,.2)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  g.globalCompositeOperation='source-atop';const sh=g.createLinearGradient(0,70,0,205);sh.addColorStop(0,'rgba(255,255,255,0)');sh.addColorStop(1,'rgba(84,98,124,.8)');g.fillStyle=sh;g.fillRect(0,0,256,256);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
const CL=[...Array(SMALL?200:420)].map((_,i)=>{const m=new THREE.SpriteMaterial({map:puff,color:0xffffff,transparent:true,depthWrite:false,fog:true,opacity:0});const s=new THREE.Sprite(m);scene.add(s);
  return{s,u:lerp(.14,.6,Math.pow(hsh(i,1,9),.8)),v:lerp(-.1,1.1,hsh(i,2,9)),r:hsh(i,3,9),sz:1.3+2.6*hsh(i,4,9)**2,dr:hsh(i,5,9)}});
/* rain: streaks falling from the cloud base on the windward slope */
const NR=SMALL?2500:6000;{}
const rg=new THREE.BufferGeometry(),rp=new Float32Array(NR*2*3),ra=new Float32Array(NR*2*4);
for(let i=0;i<NR;i++){let u,v,k,tr=0;do{u=lerp(.15,.56,hsh(i,1,4+tr));v=lerp(-.1,1.1,hsh(i,2,4+tr));tr++}while(u>CREST(v)+.01&&tr<9);k=kAt(u,v);const p=W3(u,v,0);
  for(let e=0;e<2;e++){rp.set([p.x,0,p.z],(i*2+e)*3);ra.set([BASE[k],RID[k],hsh(i,3,4),e],(i*2+e)*4)}}
rg.setAttribute('position',new THREE.BufferAttribute(rp,3));rg.setAttribute('aR',new THREE.BufferAttribute(ra,4));
const rMat=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`attribute vec4 aR;uniform float uMount,uEY,uTime,uCloudBase,uRain;varying float vA;
 void main(){float g=(aR.x+aR.y*uMount);float top=max(uCloudBase,g+150.);float ph=fract(aR.z*7.3+uTime*(.55+.4*aR.z));float y=mix(top,g,ph)+aR.w*120.;
  vA=uRain*step(aR.z,uRain*1.3)*(1.-aR.w*.85)*smoothstep(0.,.1,ph);vec3 p=position;p.y=y*uEY;p.x+=(1.-ph)*.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying float vA;void main(){gl_FragColor=vec4(vec3(.75,.8,.88),vA*.5);}`});
const rain=new THREE.LineSegments(rg,rMat);rain.frustumCulled=false;scene.add(rain);
/* the moving air: hundreds of parcels coloured by their state */
const NA=SMALL?260:520,ag=new THREE.BufferGeometry(),ap=new Float32Array(NA*3),ac=new Float32Array(NA*3);ag.setAttribute('position',new THREE.BufferAttribute(ap,3));ag.setAttribute('color',new THREE.BufferAttribute(ac,3));
const dot=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const air=new THREE.Points(ag,new THREE.PointsMaterial({size:.2,opacity:.8,map:dot,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true,fog:false}));air.frustumCulled=false;scene.add(air);
const AV=[...Array(NA)].map((_,i)=>({ph:hsh(i,1,8),v:lerp(.22,.78,hsh(i,2,8)),o:hsh(i,3,8)}));
const hero=new THREE.Mesh(new THREE.SphereGeometry(.22,24,16),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9}));const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:dot,color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));halo.scale.setScalar(1.6);scene.add(hero,halo);
/* a vineyard village and wind arrow labels live in HTML */
const LB=[];export function label(t,cls){const d=document.createElement('div');d.className='lb '+(cls||'');d.textContent=t;stage.appendChild(d);const o={d,p:new THREE.Vector3()};LB.push(o);return o}

/* ---------- camera ---------- */
const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.08;controls.maxPolarAngle=1.5;controls.minDistance=1;controls.maxDistance=70;
export const CAMS=[[-2,13,27,1,1.5,-1],[-11,3.2,9,-2,2,-2],[11.5,1.7,6,7,.3,0],[0,3,30,0,2.5,0]];
let tw=null,follow=false;export function goCam(i){const c=CAMS[i];tw={p:new THREE.Vector3(c[0],c[1],c[2]),t:new THREE.Vector3(c[3],c[4],c[5])};follow=false}
export function setFollow(f){follow=f;if(f)tw=null}
camera.position.set(...CAMS[0].slice(0,3));controls.target.set(...CAMS[0].slice(3));camera.layers.enable(1);sunL.shadow.camera.layers.enable(1);
controls.addEventListener('start',()=>{tw=null;follow=false;$('hint').style.opacity=0});

/* ---------- staying alive ---------- */
export const health={lost:false,level:0};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();health.lost=true},false);
canvas.addEventListener('webglcontextrestored',()=>{health.lost=false;T0tex.needsUpdate=true;drop(2)},false);
function drop(to){while(health.level<to){health.level++;if(health.level===1){renderer.setPixelRatio(1);size()}else if(health.level===2){PL.forEach(m=>m.castShadow=false)}else{renderer.shadowMap.enabled=false;scene.traverse(o=>{if(o.material)o.material.needsUpdate=true})}}}
const ft=[];function watch(dt){if(dt<=0||dt>.5)return;ft.push(dt);if(ft.length<90)return;const m=ft.slice().sort((a,b)=>a-b)[45];ft.length=0;if(m>.045&&health.level<3)drop(health.level+1)}

/* ---------- frame ---------- */
let W=0,H=0;function size(){const r=stage.getBoundingClientRect();W=r.width;H=r.height;renderer.setSize(W,H,false);camera.aspect=W/H;camera.fov=W/H<.9?62:40;camera.updateProjectionMatrix()}
new ResizeObserver(size).observe(stage);
export const S={M:null,journey:0};
const col=new THREE.Color(),tmp=new THREE.Vector3(),cMoist=new THREE.Color(.35,.7,1),cCloud=new THREE.Color(1,1,1),cDry=new THREE.Color(1,.55,.18);
function stateCol(M,i,o){const s=M.sat[i];if(s){o.copy(cCloud);return o}const past=i>M.ic;if(!past){o.copy(cMoist).lerp(cCloud,clamp(M.RH[i]/100,0,1)**4*.6);return o}
  const k=clamp((M.T[i]-M.T[M.ic])/Math.max(4,M.T[NP-1]-M.T[M.ic]),0,1);o.copy(cCloud).lerp(cDry,.35+.65*k);return o}
export function heroAt(s){const M=S.M,i=clamp(Math.round(s*(NP-1)),0,NP-1);return{i,u:M.uu[i],z:M.zp[i],T:M.T[i],RH:M.RH[i],w:M.w[i],sat:M.sat[i],rain:M.rain[i]}}
let time=0,last=0;
export function apply(M){S.M=M;U.uMount.value=M.Hm;U.uWet.value=clamp(.25+M.frac*1.6,0,1)*clamp(M.RH0/70,.4,1.2);U.uLeeRH.value=M.RHlee/100;U.uSnow.value=M.freeze<99999?M.freeze+800:99999;
  U.uForest.value=clamp(.2+M.frac*1.9,0,1)*clamp(M.RH0/75,.5,1.15);U.uRain.value=clamp(M.frac*1.6,0,1);U.uCloudBase.value=M.lcl;U.uIrr.value=clamp((M.frac-.25)/.25,0,1);U.uCrestU.value=CREST(.5)}
export function frame(ts){if(health.lost)return;const raw=(ts-last)/1000||0,dt=Math.min(.05,raw);last=ts;time+=dt;watch(raw);U.uTime.value=time;water.material.uniforms.time.value+=dt*.4;
  const M=S.M;if(!M)return;
  // clouds
  const cloudy=clamp(M.frac*2.2,0,1);for(const c of CL){const v=c.v+Math.sin(time*.05+c.r*9)*.01,u=c.u+((time*.004+c.dr)%1)*.0,cr=CREST(v);const g=ground(u,v,M.Hm),top=Math.max(M.lcl+200,M.crest+300);
    const base=Math.max(M.lcl,g+60),inBand=u<cr+.03?1:0,y=base+c.r*Math.max(0,top-base)*.8,over=u>cr-.02?sst(cr+.06,cr-.02,u):1;
    const p=W3(u,v,y);c.s.position.copy(p);c.s.scale.setScalar(c.sz*(.8+.6*cloudy));c.s.material.opacity=inBand*over*cloudy*(.7+.3*c.r)*(M.Hm>M.lcl?1:0);c.s.material.color.setScalar(lerp(1.25,2.3,c.r)*(1-.2*cloudy))}
  // air parcels
  for(let k=0;k<NA;k++){const a=AV[k],s=(a.ph+time*.018)%1,i=Math.round(s*(NP-1)),u=M.uu[i],z=M.zp[i]+a.o*180,p=W3(u,a.v,z);ap[k*3]=p.x;ap[k*3+1]=p.y;ap[k*3+2]=p.z;stateCol(M,i,col);const fade=sst(0,.04,s)*sst(1,.94,s);ac[k*3]=col.r*fade;ac[k*3+1]=col.g*fade;ac[k*3+2]=col.b*fade}
  ag.attributes.position.needsUpdate=ag.attributes.color.needsUpdate=true;
  const h=heroAt(S.journey),hp=W3(h.u,.5,h.z+60);hero.position.copy(hp);halo.position.copy(hp);stateCol(M,h.i,col);hero.material.color.copy(col);halo.material.color.copy(col);
  if(follow){const want=hp.clone().add(new THREE.Vector3(-2.5,1.6,7.5));camera.position.lerp(want,.05);controls.target.lerp(hp,.08)}
  if(tw){camera.position.lerp(tw.p,.06);controls.target.lerp(tw.t,.06);if(camera.position.distanceTo(tw.p)<.02)tw=null}controls.update();
  renderer.render(scene,camera);
  for(const l of LB){tmp.copy(l.p).project(camera);const x=(tmp.x*.5+.5)*W,y=(-tmp.y*.5+.5)*H,show=tmp.z<1&&x>-80&&x<W+80&&!l.hide;l.d.style.display=show?'':'none';if(show)l.d.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`}
  tmp.copy(hp).project(camera);return{x:(tmp.x*.5+.5)*W,y:(-tmp.y*.5+.5)*H,vis:tmp.z<1}}
