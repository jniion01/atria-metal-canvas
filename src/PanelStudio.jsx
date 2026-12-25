import React,{useRef,useState,useEffect,useMemo} from 'react';
import {Icon} from './Icons';
import {PixelEditor,PixelThumb} from './PanelEditor';
import {imageToRows,cropOf,styles,defaults,autoParams,examples} from './panelImage';
import {addRibs,addBridges,dropLonely,checkPanel} from './panelCheck';
// Full-screen studio: a photo on the left, the pixel picture it becomes on the right, the style and its
// parameters between them. The picture stays editable by hand, and the production check stays in view.
const sliders=[['level','Порог яркости','%',5,95],['contrast','Контраст','%',50,250],['zoom','Масштаб','%',100,300],['x','Сдвиг по горизонтали','',-100,100],['y','Сдвиг по вертикали','',-100,100]];
export default function PanelStudio({rows,onChange,onClose,pick}){
 const [image,setImage]=useState(null),[p,setP]=useState(defaults),[error,setError]=useState(''),file=useRef(),source=useRef(),box=useRef(),timer=useRef(),asked=useRef(false);
 const set=(key,value)=>setP(o=>({...o,[key]:value}));
 const [drag,setDrag]=useState(false);
 const open=(url,revoke)=>{const img=new Image();img.onload=()=>{if(revoke)URL.revokeObjectURL(url);setError('');setP(o=>autoParams(img,{...defaults,style:o.style}));setImage(img)};img.onerror=()=>{if(revoke)URL.revokeObjectURL(url);setError('Не удалось открыть файл. Подойдут JPEG, PNG, WebP.')};img.src=url};
 const take=f=>{if(f&&f.type.startsWith('image/'))open(URL.createObjectURL(f),true);else if(f)setError('Это не картинка. Подойдут JPEG, PNG, WebP.')};
 const load=e=>{const f=e.target.files?.[0];e.target.value='';take(f)};
 useEffect(()=>{const paste=e=>{const f=[...(e.clipboardData?.files||[])].find(x=>x.type.startsWith('image/'));if(f){e.preventDefault();take(f)}};window.addEventListener('paste',paste);return()=>window.removeEventListener('paste',paste)},[]);
 const previews=useMemo(()=>image?Object.fromEntries(styles.map(([id])=>[id,imageToRows(image,{...p,style:id})])):null,[image,p]);
 const made=useMemo(()=>{if(!image)return null;let r=imageToRows(image,p);if(p.clean)r=dropLonely(r);if(p.fit){r=addRibs(r);r=addBridges(r)}return r},[image,p]);
 // The panel behind the studio is rebuilt a moment after the last change, not on every slider step.
 useEffect(()=>{if(!made)return;clearTimeout(timer.current);timer.current=setTimeout(()=>onChange(made),220);return()=>clearTimeout(timer.current)},[made]);
 useEffect(()=>{if(!image||!source.current)return;const c=source.current,g=c.getContext('2d'),{sx,sy,side}=cropOf(image,p);g.fillStyle='#111';g.fillRect(0,0,c.width,c.height);g.drawImage(image,sx,sy,side,side,0,0,c.width,c.height)},[image,p.zoom,p.x,p.y]);
 useEffect(()=>{box.current?.querySelector('button')?.focus({preventScroll:true});if(pick&&!asked.current){asked.current=true;file.current?.click()}const esc=e=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc)},[]);
 const raw=useMemo(()=>image?checkPanel(imageToRows(image,p)):null,[image,p]),current=styles.find(s=>s[0]===p.style);
 return <div className={'studio'+(drag?' is-drag':'')} role="dialog" aria-modal="true" aria-labelledby="studio-title" ref={box} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={e=>{if(e.currentTarget===e.target)setDrag(false)}} onDrop={e=>{e.preventDefault();setDrag(false);take(e.dataTransfer.files?.[0])}}>
  <header className="studio-head"><div><span className="small-label">ATRIA / ПАНЕЛЬ P1 · 800</span><h2 id="studio-title">Студия рисунка</h2></div><div className="studio-actions"><button type="button" className="pixel-chip" onClick={()=>file.current.click()}>{image?'Другое фото':'Загрузить фото'}</button><button type="button" className="primary-action studio-done" onClick={onClose}>Готово<Icon name="arrow"/></button></div></header>
  <input ref={file} type="file" accept="image/*" hidden onChange={load}/>
  <div className="studio-body">
   <section className="studio-col studio-photo" aria-label="Исходное фото">
    <span className="small-label">01 — ФОТО</span>
    {image?<><div className="studio-source"><canvas ref={source} width="520" height="520"/></div><p className="lamp-note">Весь кадр — это поле рисунка на панели. Двигайте его масштабом и сдвигом.</p></>
     :<button type="button" className="studio-drop" onClick={()=>file.current.click()}><Icon name="plus" size={28}/><strong>Выберите фото или рисунок</strong><span>Можно перетащить файл сюда или вставить из буфера. Лучше всего получается крупный объект на спокойном фоне. Файл остаётся в браузере.</span></button>}
    <div className="studio-examples"><span className="small-label">ИЛИ ПОПРОБУЙТЕ НА ПРИМЕРЕ</span><div>{examples.map(([id,name])=><button key={id} type="button" onClick={()=>open(`./examples/${id}.jpg`)}><img src={`./examples/${id}.jpg`} alt="" loading="lazy"/><span>{name}</span></button>)}</div><p className="lamp-note">Карты колод Райдера — Уэйта (1909) и Марсельского таро, общественное достояние.</p></div>
    {error&&<p role="alert" className="ar-error">{error}</p>}
   </section>
   <section className="studio-col studio-style" aria-label="Стиль и параметры">
    <span className="small-label">02 — СТИЛЬ</span>
    <div className="studio-styles" role="group" aria-label="Стиль перевода">{styles.map(([id,name])=><button key={id} type="button" aria-pressed={p.style===id} className={p.style===id?'selected':''} disabled={!image} onClick={()=>set('style',id)}>{previews?<PixelThumb rows={previews[id]}/>:<i aria-hidden="true"/>}<span>{name}</span></button>)}</div>
    <p className="lamp-note">{current[2]}</p>
    {sliders.map(([key,label,unit,min,max])=><label key={key} className="studio-slider"><span>{label}<b>{p[key]}{unit&&' '+unit}</b></span><input type="range" className="atria-range" style={{'--p':(p[key]-min)/(max-min)*100+'%'}} min={min} max={max} value={p[key]} disabled={!image} onChange={e=>set(key,+e.target.value)}/></label>)}
    <div className="studio-toggles">{[['invert','Поменять свет и тень'],['clean','Убирать одиночные точки'],['fit','Подгонять под производство']].map(([key,label])=><label key={key} className="atria-switch"><input type="checkbox" checked={p[key]} disabled={!image} onChange={e=>set(key,e.target.checked)}/><i aria-hidden="true"/><span>{label}</span></label>)}</div>
    {image&&p.fit&&raw&&raw.status!=='ok'&&<p className="lamp-note studio-fitnote">Без подгонки у рисунка были бы замечания: {raw.issues.filter(i=>i.level!=='note').map(i=>i.title.toLowerCase()).join('; ')}. Студия добавила рёбра и мостики сама.</p>}
    <button type="button" className="pixel-chip" disabled={!image} onClick={()=>setP(o=>autoParams(image,{...defaults,style:o.style}))}>Подобрать автоматически</button>
   </section>
   <section className="studio-col studio-result" aria-label="Рисунок из окон">
    <span className="small-label">03 — РИСУНОК И ПРОВЕРКА</span>
    <PixelEditor rows={made||rows} onChange={onChange}/>
   </section>
  </div>
 </div>;
}
