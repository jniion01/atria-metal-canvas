import {cropOf,backdrop} from './panelImage';
import {drawContour,flatten} from './contour';
// A picture as one smooth cut-out: the chosen tone of the photo becomes a real opening in the face.
// Everything works on a signed field (positive = opening) sampled every 1.5 mm; the outline is taken at its
// zero level with sub-pixel interpolation, so the cutter gets smooth curves, not pixel steps.
export const FIELD=[676,672];
const PX=1.5,P=6,NX=Math.round(FIELD[0]/PX),NY=Math.round(FIELD[1]/PX),W=NX+2*P,H=NY+2*P,N=W*H,S=.1;
// ATRIA's own working rules for a 3 mm composite sheet, preliminary until the first cut samples (mm, cm²).
export const CUT_RULES={thin:6,slot:3,neck:15,held:60,longBridge:60,openWarn:.45,openFail:.65,smallSheet:16,smallHole:4};
export const GRID_CUT={NX,NY,PX};
const cm2=n=>n*PX*PX/100,toMm=k=>[(k%W-P+.5)*PX,((k/W|0)-P+.5)*PX];
function blur(a,w,h,sigma){
 const r=Math.max(1,Math.round(Math.sqrt(4*sigma*sigma+1)/2-.5)),b=new Float32Array(a.length);
 const pass=(src,dst,n,m,step,line)=>{for(let j=0;j<m;j++){let s=0;const at=i=>src[j*line+Math.min(n-1,Math.max(0,i))*step];for(let i=-r;i<=r;i++)s+=at(i);for(let i=0;i<n;i++){dst[j*line+i*step]=s/(2*r+1);s+=at(i+r+1)-at(i-r)}}};
 for(let k=0;k<3;k++){pass(a,b,w,h,1,w);pass(b,a,h,w,w,1)}return a;
}
// Exact Euclidean distance (in cells) to the nearest cell where `inside` holds, with the index of that cell.
function distance(inside){
 const INF=1e12,d=new Float64Array(N),near=new Int32Array(N).fill(-1),L=Math.max(W,H),v=new Int32Array(L),z=new Float64Array(L+1),fx=new Float64Array(L),id=new Int32Array(L);
 for(let k=0;k<N;k++)if(inside(k)){d[k]=0;near[k]=k}else d[k]=INF;
 const line=(o,step,n)=>{for(let i=0;i<n;i++){fx[i]=d[o+i*step];id[i]=near[o+i*step]}let q=-1;
  for(let i=0;i<n;i++){if(fx[i]>=INF)continue;let s=-Infinity;while(q>=0){const u=v[q];s=(fx[i]+i*i-fx[u]-u*u)/(2*i-2*u);if(s>z[q])break;q--}if(q<0)s=-Infinity;q++;v[q]=i;z[q]=s;z[q+1]=Infinity}
  if(q<0)return;let c=0;for(let i=0;i<n;i++){while(z[c+1]<i)c++;const u=v[c];d[o+i*step]=(i-u)*(i-u)+fx[u];near[o+i*step]=id[u]}};
 for(let x=0;x<W;x++)line(x,W,H);for(let y=0;y<H;y++)line(y*W,1,W);
 for(let k=0;k<N;k++)d[k]=Math.sqrt(d[k]);return {d,near};
}
function groups(inside,diagonal){
 const label=new Int32Array(N).fill(-1),list=[],stack=[],steps=diagonal?[1,-1,W,-W,W+1,W-1,1-W,-1-W]:[1,-1,W,-W];
 for(let k=0;k<N;k++){if(label[k]>=0||!inside(k))continue;const cells=[],n=list.length;let edge=false;label[k]=n;stack.push(k);
  while(stack.length){const c=stack.pop();cells.push(c);const x=c%W;if(x===0||x===W-1||c<W||c>=N-W)edge=true;for(const s of steps){const m=c+s;if(m<0||m>=N||Math.abs(m%W-x)>1||label[m]>=0||!inside(m))continue;label[m]=n;stack.push(m)}}
  list.push({cells,edge})}
 return {label,list};
}
// Cells of a shape narrower than 2r: what an opening with a disc of radius r takes away (corners ignored).
function narrow(inside,r){const a=distance(k=>!inside(k)).d,b=distance(k=>a[k]>r).d;return groups(k=>inside(k)&&b[k]>r+.35,true).list.filter(g=>g.cells.length>14)}
// Opening of a NX × NY mask with a round tool of the given diameter in mm: what is left is at least that wide.
export function openRound(m,mm,outside=0){const r=mm/2/PX,at=k=>{const x=k%W-P,y=(k/W|0)-P;return x<0||y<0||x>=NX||y>=NY?outside:m[y*NX+x]},a=distance(k=>!at(k)).d,b=distance(k=>a[k]>r).d;return m.map((v,i)=>v&&b[((i/NX|0)+P)*W+i%NX+P]<=r+.3?1:0)}
const T=0,R=1,B=2,L=3,CASES=[[],[[T,L]],[[R,T]],[[R,L]],[[B,R]],[[T,L],[B,R]],[[B,T]],[[B,L]],[[L,B]],[[T,B]],[[R,T],[L,B]],[[R,B]],[[L,R]],[[T,R]],[[L,T]],[]];
function outlines(f){
 const next=new Map(),pt=new Map();
 const edge=(i,j,e)=>{const k=j*W+i,[a,b,key]=e===T?[k,k+1,2*k]:e===B?[k+W,k+W+1,2*(k+W)]:e===L?[k,k+W,2*k+1]:[k+1,k+W+1,2*(k+1)+1];
  if(!pt.has(key)){const u=f[a]/(f[a]-f[b]),x=a%W+(b===a+1?u:0),y=(a/W|0)+(b===a+W?u:0);pt.set(key,[(x-P+.5)*PX,(y-P+.5)*PX])}return key};
 for(let j=0;j<H-1;j++)for(let i=0;i<W-1;i++){const k=j*W+i,c=(f[k]>0)|(f[k+1]>0)<<1|(f[k+W+1]>0)<<2|(f[k+W]>0)<<3;for(const [s,e] of CASES[c])next.set(edge(i,j,s),edge(i,j,e))}
 const out=[];while(next.size){const start=next.keys().next().value;let k=start;const poly=[];while(next.has(k)){poly.push(pt.get(k));const n=next.get(k);next.delete(k);k=n}if(poly.length>5)out.push(poly)}
 return out;
}
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
const contains=(p,[x,y])=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
function simplify(p,tol){
 let far=0,best=0;p.forEach((q,i)=>{const d=Math.hypot(q[0]-p[0][0],q[1]-p[0][1]);if(d>best){best=d;far=i}});
 const keep=new Uint8Array(p.length+1);keep[0]=keep[far]=1;const at=i=>p[i%p.length],stack=[[0,far],[far,p.length]];
 while(stack.length){const [a,b]=stack.pop(),A=at(a),D=at(b),dx=D[0]-A[0],dy=D[1]-A[1],l=Math.hypot(dx,dy)||1e-9;let m=-1,w=tol;for(let i=a+1;i<b;i++){const q=at(i),d=Math.abs((q[0]-A[0])*dy-(q[1]-A[1])*dx)/l;if(d>w){w=d;m=i}}if(m>0){keep[m]=1;stack.push([a,m],[m,b])}}
 return p.filter((_,i)=>keep[i]);
}
export function cutFromImage(image,p,quick=false){
 const c=document.createElement('canvas');c.width=NX;c.height=NY;const g=c.getContext('2d',{willReadFrequently:true}),{sx,sy,side}=cropOf(image,p);
 g.fillStyle=backdrop(image).css;g.fillRect(0,0,NX,NY);g.imageSmoothingQuality='high';g.drawImage(image,sx,sy,side,side,0,0,NX,NY);
 const d=g.getImageData(0,0,NX,NY).data,lum=new Float32Array(NX*NY);for(let k=0;k<NX*NY;k++)lum[k]=(.2126*d[k*4]+.7152*d[k*4+1]+.0722*d[k*4+2])/255;
 const level=p.level/100;return cutFromField(p.hole==='dark'?lum.map(v=>1-v):lum,p,quick,p.hole==='dark'?1-level:level);
}
// `a` — how much each cell wants to be an opening (0…1), `level` — where the line between opening and sheet runs.
export function cutFromField(a,p,quick=false,level=.5){
 blur(a,NX,NY,1.9/PX);let f=new Float32Array(N).fill(-S),taps=p.mode==='figure'?[]:p.taps;
 for(let y=0;y<NY;y++)for(let x=0;x<NX;x++)f[(y+P)*W+x+P]=a[y*NX+x]-level;
 const solid=k=>f[k]<=0,open=k=>f[k]>0,force=(cells,to)=>cells.forEach(k=>{f[k]=to*Math.max(Math.abs(f[k]),1e-3)});
 if(p.clean){groups(open).list.forEach(o=>cm2(o.cells.length)<(p.mode==='figure'?18:CUT_RULES.smallHole)&&force(o.cells,-1));groups(solid,true).list.forEach(o=>!o.edge&&cm2(o.cells.length)<CUT_RULES.smallSheet&&force(o.cells,1))}
 if(taps.length){ // a tapped region changes sides: sheet ↔ opening
  const a=groups(open),b=groups(k=>solid(k)&&k%W>=P&&k%W<W-P&&k>=P*W&&k<N-P*W,true),odd=new Map();
  taps.forEach(([x,y])=>{const k=(Math.min(NY-1,Math.max(0,Math.floor(y/PX)))+P)*W+Math.min(NX-1,Math.max(0,Math.floor(x/PX)))+P,set=a.label[k]>=0?a:b,o=set.list[set.label[k]];if(o)odd.set(o,!odd.get(o))});
  odd.forEach((on,o)=>on&&force(o.cells,f[o.cells[0]]>0?-1:1));
 }
 const bridges=[];
 if(p.fit&&!quick){
  narrow(open,CUT_RULES.slot/2/PX).forEach(o=>force(o.cells,-1));
  const weak=narrow(solid,CUT_RULES.thin/2/PX).flatMap(o=>o.cells);
  if(weak.length){const set=new Set(weak),e=distance(k=>set.has(k)).d,r=CUT_RULES.thin/2/PX+.4;for(let k=0;k<N;k++)if(e[k]<r+3)f[k]=Math.min(f[k],(e[k]-r)*S)}
 }
 if(p.bridges&&!quick)for(let pass=0;pass<40;pass++){
  const {label,list}=groups(solid,true),loose=list.filter(o=>!o.edge);if(!loose.length)break;
  const held=distance(k=>label[k]>=0&&list[label[k]].edge);let isle=null,from=-1,min=Infinity;
  loose.forEach(o=>o.cells.forEach(k=>{if(held.d[k]<min){min=held.d[k];from=k;isle=o}}));
  // Two bridges for a small piece, up to six for a large one, spread round its centre.
  const n=Math.min(6,Math.max(2,Math.round(Math.sqrt(cm2(isle.cells.length))/4))),cx=isle.cells.reduce((s,k)=>s+k%W,0)/isle.cells.length,cy=isle.cells.reduce((s,k)=>s+(k/W|0),0)/isle.cells.length;
  const turn=k=>Math.atan2((k/W|0)-cy,k%W-cx),a0=turn(from),best=Array(n).fill(null);
  isle.cells.forEach(k=>{const q=((turn(k)-a0)/(2*Math.PI)*n+n+.5)%n|0;if(!best[q]||held.d[k]<held.d[best[q]])best[q]=k});
  const r=p.bridge/2/PX;
  best.forEach((k,q)=>{if(k===null||(q&&held.d[k]>Math.max(min*4,80/PX)))return;const m=held.near[k],[ax,ay,bx,by]=[k%W,k/W|0,m%W,m/W|0],l=Math.hypot(bx-ax,by-ay)||1;
   for(let y=Math.max(0,Math.floor(Math.min(ay,by)-r-3));y<=Math.min(H-1,Math.max(ay,by)+r+3);y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx)-r-3));x<=Math.min(W-1,Math.max(ax,bx)+r+3);x++){const u=Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(y-ay)*(by-ay))/l/l)),e=Math.hypot(x-ax-u*(bx-ax),y-ay-u*(by-ay));if(e<r+3)f[y*W+x]=Math.min(f[y*W+x],(e-r)*S)}
   bridges.push([...toMm(k),...toMm(m)])});
 }
 const all=outlines(f),holes=all.filter(o=>area(o)>0),dropped=all.filter(o=>area(o)<0);
 if(quick)return {polys:all.map(o=>flatten(drawContour(o,p.line,tolerance(p.smooth))))}; // thumbnail: loose pieces stay visible
 // What lies inside a loose piece falls out together with it.
 // The outline is redrawn from lines and arcs; everything below checks that drawn outline, not the raw one.
 const nodes=holes.filter(o=>!holes.some(q=>q!==o&&contains(q,o[0]))).map(o=>drawContour(o,p.line,tolerance(p.smooth))),polys=nodes.map(o=>flatten(o));
 {const c=document.createElement('canvas');c.width=NX;c.height=NY;const g=c.getContext('2d',{willReadFrequently:true});g.scale(1/PX,1/PX);g.beginPath();polys.forEach(o=>{o.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));g.closePath()});g.fill();const d=g.getImageData(0,0,NX,NY).data;f=new Float32Array(N).fill(-S);for(let y=0;y<NY;y++)for(let x=0;x<NX;x++)f[(y+P)*W+x+P]=d[(y*NX+x)*4+3]/255-.5}
 const share=polys.reduce((s,o)=>s+area(o),0)/(FIELD[0]*FIELD[1]);
 const thin=narrow(solid,CUT_RULES.thin/2/PX*.8).flatMap(o=>o.cells),slot=narrow(open,CUT_RULES.slot/2/PX).flatMap(o=>o.cells);
 const deep=distance(open).d,neck=CUT_RULES.neck/2/PX,held=groups(k=>deep[k]>neck).list.filter(o=>!o.edge&&cm2(o.cells.length)>CUT_RULES.held&&!dropped.some(q=>contains(q,toMm(o.cells[0]))));
 const long=bridges.filter(b=>Math.hypot(b[2]-b[0],b[3]-b[1])>CUT_RULES.longBridge),issues=[],add=(id,level,count=0)=>issues.push([id,level,count]);
 if(!polys.length)add('empty','fail');
 if(dropped.length)add('drop','fail',dropped.length);
 if(p.mode==='figure'){if(share>.7)add('wide','warn')}else if(share>CUT_RULES.openFail)add('open','fail');else if(share>CUT_RULES.openWarn)add('open','warn');
 if(thin.length)add('thin','warn');if(held.length)add('held','warn',held.length);if(long.length)add('long','warn',long.length);if(slot.length)add('slot','note');
 const parts=nodes.flat(),lines=parts.filter(v=>!v[2]).length;
 return {polys,nodes,dropped,bridges,marks:{thin:thin.map(toMm),slot:slot.map(toMm),held:held.flatMap(o=>o.cells.filter(k=>k%2===0&&(k/W|0)%2===0)).map(toMm)},check:{open:Math.round(share*100),bridges:bridges.length,lines,arcs:parts.length-lines,issues}};
}
// How far the drawn line may leave the found edge, mm.
export const tolerance=v=>.5+(v/100)**1.6*15;
export const statusOf=check=>check.issues.some(i=>i[1]==='fail')?'fail':check.issues.some(i=>i[1]==='warn')?'warn':'ok';
export const issueText={
 empty:['Отверстия нет','При таком пороге вырезать нечего. Сдвиньте порог яркости или выберите другой тон.'],
 drop:['Выпадет при резке','Этот кусок листа со всех сторон окружён отверстием и ничем не держится: после резки он выпадет. Включите мостики или нажмите на него, чтобы он тоже стал отверстием.'],
 open:['Вырезано много','Отверстие занимает большую часть поля, лицо теряет жёсткость. Уменьшите рисунок или выберите другой тон.'],
 wide:['Большой проём','Лицо превращается в рамку, и акрил виден почти целиком. Проверьте на образце, не прогибается ли лист акрила 3 мм.'],
 thin:['Тонкий лист',`Есть полоски листа уже ${CUT_RULES.thin} мм: их легко погнуть или сломать. Добавьте сглаживание.`],
 held:['Крупная часть на узких мостиках',`Большой кусок листа держится на перемычках уже ${CUT_RULES.neck} мм и может пружинить. Сделайте мостики шире.`],
 long:['Длинный мостик',`Мостик длиннее ${CUT_RULES.longBridge} мм будет заметен и мягок. Сделайте его шире или уменьшите просвет.`],
 slot:['Узкий паз',`Местами отверстие уже ${CUT_RULES.slot} мм: фреза скруглит эти места, свет там будет слабее.`],
};
// Storage: a node is nine characters (x, y in 1/256 mm steps and the bulge), so a picture fits into a shared link.
// Older links hold plain points, four characters each; they still open.
const A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',put=v=>{const n=Math.max(0,Math.min(262143,Math.round(v)));return A[n>>12]+A[n>>6&63]+A[n&63]},num=(o,i,k)=>{let v=0;for(let j=0;j<k;j++)v=v*64+A.indexOf(o[i+j]);return v};
export const encodeCut=nodes=>'~'+nodes.map(o=>o.map(([x,y,b])=>put(x*256)+put(y*256)+put((b+1)*131071)).join('')).join('.');
export function decodeNodes(s){
 if(typeof s!=='string'||s.length<13||s.length>60000||!/^~?[\w.-]+$/.test(s))return null;const fine=s[0]==='~',k=fine?9:4,list=(fine?s.slice(1):s).split('.').filter(o=>o.length>=2*k&&o.length%k===0).map(o=>Array.from({length:o.length/k},(_,i)=>{if(!fine)return [num(o,i*4,2)/4,num(o,i*4+2,2)/4,0];const b=num(o,i*9+6,3)/131071-1;return [num(o,i*9,3)/256,num(o,i*9+3,3)/256,Math.abs(b)<2e-5?0:b]}));return list.length?list:null;
}
export const decodeCut=s=>decodeNodes(s)?.map(o=>flatten(o))||null;
export const cutPath=polys=>polys.map(o=>'M'+o.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join('L')+'Z').join('');
// Metres from the panel centre, for the 3D face.
export const toWorld=polys=>polys.map(o=>o.map(([x,y])=>[(x-FIELD[0]/2)/1000,(FIELD[1]/2-y)/1000]));
