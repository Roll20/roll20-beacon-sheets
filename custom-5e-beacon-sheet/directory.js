import {image62} from './framing.js'
// Local navigation and favorites. Only a confirmed visit uses Core's action channel.
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const join=list=>list.filter(Boolean).map(esc).join(' · ')
const button=(cmd,label,cls='',title='')=>'<button type="button" class="'+cls+'" data-act="'+esc(cmd)+'" title="'+esc(title)+'">'+label+'</button>'
let scope,stars,state,storageOK
export function loadDirectory(user,character){
 const key=JSON.stringify([user,character])
 if(scope===key)return
 scope=key
 state={query:'',group:'',filter:'',reverse:false,id:'',part:'',scroll:0}
 storageOK=Boolean(user&&user!=='local'&&character)
 stars=new Set()
 if(storageOK)try{
  const ids=JSON.parse(localStorage.getItem('parthas.favorites.'+key)||'[]')
  if(Array.isArray(ids))stars=new Set(ids)
 }catch{storageOK=false}
}
function face(p,large=false){
 const image=image62(p.Portrait,p.framing,'portrait',!large)
 return '<span class="ndFace">'+esc(Array.from(p.Name)[0])+image+'</span>'
}
function pick(p,detail,selected=false){
 return button('ndPick:'+p.id,face(p)+'<span><b>'+esc(p.Name)+'</b><small>'+join([p.Occupation,p.dead?'Deceased':''])+'</small></span><em>'+esc(detail)+'</em>','ndPick'+(selected?' chosen':''))
}
export function directoryQuick(b){
 if(b.message)return esc(b.message)
 const all=b.people,known=all.filter(p=>p.rank>0).length
 const stats=[[all.length,'Discovered']]
 if(all.some(p=>p.rank!=null))stats.push([known,'Relationships'],[all.length-known,'Strangers'])
 const favorites=all.filter(p=>stars.has(p.id))
 const news=b.recent.map(r=>{const p=all.find(x=>x.id===r.id);return p?pick(p,r.label):''}).join('')
 return '<div class="nd"><div class="ndStats">'+stats.map(([n,label])=>'<span><b>'+n+'</b>'+label+'</span>').join('')+'</div>'+
 (favorites.length?'<h4>★ Favorites</h4>'+favorites.slice(0,3).map(p=>pick(p,p.relationship)).join('')+
 (favorites.length>3?button('ndAll','All favorites ('+favorites.length+')'):''):'')+
 (news?'<h4>Latest discoveries</h4>'+news:'')+'</div>'
}
function select(key,options){
 return '<select aria-label="'+key+'" data-nd="'+key+'">'+options.map(([v,label])=>'<option value="'+esc(v)+'" '+(state[key]===v?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>'
}
function profile(p,b){
 const on=stars.has(p.id)
 const fields=['Physical Description','Personality','Background','Powers and Abilities','Additional Information']
 const shopIcon='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3 10L5 4H19L21 10Q19 14 15 10Q12 14 9 10Q5 14 3 10ZM5 12V20H19V12M10 20V15H14V20M9 10L10 4M15 10L14 4"/></svg>'
 const arrow='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m6 3 5 5-5 5"/></svg>'
 const visit=b.items.find(a=>a.ref===p.visit)
 return '<div class="ndProfile"><div class="ndHero">'+face(p,true)+'<div><h2>'+esc(p.Name)+'</h2>'+atlasLinks('npcs',p.id)+'<strong>'+join([p.Occupation,p.Affiliation])+'</strong><div>'+join([p.Race,p.Age&&(/^\d+$/.test(p.Age)?p.Age+' years':p.Age),p.Pronouns])+'</div><em>'+join([p.Location,p.dead?'Deceased':''])+'</em></div>'+
 button('ndStar:'+p.id,on?'★':'☆','ndStar',on?'Remove favorite':'Add favorite')+'</div>'+
 (!storageOK?'<small>Favorites are temporary in this session.</small>':'')+
 (p.relationship?'<div class="ndBond"><div><strong>'+esc(p.relationship)+'</strong><span>Rank '+esc(p.rank)+' of 6</span><div class="ndTrack">'+Array.from({length:6},(_,i)=>'<i class="'+(p.rank>i?'lit':'')+'"></i>').join('')+'</div></div>'+
 (visit?button('dashAction:'+visit.ref,esc(visit.label),'primary'):esc(p.reason))+'</div>':'')+
 (p.stores?.length?'<h4>Associated shops</h4>'+p.stores.map(s=>button('psOpen:'+s.id,shopIcon+'<span>'+esc(s.name)+'</span><small>'+(s.open?'Open':'Browse only')+'</small>'+arrow,'shopShortcut')).join(''):'')+
 fields.filter(k=>p[k]).map(k=>'<h4>'+esc(k)+'</h4><div class="ndText">'+esc(p[k])+'</div>').join('')+'</div>' 

}
export function directoryView(b){
 if(b.message)return '<article class="nd">'+esc(b.message)+'</article>'
 const all=b.people,groups=[...new Set(all.map(p=>p.Affiliation).filter(Boolean))].sort()
 if(!groups.includes(state.group))state.group=''
 const options=[['','All relationships'],['stars','★ Favorites'],['known','My relationships'],['new','Strangers'],['dead','Deceased']]
 const q=state.query.trim().toLowerCase()
 const list=all.filter(p=>(!state.group||p.Affiliation===state.group)&&
  (!state.filter||({stars:stars.has(p.id),known:p.rank>0,new:p.rank===0,dead:p.dead})[state.filter])&&
  (p.Name+' '+(p.Occupation||'')).toLowerCase().includes(q))
 if(state.reverse)list.reverse()
 const selected=list.find(p=>p.id===state.id)||list[0]
 return '<article class="nd ndFull"><div class="ndLine"><h2>NPC Directory</h2>'+all.length+' discovered</div>'+
 '<div class="ndTools"><input data-nd="query" placeholder="Search by name or occupation" aria-label="Search by name or occupation" value="'+esc(state.query)+'">'+
 select('group',[['','All affiliations'],...groups.map(g=>[g,g])])+select('filter',options)+'</div>'+
 (selected?'<div class="ndGrid"><div class="ndRoster"><div class="ndLine">People · '+list.length+button('ndSort',state.reverse?'Z–A ↓':'A–Z ↑','flat')+'</div><div class="ndScroll">'+list.map(p=>pick(p,p.relationship,selected===p)).join('')+'</div></div>'+profile(selected,b)+'</div>':
 '<p>'+(all.length?'No matches. '+button('ndReset','Clear filters'):'No NPCs discovered yet.')+'</p>')+'</article>'
}
export function directoryChange(cmd,value,fromQuick=false){
 if(fromQuick||cmd==='ndReset')Object.assign(state,{query:'',group:'',filter:'',scroll:0,id:'',part:''})
 if(cmd==='ndAll')state.filter='stars'
 if(cmd==='ndPick'){state.id=value;state.part=''}
 if(cmd==='ndPart')state.part=value
 if(cmd==='ndSort'){state.reverse=!state.reverse;state.scroll=0}
 if(cmd==='ndStar'){
  if(stars.has(value))stars.delete(value);else stars.add(value)
  if(storageOK)try{localStorage.setItem('parthas.favorites.'+scope,JSON.stringify([...stars]))}catch{storageOK=false}
 }
 if(['query','group','filter'].includes(cmd)){state[cmd]=value;state.scroll=0}
}
export function restoreDirectory(reveal=false){
 const el=document.querySelector('.ndScroll')
 if(!el)return
 el.scrollTop=state.scroll
 const row=el.querySelector('.chosen')
 if(reveal&&row)el.scrollTop+=row.getBoundingClientRect().top-el.getBoundingClientRect().top
}
export function rememberDirectory(el){if(state)state.scroll=el.scrollTop}

import {atlasLinks} from './atlas.js'
