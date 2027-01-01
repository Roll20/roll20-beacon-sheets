import {image62,editArtwork} from './framing.js'
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const kinds=x=>x.types||[x.type]
function typeGrid(d,a,link){
 const manual=a.manual||a.types||(a.type?[a.type]:[])
 const auto=a.detected||[]
 const hint=auto.length?'<small>From linked sheet · '+auto.map(escape).join(' · ')+'<br>Check any type to keep it even if the sheet changes.</small>':''
 return '<fieldset class="type71"><legend>Creature types</legend>'+hint+'<div>'+d.types.map(t=>'<label><input type="checkbox" name="types" value="'+escape(t)+'" '+(manual.includes(t)?'checked':'')+'>'+escape(t)+'</label>').join('')+'</div></fieldset>'
}
const danger=['Unassessed','Harmless','Minor','Dangerous','Deadly','Catastrophic']
const labels=['Overview','Appearance','Behavior','Defenses','Weaknesses','Abilities','Combat Behavior']
const btn=(key,text,cls='',title='')=>'<button type="button" class="'+cls+'" data-b7="'+key+'" title="'+escape(title)+'" aria-label="'+escape(title||text)+'">'+text+'</button>'
const select=(key,label,options,v)=>'<label>'+label+'<select name="'+key+'">'+options.map(([id,name])=>'<option value="'+escape(id)+'" '+(String(id)===String(v)?'selected':'')+'>'+escape(name)+'</option>').join('')+'</select></label>'
const input=(key,label,v='',max=80,req=false)=>'<label>'+label+'<input '+(req?'required':'')+' maxlength="'+max+'" name="'+key+'" value="'+escape(v)+'"></label>'
const text=v=>'<textarea name="v" rows="6" maxlength="1600">'+escape(v)+'</textarea>'
const img=(x,t=false)=>image62(x.img,x.framing,'beast',t)||'<span class="crop62 beast '+(t?'thumb62':'')+'">❧</span>'
const prefs=new Map()
let current
function session(key){
 if(!prefs.has(key)){
  let personal={}
  try{personal=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
  prefs.set(key,{key,personal,q:'',sort:'Creature type',type:'',cat:''})
 }
 return prefs.get(key)
}
function personal(s,x){return s.personal[x.id]||{}}
function save(s,x,changes){
 s.personal[x.id]={...personal(s,x),...changes}
 try{localStorage.setItem(s.key,JSON.stringify(s.personal))}catch{throw Error('Browser storage unavailable.')}
}
export function beastQuick(d,user){
 const s=session(user),a=d.entries,stars=a.filter(x=>personal(s,x).star)
 const rows=(title,list)=>list.length?'<h4>'+title+'</h4>'+list.slice(0,2).map(x=>'<button type="button" class="bPick" data-act="beastOpen:'+x.id+'">'+img(x,true)+'<b>'+escape(x.name)+'</b><small>'+kinds(x).map(escape).join(' · ')+'</small></button>').join(''):''
 return '<div class="b7"><div class="bCounts">'+[[a.length,'Discovered'],[a.filter(x=>x.done).length,'Researched'],[stars.length,'Favorites']].map(([n,l])=>'<div><strong>'+n+'</strong>'+l+'</div>').join('')+'</div>'+rows('Recently discovered',a.slice().sort((x,y)=>y.order-x.order))+rows('Favorites',stars)+rows('Research underway',a.filter(x=>x.study?.started))+'</div>'
}
export function beastFocus(user,id){Object.assign(session(user),{id,q:'',cat:'',type:'',sort:'Creature type'})}
function popup(){
 const d=document.createElement('dialog')
 d.className='ask5 gmDialog4'
 document.body.append(d)
 d.onclose=()=>d.remove()
 function modal(title,body,action,ok){
  d.innerHTML='<form><div class="title"><h1>'+escape(title)+'</h1></div><div class="bulk4">'+body+'<div role="alert"></div></div><div class="foot"><button type="button">Cancel</button><button class="primary">'+action+'</button></div></form>'
  d.querySelector('.foot button').onclick=()=>d.close()
  d.firstChild.onsubmit=e=>{e.preventDefault();try{ok(new FormData(e.target));d.close()}catch(err){d.querySelector('[role=alert]').textContent=err.message}}
  d.showModal()
 }
 return {d,modal}
}
const eye=(k,on)=>btn(k,'<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(on?'':'<path d="M2 2L22 22"/>')+'</svg>','bSmall',on?'Hide from party':'Reveal to party')
const pen=k=>btn(k,'✎','bSmall','Edit')
function profile(d,s,x,gm){
 if(!x)return '<p>No creatures to display.</p>'
 const p=personal(s,x),st=x.study
 const status=!x.visible?'Undiscovered':x.done?'Researched':'Discovered'
 const hero='<div class="bHero"><div>'+img(x)+(gm?btn('art','Artwork','bWide'):'')+'</div><div><div class="bLine"><small>'+kinds(x).map(t=>'<span class="bChip">'+escape(t)+'</span>').join('')+' '+status+'</small>'+(gm?pen('edit')+eye('see:'+x.id,x.visible):btn('star:'+x.id,p.star?'★':'☆','bSmall','Favorite'))+'</div><h1>'+escape(x.name)+'</h1><strong>◇ '+danger[x.level]+'</strong><div>'+x.cats.map(i=>'<span class="bChip">'+escape(d.groups[i])+'</span>').join('')+'</div><small>'+escape(x.date?'First revealed · '+x.date:'Awaiting reveal')+'</small>'+(gm?btn('link',x.link?'Linked sheet · '+escape(d.sources.find(a=>a[0]===x.link)?.[1]||'Unavailable')+' ›':'Link a monster sheet ›','bWide'):'')+'</div></div>'
 const sections=x.fields.map((a,i)=>{
  const rows=a.map((v,j)=>{
   if(!gm&&!v.v)return ''
   const k=i+':'+j
   return '<div class="'+(!v.on&&!x.done?'bDim':'')+'"><div class="bLine"><strong>'+escape(i<5?labels[i]:v.label)+'</strong>'+(gm?pen('field:'+k)+(x.done?'':eye('toggle:'+k,v.on))+(i>=5?btn('remove:'+k,'×','bSmall','Remove'):''):'')+'</div><div class="bText">'+escape(v.v||'No description yet.')+'</div></div>'
  }).join('')
  return rows||gm?'<section>'+(i>=5?'<div class="bLine"><h3>'+labels[i]+'</h3>'+ (gm?btn('field:'+i+':-1','＋ Add'):'')+'</div>':'')+rows+'</section>':''
 }).join('')
 const research=x.done?'Complete · Party-wide':st?st.hours+' / '+st.target+' h':'Unavailable'
 return hero+(gm?'<p><small>'+(x.done?'All populated fields are revealed when visible.':'Research reveals every populated field to the party.')+'</small></p>':'')+sections+(gm?'<section>'+btn('delete','Delete creature','bDelete')+'</section>':'<section><div class="bLine"><strong>Monster Research</strong>'+research+'</div>'+(st?'<progress max="'+st.target+'" value="'+st.hours+'"></progress>'+(st.active?btn('study',st.started?'Continue studying ›':'Study this creature ›','bWide'):'Downtime is closed'):'')+'</section><section><div class="bLine"><strong>Personal notes</strong>'+pen('note')+'</div><div class="bText">'+escape(p.note||'Saved in this browser for this player and character.')+'</div></section>')
}
export function beastView(d,gm,send,key='admin'){
 const s=session(key),list=d.entries
 if(gm&&s.pendingName){
  const created=list.find(x=>x.name===s.pendingName)
  if(created){s.id=created.id;delete s.pendingName}
 }
 if(!list.some(x=>x.id===s.id))s.id=list[0]?.id
 const find=id=>list.find(x=>x.id===id)
 const choices=a=>a.map(t=>[t,t])
 const sort=['Creature type','Name','Manual',...gm?[]:['Favorites']]
 const categories=d.groups.map((n,i)=>[i,n]).filter(a=>a[1])
 if(!categories.some(a=>String(a[0])===s.cat))s.cat=''
 function roster(){
  const a=list.filter(x=>(!s.type||kinds(x).includes(s.type))&&(!s.cat||x.cats.includes(+s.cat))&&x.name.toLowerCase().includes(s.q.toLowerCase())&&(s.sort!=='Favorites'||personal(s,x).star))
  const grouped=s.sort==='Creature type',manual=gm&&s.sort==='Manual'
  if(!manual&&s.sort!=='Manual')a.sort((x,y)=>x.name.localeCompare(y.name))
  const rows=grouped?d.types.filter(t=>!s.type||s.type===t).flatMap(t=>a.filter(x=>kinds(x).includes(t)).map((x,i)=>({x,heading:i?'':t}))):a.map(x=>({x}))
  return rows.map(({x,heading})=>(heading?'<h4>'+escape(heading)+'</h4>':'')+'<div data-row="'+x.id+'" class="bRow '+(s.id===x.id?'bOn':'')+'">'+(manual?'<span draggable="true" title="Drag to reorder">⠿</span>':'')+btn('open:'+x.id,img(x,true)+'<span>'+escape(x.name)+'<small>'+escape(x.done?'Researched':kinds(x).join(' · '))+'</small></span>','bPick',x.name)+(gm?eye('see:'+x.id,x.visible):btn('star:'+x.id,personal(s,x).star?'★':'☆','bSmall','Favorite'))+'</div>').join('')||'<p>No matching creatures.</p>'
 }
 const go=r=>{
  if(r.op==='identity'&&!r.id)s.pendingName=r.name.trim().replace(/\s+/g,' ')
  send(d.ref,r)
 }
 const x=find(s.id)
 function bind(){
  const root=document.getElementById('beast7');if(!root||current!==bind)return
  const left=root.querySelector('.bRoster')
  function paint(){const y=left.scrollTop;left.innerHTML=roster();left.scrollTop=y;root.querySelector('.bProfile').innerHTML=profile(d,s,find(s.id),gm)}
  root.oninput=e=>{if(e.target.name){s[e.target.name]=e.target.value;left.innerHTML=roster()}}
  let drag
  root.ondragstart=e=>{if(e.target.draggable&&e.target.closest('[data-row]')){drag=+e.target.closest('[data-row]')?.dataset.row;e.dataTransfer.setData('text/plain',String(drag))}}
  root.ondragover=e=>{if(drag)e.preventDefault()}
  root.ondrop=e=>{e.preventDefault();const to=+e.target.closest('[data-row]')?.dataset.row;if(drag&&to&&drag!==to)go({op:'move',id:drag,to});drag=null}
  root.ondragend=()=>drag=null
  root.onclick=e=>{
   const b=e.target.closest('[data-b7]');if(!b)return
   const [op,n,m]=b.dataset.b7.split(':'),i=+n,j=+m,id=s.id,y=find(id)
   if(op==='open'){s.id=i;paint();if(root.clientWidth<640)root.querySelector('.bProfile').scrollIntoView();return}
   if(op==='star'){save(s,find(i),{star:!personal(s,find(i)).star});paint();return}
   if(op==='see')return go({op:'visible',id:i})
   if(op==='toggle')return go({op:'field',id,i,j,toggle:true})
   const {d:dialog,modal}=popup()
   if(op==='note')return modal('Personal notes',text(personal(s,y).note||''),'Save',f=>{save(s,y,{note:f.get('v')});paint()})
   if(op==='study')return modal('Monster Research','<p>'+escape(y.name)+' · '+y.study.target+' h total</p>Choose your hours in Studying. Completing research reveals the entire entry to the party.','Open Studying',()=>go({op,id,cost:y.study.target}))
   if(op==='art')return editArtwork(dialog,modal,select,{id,beast:true},'Creature artwork',y,go)
   if(op==='delete')return modal('Delete '+y.name+'?','Removes this entry for everyone. The NPC sheet remains intact.','Delete',()=>go({op,id}))
   if(op==='remove')return modal('Remove this description?',escape(y.fields[i][j].label),'Remove',()=>go({op:'field',id,i,j,remove:true}))
   if(op==='field'){
    const row=y.fields[i][j]||{}
    return modal(labels[i],(i>=5?input('title','Public title',row.label,80,true):'')+text(row.v||''),'Save',f=>go({op,id,i,j,label:f.get('title'),v:f.get('v').trim()}))
   }
   if(op==='groups')return modal('Categories','Clear a name to remove its assignments.'+d.groups.map((v,k)=>input('g'+k,'Category',v,50)).join('')+input('add','New category','',50),'Save',f=>go({op,names:d.groups.map((_,k)=>f.get('g'+k).trim()),add:f.get('add').trim()}))
   const a=op==='edit'||op==='link'?y:{},link=op==='link'||op==='register'
   const src=link?select('source','Source sheet',[[op==='register'?'token':'',op==='register'?'Selected token':'Unlink'],...d.sources],a.link)+'<label><input type="checkbox" name="sync" '+(a.sync!==false?'checked':'')+'> Sync creature types and automatic portrait</label><small>Only saved NPC sheets can be linked. Synced types are added to your manual selections.</small>':''
   return modal(a.id?'Creature details':'New creature',src+input('name','Public name',a.name,80,true)+typeGrid(d,a,link)+select('level','Threat',danger.map((v,k)=>[k,v]),a.level||0)+d.groups.map((v,k)=>'<label><input type="checkbox" name="cat" value="'+k+'" '+(a.cats?.includes(k)?'checked':'')+'> '+escape(v)+'</label>').join(''),'Save',f=>{
    if(!f.getAll('types').length&&!a.detected?.length&&!f.get('source'))throw Error('Select at least one creature type.')
    go({op:'identity',id:a.id,name:f.get('name'),types:f.getAll('types'),level:+f.get('level'),cats:f.getAll('cat').map(Number),...(link?{source:f.get('source'),sync:f.has('sync')}:{})})})
  }
 }
 current=bind;queueMicrotask(bind)
 return '<div class="b7" id="beast7"><div class="bLine"><h2>Bestiary</h2>'+(gm?btn('groups','Categories')+btn('register','Register')+btn('new','＋ Creature','primary'):'<small>'+list.length+' discovered · '+list.filter(y=>y.done).length+' researched</small>')+'</div><div class="bGrid"><div class="bSide"><input name="q" type="search" value="'+escape(s.q)+'" placeholder="Search creatures…">'+select('type','Type',[['','All creature types'],...choices(d.types)],s.type)+select('cat','Category',[['','All categories'],...categories],s.cat)+select('sort','Sort by',choices(sort),s.sort)+'<div class="bRoster">'+roster()+'</div></div><div class="bProfile">'+profile(d,s,x,gm)+'</div></div></div>'
}
