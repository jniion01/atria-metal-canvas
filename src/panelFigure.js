import {cropOf,backdrop} from './panelImage';
import {cutFromField,GRID_CUT} from './panelCut';
// Silhouette and graphics: the subject is separated from its background and cut as one clean opening; the fine
// drawing inside it is not cut but printed in opaque black on the opal acrylic behind, so nothing can fall out.
const {NX,NY,PX}=GRID_CUT,M=NX*NY,IW=1014,IH=1008,IPX=676/IW;
function pixels(image,p,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true}),{sx,sy,side}=cropOf(image,p);g.fillStyle=backdrop(image).css;g.fillRect(0,0,w,h);g.imageSmoothingQuality='high';g.drawImage(image,sx,sy,side,side,0,0,w,h);return g.getImageData(0,0,w,h).data}
const lin=Float32Array.from({length:256},(_,v)=>{v/=255;return v>.04045?((v+.055)/1.055)**2.4:v/12.92}),cb=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
function lab(d,n){const L=new Float32Array(n),a=new Float32Array(n),b=new Float32Array(n);for(let k=0;k<n;k++){const r=lin[d[k*4]],g=lin[d[k*4+1]],u=lin[d[k*4+2]],x=cb((.4124*r+.3576*g+.1805*u)/.9505),y=cb(.2126*r+.7152*g+.0722*u),z=cb((.0193*r+.1192*g+.9505*u)/1.089);L[k]=116*y-16;a[k]=500*(x-y);b[k]=200*(y-z)}return [L,a,b]}
function box(src,w,h,r){const t=new Float32Array(src.length),o=new Float32Array(src.length),n=2*r+1;
 for(let y=0;y<h;y++){let s=0;const at=x=>src[y*w+Math.min(w-1,Math.max(0,x))];for(let i=-r;i<=r;i++)s+=at(i);for(let x=0;x<w;x++){t[y*w+x]=s/n;s+=at(x+r+1)-at(x-r)}}
 for(let x=0;x<w;x++){let s=0;const at=y=>t[Math.min(h-1,Math.max(0,y))*w+x];for(let i=-r;i<=r;i++)s+=at(i);for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=at(y+r+1)-at(y-r)}}return o}
const grow=(m,w,h,r)=>{const b=box(Float32Array.from(m),w,h,r),e=.5/((2*r+1)**2);return Uint8Array.from(b,v=>v>e?1:0)},shrink=(m,w,h,r)=>grow(m.map(v=>1-v),w,h,r).map(v=>1-v);
function regions(m,w,h){const label=new Int32Array(w*h).fill(-1),list=[],q=[];for(let s=0;s<w*h;s++){if(!m[s]||label[s]>=0)continue;const n=list.length,cells=[];label[s]=n;q.push(s);while(q.length){const c=q.pop(),x=c%w;cells.push(c);if(x&&m[c-1]&&label[c-1]<0){label[c-1]=n;q.push(c-1)}if(x<w-1&&m[c+1]&&label[c+1]<0){label[c+1]=n;q.push(c+1)}if(c>=w&&m[c-w]&&label[c-w]<0){label[c-w]=n;q.push(c-w)}if(c<w*(h-1)&&m[c+w]&&label[c+w]<0){label[c+w]=n;q.push(c+w)}}list.push(cells)}return {label,list}}
// The background: colours that dominate the frame, spread inwards from it; dark ink lines act as walls.
function figureMask(image,p){
 const [L,a,b]=lab(pixels(image,p,NX,NY),M),dark=new Uint8Array(M);let edgeL=0,en=0;
 const rim=k=>{const x=k%NX,y=k/NX|0;return y<5||(y<NY*.62&&(x<5||x>=NX-5))};
 for(let k=0;k<M;k++)if(rim(k)){edgeL+=L[k];en++}edgeL/=en;const wall=Math.min(40,edgeL-28);
 for(let k=0;k<M;k++)dark[k]=L[k]<wall?1:0;
 const keep=Float32Array.from(dark,v=>1-v),w=box(keep,NX,NY,2),mean=c=>{const s=box(c.map((v,k)=>v*keep[k]),NX,NY,2);return s.map((v,k)=>w[k]>.04?v/w[k]:c[k])},C=[mean(L),mean(a),mean(b)];
 const dist=(k,c)=>Math.sqrt(.5*(C[0][k]-c[0])**2+1.3*(C[1][k]-c[1])**2+1.3*(C[2][k]-c[2])**2),seeds=[];for(let k=0;k<M;k++)if(rim(k)&&!dark[k])seeds.push(k);
 const tol=p.reach,at=k=>[C[0][k],C[1][k],C[2][k]],near=new Uint8Array(M);let tones=[];
 if(seeds.length){tones=[at(seeds[0])];while(tones.length<4){let far=0,best=-1;for(const k of seeds){const d=Math.min(...tones.map(c=>dist(k,c)));if(d>far){far=d;best=k}}if(far<12)break;tones.push(at(best))}
  let share=[];for(let r=0;r<8;r++){const s=tones.map(()=>[0,0,0,0]);for(const k of seeds){let m=0,d=1e9;tones.forEach((c,i)=>{const e=dist(k,c);if(e<d){d=e;m=i}});s[m][0]+=C[0][k];s[m][1]+=C[1][k];s[m][2]+=C[2][k];s[m][3]++}tones=tones.map((c,i)=>s[i][3]?s[i].slice(0,3).map(v=>v/s[i][3]):c);share=s.map(v=>v[3]/seeds.length)}
  tones=tones.filter((_,i)=>share[i]>.15)}
 const walls=grow(dark,NX,NY,1);for(let k=0;k<M;k++)near[k]=!walls[k]&&tones.some(c=>dist(k,c)<tol)?1:0;
 let open=grow(shrink(near,NX,NY,1),NX,NY,1);const g=regions(open,NX,NY),hit=new Set();for(let k=0;k<M;k++)if(rim(k)&&g.label[k]>=0)hit.add(g.label[k]);
 let bg=new Uint8Array(M);hit.forEach(i=>g.list[i].forEach(k=>{bg[k]=1}));
 // A tap works like a magic wand on the photo's own colour.
 for(const [mx,my] of p.taps){const s=Math.min(NY-1,Math.max(0,my/PX|0))*NX+Math.min(NX-1,Math.max(0,mx/PX|0)),c=at(s),m=new Uint8Array(M);for(let k=0;k<M;k++)m[k]=(k===s||(!walls[k]&&dist(k,c)<tol))?1:0;const r=regions(m,NX,NY),to=bg[s]?0:1;r.list[r.label[s]].forEach(k=>{bg[k]=to})}
 const spread=grow(bg,NX,NY,2);for(let k=0;k<M;k++)if(spread[k]&&!dark[k])bg[k]=1;
 const min=n=>n*100/(PX*PX),raw=bg.map(v=>1-v),body=grow(shrink(raw,NX,NY,2),NX,NY,2),fig=body.map((v,k)=>v&&raw[k]?1:0),fr=regions(fig,NX,NY),big=Math.max(0,...fr.list.map(c=>c.length));fr.list.forEach(c=>{if(c.length<Math.min(min(p.clean?40:8),big))c.forEach(k=>{fig[k]=0})});
 regions(fig.map(v=>1-v),NX,NY).list.forEach(c=>{if(c.length<min(6))c.forEach(k=>{fig[k]=1})});
 return fig;
}
// The printed layer: dark strokes of the photo inside the figure, as an antialiased black drawing.
function graphics(image,p,fig){
 // Everything outside the figure (and a 1.5 mm rim inside it) is printed solid, so the edge of the opening stays
 // crisp even if the sheet and the print are a little out of register.
 const n=IW*IH,[L]=lab(pixels(image,p,IW,IH),n),v=box(box(L,IW,IH,1),IW,IH,1),wide=box(box(v,IW,IH,34),IW,IH,34),core=shrink(fig,NX,NY,1),inside=new Uint8Array(n),hist=new Float64Array(101);let count=0;
 for(let y=0;y<IH;y++)for(let x=0;x<IW;x++){const k=y*IW+x;if(core[Math.min(NY-1,y*NY/IH|0)*NX+Math.min(NX-1,x*NX/IW|0)]){inside[k]=1;hist[Math.max(0,Math.min(100,Math.round(v[k])))]++;count++}}
 if(!count)return null;let sum=0;for(let i=0;i<=100;i++)sum+=i*hist[i];let w0=0,s0=0,top=-1,cut=50,var0=0;for(let i=0;i<=100;i++)var0+=hist[i]*(i-sum/count)**2;for(let i=0;i<=100;i++){w0+=hist[i];if(!w0||w0===count)continue;s0+=i*hist[i];const b=w0*(count-w0)*(s0/w0-(sum-s0)/(count-w0))**2;if(b>top){top=b;cut=i}}
 let below=0;for(let i=0;i<=cut;i++)below+=hist[i];
 if(Math.sqrt(var0/count)<9||below/count>.93||below/count<.01)return null; // a flat silhouette has nothing to print
 const flip=(below/count>.72)!==p.flip,t=cut+(p.level-50)*.8,bit=new Uint8Array(n),val=new Float32Array(n);
 for(let k=0;k<n;k++){const q=(v[k]-t)*.75+(v[k]-wide[k])*.45;val[k]=flip?q:-q;bit[k]=inside[k]&&val[k]>0?1:0}
 const small=(p.clean?14:4)/(IPX*IPX);regions(bit,IW,IH).list.forEach(c=>c.length<small&&c.forEach(k=>{val[k]=-9;bit[k]=0}));regions(bit.map((b,k)=>inside[k]&&!b?1:0),IW,IH).list.forEach(c=>c.length<small*.6&&c.forEach(k=>{val[k]=9;bit[k]=1}));
 // Grey belongs only to the very edge of a stroke; anywhere else it would print as dirt.
 const near=grow(bit,IW,IH,1),solid=shrink(bit,IW,IH,1);
 const c=document.createElement('canvas');c.width=IW;c.height=IH;const g=c.getContext('2d'),o=g.createImageData(IW,IH);let ink=0;
 for(let k=0;k<n;k++){const e=inside[k]&&!solid[k]?!near[k]?0:Math.round(Math.min(1,Math.max(0,val[k]/7+.5))*3)/3:1;o.data[k*4]=o.data[k*4+1]=0x14;o.data[k*4+2]=0x15;o.data[k*4+3]=e*255;ink+=inside[k]?e:0}
 g.putImageData(o,0,0);return {url:c.toDataURL('image/png'),share:ink/count};
}
// The studio asks for several variants of the same picture: the slow steps are kept for the last few of them.
const kept=new Map(),ids=new WeakMap();let last=0;
function once(image,name,p,keys,run){if(!ids.has(image))ids.set(image,++last);const key=name+ids.get(image)+JSON.stringify(keys.map(k=>p[k]));if(!kept.has(key)){if(kept.size>11)kept.delete(kept.keys().next().value);kept.set(key,run())}return kept.get(key)}
const FRAME=['zoom','x','y','reach','taps','clean'],PRINT=[...FRAME,'level','flip'];
export function figureFromImage(image,p,quick=false){
 const whole=p.hole==='frame',fig=whole?new Uint8Array(M).fill(1):once(image,'mask',p,FRAME,()=>figureMask(image,p)),share=fig.reduce((s,v)=>s+v,0)/M,hole=p.hole!=='ground';
 const out=cutFromField(Float32Array.from(fig,v=>hole?v:1-v),p,quick),ink=hole&&p.details?once(image,whole?'all':'ink',p,PRINT,()=>graphics(image,p,fig)):null;
 return {...out,ink:ink?.url||null,lost:whole?null:share>.93?'all':share<.03?'none':null};
}
export const validInk=s=>typeof s==='string'&&s.length<900000&&/^data:image\/png;base64,[\w+/=]+$/.test(s)?s:null;
