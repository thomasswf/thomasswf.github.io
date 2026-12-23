'use strict';
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const langs = ['zh','ja','en'];
const url = new URL(location.href);
let saved;
try { saved=localStorage.getItem('site-lang'); } catch {}
const lang=[url.searchParams.get('lang'),saved,'zh'].find(l=>langs.includes(l));
const li=langs.indexOf(lang);
const tr = x => (Array.isArray(x)?x:x.split('|'))[li];
const pad=n=>String(n).padStart(2,'0');
const el=(tag,cls='',str='')=>{
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=str;
  return node;
};
const link=(href,label,cls='')=>Object.assign(el('a',cls,label),{href});
const button=(label,action,cls='')=>Object.assign(el('button',cls,label),{type:'button',onclick:action});
const root='../assets/travel/osaka-kyoto/';
const mapError=tr('地圖未能載入，可使用行程連結。|地図を読み込めません。旅程のリンクをご利用ください。|Map unavailable. Use the itinerary links.');
const colors=['#984425','#496241','#375b72','#805928'];
const themes=['街頭與美食|街と食|Street food','咖啡與工藝|珈琲と工芸|Coffee & craft','茶與器物|茶と器|Tea & pottery','湖畔與歸途|湖と帰路|Lakeside'];
const places=['大阪|大阪|Osaka','大阪 → 京都|大阪 → 京都|Osaka → Kyoto','京都|京都|Kyoto','京都 → 大津 → 京都|京都 → 大津 → 京都|Kyoto → Otsu → Kyoto'];
const photosLabel=n=>tr([n+' 張相片','写真 '+n+' 枚',n+(n===1?' photo':' photos')]);
const museumLinks={'20-museum':'sen-oku.html','20-raku':'raku.html','20-5':'index.html#kawai'};
const groups=new Map();
const stopMap=new Map();
const focusMaps=[];
const tabs=$('.tabs');
let days,photos,courses;
function linksForLanguage(){
  all('.languages a').forEach(a=>{
    const l=new URL(a.href).searchParams.get('lang');
    const addr=new URL(location.href);
    addr.searchParams.set('lang',l);
    a.href=addr.href;
    if(l===lang){a.className='active';a.setAttribute('aria-current','true')}
  });
}
function header(){
  document.documentElement.lang=lang==='zh'?'zh-Hant':lang;
  try{localStorage.setItem('site-lang',lang)}catch{}
  const home=lang==='en'?'../':'../'+lang+'/';
  $('.brand').href=home;
  const back='./?lang='+lang;
  const nav=$('header nav');
  nav.append(link(home+'work.html',tr('工作|仕事|Work')),link(back,tr('生活・旅行|暮らし・旅|Life & Travel')),
    link(home+'interests.html',tr('興趣|趣味|Hobbies')),link('../museum/?lang='+lang,tr('博物館|博物館|Museums')));
  nav.children[1].setAttribute('aria-current','page');
  linksForLanguage();
  $('.skip').textContent=tr('跳至遊記|本文へ|Skip to journal');
  $('.back').href=$('footer a').href=back;
  $('.back').textContent=$('footer a').textContent=tr('← 旅行紀錄|← 旅の記録|← Travel journal');
  $('footer a:nth-child(2)').textContent=tr('回到頁首 ↑|先頭へ ↑|Back to top ↑');
  $('h1').textContent=tr('大阪・京都|大阪・京都|Osaka & Kyoto');
  document.title=$('h1').textContent+' — Thomas Sin';
  $('.intro h2').textContent=tr('器物、咖啡與冬日京都|器と珈琲、冬の京都|Ceramics, coffee and Kyoto in winter');
  $('.intro p').textContent=tr('四天都在看器物。青銅器、茶碗、登窯，最後買了兩隻不知道作者的茶杯回家。|青銅器、茶碗、登り窯。四日間、器を見て歩いた。最後に、作り手の名を知らない茶杯を二つ持ち帰った。|Four days looking at bronzes, tea bowls and a climbing kiln. I came home with two cups. I still don’t know who made them.');
  $('figcaption').textContent=tr('雨中的苔庭與手心的咖啡　／　京都|雨の苔庭と手の中の珈琲　／　京都|A moss garden in the rain and coffee in hand   /   Kyoto');
  tabs.setAttribute('aria-label',tr('每日行程|日別の旅程|Day navigation'));
  $('#status').textContent=tr('正在載入遊記…|読み込み中…|Loading journal…');
}
function photoText(p){
  return p.alt?tr(p.alt):p.course?tr(courses[p.course])[0]:tr(stopMap.get(p.stop_id).title);
}
function photoButton(p,items){
  const btn=button('',()=>show(items,items.indexOf(p)));
  const img=el('img');
  img.loading='lazy';
  img.width=p.width;
  img.height=p.height;
  img.alt=photoText(p)+' · '+(items.indexOf(p)+1);
  img.src=root+(p.medium||p.thumb);
  img.onerror=()=>{img.onerror=null;img.src=root+p.thumb};
  const ratio=p.width/p.height;
  btn.style.setProperty('--ar',ratio);
  btn.style.setProperty('--basis',(ratio*148)+'px');
  btn.style.setProperty('--bound',Math.min(p.medium?760:p.width,ratio*496)+'px');
  btn.append(img);
  return btn;
}
function gallery(parent,items,album=items,limit=4){
  const wall=el('div','gallery');
  const lead=items.find(p=>p.lead)||items[0];
  const order=[lead,...items.filter(p=>p!==lead)];
  function fill(expanded){
    wall.replaceChildren();
    const shown=expanded?order:order.slice(0,limit);
    for(const p of shown){
      const b=photoButton(p,album);
      if(shown.length===1)b.className='single';
      else if(shown.length===2 && Math.abs(items[0].width/items[0].height-items[1].width/items[1].height)<.1)b.className='pair';
      else if(p===lead && shown.length>=3 && p.width>=p.height)b.className='featured';
      wall.append(b);
    }
  }
  fill(false);
  parent.append(wall);
  if(items.length<=limit)return;
  const label=tr(['查看全部 '+items.length+' 張相片 ＋','全 '+items.length+' 枚を見る ＋','View all '+items.length+' photos ＋']);
  const more=button(label,()=>{
    const expand=more.getAttribute('aria-expanded')!=='true';
    fill(expand);
    more.setAttribute('aria-expanded',String(expand));
    more.textContent=expand?tr('收起相片 −|閉じる −|Show fewer −'):label;
    if(!expand)parent.scrollIntoView();
  },'more');
  more.setAttribute('aria-expanded','false');
  parent.append(more);
}
function meal(section,items){
  const detail=el('details','courses');
  detail.append(el('summary','',tr('逐道看菜式與相片|一品ずつ見る|Explore the meal course by course')));
  for(const [id,copy] of Object.entries(courses)){
    const entry=el('div','course');
    entry.id=id;
    const [title,desc]=tr(copy);
    entry.append(el('h4','',title),el('p','',desc));
    const list=items.filter(p=>p.course===id);
    if(list.length)gallery(entry,list,items,Infinity);
    detail.append(entry);
  }
  section.append(detail);
}
function shareLink(stop){
  const label=tr('複製連結|リンクをコピー|Copy link');
  const b=button(label,async()=>{
    const u=new URL(location.href);
    u.searchParams.set('lang',lang);
    u.hash=stop.id;
    try{
      await navigator.clipboard.writeText(u.href);
      b.textContent=tr('已複製 ✓|コピー済み ✓|Copied ✓');
      setTimeout(()=>b.textContent=label,1800);
    }catch{window.prompt(label,u.href)}
  });
  b.setAttribute('aria-live','polite');
  return b;
}
function stopEntry(stop,number){
  const section=el('section','stop');
  section.id=stop.id;
  const h=el('h3');
  h.append(el('span','num',pad(number)),tr(stop.title));
  section.append(h);
  for(const p of tr(stop.body))section.append(el('p','',p));
  const items=groups.get(stop.id)||[];
  if(items.length)gallery(section,items);
  if(stop.id.endsWith('21-3'))meal(section,items);
  const links=el('div','links');
  const museum=museumLinks[stop.id.slice(13)];
  if(museum){
    const u=new URL('../museum/'+museum,location.href);
    u.searchParams.set('lang',lang);
    links.append(link(u.href,tr('博物館筆記 →|鑑賞ノート →|Museum notes →'),'museum'));
  }
  if(stop.query) links.append(Object.assign(link('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(stop.query),'Google Maps ↗'),{target:'_blank',rel:'noopener noreferrer'}));
  links.append(shareLink(stop));
  section.append(links);
  return section;
}
function makeDay(day,i){
  const id='day-'+day.date;
  const section=el('section','day');
  section.id=id;
  section.style.setProperty('--tone',colors[i]);
  const dayNum=pad(i+1),date='12/'+day.date.slice(-2);
  const tab=link('#'+id,'');
  tab.style.setProperty('--tone',colors[i]);
  tab.append(el('strong','',dayNum),el('span','',date),el('b','',tr(themes[i])));
  tabs.append(tab);
  const layout=el('div','layout');
  layout.id='layout-'+i;
  const toggle=button('',()=>setOpen(section,layout.hidden),'daytop');
  const copy=el('div');
  copy.append(el('div','chapter','DAY '+dayNum+'   /   '+date),el('h2','',tr(places[i])+' · '+tr(themes[i])),
    el('div','day-count',photosLabel(photos.filter(p=>p.date===day.date).length)));
  toggle.append(copy);
  toggle.setAttribute('aria-expanded','true');
  toggle.setAttribute('aria-controls',layout.id);
  const side=el('details','fold');
  side.open=matchMedia('(min-width:781px)').matches;
  const map=el('div','map');
  const menu=el('ol','route');
  const story=el('div','story');
  const markers=[];
  day.stops.forEach((s,j)=>{
    const a=link('#'+s.id,'');
    a.append(el('span','num',pad(j+1)),tr(s.title));
    const item=el('li');
    item.append(a);
    menu.append(item);
    if(s.point)markers.push({number:j+1,name:tr(s.title),point:s.point,url:a.hash});
    story.append(stopEntry(s,j+1));
  });
  side.append(el('summary','',tr('當日地圖與行程|地図と行程|Map & stops')),
    map,el('p','mapnote',tr('地點及連線僅供參考，點選編號閱讀遊記。|位置と線は目安です。番号から本文へ。|Approximate locations. Select a pin to read the entry.')),menu);
  layout.append(side,story);
  section.append(toggle,layout);
  $('#days').append(section);
  focusMaps.push(routeMap(map,[{color:colors[i],items:markers}],mapError));
}
function setOpen(section,open){
  section.querySelector('.layout').hidden=!open;
  section.querySelector('.daytop').setAttribute('aria-expanded',String(open));
  update();
}
function navigate(){
  linksForLanguage();
  const target=document.getElementById(location.hash.slice(1));
  if(!target)return;
  const day=target.closest('.day');
  if(day)setOpen(day,true);
  const course=target.closest('.courses');
  if(course)course.open=true;
  target.scrollIntoView({block:'start'});
}
let last='';
function update(){
  const sections=all('.day');
  if(!sections.length)return;
  const line=Math.min(innerHeight*.27,matchMedia('(min-width:781px)').matches?160:100);
  let i=0;
  sections.forEach((s,k)=>{if(s.getBoundingClientRect().top<=line)i=k});
  const max=document.documentElement.scrollHeight-innerHeight;
  tabs.style.setProperty('--progress',Math.min(100,100*scrollY/Math.max(max,1))+'%');
  if(scrollY>=max-3)i=sections.length-1;
  const day=sections[i];
  const stops=[...day.querySelectorAll('.stop')];
  let stop=stops[0];
  if(!day.querySelector('.layout').hidden)for(const s of stops)if(s.getBoundingClientRect().top<=line)stop=s;
  if(scrollY>=max-3)stop=stops.at(-1);
  if(stop.id===last)return;
  last=stop.id;
  all('.tabs a,.route a').forEach(a=>{
    if(a.hash==='#'+stop.id||a.hash==='#'+day.id)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
  focusMaps[i]?.('#'+stop.id);
  const route=day.querySelector('.route');
  const current=route.querySelector('[aria-current]');
  if(current && route.scrollHeight>route.clientHeight){
    const r=route.getBoundingClientRect(),a=current.getBoundingClientRect();
    if(a.bottom>r.bottom||a.top<r.top) route.scrollTop+=a.top-r.top-20;
  }
}
function overview(){
  const panel=$('.overview');
  panel.hidden=false;
  panel.querySelector('summary').textContent=tr('全程地圖　大阪 → 京都 → 大津 → 京都|全行程の地図　大阪 → 京都 → 大津 → 京都|Trip map　Osaka → Kyoto → Otsu → Kyoto');
  panel.querySelector('p').textContent=tr('虛線表示每日到訪次序，並非導航路線。|点線は訪問順を示します。|Dashed lines show the order of visits. Use Google Maps for directions.');
  const routes=days.map((d,i)=>({color:colors[i],items:d.stops.flatMap((s,j)=>s.point?[{url:'#'+s.id,point:s.point,name:tr(s.title),number:i+1}]:[])}));
  routes[1].items.unshift({...routes[0].items.at(-1),number:2,url:'#stop-2026-12-20-1',name:tr(places[1])});
  routeMap($('#route-map'),routes,mapError);
}
const dlg=$('dialog'),stage=$('#stage'),frame=$('#stage img');
let album,index,scale=1,origin;
function resize(){
  if(!dlg.open||!frame.naturalWidth)return;
  const size=Math.min(stage.clientWidth/frame.naturalWidth,stage.clientHeight/frame.naturalHeight,1)*scale;
  frame.style.width=(frame.naturalWidth*size)+'px';
  frame.style.height=(frame.naturalHeight*size)+'px';
  stage.classList.toggle('zoom',scale>1);
  stage.scrollLeft=(stage.scrollWidth-stage.clientWidth)/2;
  stage.scrollTop=(stage.scrollHeight-stage.clientHeight)/2;
}
function zoom(level){scale=Math.max(1,Math.min(5,level));resize()}
function show(list,n){
  album=list;
  index=(n+album.length)%album.length;
  const p=album[index];
  if(!dlg.open)dlg.showModal();
  scale=1;
  frame.style.cssText='';
  frame.onload=resize;
  frame.onerror=()=>{frame.onerror=null;frame.src=root+p.thumb};
  frame.src=root+(p.full||p.medium||p.thumb);
  if(frame.complete && frame.naturalWidth)resize();
  frame.alt=photoText(p);
  $('#counter').textContent=(index+1)+' / '+album.length;
  const title=tr(stopMap.get(p.stop_id).title);
  $('#caption').textContent=[...new Set([title,frame.alt])].join(' · ');
  $('#prev').disabled=$('#next').disabled=album.length===1;
}
function controls(){
  const actions={
    close:['關閉|閉じる|Close',()=>dlg.close()],
    next:['下一張|次へ|Next',()=>show(album,index+1)],
    prev:['上一張|前へ|Previous',()=>show(album,index-1)],
    plus:['放大|拡大|Zoom in',()=>zoom(scale+1)],
    minus:['縮小|縮小|Zoom out',()=>zoom(scale-1)]
  };
  for(const [id,[label,action]] of Object.entries(actions)){
    const b=$('#'+id);
    b.setAttribute('aria-label',tr(label));b.title=tr(label);b.onclick=action;
  }
  frame.onclick=()=>zoom(scale>1?1:2);
  dlg.onkeydown=e=>{
    const key={ArrowRight:'next',ArrowLeft:'prev','+':'plus','-':'minus'}[e.key];
    if(key){e.preventDefault();$('#'+key).click()}
  };
  stage.ontouchstart=e=>origin=e.touches.length===1?e.touches[0]:null;
  stage.ontouchend=e=>{
    if(!origin||scale!==1)return;
    const t=e.changedTouches[0],dx=t.clientX-origin.clientX;
    if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(t.clientY-origin.clientY)*1.3) show(album,index+(dx<0?1:-1));
    origin=null;
  };
  stage.onclick=e=>{if(e.target===stage)dlg.close()};
}
async function loadData(file){
  const r=await fetch(root+file+'.json',{cache:'no-cache'});
  if(!r.ok)throw Error(file+' '+r.status);
  return r.json();
}
async function init(){
  header();
  controls();
  const [data,manifest]=await Promise.all([loadData('journal'),loadData('photos')]);
  ({days,courses}=data);
  photos=manifest.photos;
  for(const day of days)for(const stop of day.stops)stopMap.set(stop.id,stop);
  for(const p of photos){
    if(!stopMap.has(p.stop_id))throw Error('Unknown stop ID');
    if(!groups.has(p.stop_id))groups.set(p.stop_id,[]);
    groups.get(p.stop_id).push(p);
  }
  $('#stats').textContent=tr('四日旅程|4日間|4 days')+'   ·   '+photosLabel(photos.length);
  all('.cover button').forEach(b=>{
    const image=b.querySelector('img');
    const p=photos.find(p=>image.src.endsWith('/'+p.thumb));
    if(!p)return;
    if(p.hero||p.medium)image.src=root+(p.hero||p.medium);
    image.alt=photoText(p);
    const group=groups.get(p.stop_id);
    b.onclick=()=>show(group,group.indexOf(p));
  });
  $('#status').replaceChildren();
  tabs.hidden=false;
  days.forEach(makeDay);
  overview();
  addEventListener('hashchange',navigate);
  document.fonts?.ready.then(()=>{if(location.hash && !scrollY)navigate()});
  addEventListener('scroll',update,{passive:true});
  addEventListener('resize',()=>{resize();update()});
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(!a||!a.getAttribute('href').startsWith('#'))return;
    if(a.hash===location.hash){e.preventDefault();navigate()}
  });
  navigate();
  update();
  document.dispatchEvent(new CustomEvent('journal-ready'));
}
init().catch(err=>{
  console.error(err);
  $('#status').replaceChildren(button(tr('載入失敗，重新整理 ↻|再読み込み ↻|Unable to load. Retry ↻'),()=>location.reload()));
});
