import {beastView} from './bestiary.js'
import {transferPage,bindTransfer} from './transfer.js'
import {management4} from './management.js'
import {worldView} from './world.js'
export const activeAdmin=()=>section
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const button=(a,label,cls='')=>'<button type="button" class="'+cls+'" data-act="'+esc(a)+'">'+esc(label)+'</button>'
const action=(r,label,cls)=>button('dashAction:'+r,label,cls)
const tool=(ref,label,cls='')=>ref==null?'':button('gmTools:'+ref,label,cls)
let requestVersion=null,seenRegistration=null
export function expectTools(version){requestVersion=version}
function showTools(m,status){
 const previous=document.getElementById('full42')
 if(status||requestVersion===m.version)return
 if(!previous?.open&&requestVersion==null&&(!m.full?.registration||seenRegistration===m.full.key))return
 if(m.full?.registration)seenRegistration=m.full.key
 requestVersion=null
 if(!m.full){previous?.close();return}
 const d=previous||document.createElement('dialog')
 d.className='ask5 gmDialog4';d.id='full42'
 if(!previous)document.body.append(d)
 const parts=m.full.parts.slice()
 const first=parts[0]?.text?.split('\n')||[]
 const heading=first.length&&first[0].length<85?first.shift().replace(/^❧\s*/,''):'Administrator'
 if(heading!=='Administrator'&&parts[0]?.text){parts.shift();if(first.length)parts.unshift({text:first.join('\n')})}
 let body='',start=true
 for(const a of parts){
  if(a.text!==undefined){
   const long=a.text.startsWith('{')&&a.text.length>80
   body+=(start?'':'</div>')+'<div class="cluster panel42">'+(long?'<textarea readonly rows="12">'+esc(a.text)+'</textarea>':'<div class="text42">'+esc(a.text)+'</div>')
   start=false
  }else{
   if(start){start=false;body+='<div class="cluster panel42">'}
   body+=tool(a.ref,a.label,a.danger?'warn':'')
  }
 }
 if(!start)body+='</div>'
 if(m.full.exportJSON)body='<section class="cluster"><p>Private campaign data. Copy the complete snapshot below.</p><textarea readonly rows="12">'+esc(m.full.exportJSON)+'</textarea><button type="button" data-copy42>Copy export</button></section>'
 const top=d.querySelector('.bulk4')?.scrollTop||0
 const same=d.dataset.key===m.full.key
 d.dataset.key=m.full.key
 d.innerHTML='<div class="title"><h1>'+esc(heading)+'</h1></div><div class="bulk4">'+body+'</div><div class="foot"><button type="button" class="primary">Done</button></div>'
 d.querySelector('.foot button').onclick=()=>{d.close()}
 const copy=d.querySelector('[data-copy42]')
 if(copy)copy.onclick=async()=>{const field=d.querySelector('textarea');field.select();try{await navigator.clipboard.writeText(field.value);copy.textContent='Copied'}catch{copy.textContent='Selected · press Ctrl/Cmd + C'}}
 if(!d.open)d.showModal()
 if(same)d.querySelector('.bulk4').scrollTop=top
}
let section='overview' ,focus=''
export function navigateAdmin(page,character=''){
 section=page;focus=character
}
import {atlasView} from './atlas.js'
export function administrator(m,renderItems,status,send,goPage){
 bindTransfer(m,send,status)
 const route=(name,label=name,cls)=>tool(m.routes?.[name],label,cls)
 queueMicrotask(()=>showTools(m,status))
 const nav=(k,label)=>button('gmPage:'+k,label,k===section?'current':'')
 const group=(title,links)=>'<h4>'+title+'</h4>'+links
 const heads='<div class="gaTop"><h2>PARTHAS</h2><span>Administrator</span><small>GM ONLY</small>'+button('dashSync','Refresh view')+action(m.refresh,'Refresh dashboards')+'</div>'
 const menu=group('Campaign',nav('overview','Overview')+nav('characters','Characters'))+
 (m.sections.length?group('Management',m.sections.map(x=>nav(x.key,x.title)).join('')):'')+
 group('Full controls',route('Downtime','Downtime  ›')+m.managers.map(x=>route(x.name,x.name.replace(/ Manager$/,'')+'  ›')).join(''))+
 group('System',route('Core','Administration  ›')+action(m.handout,'Open GM handout')+nav('backup','Backups'))
 const p=m.period,weather=m.weather
 const card=(label,text,detail='')=>'<div class="gaCard"><small>'+esc(label)+'</small><h3>'+esc(text)+'</h3>'+esc(detail)+'</div>'
 const header=(title,extra='')=>'<div class="gaLine"><h2>'+esc(title)+'</h2>'+extra+'</div>'
 const backup='<div class="gaCard gaLine"><div><b>Latest Core backup</b><div>'+esc(m.backup?new Date(m.backup).toLocaleString():'No backup saved')+'</div></div>'+action(m.backupRef,'Create backup','primary')+(m.backup?route('Restore backup','Restore backup…'):'')+'</div>'
 const roster=m.people.map(x=>{
  const chosen=x.id===focus
  const pct=Math.min(100,100*x.spent/(x.grant||1))
  const balance=p?.active?'<div><div class="gaTrack"><i style="width:'+pct+'%"></i></div>'+esc(x.spent+' / '+x.grant+' h spent')+'</div><strong>'+esc(Math.max(0,x.grant-x.spent))+' h left</strong>':'<span>Downtime closed</span>'
  return '<div class="gaPerson"><b>'+esc(x.character)+'</b>'+balance+button('gmPage:characters:'+x.id,chosen?'Close':'Manage ›')+'</div>'+
   (chosen?'<div class="gaEdit"><div>Controllers · '+esc(x.access)+'</div><div>First name · '+esc(x.firstName)+'　 Last name · '+esc(x.lastName)+'</div><div class="gaButtons">'+action(x.rename,'Edit names')+action(x.refresh,'Refresh')+action(x.reset,'Reset progress','warn')+action(x.remove,'Remove registration','warn')+tool(x.equipment,'View equipment  ›')+'</div></div>':'')
 }).join('')
 const list='<section class="gaCard">'+header(section==='overview'?'Party downtime':'Registered characters',section==='overview'?button('gmPage:characters','Manage party ›'):'')+(roster||'<p>No characters registered.</p>')+'</section>'
 let content=''
 if(section==='overview'||section==='characters'){
  content=header(section==='overview'?'Campaign overview':'Characters','<div class="actions42">'+tool(m.selectedPC,'Register selected')+action(m.register,'Register character','primary')+'</div>')
  if(section==='overview')content+='<div class="gaCards">'+card('Calendar',m.date||'No date set')+
   card('Weather',weather?weather.name+' · '+weather.now:'No report',weather?[weather.low+' – '+weather.high,weather.wind].join(' · '):'')+
   card('Downtime',p?'Period '+p.number+' · '+(p.active?'Open':'Closed'):'No period',p?.label||'')+'</div>'
  content+=list+(section==='overview'?backup:'')
 }else if(section==='backup'){
  content=header('Backups & transfer')+transferPage(m,backup)+box(title('Administrator Sheet')+line('Private · GM only',route('Release Administrator Sheet','Release sheet…')))+box(title('Database maintenance')+line('Keep registrations, settings and backup.',route('Reset progression','Reset progression…','warn'))+line('Erase campaign data, backup and journals. Requires typed confirmation.',route('Factory reset','Factory reset…','warn')))
 }else{
  const x=m.sections.find(s=>s.key===section)
  content=x?.key==="bestiary"?beastView(x.items,true,send):x?.key==="atlas"?atlasView(x.items,true,send):["npc_edit","shop_edit"].includes(x?.key)?management4(m,section,send,goPage):["calendar","weather"].includes(x?.key)?worldView(x.key,x.items):x?.key==="player_tabs"?playerTabRows(x.items):x?.key==="beannu"?gifts(x.items):x?.key==="downtime"?downtime(x.items,p||{}):x?.key==="history"?historyView(x.items):x?header(x.title)+renderItems(x.items,true):button('gmPage:overview','Return to overview')
 }
 const advanced={calendar:['All entries','Bulk import','Crest and alerts','Calendar Manager'],weather:['Manage templates','GM Notes','Storage diagnostics','Weather Manager'],downtime:['Party statistics','View export','Activity settings']}[section]
 if(advanced)content='<div class="actions42">'+advanced.map(k=>route(k,k==='Activity settings'?'Activity overrides':k)).join('')+'</div>'+content
 if(section==='weather'){
  const w=m.sections.find(s=>s.key==='weather')?.items
  if(w?.controls)content='<div class="actions42">'+w.controls.map(x=>action(x.ref,x.label)).join('')+'</div>'+content+
   box(title('Seasonal conditions')+w.climates.map(x=>line(esc(x.name),'<div>'+action(x.temperatures,'Temperatures')+action(x.weights,'Weather weights')+'</div>')).join(''))
 }
 return '<div class="ga">'+heads+'<div class="gaLayout"><aside>'+menu+'</aside><section>'+(status||m.message?'<p role="status">'+esc(status||m.message)+'</p>':'')+content+'</section></div></div>'
}

const box=html=>'<div class="gaCard">'+html+'</div>'
const line=(left,right='')=>'<div class="gaLine gmRow">'+left+right+'</div>'
const title=t=>'<h3>'+esc(t)+'</h3>'
const go=(page,label)=>button('gmPage:'+page,label)
const bar=(n,max)=>'<div class="gaTrack"><i style="width:'+Math.min(100,n*100/(max||1))+'%"></i></div>'
const text=t=>'<p>'+esc(t)+'</p>'
const stat=(key,v)=>'<div><small>'+esc(key)+'</small>'+title(v)+'</div>'
const bounds=p=>p.minimum+' – '+p.maximum
const held=p=>p.bank+' / '+p.needed+' h'
export function fruitPreview(p){
 const q=p.preview
 return box(line(title(p.name+' · '+p.nameOfGift),'<small>Once per lifetime</small>')+
 line('Current Mastery',esc(p.mastery))+line('Fruit bonus','+'+q.bonus)+line('Training from banked hours','+'+q.gain)+
 line(title('Final Mastery'),title(q.final+' · '+q.rank))+line('Manifestation range',bounds(p)+' → '+bounds(q))+
 line('Banked hours',held(p)+' → '+held(q))+text('Training times are halved. Minimum manifestation rises to 75%.')+
 text(p.mod==null?'INT unavailable. Training hours stay banked.':(p.bank-q.bank)+' hours applied at the new rate.'))
}
function gifts(rows){
 const p=rows.find(x=>x.id===focus)||rows[0]
 if(!p)return text('Register a character to manage Beannú.')
 return line(title('Beannú Manager'),go('downtime:rule_beannu','Training settings'))+
 '<div class="gmGrid">'+rows.map(x=>'<button data-act="gmPage:beannu:'+esc(x.id)+'" class="'+(x===p?'primary':'')+'">'+esc(x.name)+'<br>'+esc(x.rank+' · '+x.mastery)+'</button>').join('')+'</div>'+
 box(line(title(p.nameOfGift),action(p.rename,'Rename')+action(p.set,'Set Mastery'))+
 line(stat('Mastery',p.mastery+' · '+p.rank)+stat('Manifestation',bounds(p))+stat('Rolls',p.rolls)+stat('Surges',p.surges)))+
 box(line(title('Training'),held(p)+' banked')+bar(p.bank,p.needed)+
 line(Math.max(0,p.needed-p.bank)+' h to next step',(p.mod==null||p.mod<=-5?'Training held':'+'+(5+p.mod)+' Mastery per step')+' · '+p.lifetime+' h lifetime')+
 line(action(p.add,'Add hours','primary')+action(p.apply,'Apply held hours'),'GM awards do not spend downtime.'))+
 box(line('<b>INT modifier</b> '+(p.mod??'Unavailable')+(p.modifier==null?' · From sheet':' · Override'),action(p.auto,p.modifier==null?'Refresh INT':'Use sheet INT')+action(p.override,'Override INT'))+
 line(p.fruit?'Blessing fruit consumed':action(p.consume,'Blessing fruit ›'),'+1 training hour '+action(p.roll,'Roll Beannú in chat','primary')))
}
function downtime(d,p){
 const back=go('downtime','Back to period')
 if(focus.startsWith('rule_')){
  const r=d.rules.find(x=>x.key===focus.slice(5))||d.rules[0]
  return line(title('Activity settings'),back+action(d.dayEdit,'Day length · '+d.day+' h'))+
  '<div class="gmGrid">'+d.rules.map(x=>go('downtime:rule_'+x.key,x.name+(x.hidden?' · Hidden':''))).join('')+'</div>'+
  (r?box(line(title(r.name),action(r.toggle,r.hidden?'Show':'Hide')+(r.level!=null?action(r.level,'Party level · '+r.party):''))+
  (r.access?title('Spell access')+r.access.map(a=>line(esc(a.label),action(a.ref,'Edit access'))).join(''):'')+
  r.times.map(t=>line(esc(t.name),t.value+' h'+(r.key==='crafting'?' · '+t.value/2+' h consumable':'')+' '+action(t.edit,'Edit'))).join('')+
  (r.reset!=null?action(r.reset,'Restore default times'):'')+text('Existing projects keep their targets. Recreation changes apply next period if hours were already spent.')):'')
 }
 if(focus==='review')return line(title('Closing review'),back)+d.people.map(x=>box(line(title(x.name),x.remaining+' h unused')+
 text('Completed · '+(x.completed.join(', ')||'None'))+text(x.reward))).join('')+(p.active?action(d.close,'Close downtime','warn'):'')
 const x=d.people.find(x=>x.id===focus)
 if(x)return line(title(x.name),back)+box(line(x.spent+' / '+x.grant+' h spent',x.remaining+' h remaining')+bar(x.spent,x.grant)+
 text(x.breakdown||'No time spent')+line(x.lifetime+' h lifetime',(p.active?action(x.adjust,'Adjust hours'):'')+(x.undo!=null?action(x.undo,'Undo latest') :'')))+
 box(title('Projects')+(x.projects.map(t=>line(esc(t.key+' · '+t.name+' · '+t.done+'/'+t.target+' h'),'<div>'+action(t.edit,'Edit')+action(t.finish,'Complete')+action(t.cancel,'Cancel','warn')+'</div>')).join('')||text('No open projects.')))+
 box(title('Recent activity')+x.recent.map(text).join('')+go('history','Campaign history'))
 return line(title('Downtime'),go('downtime:rule_','Activity settings'))+
 box(line(title(p.label),p.active?'Open':'Closed')+line(action(d.grant,p.active?'Extend downtime':'Begin downtime','primary'),go('downtime:review',p.active?'Review & close':'Closing review')))+
 box(title('Party hours')+d.people.map(x=>line('<b>'+esc(x.name)+'</b>',x.spent+' / '+x.grant+' h spent '+go('downtime:'+x.id,'Manage ›'))+bar(x.spent,x.grant)).join(''))
}
function historyView(h){
 return line(title('Campaign history'),action(h.filter,'Filter history'))+text(h.problem||h.total+' transactions · newest first')+
 box(h.rows.map(x=>line('<b>'+esc(x.who)+'</b>',esc(x.activity+' · #'+x.period+' · '+new Date(x.time).toLocaleString()))+text(x.detail)).join('')||'No matching entries.')+
 line(h.prev!=null?action(h.prev,'Newer'):'',h.next!=null?action(h.next,'Older'):'')
}

// Core 3.5.1 sends each visibility status followed by its GM action.
function playerTabRows(items){
 const rows=[]
 for(const [i,item] of items.entries()){
  const control=items[i+1]
  if(item.type!=='line'||control?.type!=='action')continue
  rows.push({name:item.label,visible:item.value==='Visible',ref:control.ref})
 }
 const count=rows.filter(row=>row.visible).length
 return '<div class="gaLine"><h2>Dashboard tabs</h2><span>'+count+' of '+rows.length+' visible</span></div>'+
  '<div class="gaCard gaTabs"><p>Choose which tabs and Quick View cards players see.</p>'+
  (rows.map(row=>'<button type="button" class="tabrow" aria-pressed="'+row.visible+'" data-act="dashAction:'+esc(row.ref)+'">'+esc(row.name)+'<span>'+(row.visible?'Visible':'Hidden')+'</span></button>').join('')||'<p>No dashboard modules registered.</p>')+
  '<footer>Hiding a tab keeps its Mod running.</footer></div>'
}
