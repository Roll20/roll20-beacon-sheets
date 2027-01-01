// Framing coordinates are fractions of the available overflow, never pixels.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
function normalized(pair,npc=false){
 return [0,1].map(i=>{
  const c=pair?.[i]
  return {x:Number.isFinite(c?.x)?clamp(c.x):.5,y:Number.isFinite(c?.y)?clamp(c.y):npc ? .25 : .5,z:Number.isFinite(c?.z)?clamp(c.z,1,4):1}
 })
}
function frameStyle({x,y,z}){
 const pos=x*100+'% '+y*100+'%'
 return 'object-position:'+pos+';transform-origin:'+pos+';transform:scale('+z+')'
}
export function image62(src,pair,kind,thumb=false){
 if(!/^(https:\/\/|blob:)[^\s<>"']+$/i.test(src||''))return ''
 const npc=kind==='portrait'||kind==='keeper'
 const c=normalized(pair,npc)[thumb?1:0]
 const large=!thumb||kind==='keeper'
 return '<span class="crop62 '+kind+(thumb?' thumb62':'')+'"'+(large?' role="button" tabindex="0" title="View full artwork" aria-label="View full artwork"':'')+'><img draggable="false" alt="" loading="lazy" referrerpolicy="no-referrer" style="'+frameStyle(c)+'" src="'+esc(src)+'"></span>'
}
function enlarge(e){
 const el=e.target.closest?.('.crop62[role=button]')
 if(!el)return
 if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return
 e.preventDefault();e.stopPropagation()
 const d=document.createElement('dialog')
 d.className='artFull62'
 d.innerHTML='<button type="button" aria-label="Close artwork">✕</button><img alt="Full artwork" referrerpolicy="no-referrer">'
 d.querySelector('img').src=el.querySelector('img').src
 d.onclick=()=>d.close();d.onclose=()=>d.remove()
 document.body.append(d);d.showModal()
}
document.addEventListener('click',enlarge,true)
document.addEventListener('keydown',enlarge,true)
export function editArtwork(dialog,modal,select,target,label,record,save){
 const npc=target.id!=null,banner=!npc&&target.iid==null
 const current=record?.img||'',names=[npc?'Portrait':banner?'Banner':'Item detail','Thumbnail']
 let pair=normalized(record?.framing,npc),focus=0,held,lastSource=current
 const sources=[...(current?[['keep','Current artwork']]:[]),['token','Selected Roll20 token'],['url','HTTPS image URL'],['clear',npc?'Use automatic portrait':'Remove artwork']]
 modal(label,`<div class="artEdit62">${select('source','Image source',sources,current?'keep':'token')}
 <label hidden data-url>Image URL<input type=url name=url placeholder="https://…"></label>
 <div class="stage62">
 <div class="viewport62" tabindex=0 role=group aria-label="Drag or use arrow keys to position the artwork"><img referrerpolicy="no-referrer" draggable=false alt=""></div>
 <div class="examples62">${names.map((s,i)=>'<button type=button data-index="'+i+'"><span><img referrerpolicy="no-referrer" draggable=false alt=""></span>'+s+'</button>').join('')}</div>
 </div>
 <small class="help62"></small>
 <section class="sliders62"><div><strong></strong><output></output></div>
 <input type=range min=100 max=400 step=1 aria-label="Artwork zoom">
 <div><button type=button data-reset>Reset crop</button><button type=button data-copy>Copy framing</button></div></section></div>`,'Apply artwork',f=>{
  const source=f.get('source'),url=source==='url'?f.get('url').trim():''
  if(source==='url'&&!/^https:\/\/[^\s<>"']+$/i.test(url))throw Error('Enter an HTTPS image URL.')
  const framing=source==='url'||source==='keep'?pair.map(c=>Object.fromEntries(Object.entries(c).map(([k,v])=>[k,+v.toFixed(5)]))):null
  save({op:'image',...target,url,token:source==='token',keep:source==='keep',framing})
  dialog.close()
 })
 const root=dialog.querySelector('.artEdit62'),q=s=>root.querySelector(s)
 const viewport=q('.viewport62'),img=viewport.firstChild,zoom=q('[type=range]'),source=q('select'),url=q('[name=url]')
 const examples=[...root.querySelectorAll('[data-index]')]
 const ratio=banner?Math.max(1.4,Math.min(15,measureBanner())):1
 function measureBanner(){
  const r=document.querySelector('#management4 .psHero')?.getBoundingClientRect()
  return r?.height?r.width/r.height:3
 }
 function draw(){
  const c=pair[focus]
  viewport.style.aspectRatio=focus?1:ratio
  viewport.style.borderRadius=npc?'50%':'8px'
  img.style.cssText=frameStyle(c)
  examples.forEach((b,i)=>{
   b.setAttribute('aria-pressed',i===focus)
   b.firstChild.style.aspectRatio=i?1:ratio
   b.firstChild.style.borderRadius=npc?'50%':'6px'
   b.querySelector('img').style.cssText=frameStyle(pair[i])
  })
  zoom.value=Math.round(c.z*100)
  q('output').textContent=zoom.value+'%'
  q('strong').textContent=names[focus]
  q('[data-copy]').textContent='Copy to '+names[1-focus].toLowerCase()
 }
 const hint=target.beast?'The thumbnail appears in the Bestiary list and Quick View.':npc?'The thumbnail also appears beside shopkeepers.':banner?'The banner adapts to the shop width.':'The larger image appears in expanded item details.'
 function load(){
  const mode=source.value,src=mode==='keep'?current:mode==='url'?url.value.trim():''
  q('[data-url]').hidden=mode!=='url';url.disabled=mode!=='url'
  const show=/^(https:\/\/|blob:)[^\s<>"']+$/i.test(src)
  q('.stage62').hidden=q('.sliders62').hidden=!show
  q('.help62').textContent=show?'Drag or use arrow keys. Zoom for more room to move. '+hint:mode==='token'?'Select a tabletop graphic and apply. Reopen the image control to frame the saved picture.':mode==='clear'?'The saved crop will also be removed.':'Paste a direct HTTPS image URL to preview.'
  if(!show)return
  if(src!==lastSource){pair=normalized(src===current?record?.framing:null,npc);lastSource=src}
  img.onerror=()=>q('.help62').textContent='Preview unavailable. Check the image URL or token permissions.'
  for(const el of root.querySelectorAll('img'))el.src=src
  draw()
 }
 source.onchange=url.oninput=load
 examples.forEach((b,i)=>b.onclick=()=>{focus=i;draw()})
 q('[data-reset]').onclick=()=>{pair[focus]=normalized(null,npc)[focus];draw()}
 q('[data-copy]').onclick=()=>{pair[1-focus]={...pair[focus]};draw()}
 zoom.oninput=()=>{pair[focus].z=+zoom.value/100;draw()}
 viewport.onwheel=e=>{e.preventDefault();zoom.value=+zoom.value-Math.sign(e.deltaY)*10;zoom.oninput()}
 function shift(c,dx,dy){
  const w=viewport.clientWidth,h=viewport.clientHeight,iw=img.naturalWidth,ih=img.naturalHeight
  if(!iw||!ih)return
  const k=Math.max(w/iw,h/ih)*c.z
  if(iw*k>w+.01)pair[focus].x=clamp(c.x-dx/(iw*k-w))
  if(ih*k>h+.01)pair[focus].y=clamp(c.y-dy/(ih*k-h))
  draw()
 }
 viewport.onpointerdown=e=>{if(!e.isPrimary)return;viewport.focus();viewport.setPointerCapture(e.pointerId);held={x:e.clientX,y:e.clientY,c:{...pair[focus]}}}
 viewport.onpointermove=e=>{if(held&&e.isPrimary)shift(held.c,e.clientX-held.x,e.clientY-held.y)}
 viewport.onlostpointercapture=()=>held=null
 viewport.onkeydown=e=>{const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];if(step){e.preventDefault();shift({...pair[focus]},...step.map(n=>n*(e.shiftKey?20:4)))}}
 load()
}
