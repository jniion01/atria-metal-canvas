import {Box3,Vector3,FrontSide} from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {USDZExporter} from 'three/addons/exporters/USDZExporter.js';
// Snapshot the real assembled R3F model: no substitute mesh, no flattened picture.
export async function createARAsset(source,{quickLook=false}={}){
 const root=source.clone(true),ownedGeometries=new Set(),ownedMaterials=new Set();
 root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.set(1,1,1);
 // Screen-only effects (additive bloom) have no glTF/USDZ equivalent.
 const skipped=[];root.traverse(o=>{if(o.userData.arSkip)skipped.push(o)});skipped.forEach(o=>o.removeFromParent());
 root.traverse(o=>{
  if(!o.isMesh)return;
  o.geometry=o.geometry.clone();ownedGeometries.add(o.geometry);
  const copy=m=>{const n=m.clone();if(!m.userData.glow){n.emissive?.set(0);n.emissiveIntensity=0}n.side=FrontSide;ownedMaterials.add(n);return n};
  o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
  o.userData={};
 });
 root.updateMatrixWorld(true);
 const bounds=new Box3().setFromObject(root),size=bounds.getSize(new Vector3());
 // Model viewer uses the -Z bounding plane for wall placement. Keep Y upright.
 const center=bounds.getCenter(new Vector3());root.position.set(-center.x,-center.y,-bounds.min.z);
 root.updateMatrixWorld(true);root.name='ATRIA';root.userData={units:'metres',sizeMetres:size.toArray()};
 try{
  // Export before the tap. Quick Look must open synchronously from a real link,
  // without waiting for another WebGL viewer or asynchronous USDZ conversion.
  const binary=quickLook
   ?await new USDZExporter().parseAsync(root,{includeAnchoringProperties:false,maxTextureSize:1536})
   :await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:true,maxTextureSize:1536});
  const type=quickLook?'model/vnd.usdz+zip':'model/gltf-binary';
  return {url:URL.createObjectURL(new Blob([binary],{type})),type,size:size.toArray(),bytes:binary.byteLength};
 }finally{ownedGeometries.forEach(g=>g.dispose());ownedMaterials.forEach(m=>m.dispose())}
}

// ---- iPhone only: one USDZ that carries every finish and glow level of the composite night light.
// AR Quick Look gives a page no controls, but a USDZ may carry tap behaviours (Apple's
// Preliminary_Behavior schema). Two small tags sit on the wall under the lamp; a tap on a tag hides
// the current variant with its tag and shows the next one. Each state has its own tag, so the
// behaviours need no memory. Experimental: it can only be verified on a real iPhone.
import {MeshPhysicalMaterial,MeshStandardMaterial,Mesh,BoxGeometry,CanvasTexture,SRGBColorSpace} from 'three';
import {unzipSync,zipSync,strFromU8,strToU8} from 'three/addons/libs/fflate.module.js';
import {skinParams,finishes} from './acpFinish';
export const glowLevels=[[0,'Выкл'],[.2,'Ночной'],[.6,'Средний'],[1,'Полный']];
function tagTexture(caption,value){
 const c=document.createElement('canvas');c.width=512;c.height=160;const x=c.getContext('2d');
 x.fillStyle='#f6f6f2';x.fillRect(0,0,512,160);x.strokeStyle='#20211f';x.lineWidth=6;x.strokeRect(3,3,506,154);
 x.fillStyle='#6d6f69';x.font='500 34px Helvetica,Arial,sans-serif';x.textAlign='center';x.fillText(caption,256,58);
 x.fillStyle='#20211f';x.font='600 54px Helvetica,Arial,sans-serif';x.fillText(value+'  ›',256,122);
 const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;return t;
}
const path=name=>'</Root/Scenes/Scene/'+name+'>';
const visibility=(name,type,objects)=>`
			def Preliminary_Action "${name}"
			{
				rel affectedObjects = [ ${objects.map(path).join(', ')} ]
				double duration = 0
				token info:id = "Visibility"
				token motionType = "none"
				double moveDistance = 0
				token style = "basic"
				token type = "${type}"
			}`;
function behaviour(name,trigger,hide,show){
 return `
		def Preliminary_Behavior "${name}"
		{
			rel triggers = [ <Trigger> ]
			rel actions = [ <Run> ]
			uniform bool exclusive = 0

			def Preliminary_Trigger "Trigger"
			{
				${trigger}
			}

			def Preliminary_Action "Run"
			{
				rel actions = [ <Hide>${show.length?', <Show>':''} ]
				token info:id = "Group"
				bool loops = 0
				int performCount = 1
				token type = "concurrent"
			}
${visibility('Hide','hide',hide)}${show.length?visibility('Show','show',show):''}
		}`;
}
export async function createSwitchableAsset(source,{finish='brushed',light=1}={}){
 const root=source.clone(true),owned=new Set();
 root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.set(1,1,1);
 const skipped=[];root.traverse(o=>{if(o.userData.arSkip)skipped.push(o)});skipped.forEach(o=>o.removeFromParent());
 const copies=new Map(),copy=m=>{if(copies.has(m))return copies.get(m);const n=m.clone();if(!m.userData.glow){n.emissive?.set(0);n.emissiveIntensity=0}n.side=FrontSide;owned.add(n);copies.set(m,n);return n};
 root.traverse(o=>{if(o.isMesh){o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);o.userData={}}});
 const shell=root.getObjectByName('Shell'),acrylic=root.getObjectByName('Acrylic');
 if(!shell||!acrylic)throw new Error('Not the composite lamp');
 root.updateMatrixWorld(true);
 const body=new Box3().setFromObject(root),wallZ=body.min.z,y=body.min.y-.055;
 const tag=(name,x,caption,value)=>{const m=new MeshStandardMaterial({map:tagTexture(caption,value),roughness:.7});owned.add(m);owned.add(m.map);const mesh=new Mesh(new BoxGeometry(.112,.035,.003),m);owned.add(mesh.geometry);mesh.name=name;mesh.position.set(x,y,wallZ+.0015);root.add(mesh)};
 const F=finishes.map(([id,label])=>{
  const g=shell.clone(true),mat=new MeshPhysicalMaterial({...skinParams(id),side:FrontSide});owned.add(mat);
  g.name='Finish_'+id;g.traverse(o=>{if(o.isMesh&&o.material.userData.skin)o.material=mat});root.add(g);
  tag('TagFinish_'+id,-.062,'ПОКРЫТИЕ',label.toUpperCase());return id;
 });
 shell.removeFromParent();
 const G=glowLevels.map(([level,label],i)=>{
  const g=acrylic.clone(true);g.name='Glow_'+i;
  g.traverse(o=>{if(o.isMesh){const n=o.material.clone();n.emissiveIntensity=(o.material.userData.dim||1.9)*level;owned.add(n);o.material=n}});root.add(g);
  tag('TagGlow_'+i,.062,'СВЕТ',label.toUpperCase());return i;
 });
 acrylic.removeFromParent();
 root.updateMatrixWorld(true);
 const bounds=new Box3().setFromObject(root),size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
 root.position.set(-center.x,-center.y,-bounds.min.z);root.updateMatrixWorld(true);root.name='ATRIA';
 try{
  const files=unzipSync(await new USDZExporter().parseAsync(root,{includeAnchoringProperties:false,maxTextureSize:1024}));
  const modelName=Object.keys(files).find(n=>n.endsWith('.usda')&&!n.includes('/')),usda=strFromU8(files[modelName]);
  const f0=Math.max(0,F.indexOf(finish)),g0=Math.max(0,glowLevels.findIndex(([v])=>v===light));
  const hidden=[...F.filter((_,i)=>i!==f0).flatMap(id=>['Finish_'+id,'TagFinish_'+id]),...G.filter(i=>i!==g0).flatMap(i=>['Glow_'+i,'TagGlow_'+i])];
  const tap=name=>`rel affectedObjects = [ ${path(name)} ]\n\t\t\t\ttoken info:id = "TapGesture"`;
  const rules=[behaviour('Start','token info:id = "SceneTransition"\n\t\t\t\ttoken type = "enter"',hidden,[]),
   ...F.map((id,i)=>{const next=F[(i+1)%F.length];return behaviour('Finish_'+id+'_tap',tap('TagFinish_'+id),['Finish_'+id,'TagFinish_'+id],['Finish_'+next,'TagFinish_'+next])}),
   ...G.map(i=>{const next=(i+1)%G.length;return behaviour('Glow_'+i+'_tap',tap('TagGlow_'+i),['Glow_'+i,'TagGlow_'+i],['Glow_'+next,'TagGlow_'+next])})];
  // The behaviours go inside the Root prim, just before its closing brace.
  const end=usda.lastIndexOf('}',usda.indexOf('def "Materials"'));
  if(end<0)throw new Error('Unexpected USDA layout');
  files[modelName]=strToU8(usda.slice(0,end)+`\n\tdef Scope "Behaviors"\n\t{${rules.join('\n')}\n\t}\n`+usda.slice(end));
  // Same 64-byte alignment as the exporter: USDZ readers map the files directly.
  let offset=0;const packed={};
  for(const name in files){
   const file=files[name];offset+=34+name.length;const mod=offset&63;
   packed[name]=mod!==4?[file,{extra:{12345:new Uint8Array(64-mod)}}]:file;offset=file.length;
  }
  const binary=zipSync(packed,{level:0}),type='model/vnd.usdz+zip';
  return {url:URL.createObjectURL(new Blob([binary],{type})),type,size:size.toArray(),bytes:binary.byteLength,usda:strFromU8(files[modelName])};
 }finally{owned.forEach(x=>x.dispose?.())}
}
