import React,{useRef,useState,useId} from 'react';
import {FIELD,cutPath,statusOf,issueText,CUT_RULES} from './panelCut';
// The smooth cut-out: thumbnail, large view (tap a region to turn it into an opening or back) and its check.
const word={ok:'Можно резать',warn:'Есть замечания',fail:'Нужно исправить'},tone={drop:'#e2553f',thin:'#e2553f',held:'#d9a021',long:'#d9a021',slot:'#8f9a86',open:'currentColor',wide:'currentColor',empty:'currentColor'};
const box=`0 0 ${FIELD[0]} ${FIELD[1]}`,dots=a=>a.map(([x,y])=>`M${x-.8} ${y-.8}h1.6v1.6h-1.6z`).join('');
// The printed drawing shows only through the opening, as it does on the real panel.
function Ink({polys,ink}){const id='ink'+useId().replace(/\W/g,'');return ink?<><clipPath id={id}><path d={cutPath(polys)} clipRule="evenodd"/></clipPath><image href={ink} width={FIELD[0]} height={FIELD[1]} preserveAspectRatio="none" clipPath={`url(#${id})`} pointerEvents="none"/></>:null}
export function CutThumb({polys,ink}){return <svg viewBox={box} aria-hidden="true"><rect width={FIELD[0]} height={FIELD[1]} fill="#1f221d"/><path d={cutPath(polys)} fill="#eef1f4" fillRule="evenodd"/><Ink polys={polys} ink={ink}/></svg>}
export function CutView({result,onTap,onFix,hint}){
 const svg=useRef(),[focus,setFocus]=useState(null),{polys,ink,dropped=[],bridges=[],marks,check}=result,status=statusOf(check),show=id=>!focus||focus===id;
 const tap=e=>{if(!onTap)return;const r=svg.current.getBoundingClientRect();onTap([Math.round((e.clientX-r.left)/r.width*FIELD[0]),Math.round((e.clientY-r.top)/r.height*FIELD[1])])};
 return <div className="pixel-editor">
  <svg ref={svg} className={'pixel-canvas cut-canvas'+(onTap?' is-live':'')} viewBox={box} role="img" aria-label="Рисунок сплошным вырезом: светлое — отверстие, тёмное — лист" onClick={tap}>
   <rect width={FIELD[0]} height={FIELD[1]} fill="#1f221d"/><path d={cutPath(polys)} fill="#eef1f4"/><Ink polys={polys} ink={ink}/>
   {show('drop')&&<path d={cutPath(dropped)} fill="#e2553f" fillOpacity=".75"/>}
   {marks&&show('held')&&<path d={dots(marks.held)} fill="#d9a021" fillOpacity=".55"/>}
   {bridges.map((b,i)=><path key={i} d={`M${b[0]} ${b[1]}L${b[2]} ${b[3]}`} stroke="#d9a021" strokeWidth="2.5"/>)}
   {marks&&show('thin')&&<path d={dots(marks.thin)} fill="#e2553f"/>}{marks&&show('slot')&&<path d={dots(marks.slot)} fill="#8f9a86"/>}
  </svg>
  <p className="lamp-note cut-key"><span><i className="is-hole"/>отверстие, светится</span><span><i className="is-sheet"/>лист</span>{ink&&<span><i className="is-ink"/>чёрная печать на акриле</span>}{bridges.length>0&&<span><i className="is-bridge"/>мостик</span>}</p>
  {onTap&&<p className="lamp-note">{hint||'Нажмите на любую область: лист станет отверстием, отверстие — листом. Повторное нажатие вернёт как было.'}</p>}
  <section className={'pixel-check is-'+status} aria-live="polite">
   <header><span className="small-label">ПРОВЕРКА ДЛЯ ПРОИЗВОДСТВА</span><strong><i aria-hidden="true"/>{word[status]}</strong></header>
   <p className="pixel-stat">вырезано {check.open} % поля{check.bridges?` · мостиков ${check.bridges}`:''}</p>
   {check.issues.map(([id,level,count])=>{const has=onTap&&(id==='drop'||marks?.[id]?.length);return <article key={id} className={'pixel-issue level-'+level+(focus===id?' is-focus':'')}>
    <button type="button" className="pixel-issue-head" aria-pressed={focus===id} disabled={!has} onClick={()=>setFocus(f=>f===id?null:id)}><i style={{background:tone[id]}} aria-hidden="true"/><span>{issueText[id][0]}{count>1?`: ${count}`:''}</span><small>{level==='fail'?'ошибка':level==='warn'?'замечание':'совет'}</small></button>
    <p>{issueText[id][1]}</p>{id==='drop'&&onFix&&<button type="button" className="pixel-fix" onClick={onFix}>Поставить мостики</button>}
   </article>})}
   {status==='ok'&&<p className="pixel-ok">Ничего не выпадает, тонких мест и перегруза вырезом нет.</p>}
   <details className="pixel-rules"><summary>Что проверяется</summary><ul>
    <li>Куски листа, которые после резки ничем не держатся.</li><li>Полоски листа уже {CUT_RULES.thin} мм и пазы уже {CUT_RULES.slot} мм.</li><li>Крупные части на перемычках уже {CUT_RULES.neck} мм, длинные мостики, общая доля выреза.</li>
    <li>Пороги — рабочие правила ATRIA, предварительные: уточняются по первым вырезанным образцам.</li></ul></details>
  </section>
 </div>;
}
