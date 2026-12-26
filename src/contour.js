// Turns the wavy outline of a found shape into a drawn one: straight lines, tangent arcs and true corners, as few
// as the tolerance allows. A contour is a closed list of nodes [x, y, bulge] (bulge = tan of a quarter of the arc
// that leads to the next node, 0 — a straight line), which is exactly what a CNC polyline holds. Millimetres.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],len=a=>Math.hypot(a[0],a[1]),unit=a=>{const l=len(a)||1e-9;return [a[0]/l,a[1]/l]},angle=(a,b)=>Math.abs(Math.atan2(cross(a,b),dot(a,b)))*180/Math.PI;
function resample(p,step){let L=0;const n=p.length,d=p.map((q,i)=>{const l=len(sub(p[(i+1)%n],q));L+=l;return l}),m=Math.max(12,Math.round(L/step)),s=L/m,out=[];let i=0,acc=0;for(let k=0;k<m;k++){const t=k*s;while(acc+d[i]<t&&i<n-1){acc+=d[i];i++}out.push(add(p[i],sub(p[(i+1)%n],p[i]),d[i]?(t-acc)/d[i]:0))}return out}
function split(p,tol){ // Douglas–Peucker on a closed line, started from its two most distant points
 const n=p.length,far=i=>{let b=0,k=0;p.forEach((q,j)=>{const d=len(sub(q,p[i]));if(d>b){b=d;k=j}});return k},a=far(0),b=far(a),keep=new Set([a,b]),lo=Math.min(a,b),hi=Math.max(a,b),st=[[lo,hi],[hi,lo+n]];
 while(st.length){const [s,e]=st.pop(),A=p[s%n],u=unit(sub(p[e%n],A));let w=tol,m=-1;for(let i=s+1;i<e;i++){const d=Math.abs(cross(u,sub(p[i%n],A)));if(d>w){w=d;m=i}}if(m>0){keep.add(m%n);st.push([s,m],[m,e])}}
 return [...keep].sort((x,y)=>x-y);
}
function fitLine(q){const c=q.reduce((s,v)=>add(s,v,1/q.length),[0,0]);let xx=0,xy=0,yy=0;q.forEach(v=>{const d=sub(v,c);xx+=d[0]*d[0];xy+=d[0]*d[1];yy+=d[1]*d[1]});const t=.5*Math.atan2(2*xy,xx-yy);let u=[Math.cos(t),Math.sin(t)];if(dot(u,sub(q[q.length-1],q[0]))<0)u=[-u[0],-u[1]];return {c,u}}
const meet=(a,b)=>{const k=cross(a.u,b.u);return Math.abs(k)<.14?null:add(a.c,a.u,cross(sub(b.c,a.c),b.u)/k)},foot=(l,q)=>add(l.c,l.u,dot(sub(q,l.c),l.u));
const B=(b,t)=>{const s=1-t,k=[s*s*s,3*s*s*t,3*s*t*t,t*t*t];return [0,1].map(i=>k[0]*b[0][i]+k[1]*b[1][i]+k[2]*b[2][i]+k[3]*b[3][i])};
// Schneider's least-squares cubic fit; t0 and t1 are the directions at the ends, pointing into the curve.
function cubics(q,t0,t1,tol,out,depth=0){
 const n=q.length,a=q[0],e=q[n-1],chord=len(sub(e,a));if(n<4||chord<1e-6){const d=chord/3;out.push([a,add(a,t0,d),add(e,t1,d),e]);return}
 let u=[0];for(let i=1;i<n;i++)u.push(u[i-1]+len(sub(q[i],q[i-1])));u=u.map(v=>v/u[n-1]);let best=null,worst=1e9,at=n>>1;
 for(let pass=0;pass<5;pass++){
  let c00=0,c01=0,c11=0,x0=0,x1=0;for(let i=0;i<n;i++){const t=u[i],s=1-t,b1=3*s*s*t,b2=3*s*t*t,A0=[t0[0]*b1,t0[1]*b1],A1=[t1[0]*b2,t1[1]*b2],r=sub(q[i],add([a[0]*(s*s*s+b1),a[1]*(s*s*s+b1)],e,t*t*t+b2));c00+=dot(A0,A0);c01+=dot(A0,A1);c11+=dot(A1,A1);x0+=dot(A0,r);x1+=dot(A1,r)}
  const det=c00*c11-c01*c01;let l0=(x0*c11-x1*c01)/det,l1=(c00*x1-c01*x0)/det;const L=u.length&&chord;if(!(l0>L*.05&&l0<L*3))l0=L/3;if(!(l1>L*.05&&l1<L*3))l1=L/3;
  const b=[a,add(a,t0,l0),add(e,t1,l1),e];let m=0,k=n>>1;for(let i=1;i<n-1;i++){const d=len(sub(B(b,u[i]),q[i]));if(d>m){m=d;k=i}}if(m<worst){worst=m;best=b;at=k}if(m<tol)break;
  u=u.map((t,i)=>{if(!i||i===n-1)return t;const h=.002,p=B(b,t),v=sub(B(b,Math.min(1,t+h)),B(b,Math.max(0,t-h))).map(z=>z/(Math.min(1,t+h)-Math.max(0,t-h)));return Math.min(1,Math.max(0,t-dot(sub(p,q[i]),v)/(dot(v,v)||1)))});
 }
 if(worst<tol||depth>7){out.push(best);return}
 at=Math.min(n-3,Math.max(2,at));const w=Math.min(5,at,n-1-at),d=unit(sub(q[at+w],q[at-w]));cubics(q.slice(0,at+1),t0,[-d[0],-d[1]],tol,out,depth+1);cubics(q.slice(at),d,t1,tol,out,depth+1);
}
const bulge=(a,b,t)=>{const c=sub(b,a);return Math.tan(Math.atan2(cross(t,c),dot(t,c))/2)}; // arc from a to b leaving along t
function arcs(b,out,depth=0){ // two tangent arcs per piece of a cubic, halved until they follow it within 0.45 mm
 const [p0,p1,p2,p3]=b,v=sub(p3,p0),t0=unit(len(sub(p1,p0))>1e-6?sub(p1,p0):v),t1=unit(len(sub(p3,p2))>1e-6?sub(p3,p2):v),L=len(v);
 if(L<.05)return;if(angle(t0,v)<.4&&angle(t1,v)<.4){out.push([...p0,0]);return}
 const s=add(t0,t1),den=2*(1-dot(t0,t1)),vs=dot(v,s);let d;if(den<1e-6)d=dot(v,v)/(4*(dot(v,t1)||1e-9));else d=(-vs+Math.sqrt(vs*vs+den*dot(v,v)))/den;
 const j=add(add(add(p0,p3),t0,d),t1,-d).map(z=>z/2),k0=bulge(p0,j,t0),k1=-bulge(p3,j,[-t1[0],-t1[1]]);let bad=!(d>0)||Math.abs(k0)>1||Math.abs(k1)>1;
 if(!bad){const f=flatten([[...p0,k0],[...j,k1],[...p3,0]],false,.03);for(let i=1;i<8&&!bad;i++){const q=B(b,i/8);let m=1e9;for(let k=1;k<f.length;k++){const e=sub(f[k],f[k-1]),t=Math.max(0,Math.min(1,dot(sub(q,f[k-1]),e)/(dot(e,e)||1)));m=Math.min(m,len(sub(q,add(f[k-1],e,t))))}bad=m>.45}}
 if(bad&&depth<6){const m=(a,c)=>add(a,sub(c,a),.5),a=m(p0,p1),c=m(p1,p2),e=m(p2,p3),g=m(a,c),h=m(c,e),z=m(g,h);arcs([p0,a,g,z],out,depth+1);arcs([z,h,e,p3],out,depth+1);return}
 if(bad)out.push([...p0,0]);else out.push([...p0,k0],[...j,k1]);
}
export function flatten(nodes,closed=true,sag=.08){
 const out=[],n=nodes.length;for(let i=0;i<(closed?n:n-1);i++){const a=nodes[i],b=nodes[(i+1)%n],k=a[2];out.push([a[0],a[1]]);if(Math.abs(k)<1e-4)continue;
  const c=sub(b,a),L=len(c),t=4*Math.atan(k),r=L/2/Math.sin(Math.abs(t)/2),m=Math.max(2,Math.ceil(Math.abs(t)/(2*Math.acos(Math.max(.5,1-sag/r))))),h=(1-k*k)/(4*k),o=[(a[0]+b[0])/2-c[1]*h,(a[1]+b[1])/2+c[0]*h],s=Math.atan2(a[1]-o[1],a[0]-o[0]);for(let j=1;j<m;j++)out.push([o[0]+r*Math.cos(s+t*j/m),o[1]+r*Math.sin(s+t*j/m)])}
 if(!closed)out.push(nodes[n-1].slice(0,2));return out;
}
const crosses=p=>{const n=p.length;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);for(let j=i+2;j<n;j++){if(!i&&j===n-1)continue;const c=p[j],d=p[(j+1)%n];if(Math.max(c[0],d[0])<x0||Math.min(c[0],d[0])>x1||Math.max(c[1],d[1])<y0||Math.min(c[1],d[1])>y1)continue;const e=sub(b,a),f=sub(d,c);if(cross(e,sub(c,a))*cross(e,sub(d,a))<0&&cross(f,sub(a,c))*cross(f,sub(b,c))<0)return true}}return false};
function draw(raw,style,tol){
 const p=resample(raw,1.5),n=p.length,V=split(p,tol),m=V.length,run=(a,b)=>{const o=[];for(let i=a;;i=(i+1)%n){o.push(p[i]);if(i===b)break}return o};if(m<3)return null;
 const edges=V.map((a,i)=>{const b=V[(i+1)%m],q=run(a,b),L=len(sub(p[b],p[a])),cut=Math.min(q.length>>2,5),core=q.length>8?q.slice(cut,q.length-cut):q,l=fitLine(core);
  // One-sided sag tells a gentle curve from a straight edge that merely trembles.
  const u=unit(sub(p[b],p[a])),sag=1.5*q.reduce((s,v)=>s+cross(u,sub(v,p[a])),0)/q.length;return {a,b,q,L,l,line:style==='straight'||(style==='mixed'&&L>Math.max(34,tol*7)&&Math.abs(sag)<Math.max(.4,L*.009))}});
 // Two long edges meeting at a shallow angle are one bend, not a corner.
 if(style==='mixed')for(let again=true;again;){again=false;edges.forEach((e,i)=>{const f=edges[(i+1)%m];if(e.line&&f.line&&angle(e.l.u,f.l.u)<24){(e.L<f.L?e:f).line=false;again=true}})}
 const node=(e,f)=>{const v=p[f.a],x=meet(e.l,f.l);return x&&len(sub(x,v))<Math.max(4,tol*3)?x:add(foot(e.l,v),sub(foot(f.l,v),foot(e.l,v)),.5)};
 if(edges.every(e=>e.line)){let o=edges.map((e,i)=>node(edges[(i+m-1)%m],e));if(m>4)o=o.filter((v,i)=>angle(sub(v,o[(i+o.length-1)%o.length]),sub(o[(i+1)%o.length],v))>5);return o.map(v=>[...v,0])}
 const W=6,dir=(i,s)=>unit(sub(p[(i+s*W+n)%n],p[i])),limit=style==='mixed'?50:62,turn=V.map(i=>angle(sub(p[i],p[(i-W+n)%n]),sub(p[(i+W)%n],p[i]))),out=[];
 // Curved stretches between lines and corners; each is fitted as a whole.
 let first=edges.findIndex((e,i)=>e.line||edges[(i+m-1)%m].line||turn[i]>limit),loop=first<0;if(loop)first=0;
 for(let c=0;c<m;){const i=(first+c)%m,e=edges[i],prev=edges[(i+m-1)%m];
  if(e.line){out.push([...(prev.line?node(prev,e):foot(e.l,p[e.a])),0]);c++;continue}
  let k=c;while(k+1<m&&!edges[(first+k+1)%m].line&&turn[(first+k+1)%m]<=limit)k++;const lastE=edges[(first+k)%m],next=edges[(first+k+1)%m],q=run(e.a,lastE.b===e.a?(e.a+n-1)%n:lastE.b);if(lastE.b===e.a)q.push(p[e.a]);
  let t0=dir(e.a,1),t1=dir(lastE.b,-1);if(prev.line){q[0]=foot(prev.l,q[0]);if(angle(prev.l.u,t0)<38)t0=prev.l.u}if(next.line){q[q.length-1]=foot(next.l,q[q.length-1]);const r=[-next.l.u[0],-next.l.u[1]];if(angle(r,t1)<38)t1=r}
  if(loop){t0=unit(sub(p[(e.a+W)%n],p[(e.a-W+n)%n]));t1=[-t0[0],-t0[1]]}
  const b=[];cubics(q,t0,t1,tol*.85,b);b.forEach(z=>arcs(z,out));c=k+1}
 return out.length>1?out:null;
}
export function drawContour(raw,style,tol){
 for(const s of style==='mixed'?['mixed','curve']:[style,'mixed'])for(let t=tol;t>.4;t*=.72){const o=draw(raw,s,t);if(o&&o.every(v=>v.every(Number.isFinite))&&!crosses(flatten(o)))return o}
 return split(resample(raw,1.5),.3).map((i,_,V)=>[...resample(raw,1.5)[i],0]);
}
// DXF R12: closed polylines with arcs, mm, Y up, origin at the centre of the 800 × 800 face, seen from the front.
export function contourDxf(list,[w,h],face=800){
 const f=v=>(Math.round(v*1e4)/1e4).toString(),poly=(o,layer)=>['0','POLYLINE','8',layer,'66','1','70','1',...o.flatMap(([x,y,b])=>['0','VERTEX','8',layer,'10',f(x),'20',f(y),'42',f(b)]),'0','SEQEND','8',layer],s=face/2;
 return ['0','SECTION','2','HEADER','9','$ACADVER','1','AC1009','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','TABLES','0','TABLE','2','LAYER','70','3',...[['CUT',7],['FACE',8],['NOTE',3]].flatMap(([n,c])=>['0','LAYER','2',n,'70','0','62',String(c),'6','CONTINUOUS']),'0','ENDTAB','0','ENDSEC','0','SECTION','2','ENTITIES',
  ...list.flatMap(o=>poly(o.map(([x,y,b])=>[x-w/2,h/2-y,-b]),'CUT')),...poly([[-s,-s,0],[s,-s,0],[s,s,0],[-s,s,0]],'FACE'),'0','TEXT','8','NOTE','10',f(-s),'20',f(-s-22),'40','10','1','ATRIA P1-800. VID S LITSA. Dlya frezerovki s iznanki otzerkalit. CUT - vyrez, FACE - gabarit litsa. mm','0','ENDSEC','0','EOF',''].join('\r\n');
}
