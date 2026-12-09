import React,{useMemo,useRef,useEffect} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {dimensions} from './dimensions';
import {lampFront,faceGeometry,glowTexture} from './Lamp';
import {lampStages} from './lampStages';
import {Part,Wire,Steel,Alu,Zinc} from './LampReal';
// ATRIA L1-700 / L1-800: the L1 star scaled down (0.7 or 0.8) in a shell with depth = 6 % of height. A 12 mm return
// runs round the whole back edge and carries 14 press-in M3 nuts for the cover; the
// opal sheet hangs on eight welded studs on the back of the face. The mains cord leaves
// through a round Ø10 hole with a grommet in the bottom wall, so no sharp edge touches it. Metres throughout.
import {L1S} from './lampSmall';
function coverGeometry(L7,w,h,t){
 const s=new THREE.Shape();s.moveTo(-w/2,-h/2);s.lineTo(w/2,-h/2);s.lineTo(w/2,h/2);s.lineTo(-w/2,h/2);s.closePath();
 const round=(cx,cy,r)=>{const p=new THREE.Path();p.absarc(cx,cy,r,0,Math.PI*2,true);s.holes.push(p)};
 for(const sx of [-1,1]){ // straight keyhole: Ø10 entry below, 5 mm slot 10 mm up — the screw rests at the top
  const kx=sx*L7.keyX,a=Math.asin(.5),p=new THREE.Path();
  p.absarc(kx,L7.keyRest,.0025,0,Math.PI,false);p.lineTo(kx-.0025,L7.keyY0+.005*Math.cos(a));p.absarc(kx,L7.keyY0,.005,Math.PI/2+a,Math.PI/2-a+Math.PI*2,false);p.closePath();s.holes.push(p);
 }
 L7.nuts.forEach(([x,y])=>round(x,y,.00225));[-1,1].forEach(sx=>[-1,1].forEach(q=>round(sx*L7.lineX,q*L7.screwY,.0016)));
 return new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:16});
}
// Bottom wall as a plate with the round cord hole; s runs from the inner face plane backwards.
function bottomGeometry(L7,w,inner,t){
 const s=new THREE.Shape();s.moveTo(-w/2+t,0);s.lineTo(w/2-t,0);s.lineTo(w/2-t,-inner);s.lineTo(-w/2+t,-inner);s.closePath();
 const p=new THREE.Path();p.absarc(L7.cordX,-(L7.cordZ-t),L7.cordHole/2,0,Math.PI*2,true);s.holes.push(p);
 const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:24});g.rotateX(Math.PI/2);return g;
}
export function RealLamp7Model({variant='700',mode,explode,selected,onSelect,motion,onModelReady,lampLight=1,onLampButton}){
 const L7=L1S[variant];
 const root=useRef(),shell=useRef(),acrylic=useRef(),light=useRef(),power=useRef(),cover=useRef(),fix=useRef(),wall=useRef(),halo=useRef();
 const {invalidate,gl}=useThree();
 const {w,h,depth}=L7,f=lampFront,t=L7.t,zc=f-depth,rib=L7.rib; // zc — back plane of the shell
 const face=useMemo(()=>faceGeometry(w,h,t),[w,h,t]),glow=useMemo(()=>glowTexture(w,h),[w,h]),plate=useMemo(()=>coverGeometry(L7,w-.001,h-.001,L7.cover),[L7,w,h]),bottom=useMemo(()=>bottomGeometry(L7,w,depth-t,t),[L7,w,depth,t]);
 const wires=useMemo(()=>{const c=L7.cordX,zx=f-L7.cordZ,X=-L7.zoneX-.0015,yt=L7.profY+.014,yb=-L7.zoneY-.003,[ex,ey,,eh]=L7.ctrl;return {
  cord:[[c,L7.rk1[1]-L7.rk1[3]/2,zc+.004],[c,L7.pclip[1],zc+.0035],[c,-h/2+.012,zx],[c,-h/2-.004,zx],[c,-h/2-.02,zc-.003],[c,-h/2-.3,zc-.0035]],
  leads:[[ex,ey+eh/2,zc+.003],[X,ey+eh/2+.015,zc+.002],[X,yt,zc+.002],[L7.lineX,yt,zc+.002],[L7.lineX,L7.profY,zc+.003]],
  leads2:[[-L7.lineX,yt,zc+.002],[-L7.lineX,L7.profY,zc+.003]],
  button:[[ex,ey-eh/2,zc+.003],[X,ey-eh/2-.01,zc+.002],[X,yb,zc+.002],[0,yb,zc+.004],[0,-h/2+.02,zc+.012],[0,-h/2+.012,f-L7.buttonZ]],
  dc:[[L7.psu[0],L7.psu[1]+L7.psu[3]/2,zc+.01],[L7.rk2[0],L7.rk2[1]-L7.rk2[3]/2,zc+.008]]}},[L7,zc,f,h]);
 useEffect(()=>()=>{face.dispose();glow.dispose();plate.dispose();bottom.dispose()},[face,glow,plate,bottom]);
 useEffect(()=>{onModelReady?.(()=>root.current?.userData.arReady?root.current:null);return()=>onModelReady?.(null)},[onModelReady]);
 useEffect(()=>{gl.shadowMap.needsUpdate=true;invalidate()},[gl,invalidate,lampLight]);
 useFrame((_,delta)=>{
  const k=mode==='assembly'?1-Math.exp(-Math.min(delta,.05)*8):1,s=lampStages(mode==='assembly'?explode:0);let changed=false;
  const ease=(object,target)=>{const old=object.position.z;object.position.z=Math.abs(old-target)<.00001?target:THREE.MathUtils.lerp(old,target,k);changed ||= object.position.z!==old};
  root.current.position.y=mode==='scale'?-.75+h/2:0;
  // The sheet hangs on the shell: it travels with it first, then drops back off the studs.
  ease(shell.current,s.shell*.22+s.acrylic*.08);ease(acrylic.current,s.shell*.22-s.acrylic*.02);ease(light.current,s.parts*.06);ease(power.current,s.parts*.035);ease(fix.current,-s.parts*.05);ease(wall.current,-s.parts*.1);
  halo.current.material.opacity=lampLight*Math.max(0,1-(shell.current.position.z-acrylic.current.position.z)/.02);
  root.current.userData.arReady=mode==='object'&&explode===0&&!changed;
  if(changed){motion.changedAt=performance.now();gl.shadowMap.needsUpdate=true;invalidate()}
 });
 const pick={onSelect},inner=depth-t,zm=f-t-inner/2,on=id=>selected===id,[pw,ph]=L7.profile,cx=L7.cordX;
 const press=e=>{if(e.delta>5)return;e.stopPropagation();onLampButton?.()};
 const box=(x,y,z,size,key,mat)=><mesh key={key} castShadow receiveShadow position={[x,y,z]}><boxGeometry args={size}/>{mat}</mesh>;
 const pins=(points,r,len,z,color,key)=>points.map(([x,y])=><mesh key={key+x+y} position={[x,y,z]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[r,r,len,12]}/><meshStandardMaterial color={color} metalness={.9} roughness={.35}/></mesh>);
 return <group ref={root}>
  <group ref={shell}><Part id="metal" {...pick}>
   <mesh geometry={face} dispose={null} position={[0,0,f]} castShadow receiveShadow><Steel on={on('metal')}/></mesh>
   {[-1,1].map(s=><React.Fragment key={s}>
    {box(s*(w/2-t/2),0,zm,[t,h,inner],'w'+s,<Steel on={on('metal')}/>)}
    {box(s*(w/2-t-(rib-t)/2),0,zc+t/2,[rib-t,h-2*t,t],'r'+s,<Steel on={on('metal')}/>)}
   </React.Fragment>)}
   {box(0,h/2-t/2,zm,[w-2*t,t,inner],'top',<Steel on={on('metal')}/>)}
   {box(0,h/2-t-(rib-t)/2,zc+t/2,[w-2*rib,rib-t,t],'rt',<Steel on={on('metal')}/>)}
   {/* bottom wall with the round cord hole, and a continuous bottom return */}
   <mesh geometry={bottom} dispose={null} position={[0,-h/2+t,f-t]} castShadow receiveShadow><Steel on={on('metal')}/></mesh>
   {box(0,-h/2+t+(rib-t)/2,zc+t/2,[w-2*rib,rib-t,t],'rb',<Steel on={on('metal')}/>)}
   <mesh position={[cx,-h/2+t/2,f-L7.cordZ]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[L7.cordHole/2,.0012,10,28]}/><meshStandardMaterial color="#1c1d1c" roughness={.8}/></mesh>
   {pins(L7.nuts,.0028,.0014,zc+t+.0007,'#aeb2b0','n')}
   {pins(L7.studs,.0015,.008,f-t-.004,'#9fa3a1','s')}
  </Part>
   <group onClick={press} onPointerOver={e=>{e.stopPropagation();document.body.style.cursor='pointer'}} onPointerOut={()=>{document.body.style.cursor=''}}>
    <mesh position={[L7.buttonX,-h/2-.002,f-L7.buttonZ]}><cylinderGeometry args={[.009,.009,.004,28]}/><meshStandardMaterial color="#8f9391" metalness={1} roughness={.3} emissive={L7.glow} emissiveIntensity={lampLight>0?.25:0}/></mesh>
    <mesh position={[L7.buttonX,-h/2+.011,f-L7.buttonZ]}><cylinderGeometry args={[.0078,.0078,.02,20]}/><meshStandardMaterial color="#6c706e" metalness={.9} roughness={.4}/></mesh>
   </group>
   <mesh ref={halo} position={[0,0,f+.0006]} userData={{arSkip:true}} renderOrder={3}><planeGeometry args={[w,h]}/><meshBasicMaterial map={glow} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false}/></mesh>
  </group>
  <group ref={acrylic}><Part id="diffuser" {...pick}>
   <mesh position={[0,0,f-t-L7.acrylic[2]/2-.0002]}><boxGeometry args={L7.acrylic}/><meshStandardMaterial color={on('diffuser')?'#dff0ea':'#f1f4f8'} roughness={.92} emissive={L7.glow} emissiveIntensity={1.9*lampLight} userData={{glow:true}}/></mesh>
   {pins(L7.studs,.0035,.001,f-t-L7.acrylic[2]-.0005,'#ece9df','w')}
   {L7.studs.map(([x,y])=><mesh key={'nt'+x+y} position={[x,y,f-t-L7.acrylic[2]-.0022]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.0029,.0029,.0024,6]}/><Zinc on={on('diffuser')}/></mesh>)}
  </Part></group>
  <group ref={light}><Part id="light" {...pick}>{[-1,1].map(s=><group key={s} position={[s*L7.lineX,0,zc]}>
   <mesh position={[0,0,.00075]}><boxGeometry args={[pw,L7.profY*2,.0015]}/><Alu on={on('light')}/></mesh>
   {[-1,1].map(d=><mesh key={d} position={[d*(pw/2-.0006),0,ph/2]}><boxGeometry args={[.0012,L7.profY*2,ph]}/><Alu on={on('light')}/></mesh>)}
   {[-1,1].map(q=><mesh key={'n'+q} position={[0,q*L7.screwY,.0028]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.003,.003,.0026,6]}/><meshStandardMaterial color="#b9bcbb" metalness={1} roughness={.3}/></mesh>)}
   <mesh position={[0,0,.0024]}><boxGeometry args={[.008,L7.strip,.0018]}/><meshStandardMaterial color="#fffdf2" roughness={.6} emissive={L7.glow} emissiveIntensity={1.6*lampLight} userData={{glow:true}}/></mesh>
  </group>)}</Part></group>
  <group ref={power}><Part id="power" {...pick}>
   {[L7.psu,L7.rk1,L7.rk2].map(([x,y,a,b,c],i)=><mesh key={i} castShadow position={[x,y,zc+c/2]}><boxGeometry args={[a,b,c]}/><meshStandardMaterial color={on('power')?'#a9c1b7':'#ecece8'} roughness={.6}/></mesh>)}
   <mesh position={[L7.ctrl[0],L7.ctrl[1],zc+L7.ctrl[4]/2]}><boxGeometry args={[L7.ctrl[2],L7.ctrl[3],L7.ctrl[4]]}/><meshStandardMaterial color={on('power')?'#778c83':'#2b2c2b'} roughness={.5}/></mesh>
   <mesh position={[cx+.005,L7.pclip[1],zc+.0045]}><boxGeometry args={[.022,.01,.009]}/><meshStandardMaterial color="#1c1d1c" roughness={.6}/></mesh>
   <Wire points={wires.cord} color="#ecece8" radius={.0031}/><Wire points={wires.leads} color="#c8322c"/><Wire points={wires.leads2} color="#c8322c"/><Wire points={wires.button} color="#2b2c2b" radius={.0009}/><Wire points={wires.dc} color="#2b2c2b"/>
  </Part></group>
  <group ref={cover}><Part id="cover" {...pick}>
   <mesh geometry={plate} dispose={null} position={[0,0,zc-L7.cover]} castShadow receiveShadow><meshStandardMaterial color={on('cover')?'#a9c1b7':'#c4c6c5'} metalness={1} roughness={.45} side={THREE.DoubleSide}/></mesh>
   {[-1,1].map(s=><mesh key={s} position={[s*L7.keyX,(L7.keyY0+L7.keyRest)/2,zc+L7.cap[2]/2]}><boxGeometry args={L7.cap}/><meshStandardMaterial color={on('cover')?'#a9c1b7':'#b9bcbb'} metalness={1} roughness={.45}/></mesh>)}
  </Part></group>
  <group ref={fix}><Part id="mount" {...pick}>
   {L7.nuts.map(([x,y])=><group key={'c'+x+y} position={[x,y,zc-L7.cover]} rotation={[Math.PI/2,0,0]}>
    <mesh position={[0,-.0004,0]}><cylinderGeometry args={[.0045,.0045,.0008,18]}/><Zinc on={on('mount')}/></mesh>
    <mesh position={[0,-.0016,0]}><cylinderGeometry args={[.0028,.0028,.0016,14]}/><Zinc on={on('mount')}/></mesh>
   </group>)}
   {[-1,1].flatMap(s=>[-1,1].map(q=><mesh key={`p${s}${q}`} position={[s*L7.lineX,q*L7.screwY,zc-L7.cover-.0008]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.0028,.0028,.0016,14]}/><Zinc on={on('mount')}/></mesh>))}
   {L7.bumpers.map(([x,y])=><mesh key={'u'+x+y} position={[x,y,zc-L7.cover-L7.bump/2]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.006,.006,L7.bump,16]}/><meshStandardMaterial color="#d9dadb" roughness={.9}/></mesh>)}
  </Part></group>
  <group ref={wall}><Part id="mount" {...pick}>{[-1,1].map(s=><group key={s} position={[s*L7.keyX,L7.keyRest,0]}>
   <mesh position={[0,0,zc+.0016]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.0042,.0042,.003,16]}/><Zinc on={on('mount')}/></mesh>
   <mesh position={[0,0,zc-.012]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.0022,.0022,.03,12]}/><Zinc on={on('mount')}/></mesh>
  </group>)}</Part></group>
 </group>;
}
