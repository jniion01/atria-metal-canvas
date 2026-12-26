import {cropOf,backdrop} from './panelImage';
import {cutFromField,openRound,GRID_CUT} from './panelCut';
// Silhouette: the object of the photo becomes one clean shape with nothing inside, and that shape is cut out.
// The object is found by a small neural network (photos, busy pictures) or by the colour of a plain background.
const {NX,NY,PX}=GRID_CUT,M=NX*NY,maps=new WeakMap();let worker,serial=0;const waiting=new Map();
export const hasObject=image=>maps.has(image);
export function findObject(image){
 if(maps.has(image))return Promise.resolve();
 if(!worker){worker=new Worker(new URL('./segment.worker.js',import.meta.url),{type:'module'});worker.onmessage=({data})=>{const w=waiting.get(data.id);waiting.delete(data.id);data.error?w?.[1](new Error(data.error)):w?.[0](data.p)};worker.onerror=e=>{waiting.forEach(w=>w[1](e));waiting.clear();worker=null}}
 const n=320,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle=backdrop(image).css;g.fillRect(0,0,n,n);g.imageSmoothingQuality='high';g.drawImage(image,0,0,n,n);
 const d=g.getImageData(0,0,n,n).data,input=new Float32Array(3*n*n);let max=1;for(let k=0;k<n*n*4;k++)if(k%4!==3&&d[k]>max)max=d[k];
 for(let k=0;k<n*n;k++)for(let i=0;i<3;i++)input[i*n*n+k]=(d[k*4+i]/max-[.485,.456,.406][i])/[.229,.224,.225][i];
 return new Promise((ok,no)=>{const id=++serial;waiting.set(id,[ok,no]);worker.postMessage({id,url:new URL('./models/u2netp.onnx',document.baseURI).href,input},[input.buffer])}).then(p=>{
  let lo=1,hi=0;p.forEach(v=>{if(v<lo)lo=v;if(v>hi)hi=v});const o=g.createImageData(n,n);p.forEach((v,k)=>{o.data[k*4]=o.data[k*4+1]=o.data[k*4+2]=(v-lo)/(hi-lo||1)*255;o.data[k*4+3]=255});g.putImageData(o,0,0);maps.set(image,c);
 });
}
function pixels(image,p,source=image,fill=backdrop(image).css){const c=document.createElement('canvas');c.width=NX;c.height=NY;const g=c.getContext('2d',{willReadFrequently:true}),{sx,sy,side}=cropOf(image,p),kx=source.width/(image.naturalWidth||image.width),ky=source.height/(image.naturalHeight||image.height);g.fillStyle=fill;g.fillRect(0,0,NX,NY);g.imageSmoothingQuality='high';
 if(source===image)g.drawImage(image,sx,sy,side,side,0,0,NX,NY);else g.drawImage(source,sx*kx,sy*ky,side*kx,side*ky,0,0,NX,NY);return g.getImageData(0,0,NX,NY).data}
const lin=Float32Array.from({length:256},(_,v)=>{v/=255;return v>.04045?((v+.055)/1.055)**2.4:v/12.92}),cb=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
function lab(d){const L=new Float32Array(M),a=new Float32Array(M),b=new Float32Array(M);for(let k=0;k<M;k++){const r=lin[d[k*4]],g=lin[d[k*4+1]],u=lin[d[k*4+2]],x=cb((.4124*r+.3576*g+.1805*u)/.9505),y=cb(.2126*r+.7152*g+.0722*u),z=cb((.0193*r+.1192*g+.9505*u)/1.089);L[k]=116*y-16;a[k]=500*(x-y);b[k]=200*(y-z)}return [L,a,b]}
function box(src,r){const t=new Float32Array(M),o=new Float32Array(M),n=2*r+1,w=NX,h=NY;
 for(let y=0;y<h;y++){let s=0;const at=x=>src[y*w+Math.min(w-1,Math.max(0,x))];for(let i=-r;i<=r;i++)s+=at(i);for(let x=0;x<w;x++){t[y*w+x]=s/n;s+=at(x+r+1)-at(x-r)}}
 for(let x=0;x<w;x++){let s=0;const at=y=>t[Math.min(h-1,Math.max(0,y))*w+x];for(let i=-r;i<=r;i++)s+=at(i);for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=at(y+r+1)-at(y-r)}}return o}
const grow=(m,r)=>{const b=box(Float32Array.from(m),r),e=.5/((2*r+1)**2);return Uint8Array.from(b,v=>v>e?1:0)},not=m=>m.map(v=>1-v),shrink=(m,r)=>not(grow(not(m),r));
function regions(m){const label=new Int32Array(M).fill(-1),list=[],q=[],w=NX;for(let s=0;s<M;s++){if(!m[s]||label[s]>=0)continue;const n=list.length,cells=[];let edge=false;label[s]=n;q.push(s);while(q.length){const c=q.pop(),x=c%w;cells.push(c);if(!x||x===w-1||c<w||c>=M-w)edge=true;for(const [t,ok] of [[c-1,x>0],[c+1,x<w-1],[c-w,c>=w],[c+w,c<M-w]])if(ok&&m[t]&&label[t]<0){label[t]=n;q.push(t)}}list.push({cells,edge})}return {label,list}}
// By background: the colours that dominate the frame, spread inwards from it; dark ink lines act as walls.
function byColour(image,p){
 const [L,a,b]=lab(pixels(image,p)),dark=new Uint8Array(M),rim=k=>{const x=k%NX,y=k/NX|0;return x<4||y<4||x>=NX-4||y>=NY-4};let l=0,n=0;
 for(let k=0;k<M;k++)if(rim(k)){l+=L[k];n++}l/=n;const wall=Math.min(40,l-28);for(let k=0;k<M;k++)dark[k]=L[k]<wall?1:0;
 const dist=(k,c)=>Math.sqrt(.5*(L[k]-c[0])**2+1.3*(a[k]-c[1])**2+1.3*(b[k]-c[2])**2),seeds=[];for(let k=0;k<M;k++)if(rim(k)&&!dark[k])seeds.push(k);
 let tones=[];if(seeds.length){tones=[[L[seeds[0]],a[seeds[0]],b[seeds[0]]]];while(tones.length<4){let far=0,best=0;for(const k of seeds){const d=Math.min(...tones.map(c=>dist(k,c)));if(d>far){far=d;best=k}}if(far<12)break;tones.push([L[best],a[best],b[best]])}
  let share=[];for(let r=0;r<8;r++){const s=tones.map(()=>[0,0,0,0]);for(const k of seeds){let m=0,d=1e9;tones.forEach((c,i)=>{const e=dist(k,c);if(e<d){d=e;m=i}});s[m][0]+=L[k];s[m][1]+=a[k];s[m][2]+=b[k];s[m][3]++}tones=tones.map((c,i)=>s[i][3]?s[i].slice(0,3).map(v=>v/s[i][3]):c);share=s.map(v=>v[3]/seeds.length)}tones=tones.filter((_,i)=>share[i]>.12)}
 const tol=4+p.reach*.36,near=new Uint8Array(M);for(let k=0;k<M;k++)near[k]=!dark[k]&&tones.some(c=>dist(k,c)<tol)?1:0;
 const r=regions(near),out=new Uint8Array(M).fill(1);r.list.forEach(o=>{if(o.edge)o.cells.forEach(k=>{out[k]=0})});return out;
}
// By object: the network's map, with its soft edge pulled onto the edges of the photo (a guided filter).
function byObject(image,p){
 const d=pixels(image,p),q=pixels(image,p,maps.get(image),'#000'),I=new Float32Array(M),v=new Float32Array(M);for(let k=0;k<M;k++){I[k]=(.2126*d[k*4]+.7152*d[k*4+1]+.0722*d[k*4+2])/255;v[k]=q[k*4]/255}
 const r=4,m=box(I,r),n=box(v,r),x=box(I.map((i,k)=>i*v[k]),r),y=box(I.map(i=>i*i),r),A=new Float32Array(M),B=new Float32Array(M);for(let k=0;k<M;k++){A[k]=(x[k]-m[k]*n[k])/(y[k]-m[k]*m[k]+.002);B[k]=n[k]-A[k]*m[k]}
 const a=box(A,r),b=box(B,r),t=.8-p.reach/100*.76;return Uint8Array.from(I,(i,k)=>a[k]*i+b[k]>t?1:0);
}
function mask(image,p){
 let m=p.find==='object'?byObject(image,p):byColour(image,p);m=grow(shrink(m,1),1);
 const fillGaps=()=>regions(not(m)).list.forEach(o=>{if(!o.edge&&(!p.gaps||o.cells.length*PX*PX<900))o.cells.forEach(k=>{m[k]=1})});
 // Nothing flimsy: slits under 10 mm close (they would leave weak tongues of sheet), and whatever is thinner than the
 // chosen width goes. The corners a round tool would eat are given back.
 {const shut=not(openRound(not(m),10,1)),slit=shut.map((v,k)=>v&&!m[k]?1:0);regions(slit).list.forEach(o=>{if(o.cells.length*PX*PX>120)o.cells.forEach(k=>{m[k]=1})});
  const wide=openRound(not(m),p.thin+3,1);regions(not(m)).list.forEach(o=>{if(!o.edge&&!o.cells.some(k=>wide[k]))o.cells.forEach(k=>{m[k]=1})}); // a wide gap may be closed only by a strand that is about to go
  if(p.thin>3){const body=grow(openRound(m,p.thin),1);m=m.map((v,k)=>v&&body[k]?1:0)}}
 const parts=regions(m).list,big=Math.max(0,...parts.map(o=>o.cells.length));parts.forEach(o=>{if(o.cells.length<big*(p.clean?.05:.004))o.cells.forEach(k=>{m[k]=0})});
 if(p.strokes.length){ // hand corrections are kept in photo pixels, so they follow the picture when it moves
  const c=document.createElement('canvas');c.width=NX;c.height=NY;const g=c.getContext('2d',{willReadFrequently:true}),o=g.createImageData(NX,NY),{sx,sy,side}=cropOf(image,p),k=NX/side,l=NY/side;m.forEach((v,i)=>{o.data[i*4]=v*255;o.data[i*4+3]=255});g.putImageData(o,0,0);g.lineCap=g.lineJoin='round';
  p.strokes.forEach(s=>{g.strokeStyle=s.on?'#f00':'#000';g.lineWidth=s.r*2*k;g.beginPath();s.pts.forEach(([x,y],i)=>g[i?'lineTo':'moveTo']((x-sx)*k,(y-sy)*l));if(s.pts.length===1)g.lineTo((s.pts[0][0]-sx)*k+.01,(s.pts[0][1]-sy)*l);g.stroke()});
  const e=g.getImageData(0,0,NX,NY).data;m=m.map((_,i)=>e[i*4]>127?1:0);
 }
 // One spot, nothing inside: closed gaps are filled unless they are asked for.
 fillGaps();return m;
}
const kept=new Map(),ids=new WeakMap();let last=0;
const maskOf=(image,p)=>{if(!ids.has(image))ids.set(image,++last);const key=ids.get(image)+JSON.stringify(['find','reach','zoom','x','y','clean','gaps','thin','strokes'].map(k=>p[k]));if(!kept.has(key)){if(kept.size>5)kept.delete(kept.keys().next().value);kept.set(key,mask(image,p))}return kept.get(key)};
export function figureFromImage(image,p,quick=false){
 if(p.find==='object'&&!maps.has(image))return null;const m=maskOf(image,p),share=m.reduce((s,v)=>s+v,0)/M;
 return {...cutFromField(Float32Array.from(m,v=>p.hole==='ground'?1-v:v),{...p,bridges:true},quick),lost:share>.93?'all':share<.01?'none':null};
}
// A picture in a plain passe-partout (a scan of a card, a framed print): what looks like the object is just the
// rectangle of the picture itself. Returns the inside of the frame as a new picture, or null.
export function insideFrame(image){
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,view={find:'color',reach:50,clean:true,gaps:false,thin:0,strokes:[],zoom:Math.min(iw,ih)/Math.max(iw,ih)*92,x:0,y:0},m=maskOf(image,view),{sx,sy,side}=cropOf(image,view);let a=NX,b=NY,c=-1,d=-1,n=0;
 m.forEach((v,k)=>{if(!v)return;n++;const x=k%NX,y=k/NX|0;if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y});if(c<0||n<(c-a+1)*(d-b+1)*.95||n<M*.12)return null;
 const u=side/NX,v=side/NY,w=(c-a+1)*u,h=(d-b+1)*v,q=.025*Math.min(w,h),o=document.createElement('canvas');o.width=Math.round(w-2*q);o.height=Math.round(h-2*q);if(o.width<60||o.height<60)return null;
 o.getContext('2d').drawImage(image,sx+a*u+q,sy+b*v+q,w-2*q,h-2*q,0,0,o.width,o.height);return o;
}
// Places the found object large and centred, the way a finished panel should look.
export function fitFigure(image,p){
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,view={...p,strokes:[],zoom:Math.min(iw,ih)/Math.max(iw,ih)*92,x:0,y:0},m=maskOf(image,view),{sx,sy,side}=cropOf(image,view);let a=NX,b=NY,c=-1,d=-1;
 m.forEach((v,k)=>{if(!v)return;const x=k%NX,y=k/NX|0;if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y});if(c<0)return {...view,zoom:Math.round(view.zoom)};
 const u=side/NX,v=side/NY,s=Math.max((c-a+1)*u,(d-b+1)*v)/.88,cx=sx+(a+c+1)/2*u,cy=sy+(b+d+1)/2*v,lim=n=>Math.max(-100,Math.min(100,Math.round(n)));
 return {...p,zoom:Math.max(30,Math.min(400,Math.round(Math.min(iw,ih)/s*100))),x:lim((cx-iw/2)/(iw/2)*100),y:lim((cy-ih/2)/(ih/2)*100)};
}
