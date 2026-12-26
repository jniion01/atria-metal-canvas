import React,{useRef,useState} from 'react';
import {contourDxf} from './contour';
import {FIELD,cutPath,statusOf,issueText,CUT_RULES} from './panelCut';
// The smooth cut-out: thumbnail, large view (tap a region to turn it into an opening or back) and its check.
const word={ok:'Можно резать',warn:'Есть замечания',fail:'Нужно исправить'},tone={drop:'#e2553f',thin:'#e2553f',held:'#d9a021',long:'#d9a021',slot:'#8f9a86',open:'currentColor',empty:'currentColor'};
const box=`0 0 ${FIELD[0]} ${FIELD[1]}`,dots=a=>a.map(([x,y])=>`M${x-.8} ${y-.8}h1.6v1.6h-1.6z`).join('');
export function CutThumb({polys}){return <svg viewBox={box} aria-hidden="true"><rect width={FIELD[0]} height={FIELD[1]} fill="#1f221d"/><path d={cutPath(polys)} fill="#eef1f4" fillRule="evenodd"/></svg>}
export function CutView({result,onTap,onFix,photo,onStroke,onUndo}){
 const svg=useRef(),[focus,setFocus]=useState(null),[tool,setTool]=useState('view'),[size,setSize]=useState(14),[line,setLine]=useState(null),painting=!!onStroke&&tool!=='view',{polys,nodes,dropped=[],bridges=[],marks,check}=result,status=statusOf(check),show=id=>!focus||focus===id;
 const tap=e=>{if(!onTap)return;const r=svg.current.getBoundingClientRect();onTap([Math.round((e.clientX-r.left)/r.width*FIELD[0]),Math.round((e.clientY-r.top)/r.height*FIELD[1])])};
 const at=e=>{const r=svg.current.getBoundingClientRect();return [(e.clientX-r.left)/r.width*FIELD[0],(e.clientY-r.top)/r.height*FIELD[1]]};
 const down=e=>{if(!painting)return;e.preventDefault();svg.current.setPointerCapture(e.pointerId);setLine([at(e)])},move=e=>{if(line&&painting){const q=at(e);setLine(l=>[...l,q])}},up=()=>{if(line)onStroke({on:tool==='add',r:size,pts:line});setLine(null)};
 const sheet=painting&&photo?.7:1;
 return <div className="pixel-editor">
  {onStroke&&<div className="pixel-bar" role="toolbar" aria-label="Правка силуэта"><div className="pixel-seg">{[['view','Смотреть'],['add','Добавить'],['cut','Убрать']].map(([id,name])=><button key={id} type="button" aria-pressed={tool===id} onClick={()=>setTool(id)}>{name}</button>)}</div><span className="pixel-gap"/><button type="button" className="pixel-chip" disabled={!onUndo} onClick={onUndo} aria-label="Отменить">↶</button></div>}
  <svg ref={svg} className={'pixel-canvas cut-canvas'+(onTap?' is-live':'')+(painting?' is-paint':'')} viewBox={box} role="img" aria-label="Рисунок сплошным вырезом: светлое — отверстие, тёмное — лист" onClick={tap} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
   {painting&&photo&&<image href={photo} width={FIELD[0]} height={FIELD[1]} preserveAspectRatio="none"/>}
   <path d={`M0 0H${FIELD[0]}V${FIELD[1]}H0Z`+cutPath(polys)} fill="#1f221d" fillRule="evenodd" fillOpacity={sheet}/><path d={cutPath(polys)} fill="#eef1f4" fillOpacity={painting&&photo?.45:1}/>
   {line&&<path d={'M'+line.map(q=>q.join(' ')).join('L')+(line.length<2?`l.1 0`:'')} stroke={tool==='add'?'#eef1f4':'#1f221d'} strokeWidth={size*2} strokeLinecap="round" strokeLinejoin="round" strokeOpacity=".85" fill="none"/>}
   {show('drop')&&<path d={cutPath(dropped)} fill="#e2553f" fillOpacity=".75"/>}
   {marks&&show('held')&&<path d={dots(marks.held)} fill="#d9a021" fillOpacity=".55"/>}
   {bridges.map((b,i)=><path key={i} d={`M${b[0]} ${b[1]}L${b[2]} ${b[3]}`} stroke="#d9a021" strokeWidth="2.5"/>)}
   {marks&&show('thin')&&<path d={dots(marks.thin)} fill="#e2553f"/>}{marks&&show('slot')&&<path d={dots(marks.slot)} fill="#8f9a86"/>}
  </svg>
  <p className="lamp-note cut-key"><span><i className="is-hole"/>отверстие, светится</span><span><i className="is-sheet"/>лист</span>{bridges.length>0&&<span><i className="is-bridge"/>мостик</span>}</p>
  {painting&&<label className="studio-slider"><span>Размер кисти<b>{size*2} мм</b></span><input type="range" className="atria-range" style={{'--p':(size-3)/57*100+'%'}} min="3" max="60" value={size} onChange={e=>setSize(+e.target.value)}/></label>}
  {onStroke&&<p className="lamp-note">{painting?(tool==='add'?'Закрасьте то, что должно войти в силуэт. Под рисунком видно фото.':'Сотрите лишнее. Под рисунком видно фото.'):'Захватило лишнее или что-то пропало — поправьте кистью: «Добавить» или «Убрать».'}</p>}
  {onTap&&<p className="lamp-note">Нажмите на любую область: лист станет отверстием, отверстие — листом. Повторное нажатие вернёт как было.</p>}
  <section className={'pixel-check is-'+status} aria-live="polite">
   <header><span className="small-label">ПРОВЕРКА ДЛЯ ПРОИЗВОДСТВА</span><strong><i aria-hidden="true"/>{word[status]}</strong></header>
   <p className="pixel-stat">вырезано {check.open} % поля{check.bridges?` · мостиков ${check.bridges}`:''}{check.lines+check.arcs?` · прямых ${check.lines}, дуг ${check.arcs}`:''}</p>
   {check.issues.map(([id,level,count])=>{const has=onTap&&(id==='drop'||marks?.[id]?.length);return <article key={id} className={'pixel-issue level-'+level+(focus===id?' is-focus':'')}>
    <button type="button" className="pixel-issue-head" aria-pressed={focus===id} disabled={!has} onClick={()=>setFocus(f=>f===id?null:id)}><i style={{background:tone[id]}} aria-hidden="true"/><span>{issueText[id][0]}{count>1?`: ${count}`:''}</span><small>{level==='fail'?'ошибка':level==='warn'?'замечание':'совет'}</small></button>
    <p>{issueText[id][1]}</p>{id==='drop'&&onFix&&<button type="button" className="pixel-fix" onClick={onFix}>Поставить мостики</button>}
   </article>})}
   {status==='ok'&&<p className="pixel-ok">Ничего не выпадает, тонких мест и перегруза вырезом нет.</p>}
   {nodes&&<button type="button" className="pixel-chip" onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([contourDxf(nodes,FIELD)],{type:'application/dxf'}));a.download='ATRIA-P1-800-vyrez.dxf';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}}>Скачать контур для станка, DXF</button>}
   <details className="pixel-rules"><summary>Что проверяется</summary><ul>
    <li>Куски листа, которые после резки ничем не держатся.</li><li>Полоски листа уже {CUT_RULES.thin} мм и пазы уже {CUT_RULES.slot} мм.</li><li>Крупные части на перемычках уже {CUT_RULES.neck} мм, длинные мостики, общая доля выреза.</li>
    <li>Пороги — рабочие правила ATRIA, предварительные: уточняются по первым вырезанным образцам.</li></ul></details>
  </section>
 </div>;
}
