import React,{useMemo,useRef,useEffect} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {lampFront,starSlit,glowTexture} from './Lamp';
import {lampStages} from './lampStages';
import {Part,Wire,Alu,Zinc,hi} from './LampReal';
import {ACP} from './lampAcp';
import {PANEL} from './panelAcp';
import {GRID,pixelCentres} from './panelPatterns';
import {skinParams} from './acpFinish';
// The black print on the opal sheet: one texture serves as colour and as glow, so ink stays dark when lit.
function Print({url,z,on,light,glow}){
 const {invalidate}=useThree(),[map,setMap]=React.useState(null);
 useEffect(()=>{let live=true,made;const i=new Image();i.onload=()=>{if(!live)return;const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.fillStyle='#f1f4f8';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0);made=new THREE.CanvasTexture(c);made.colorSpace=THREE.SRGBColorSpace;made.anisotropy=8;setMap(made);invalidate()};i.src=url;return()=>{live=false;made?.dispose()}},[url,invalidate]);
 return map?<mesh position={[0,0,z]}><planeGeometry args={[.676,.672]}/><meshStandardMaterial key={map.uuid} map={map} emissiveMap={map} color={on?'#dff0ea':'#ffffff'} roughness={.9} emissive={glow} emissiveIntensity={1.9*light} userData={{glow:true}}/></mesh>:null;
}
// ATRIA L1-1000 in aluminium composite, 300 × 1000 × 65 mm. One routed-and-folded 3 mm sheet
// (0.3 mm skins, dark core) makes the face and four walls. A glued 10 × 10 bar frame carries
// the recessed 2 mm aluminium back panel; the opal sheet sits between two glued rails under
// screwed clamps. Every size comes from lampAcp.js (generated from the engineering parameters).
// Bloom round the pixel windows of the light panel, drawn like the star's glow: only the blurred shadow lands on the canvas.
function pixelGlow(A,bits){
 const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d'),k=1024/A.h,[hw,hh]=GRID.hole;
 x.fillStyle='#000';x.fillRect(0,0,1024,1024);x.shadowColor='#9fc2ff';x.shadowOffsetY=4000;
 for(const [blur,alpha] of [[34,.5],[12,.55]]){x.shadowBlur=blur;x.globalAlpha=alpha;x.beginPath();if(bits.cut)bits.cut.forEach(o=>{o.forEach(([px,py],i)=>x[i?'lineTo':'moveTo'](512+px*k,512-py*k-4000));x.closePath()});else pixelCentres(bits).forEach(([px,py])=>x.rect(512+(px-hw/2)*k,512-(py+hh/2)*k-4000,hw*k,hh*k));x.fill()}
 if(bits.ink){x.shadowColor='transparent';x.shadowBlur=0;x.shadowOffsetY=0;x.globalAlpha=1;x.beginPath();bits.cut.forEach(o=>{o.forEach(([px,py],i)=>x[i?'lineTo':'moveTo'](512+px*k,512-py*k));x.closePath()});x.fill()} // the bloom must not wash the drawing out
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
// One model, two products: the L1 night light (a star) and the 800 × 800 panel (a pixel picture).
function make(A,panel){
// Face layer: outline inset by e, the star cut through.
function faceLayer(e,t,bits){
 const w=A.w-2*e,h=A.h-2*e,s=new THREE.Shape();s.moveTo(-w/2,-h/2);s.lineTo(w/2,-h/2);s.lineTo(w/2,h/2);s.lineTo(-w/2,h/2);s.closePath();
 if(panel&&bits.cut)bits.cut.forEach(o=>{const p=new THREE.Path();o.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();s.holes.push(p)});
 else if(panel){const [hw,hh]=GRID.hole;pixelCentres(bits).forEach(([x,y])=>{const p=new THREE.Path();p.moveTo(x-hw/2,y-hh/2);p.lineTo(x+hw/2,y-hh/2);p.lineTo(x+hw/2,y+hh/2);p.lineTo(x-hw/2,y+hh/2);p.closePath();s.holes.push(p)})}
 else s.holes.push(starSlit(A.w,A.h));
 const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:panel?1:40});g.translate(0,0,-t);return g;
}
// Bottom-wall layer with the cord and button holes. It hangs from its position: width along x,
// len backwards along −z, thickness downwards along −y. zf — its front edge in model z.
function bottomLayer(width,len,t,zf,f){
 const s=new THREE.Shape();s.moveTo(-width/2,0);s.lineTo(width/2,0);s.lineTo(width/2,-len);s.lineTo(-width/2,-len);s.closePath();
 for(const [x,z,r] of [[A.cordX,f-A.cordZ,A.cordHole/2],[A.buttonX,f-A.buttonZ,A.buttonHole/2]]){const p=new THREE.Path();p.absarc(x,z-zf,r,0,Math.PI*2,true);s.holes.push(p)}
 const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:28});g.rotateX(Math.PI/2);return g;
}
function panelGeometry(){
 const [w,h]=A.panel,s=new THREE.Shape();s.moveTo(-w/2,-h/2);s.lineTo(w/2,-h/2);s.lineTo(w/2,h/2);s.lineTo(-w/2,h/2);s.closePath();
 const round=(cx,cy,r)=>{const p=new THREE.Path();p.absarc(cx,cy,r,0,Math.PI*2,true);s.holes.push(p)};
 for(const sx of [-1,1]){ // straight keyhole: Ø10 entry below, 5 mm slot 10 mm up
  const kx=sx*A.keyX,a=Math.asin(.5),p=new THREE.Path();
  p.absarc(kx,A.keyRest,.0025,0,Math.PI,false);p.lineTo(kx-.0025,A.keyY0+.005*Math.cos(a));p.absarc(kx,A.keyY0,.005,Math.PI/2+a,Math.PI/2-a+Math.PI*2,false);p.closePath();s.holes.push(p);
 }
 A.screws.forEach(([x,y])=>round(x,y,.0018));A.pull.forEach(([x,y])=>round(x,y,.00165));
 return new THREE.ExtrudeGeometry(s,{depth:A.pt,bevelEnabled:false,curveSegments:16});
}
const Skin=({on,finish})=><meshPhysicalMaterial key={finish} {...skinParams(finish)} side={THREE.DoubleSide} emissive={hi(on)} emissiveIntensity={.06} userData={{skin:true}}/>;
const Core=({on})=><meshStandardMaterial color={on?'#3d4a4a':'#303336'} roughness={.88} side={THREE.DoubleSide}/>;
const Black=()=><meshStandardMaterial color="#1c1d1c" roughness={.85}/>;
function Model({mode,explode,selected,onSelect,motion,onModelReady,lampLight=1,onLampButton,finish='brushed',touch=false,bits}){
 const root=useRef(),shell=useRef(),clamps=useRef(),acrylic=useRef(),light=useRef(),power=useRef(),cover=useRef(),fix=useRef(),wall=useRef(),halo=useRef();
 const {invalidate,gl}=useThree();
 const {w,h,depth,ta,skin,pt,bar}=A,f=lampFront,zc=f-depth,zp=zc+pt,zg=zp+A.gasket,core=ta-2*skin,inner=depth-ta,zb=f-ta; // zp — inner face of the panel, zb — back of the face
 const geo=useMemo(()=>({front:faceLayer(0,skin,bits),mid:faceLayer(skin,core,bits),back:faceLayer(skin,skin,bits),
  bOut:bottomLayer(w-2*skin,depth-skin,skin,f-skin,f),bCore:bottomLayer(w-2*(ta-skin),inner,core,zb,f),bIn:bottomLayer(w-2*ta,inner,skin,zb,f),
  panel:panelGeometry(),glow:panel?pixelGlow(A,bits):glowTexture(w,h)}),[bits]);
 const wires=useMemo(()=>{const c=A.cordX,zx=f-A.cordZ,X=-A.zoneX-.004,yt=A.strip/2+.014,yb=-A.zoneY-.004,[ex,ey,,eh]=A.ctrl,[,ry,,rh]=A.rk1,lines=A.lines||[-A.lineX,A.lineX],l0=lines[0],l1=lines[lines.length-1];return {
  cord:[[A.colX,ry-rh/2,zp+.004],[A.colX,A.pclip[1]+.008,zp+.0035],[A.colX+.012,A.pclip[1],zp+.0035],[A.pclip[0],A.pclip[1],zp+.0035],[c-.012,A.pclip[1],zp+.004],[c,A.pclip[1]-.006,zp+.008],[c,-A.iy+.016,zp+.022],[c,-h/2+.012,zx],[c,-h/2-.004,zx],[c,-h/2-.02,zc-.003],[c,-h/2-.3,zc-.0035]],
  leads:[[ex,ey+eh/2,zp+.003],[X,ey+eh/2+.015,zp+.002],[X,yt,zp+.002],[l1,yt,zp+.002],[l1,A.strip/2,zp+.002]],
  leads2:[[l0,yt,zp+.002],[l0,A.strip/2,zp+.002]],
  button:[[ex,ey-eh/2,zp+.003],[X,ey-eh/2-.01,zp+.002],[X,yb,zp+.002],[A.buttonX,yb,zp+.004],[A.buttonX,-A.iy+.018,zp+.02],[A.buttonX,-h/2+.02,f-A.buttonZ]],
  dc:[[A.psu[0],A.psu[1]+A.psu[3]/2,zp+.01],[A.rk2[0],A.rk2[1]-A.rk2[3]/2,zp+.008]]}},[]);
 useEffect(()=>()=>{Object.values(geo).forEach(g=>g.dispose())},[geo]);
 useEffect(()=>{onModelReady?.(()=>root.current?.userData.arReady?root.current:null);return()=>onModelReady?.(null)},[onModelReady]);
 useEffect(()=>{gl.shadowMap.needsUpdate=true;invalidate()},[gl,invalidate,lampLight,finish,touch]);
 useFrame((_,delta)=>{
  const k=mode==='assembly'?1-Math.exp(-Math.min(delta,.05)*8):1,s=lampStages(mode==='assembly'?explode:0);let changed=false;
  const ease=(object,target)=>{const old=object.position.z;object.position.z=Math.abs(old-target)<.00001?target:THREE.MathUtils.lerp(old,target,k);changed ||= object.position.z!==old};
  root.current.position.y=mode==='scale'?-.75+h/2:0;
  // Real order: the panel with the electrics leaves the shell, then the clamps come off and the sheet is lifted out.
  ease(shell.current,s.shell*.26+s.acrylic*.1);ease(acrylic.current,s.shell*.26-s.acrylic*.03);ease(clamps.current,s.shell*.26-s.acrylic*.1);
  ease(light.current,s.parts*.07);ease(power.current,s.parts*.04);ease(fix.current,-s.parts*.05);ease(wall.current,-s.parts*.1);
  halo.current.material.opacity=lampLight*Math.max(0,1-(shell.current.position.z-acrylic.current.position.z)/.02);
  root.current.userData.arReady=mode==='object'&&explode===0&&!changed;
  if(changed){motion.changedAt=performance.now();gl.shadowMap.needsUpdate=true;invalidate()}
 });
 const pick={onSelect},on=id=>selected===id,zr=zb-A.tape-A.rail[2]/2,zcl=zb-A.tape-A.rail[2]-A.clamp[2]/2;
 const press=e=>{if(e.delta>5)return;e.stopPropagation();onLampButton?.()};
 const box=(x,y,z,size,key,mat)=><mesh key={key} castShadow receiveShadow position={[x,y,z]}><boxGeometry args={size}/>{mat}</mesh>;
 const head=(x,y,z,r,len,key,mat)=><mesh key={key} position={[x,y,z]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[r,r,len,16]}/>{mat}</mesh>;
 const sk=<Skin on={on('shell')} finish={finish}/>,co=<Core on={on('shell')}/>,al=<Alu on={on('frame')}/>;
 return <group ref={root}>
  <group ref={shell} name="Shell">
   <Part id="shell" {...pick}>
    {/* face: decorative skin, core, inner skin — the 3 mm edge of the star shows all three */}
    <mesh geometry={geo.front} dispose={null} position={[0,0,f]} castShadow receiveShadow>{sk}</mesh>
    <mesh geometry={geo.mid} dispose={null} position={[0,0,f-skin]} castShadow>{co}</mesh>
    <mesh geometry={geo.back} dispose={null} position={[0,0,zb+skin]}>{sk}</mesh>
    {[-1,1].map(s=><React.Fragment key={s}>
     {box(s*(w/2-skin/2),0,zc+(depth-skin)/2,[skin,h,depth-skin],'so'+s,sk)}
     {box(s*(w/2-ta/2),0,zc+inner/2,[core,h-2*skin,inner],'sc'+s,co)}
     {box(s*(w/2-ta+skin/2),0,zc+inner/2,[skin,h-2*(ta-skin),inner],'si'+s,sk)}
    </React.Fragment>)}
    {box(0,h/2-skin/2,zc+(depth-skin)/2,[w-2*skin,skin,depth-skin],'to',sk)}
    {box(0,h/2-ta/2,zc+inner/2,[w-2*(ta-skin),core,inner],'tc',co)}
    {box(0,h/2-ta+skin/2,zc+inner/2,[w-2*ta,skin,inner],'ti',sk)}
    <mesh geometry={geo.bOut} dispose={null} position={[0,-h/2+skin,f-skin]} castShadow receiveShadow>{sk}</mesh>
    <mesh geometry={geo.bCore} dispose={null} position={[0,-h/2+ta-skin,zb]}>{co}</mesh>
    <mesh geometry={geo.bIn} dispose={null} position={[0,-h/2+ta,zb]}>{sk}</mesh>
    <mesh position={[A.cordX,-h/2+ta/2,f-A.cordZ]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[A.cordHole/2,.0016,10,28]}/><Black/></mesh>
   </Part>
   <Part id="frame" {...pick}>
    {/* bar frame glued to the walls, black gasket on its back face */}
    {[-1,1].map(s=><React.Fragment key={s}>
     {box(s*(A.ix-bar/2),0,zg+bar/2,[bar,A.barLong,bar],'fl'+s,al)}
     {box(0,s*(A.iy-bar/2),zg+bar/2,[A.barShort,bar,bar],'fs'+s,al)}
     {box(s*(A.ix-bar/2),0,zp+A.gasket/2,[.009,A.barLong,A.gasket],'gl'+s,<Black/>)}
     {box(0,s*(A.iy-bar/2),zp+A.gasket/2,[A.barShort,.009,A.gasket],'gs'+s,<Black/>)}
     {/* rail on VHB tape along the long wall */}
     {box(s*A.railX,0,zb-A.tape/2,[A.rail[0],A.rail[1],A.tape],'vt'+s,<meshStandardMaterial color="#5d6063" roughness={.9}/>)}
     {box(s*A.railX,0,zr,A.rail,'rl'+s,al)}
    </React.Fragment>)}
    {A.stops.map(x=>box(x,A.stopY,zr,A.stop,'st'+x,al))}
   </Part>
   <group onClick={press} onPointerOver={e=>{e.stopPropagation();document.body.style.cursor='pointer'}} onPointerOut={()=>{document.body.style.cursor=''}}>
    {touch?<>{/* touch sensor: a flat disc flush with the wall, a thin lit ring round it */}
     <mesh position={[A.buttonX,-h/2-.0004,f-A.buttonZ]}><cylinderGeometry args={[.0081,.0081,.0008,36]}/><meshStandardMaterial color="#17181a" roughness={.25}/></mesh>
     <mesh position={[A.buttonX,-h/2-.0005,f-A.buttonZ]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.0066,.0005,8,40]}/><meshStandardMaterial color="#cfe2ff" emissive={A.glow} emissiveIntensity={lampLight>0?1.4:.25}/></mesh>
    </>:<mesh position={[A.buttonX,-h/2-.002,f-A.buttonZ]}><cylinderGeometry args={[.009,.009,.004,28]}/><meshStandardMaterial color="#8f9391" metalness={1} roughness={.3} emissive={A.glow} emissiveIntensity={lampLight>0?.25:0}/></mesh>}
    <mesh position={[A.buttonX,-h/2+.011,f-A.buttonZ]}><cylinderGeometry args={[.0078,.0078,.02,20]}/><meshStandardMaterial color="#6c706e" metalness={.9} roughness={.4}/></mesh>
   </group>
   <mesh ref={halo} position={[0,0,f+.0006]} userData={{arSkip:true}} renderOrder={3}><planeGeometry args={[w,h]}/><meshBasicMaterial map={geo.glow} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false}/></mesh>
  </group>
  <group ref={acrylic} name="Acrylic"><Part id="diffuser" {...pick}>
   <mesh position={[0,0,zb-A.acrylic[2]/2-.0001]}><boxGeometry args={A.acrylic}/><meshStandardMaterial color={on('diffuser')?'#dff0ea':'#f1f4f8'} roughness={.92} emissive={A.glow} emissiveIntensity={1.9*lampLight} userData={{glow:true,dim:1.9}}/></mesh>
   {panel&&bits.ink&&<Print url={bits.ink} z={zb+.0006} on={on('diffuser')} light={lampLight} glow={A.glow}/>}
  </Part></group>
  <group ref={clamps}><Part id="diffuser" {...pick}>{[-1,1].flatMap(s=>A.clampY.map(y=><React.Fragment key={`${s}${y}`}>
   {box(s*A.clampX,y,zcl,A.clamp,'c',<Alu on={on('diffuser')}/>)}
   {head(s*A.clampScrewX,y,zcl-A.clamp[2]/2-.0002,.0028,.0006,'h',<Zinc on={on('diffuser')}/>)}
  </React.Fragment>))}</Part></group>
  <group ref={light}><Part id="light" {...pick}>{(A.lines||[-A.lineX,A.lineX]).map(x=><mesh key={x} position={[x,0,zp+.0009]}><boxGeometry args={[.008,A.strip,.0018]}/><meshStandardMaterial color="#fffdf2" roughness={.6} emissive={A.glow} emissiveIntensity={1.6*lampLight} userData={{glow:true}}/></mesh>)}</Part></group>
  <group ref={power}><Part id="power" {...pick}>
   {[A.psu,A.rk1,A.rk2].map(([x,y,a,b,c],i)=><mesh key={i} castShadow position={[x,y,zp+c/2]}><boxGeometry args={[a,b,c]}/><meshStandardMaterial color={on('power')?'#a9c1b7':'#ecece8'} roughness={.6}/></mesh>)}
   <mesh position={[A.ctrl[0],A.ctrl[1],zp+A.ctrl[4]/2]}><boxGeometry args={[A.ctrl[2],A.ctrl[3],A.ctrl[4]]}/><meshStandardMaterial color={on('power')?'#778c83':'#2b2c2b'} roughness={.5}/></mesh>
   <mesh position={[A.pclip[0],A.pclip[1]+.005,zp+.0045]}><boxGeometry args={[.01,.022,.009]}/><Black/></mesh>
   <Wire points={wires.cord} color="#ecece8" radius={.0031}/><Wire points={wires.leads} color="#c8322c"/><Wire points={wires.leads2} color="#c8322c"/><Wire points={wires.button} color="#2b2c2b" radius={.0009}/><Wire points={wires.dc} color="#2b2c2b"/>
  </Part></group>
  <group ref={cover}><Part id="cover" {...pick}>
   <mesh geometry={geo.panel} dispose={null} position={[0,0,zc]} castShadow receiveShadow><meshStandardMaterial color={on('cover')?'#a9c1b7':'#c6c8c8'} metalness={1} roughness={.5} side={THREE.DoubleSide}/></mesh>
   {[-1,1].map(s=><mesh key={s} position={[s*A.keyX,(A.keyY0+A.keyRest)/2,zp+A.cap[2]/2]}><boxGeometry args={A.cap}/><meshStandardMaterial color={on('cover')?'#a9c1b7':'#b9bcbb'} metalness={1} roughness={.45}/></mesh>)}
  </Part></group>
  <group ref={fix}><Part id="mount" {...pick}>
   {A.screws.map(([x,y])=><React.Fragment key={'s'+x+y}>
    {head(x,y,zc-.0008,.0028,.0016,'a',<Zinc on={on('mount')}/>)}
    {head(x,y,zc+.004,.0015,.008,'b',<Zinc on={on('mount')}/>)}
   </React.Fragment>)}
   {A.pull.map(([x,y])=>head(x,y,zc-.0011,.0038,.0022,'p'+y,<Zinc on={on('mount')}/>))}
   {A.bumpers.map(([x,y])=>head(x,y,zc-A.bump/2,.006,A.bump,'u'+x+y,<meshStandardMaterial color="#d9dadb" roughness={.9}/>))}
  </Part></group>
  <group ref={wall}><Part id="mount" {...pick}>{[-1,1].map(s=><group key={s} position={[s*A.keyX,A.keyRest,0]}>
   {head(0,0,zp+.0022,.0042,.003,'h',<Zinc on={on('mount')}/>)}
   {head(0,0,zc-.012,.0022,.03,'s',<Zinc on={on('mount')}/>)}
  </group>)}</Part></group>
 </group>;
}
return Model;
}
export const AcpLampModel=make(ACP,false),AcpPanelModel=make(PANEL,true);
