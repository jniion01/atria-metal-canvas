import {GRID,getPixel} from './panelPatterns';
// Production check of a pixel picture. The grid already guarantees the basics (every window is separate,
// 4 mm webs, 50 mm margin), so the check looks for what a picture can still get wrong: a sheet turned into
// a weak lattice, pieces that hang on webs alone, and noise that will not read. The thresholds are ATRIA's
// own working rules for a 3 mm composite sheet; they are preliminary until the first cut samples.
const C=GRID.cols,R=GRID.rows,at=(i,j)=>j*C+i;
export const RULES={web:4,sheet:3,window:[22,12],radius:1,latticeWarn:[6,10],latticeFail:[12,19],openWarn:.55,openFail:.75,islandFail:30,lonely:8,minLit:12};
const NB4=[[1,0],[-1,0],[0,1],[0,-1]];
function grid(rows){const g=new Uint8Array(C*R);for(let j=0;j<R;j++)for(let i=0;i<C;i++)g[at(i,j)]=getPixel(rows,i,j);return g}
function toRows(g){const rows=[];for(let j=0;j<R;j++){let v=0;for(let i=0;i<C;i++)if(g[at(i,j)])v+=2**(C-1-i);rows.push(v)}return rows}
// Cells that belong to at least one fully lit block of w × h windows.
function blocks(g,w,h){
 const S=new Int32Array((C+1)*(R+1)),s=(i,j)=>S[j*(C+1)+i];
 for(let j=0;j<R;j++)for(let i=0;i<C;i++)S[(j+1)*(C+1)+i+1]=g[at(i,j)]+s(i,j+1)+s(i+1,j)-s(i,j);
 const out=new Set();
 for(let j=0;j+h<=R;j++)for(let i=0;i+w<=C;i++)if(s(i+w,j+h)-s(i,j+h)-s(i+w,j)+s(i,j)===w*h)for(let y=j;y<j+h;y++)for(let x=i;x<i+w;x++)out.add(at(x,y));
 return out;
}
// Solid cells the sheet margin does not reach through other solid cells: they hang on the webs alone.
function islands(g){
 const seen=new Uint8Array(C*R),queue=[];
 const push=(i,j)=>{if(i<0||j<0||i>=C||j>=R)return;const k=at(i,j);if(g[k]||seen[k])return;seen[k]=1;queue.push(k)};
 for(let i=0;i<C;i++){push(i,0);push(i,R-1)}for(let j=0;j<R;j++){push(0,j);push(C-1,j)}
 while(queue.length){const k=queue.pop();NB4.forEach(([dx,dy])=>push(k%C+dx,(k/C|0)+dy))}
 const groups=[],done=new Uint8Array(C*R);
 for(let k=0;k<C*R;k++){
  if(g[k]||seen[k]||done[k])continue;const cells=[],stack=[k];done[k]=1;
  while(stack.length){const c=stack.pop();cells.push(c);NB4.forEach(([dx,dy])=>{const i=c%C+dx,j=(c/C|0)+dy;if(i<0||j<0||i>=C||j>=R)return;const n=at(i,j);if(!g[n]&&!seen[n]&&!done[n]){done[n]=1;stack.push(n)}})}
  groups.push(cells);
 }
 return {groups,supported:seen};
}
function lonely(g){const out=[];for(let j=0;j<R;j++)for(let i=0;i<C;i++){if(!g[at(i,j)])continue;let n=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=i+dx,y=j+dy;if((dx||dy)&&x>=0&&y>=0&&x<C&&y<R&&g[at(x,y)])n++}if(!n)out.push(at(i,j))}return out}
export function checkPanel(rows){
 const g=grid(rows),count=g.reduce((s,v)=>s+v,0),open=count/(C*R),issues=[];
 const fail=blocks(g,...RULES.latticeFail),warn=blocks(g,...RULES.latticeWarn),isl=islands(g).groups,alone=lonely(g);
 const mm=([w,h])=>`${w*GRID.cell[0]*1000} × ${h*GRID.cell[1]*1000} мм`;
 if(fail.size)issues.push({id:'lattice',level:'fail',fix:'ribs',cells:[...warn],title:'Слишком большая сплошная решётка',text:`Есть участок, где окна идут подряд на ${mm(RULES.latticeFail)} и больше. Лист там превращается в сетку из перемычек 4 мм: её продавит рукой и поведёт при гибке.`});
 else if(warn.size)issues.push({id:'lattice',level:'warn',fix:'ribs',cells:[...warn],title:'Крупная решётка без опоры',text:`Окна идут подряд на ${mm(RULES.latticeWarn)} и больше. Перемычки держат, но участок мягкий — лучше добавить рёбра.`});
 if(isl.length){const big=isl.some(c=>c.length>=RULES.islandFail);issues.push({id:'islands',level:big?'fail':'warn',fix:'bridges',cells:isl.flat(),title:isl.length===1?'Остров внутри выреза':`Острова внутри вырезов: ${isl.length}`,text:big?'Крупный участок листа окружён окнами со всех сторон и держится только на перемычках 4 мм. Его нужно связать с остальным листом мостиком.':'Участок листа окружён окнами со всех сторон и держится только на перемычках 4 мм. Держится, но это слабое место: надёжнее связать его мостиком.'})}
 if(open>=RULES.openFail)issues.push({id:'open',level:'fail',cells:[],title:'Вырезано слишком много',text:`Окна занимают ${Math.round(open*100)} % поля. Больше ${RULES.openFail*100} % лицо теряет жёсткость — уберите часть окон.`});
 else if(open>=RULES.openWarn)issues.push({id:'open',level:'warn',cells:[],title:'Вырезано много',text:`Окна занимают ${Math.round(open*100)} % поля. Выше ${RULES.openWarn*100} % лицо становится заметно мягче.`});
 if(count<RULES.minLit)issues.push({id:'empty',level:'warn',cells:[],title:'Рисунок почти пустой',text:`Включено ${count} окон. Панель будет почти тёмной.`});
 if(alone.length>RULES.lonely)issues.push({id:'lonely',level:'note',fix:'lonely',cells:alone,title:`Одиночные окна: ${alone.length}`,text:'Отдельные точки вырезаются без проблем, но с двух-трёх метров читаются как шум, а не как рисунок.'});
 const status=issues.some(i=>i.level==='fail')?'fail':issues.some(i=>i.level==='warn')?'warn':'ok';
 return {status,count,open,issues};
}
// Automatic fixes: each one changes as little of the picture as it can.
export function addRibs(rows){
 const g=grid(rows),zone=blocks(g,...RULES.latticeWarn),[w,h]=RULES.latticeWarn;
 zone.forEach(k=>{if(k%C%w===w-1||(k/C|0)%h===h-1)g[k]=0});return toRows(g);
}
export function addBridges(rows){
 const g=grid(rows);
 for(let pass=0;pass<600;pass++){
  const {groups,supported}=islands(g);if(!groups.length)break;
  // Shortest way from the island through windows to supported sheet (or to the margin outside the grid).
  const from=new Int32Array(C*R).fill(-2),queue=[...groups[0]];groups[0].forEach(k=>{from[k]=-1});let end=-1;
  for(let q=0;q<queue.length&&end<0;q++){const c=queue[q];for(const [dx,dy] of NB4){const i=c%C+dx,j=(c/C|0)+dy;if(i<0||j<0||i>=C||j>=R){end=c;break}const n=at(i,j);if(from[n]!==-2)continue;from[n]=c;if(!g[n]&&supported[n]){end=n;break}queue.push(n)}}
  if(end<0)break;for(let k=end;k>=0;k=from[k])g[k]=0;
 }
 return toRows(g);
}
export function dropLonely(rows){const g=grid(rows);lonely(g).forEach(k=>{g[k]=0});return toRows(g)}
export const fixes={ribs:[addRibs,'Добавить рёбра'],bridges:[addBridges,'Связать мостиками'],lonely:[dropLonely,'Убрать одиночные']};
