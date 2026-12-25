import * as THREE from 'three';
// Three factory finishes of the composite's decorative skin, shared by the scene and the AR export.
// The roughness maps are drawn once: long strokes along the lamp for the brushed sheet, short random
// scuffs for the worn one; the mirror sheet has none.
export const finishes=[['mirror','Зеркало'],['worn','Потёртый'],['brushed','Риски']];
const maps={};
function finishMap(kind){
 if(maps[kind])return maps[kind];
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');let seed=kind==='brushed'?7:19;
 const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 x.fillStyle=kind==='brushed'?'#9a9a9a':'#707070';x.fillRect(0,0,512,512);
 if(kind==='brushed')for(let i=0;i<2600;i++){const px=rnd()*512,py=rnd()*512,l=120+rnd()*380,v=Math.round(70+rnd()*185);x.strokeStyle=`rgba(${v},${v},${v},${.25+rnd()*.5})`;x.lineWidth=.4+rnd()*.9;x.beginPath();x.moveTo(px,py);x.lineTo(px+(rnd()-.5)*1.5,py+l);x.stroke()}
 else{for(let i=0;i<1400;i++){const px=rnd()*512,py=rnd()*512,a=rnd()*Math.PI,l=6+rnd()*46,v=Math.round(120+rnd()*135);x.strokeStyle=`rgba(${v},${v},${v},${.15+rnd()*.35})`;x.lineWidth=.3+rnd()*.6;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke()}
  for(let i=0;i<60;i++){const g=x.createRadialGradient(0,0,0,0,0,30+rnd()*60);g.addColorStop(0,'rgba(200,200,200,.07)');g.addColorStop(1,'rgba(200,200,200,0)');x.save();x.translate(rnd()*512,rnd()*512);x.fillStyle=g;x.fillRect(-90,-90,180,180);x.restore()}}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.anisotropy=8;return maps[kind]=t;
}
export function skinParams(finish){
 return finish==='mirror'?{color:'#e9ebec',metalness:1,roughness:.035,envMapIntensity:1.35}
  :finish==='worn'?{color:'#dcdedf',metalness:1,roughness:.3,roughnessMap:finishMap('worn'),envMapIntensity:1.15}
  :{color:'#d2d4d5',metalness:1,roughness:.62,roughnessMap:finishMap('brushed'),anisotropy:.75,anisotropyRotation:Math.PI/2};
}
