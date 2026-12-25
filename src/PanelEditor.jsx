import React,{useRef,useState,useEffect} from 'react';
import {GRID,getPixel,togglePixel,countPixels,rowsFromImage,emptyRows} from './panelPatterns';
// The pixel picture of the light panel: a preview thumbnail and an editor that paints with a finger or the mouse.
const CW=26,CH=16,W=GRID.cols*CW,H=GRID.rows*CH;
const pathOf=rows=>{let d='';for(let j=0;j<GRID.rows;j++)for(let i=0;i<GRID.cols;i++)if(getPixel(rows,i,j))d+=`M${i*CW+2} ${j*CH+2}h22v12h-22z`;return d};
export function PixelThumb({rows}){return <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><rect width={W} height={H} fill="#23262b"/><path d={pathOf(rows)} fill="#dbe9ff"/></svg>}
export function PixelEditor({rows,onChange}){
 const [draft,setDraft]=useState(rows),stroke=useRef(null),svg=useRef(),file=useRef(),latest=useRef(rows);
 useEffect(()=>{setDraft(rows);latest.current=rows},[rows]);
 const cell=e=>{const r=svg.current.getBoundingClientRect(),i=Math.floor((e.clientX-r.left)/r.width*GRID.cols),j=Math.floor((e.clientY-r.top)/r.height*GRID.rows);return i<0||j<0||i>=GRID.cols||j>=GRID.rows?null:[i,j]};
 const paint=e=>{const c=cell(e);if(!c||!stroke.current)return;const next=togglePixel(latest.current,c[0],c[1],stroke.current.on);if(next[c[1]]!==latest.current[c[1]]){latest.current=next;setDraft(next)}};
 const down=e=>{const c=cell(e);if(!c)return;e.preventDefault();svg.current.setPointerCapture(e.pointerId);stroke.current={on:!getPixel(latest.current,c[0],c[1])};paint(e)};
 // The 3D model is rebuilt once per stroke, not on every pixel.
 const up=()=>{if(!stroke.current)return;stroke.current=null;onChange(latest.current)};
 const set=next=>{latest.current=next;setDraft(next);onChange(next)};
 const load=e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;const url=URL.createObjectURL(f),img=new Image();img.onload=()=>{set(rowsFromImage(img));URL.revokeObjectURL(url)};img.onerror=()=>URL.revokeObjectURL(url);img.src=url};
 return <div className="pixel-editor">
  <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Редактор рисунка: нажимайте и ведите, чтобы включать и выключать окна" onPointerDown={down} onPointerMove={paint} onPointerUp={up} onPointerCancel={up}>
   <rect width={W} height={H} fill="#23262b"/>
   <path d={Array.from({length:GRID.cols-1},(_,i)=>`M${(i+1)*CW} 0V${H}`).join('')+Array.from({length:GRID.rows-1},(_,j)=>`M0 ${(j+1)*CH}H${W}`).join('')} stroke="#3a3f47" strokeWidth="1" fill="none"/>
   <path d={pathOf(draft)} fill="#dbe9ff"/>
  </svg>
  <div className="choice-row pixel-tools"><button type="button" onClick={()=>set(emptyRows())}>Очистить</button><button type="button" onClick={()=>set(draft.map(r=>(~r)&(2**GRID.cols-1)))}>Инвертировать</button><button type="button" onClick={()=>file.current.click()}>Из картинки</button></div>
  <input ref={file} type="file" accept="image/*" hidden onChange={load}/>
  <p className="lamp-note">{countPixels(draft)} окон из {GRID.cols*GRID.rows}. Каждое окно — 22 × 12 мм с перемычкой 4 мм, поэтому любой рисунок вырезается без выпадающих частей. Картинка переводится в пиксели прямо в браузере и никуда не отправляется.</p>
 </div>;
}
