import {GRID} from './panelPatterns';
// A photo → pixel picture. The crop is always the square zone of the panel; `style` decides what becomes a window.
const C=GRID.cols,R=GRID.rows,K=4,W=C*K,H=R*K,B=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
export const styles=[['silhouette','Силуэт','Светлое становится окнами. Для логотипов, знаков и контрастных фигур.'],['halftone','Растр','Полутона передаются плотностью окон, как в газетной печати. Для портретов и фото.'],['outline','Контур','Окна идут по границам формы. Лёгкий, линейный рисунок.'],['stripes','Полосы','Средние тона — через строку, светлое — сплошь. Графичный вариант фото.']];
export const defaults={style:'silhouette',level:50,contrast:100,zoom:100,x:0,y:0,invert:false,clean:true,fit:true};
// The square of the source that lands on the panel, in image pixels.
export function cropOf(image,{zoom,x,y}){const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,side=Math.min(iw,ih)/(zoom/100);return {sx:(iw-side)/2*(1+x/100),sy:(ih-side)/2*(1+y/100),side}}
export function imageToRows(image,p){
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true}),{sx,sy,side}=cropOf(image,p);
 g.fillStyle='#000';g.fillRect(0,0,W,H);g.imageSmoothingQuality='high';g.drawImage(image,sx,sy,side,side,0,0,W,H);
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
  if(on!==p.invert)v+=2**(C-1-i)}rows.push(v)}
 return rows;
}

// Starting point for a new photo: Otsu's threshold, and the polarity that leaves the edge of the frame dark,
// so the subject glows and the background stays sheet.
export function autoParams(image,base=defaults){
 const p={...base,invert:false},c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true}),{sx,sy,side}=cropOf(image,p);
 g.fillStyle='#000';g.fillRect(0,0,W,H);g.drawImage(image,sx,sy,side,side,0,0,W,H);
 const d=g.getImageData(0,0,W,H).data,hist=new Float64Array(256);let edge=0,n=0;
 const lum=q=>(.2126*d[q*4]+.7152*d[q*4+1]+.0722*d[q*4+2]);
 for(let q=0;q<W*H;q++)hist[Math.round(lum(q))]++;
 let sum=0,all=0;for(let v=0;v<256;v++){sum+=v*hist[v];all+=hist[v]}
 let best=0,cut=128,w0=0,s0=0;for(let v=0;v<256;v++){w0+=hist[v];if(!w0||w0===all)continue;s0+=v*hist[v];const m0=s0/w0,m1=(sum-s0)/(all-w0),between=w0*(all-w0)*(m0-m1)**2;if(between>best){best=between;cut=v}}
 for(let x=0;x<W;x++){edge+=lum(x)+lum((H-1)*W+x);n+=2}for(let y=0;y<H;y++){edge+=lum(y*W)+lum(y*W+W-1);n+=2}
 return {...p,level:Math.min(90,Math.max(10,Math.round(cut/255*100))),invert:edge/n>cut};
}
export const examples=[['knight-cups','Рыцарь кубков'],['knight-swords','Рыцарь мечей'],['cavalier','Всадник']];
