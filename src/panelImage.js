import {GRID} from './panelPatterns';
// A photo → pixel picture. The crop is always the square zone of the panel; `style` decides what becomes a window.
const C=GRID.cols,R=GRID.rows,K=4,W=C*K,H=R*K,B=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
export const styles=[['silhouette','Силуэт','Светлое становится окнами. Для логотипов, знаков и контрастных фигур.'],['halftone','Растр','Полутона передаются плотностью окон, как в газетной печати. Для портретов и фото.'],['outline','Контур','Окна идут по границам формы. Лёгкий, линейный рисунок.'],['stripes','Полосы','Средние тона — через строку, светлое — сплошь. Графичный вариант фото.']];
export const defaults={mode:'figure',hole:'figure',reach:16,details:true,flip:false,smooth:20,bridge:8,bridges:true,taps:[],style:'silhouette',level:50,contrast:100,zoom:100,x:0,y:0,invert:false,clean:true,fit:true};
// The square of the source that lands on the panel, in image pixels.
export function cropOf(image,{zoom,x,y}){const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,side=Math.min(iw,ih)/(zoom/100);return {sx:(iw-side)/2+Math.abs(iw-side)/2*x/100,sy:(ih-side)/2+Math.abs(ih-side)/2*y/100,side}}
// What surrounds the picture when it is smaller than the panel: the mean colour of its own edge. A transparent
// picture gets the tone opposite to its content, so a dark logo stands on light and the other way round.
const backs=new WeakMap();
export function backdrop(image){
 if(backs.has(image))return backs.get(image);
 const n=64,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,n,n);
 const d=g.getImageData(0,0,n,n).data,e=[];let clear=0,l=0,a=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const q=(y*n+x)*4;l+=(.2126*d[q]+.7152*d[q+1]+.0722*d[q+2])*d[q+3];a+=d[q+3];if(x&&y&&x<n-1&&y<n-1)continue;if(d[q+3]<128)clear++;else e.push([d[q],d[q+1],d[q+2]])}
 let out;if(clear>e.length)out={css:l/(a||1)>128?'#000':'#fff',even:true};
 else{const m=[0,1,2].map(i=>e.reduce((s,v)=>s+v[i],0)/e.length),spread=e.reduce((s,v)=>s+Math.abs(v[0]-m[0])+Math.abs(v[1]-m[1])+Math.abs(v[2]-m[2]),0)/e.length;out={css:`rgb(${m.map(Math.round).join()})`,even:spread<24}}
 backs.set(image,out);return out;
}
export function imageToRows(image,p){
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true}),{sx,sy,side}=cropOf(image,p);
 g.fillStyle=backdrop(image).css;g.fillRect(0,0,W,H);g.imageSmoothingQuality='high';g.drawImage(image,sx,sy,side,side,0,0,W,H);
 const d=g.getImageData(0,0,W,H).data,L=new Float32Array(W*H),k=p.contrast/100,level=p.level/100;
 for(let n=0;n<W*H;n++){const l=(.2126*d[n*4]+.7152*d[n*4+1]+.0722*d[n*4+2])/255*(d[n*4+3]/255);L[n]=Math.min(1,Math.max(0,(l-.5)*k+.5))}
 const cell=(i,j,f)=>{let v=f==='max'?0:0;for(let y=0;y<K;y++)for(let x=0;x<K;x++){const q=(j*K+y)*W+i*K+x;v=f==='max'?Math.max(v,E[q]):v+L[q]}return f==='max'?v:v/(K*K)};
 let E=null;
 if(p.style==='outline'){E=new Float32Array(W*H);const a=(x,y)=>L[Math.min(H-1,Math.max(0,y))*W+Math.min(W-1,Math.max(0,x))];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const gx=a(x+1,y-1)+2*a(x+1,y)+a(x+1,y+1)-a(x-1,y-1)-2*a(x-1,y)-a(x-1,y+1),gy=a(x-1,y+1)+2*a(x,y+1)+a(x+1,y+1)-a(x-1,y-1)-2*a(x,y-1)-a(x+1,y-1);E[y*W+x]=Math.hypot(gx,gy)/4}}
 const rows=[];
 for(let j=0;j<R;j++){let v=0;for(let i=0;i<C;i++){
  let on;
  if(p.style==='outline')on=cell(i,j,'max')>.08+(1-level)*.5;
  else{const a=cell(i,j);
   on=p.style==='halftone'?a+(.5-level)>(B[j%4][i%4]+.5)/16:p.style==='stripes'?(a>level+.22||(j%2===0&&a>level-.12)):a>level}
  if(p.style==='outline'?on:on!==p.invert)v+=2**(C-1-i)}rows.push(v)}
 return rows;
}

// Starting point for a new photo: Otsu's threshold, and the polarity that leaves the edge of the frame dark,
// so the subject glows and the background stays sheet.
export function autoParams(image,base=defaults){
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,long=Math.max(iw,ih)/Math.min(iw,ih);
 // A subject on a plain background is shown whole; anything else fills the field.
 const p={...base,invert:false,taps:[],...(backdrop(image).even&&long<1.6?{zoom:Math.max(50,Math.round(92/long))}:{})},c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true}),{sx,sy,side}=cropOf(image,p);
 g.fillStyle=backdrop(image).css;g.fillRect(0,0,W,H);g.drawImage(image,sx,sy,side,side,0,0,W,H);
 const d=g.getImageData(0,0,W,H).data,hist=new Float64Array(256);let edge=0,n=0;
 const lum=q=>(.2126*d[q*4]+.7152*d[q*4+1]+.0722*d[q*4+2]);
 for(let q=0;q<W*H;q++)hist[Math.round(lum(q))]++;
 let sum=0,all=0;for(let v=0;v<256;v++){sum+=v*hist[v];all+=hist[v]}
 let best=0,cut=128,w0=0,s0=0;for(let v=0;v<256;v++){w0+=hist[v];if(!w0||w0===all)continue;s0+=v*hist[v];const m0=s0/w0,m1=(sum-s0)/(all-w0),between=w0*(all-w0)*(m0-m1)**2;if(between>best){best=between;cut=v}}
 for(let x=0;x<W;x++){edge+=lum(x)+lum((H-1)*W+x);n+=2}for(let y=0;y<H;y++){edge+=lum(y*W)+lum(y*W+W-1);n+=2}
 return {...p,level:Math.min(90,Math.max(10,Math.round(cut/255*100))),invert:edge/n>cut,...(p.mode==='figure'?{hole:'figure',level:50}:{hole:edge/n>cut?'dark':'light'})};
}
export const examples=[['horse','Конь',{}],['knight-wands','Рыцарь жезлов',{y:-50,zoom:112}],['knight-cups','Рыцарь кубков',{y:-50,zoom:112}],['knight-swords','Рыцарь мечей',{y:-70,zoom:112}]];
