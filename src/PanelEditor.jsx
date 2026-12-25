import React,{useRef,useState,useEffect,useMemo} from 'react';
import {GRID,getPixel,togglePixel,emptyRows} from './panelPatterns';
import {checkPanel,fixes,RULES} from './panelCheck';
// The pixel picture of the light panel: thumbnails, the editor (brush, eraser, mirror, undo, image import)
// and the production check with its highlights and one-tap fixes.
const CW=26,CH=16,W=GRID.cols*CW,H=GRID.rows*CH,C=GRID.cols;
const pathOf=rows=>{let d='';for(let j=0;j<GRID.rows;j++)for(let i=0;i<C;i++)if(getPixel(rows,i,j))d+=`M${i*CW+2} ${j*CH+3}a1 1 0 0 1 1-1h20a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-20a1 1 0 0 1-1-1z`;return d};
const cellsPath=cells=>cells.map(k=>`M${(k%C)*CW} ${(k/C|0)*CH}h${CW}v${CH}h-${CW}z`).join('');
const tone={lattice:'#e2553f',islands:'#d9a021',lonely:'#8f9a86'},word={ok:'Можно резать',warn:'Есть замечания',fail:'Нужно исправить'};
export function PixelThumb({rows}){return <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><rect width={W} height={H} fill="#1f221d"/><path d={pathOf(rows)} fill="#eef1f4"/></svg>}
export function PixelEditor({rows,onChange,onStudio}){
 const [draft,setDraft]=useState(rows),[tool,setTool]=useState('draw'),[mirror,setMirror]=useState(false),[focus,setFocus]=useState(null);
 const [past,setPast]=useState([]),[future,setFuture]=useState([]);
 const stroke=useRef(null),svg=useRef(),latest=useRef(rows);
 useEffect(()=>{setDraft(rows);latest.current=rows},[rows]);
 const check=useMemo(()=>checkPanel(draft),[draft]);
 const commit=(next,before=rows)=>{if(next.join()===before.join())return;setPast(p=>[...p.slice(-39),before]);setFuture([]);latest.current=next;setDraft(next);onChange(next)};
 const cell=e=>{const r=svg.current.getBoundingClientRect(),i=Math.floor((e.clientX-r.left)/r.width*C),j=Math.floor((e.clientY-r.top)/r.height*GRID.rows);return i<0||j<0||i>=C||j>=GRID.rows?null:[i,j]};
 const paint=e=>{const c=cell(e);if(!c||!stroke.current)return;const on=tool==='draw';let next=togglePixel(latest.current,c[0],c[1],on);if(mirror)next=togglePixel(next,C-1-c[0],c[1],on);if(next[c[1]]!==latest.current[c[1]]){latest.current=next;setDraft(next)}};
 const down=e=>{if(!cell(e))return;e.preventDefault();svg.current.setPointerCapture(e.pointerId);stroke.current={before:latest.current};paint(e)};
 // The 3D model is rebuilt once per stroke, not on every pixel.
 const up=()=>{if(!stroke.current)return;const before=stroke.current.before;stroke.current=null;commit(latest.current,before)};
 const undo=()=>{if(!past.length)return;const prev=past[past.length-1];setPast(p=>p.slice(0,-1));setFuture(f=>[rows,...f]);latest.current=prev;setDraft(prev);onChange(prev)};
 const redo=()=>{if(!future.length)return;const next=future[0];setFuture(f=>f.slice(1));setPast(p=>[...p,rows]);latest.current=next;setDraft(next);onChange(next)};
 const shown=check.issues.filter(i=>i.cells.length&&(!focus||focus===i.id));
 return <div className="pixel-editor">
  <div className="pixel-bar" role="toolbar" aria-label="Инструменты рисунка">
   <div className="pixel-seg"><button type="button" aria-pressed={tool==='draw'} onClick={()=>setTool('draw')}>Рисовать</button><button type="button" aria-pressed={tool==='erase'} onClick={()=>setTool('erase')}>Стирать</button></div>
   <button type="button" className="pixel-chip" aria-pressed={mirror} onClick={()=>setMirror(v=>!v)} title="Рисовать симметрично относительно вертикальной оси">Зеркало</button>
   <span className="pixel-gap"/>
   <button type="button" className="pixel-chip" disabled={!past.length} onClick={undo} aria-label="Отменить">↶</button><button type="button" className="pixel-chip" disabled={!future.length} onClick={redo} aria-label="Вернуть">↷</button>
  </div>
  <svg ref={svg} className={'pixel-canvas tool-'+tool} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Поле рисунка 26 на 42 окна: ведите пальцем или мышью" onPointerDown={down} onPointerMove={paint} onPointerUp={up} onPointerCancel={up}>
   <rect width={W} height={H} fill="#1f221d"/>
   <path d={Array.from({length:C-1},(_,i)=>`M${(i+1)*CW} 0V${H}`).join('')+Array.from({length:GRID.rows-1},(_,j)=>`M0 ${(j+1)*CH}H${W}`).join('')} stroke="#31352e" strokeWidth="1" fill="none"/>
   {mirror&&<path d={`M${W/2} 0V${H}`} stroke="#eef1f4" strokeOpacity=".6" strokeWidth="2" strokeDasharray="10 8"/>}
   <path d={pathOf(draft)} fill="#eef1f4"/>
   {shown.map(i=><path key={i.id} d={cellsPath(i.cells)} fill={tone[i.id]} fillOpacity={i.id==='islands'?.5:.38} stroke={tone[i.id]} strokeOpacity=".9" strokeWidth="1.5" pointerEvents="none"/>)}
  </svg>
  <div className="pixel-bar">
   {onStudio&&<button type="button" className="pixel-chip pixel-chip-main" onClick={onStudio}>Из фото — открыть студию</button>}
   <button type="button" className="pixel-chip" onClick={()=>commit(draft.map(r=>2**C-1-r))}>Инвертировать</button>
   <button type="button" className="pixel-chip" onClick={()=>commit(emptyRows())}>Очистить</button>
  </div>
  <section className={'pixel-check is-'+check.status} aria-live="polite">
   <header><span className="small-label">ПРОВЕРКА ДЛЯ ПРОИЗВОДСТВА</span><strong><i aria-hidden="true"/>{word[check.status]}</strong></header>
   <p className="pixel-stat">{check.count} окон из {C*GRID.rows} · вырезано {Math.round(check.open*100)} % поля</p>
   {check.issues.map(i=><article key={i.id} className={'pixel-issue level-'+i.level+(focus===i.id?' is-focus':'')}>
    <button type="button" className="pixel-issue-head" aria-pressed={focus===i.id} disabled={!i.cells.length} onClick={()=>setFocus(f=>f===i.id?null:i.id)}><i style={{background:tone[i.id]||'currentColor'}} aria-hidden="true"/><span>{i.title}</span><small>{i.level==='fail'?'ошибка':i.level==='warn'?'замечание':'совет'}</small></button>
    <p>{i.text}</p>
    {i.fix&&<button type="button" className="pixel-fix" onClick={()=>{setFocus(null);commit(fixes[i.fix][0](draft))}}>{fixes[i.fix][1]}</button>}
   </article>)}
   {check.status==='ok'&&<p className="pixel-ok">Крупных решёток, островов и перегруза вырезами нет.</p>}
   <details className="pixel-rules"><summary>Что уже заложено в сетку</summary><ul>
    <li>Каждое окно отдельное, {RULES.window[0]} × {RULES.window[1]} мм: выпадающих частей не бывает.</li>
    <li>Перемычка {RULES.web} мм при листе {RULES.sheet} мм; углы окон скруглены фрезой, R {RULES.radius} мм.</li>
    <li>От рисунка до края корпуса не меньше 50 мм: гибы и крепёж не задеты.</li>
    <li>Пороги проверки — рабочие правила ATRIA, предварительные: уточняются по первым вырезанным образцам.</li>
   </ul></details>
  </section>
 </div>;
}
