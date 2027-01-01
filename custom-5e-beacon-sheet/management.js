import {image62,editArtwork} from './framing.js'
import {dashboardMotion} from './calendar.js'
import {typeGreetings} from './greeting.js'
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const {directoryView,directoryChange,loadDirectory}=(()=>{// Local navigation and favorites. Only a confirmed visit uses Core's action channel.
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const join=list=>list.filter(Boolean).map(esc).join(' · ')
const button=(cmd,label,cls='',title='')=>'<button type="button" class="'+cls+'" data-act="'+esc(cmd)+'" title="'+esc(title)+'">'+label+'</button>'
let scope,stars,state,storageOK
function loadDirectory(user,character){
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
function directoryQuick(b){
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
 const fields=['Physical Description','Personality','Background','Powers and Abilities','Additional Information','GM notes']
 const shopIcon='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3 10L5 4H19L21 10Q19 14 15 10Q12 14 9 10Q5 14 3 10ZM5 12V20H19V12M10 20V15H14V20M9 10L10 4M15 10L14 4"/></svg>'
 const arrow='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m6 3 5 5-5 5"/></svg>'
 const visit=b.items.find(a=>a.ref===p.visit)
 return '<div class="ndProfile"><div class="ndHero">'+face(p,true)+'<div><h2>'+esc(p.Name)+'</h2><strong>'+join([p.Occupation,p.Affiliation])+'</strong><div>'+join([p.Race,p.Age&&(/^\d+$/.test(p.Age)?p.Age+' years':p.Age),p.Pronouns])+'</div><em>'+join([p.Location,p.dead?'Deceased':''])+'</em></div>'+
 button('ndStar:'+p.id,on?'★':'☆','ndStar',on?'Remove favorite':'Add favorite')+'</div>'+
 (false?'<small>Favorites are temporary in this session.</small>':'')+
 (p.relationship?'<div class="ndBond"><div><strong>'+esc(p.relationship)+'</strong><span>Rank '+esc(p.rank)+' of 6</span><div class="ndTrack">'+Array.from({length:6},(_,i)=>'<i class="'+(p.rank>i?'lit':'')+'"></i>').join('')+'</div></div>'+
 (visit?button('dashAction:'+visit.ref,esc(visit.label),'primary'):esc(p.reason))+'</div>':'')+
 (p.stores?.length?'<h4>Associated shops</h4>'+p.stores.map(s=>button('psOpen:'+s.id,shopIcon+'<span>'+esc(s.name)+'</span><small>'+(s.open?'Open':'Browse only')+'</small>'+arrow,'shopShortcut')).join(''):'')+
 fields.filter(k=>p[k]).map(k=>'<h4>'+esc(k)+'</h4><div class="ndText">'+esc(p[k])+'</div>').join('')+'</div>' 
}
function directoryView(b){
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
function directoryChange(cmd,value,fromQuick=false){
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
function restoreDirectory(reveal=false){
 const el=document.querySelector('.ndScroll')
 if(!el)return
 el.scrollTop=state.scroll
 const row=el.querySelector('.chosen')
 if(reveal&&row)el.scrollTop+=row.getBoundingClientRect().top-el.getBoundingClientRect().top
}
function rememberDirectory(el){if(state)state.scroll=el.scrollTop}

return {directoryView,directoryChange,loadDirectory}})();

const {shopView,shopChange,animateShops}=(()=>{// Local browsing only. All transactions use Core's scoped dashboard actions.
const e=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(act,text,cls='')=>'<button type="button" data-act="'+e(act)+'" class="'+cls+'">'+text+'</button>'
const count=n=>n<0?'Unlimited':e(n)
const left=a=>a.cap<0?'Unlimited':a.left+' / '+a.cap+' left'
const meter=(title,a)=>'<div class="psMeter"><b>'+title+'</b><strong>'+left(a)+'</strong>'+
 (a.cap<0?'':'<div><i style="width:'+Math.min(100,100*a.left/(a.cap||1))+'%"></i></div>')+'</div>'
const link=(person,people)=>people.some(p=>p.id===person.key)?btn('ndPick:'+person.key,e(person.name)+' ›','psLink'):e(person.name)
let session,shopId,category,query,expanded,historyMode
const greetings=new Map(),played=new Map()
function shopSession(character){
 if(session!==character){session=character;shopChange('psOpen',null)}
}
function shopChange(cmd,id,item){
 if(cmd==='psEnter'){historyMode=false;greetings.clear();played.clear();return}
 if(cmd==='psHistory'){historyMode=true;return}
 if(cmd==='psBrowse'){historyMode=false;return}
 if(cmd==='psCategory'){category=id;expanded=null;return}
 if(cmd==='psQuery'){query=id;return}
 if(cmd==='psExpand'){expanded=expanded===id?null:id;return}
 historyMode=false;shopId=id;category=-1;query='';expanded=item||null;greetings.clear();played.clear()
}
function shopQuick(b){
 if(b.message)return e(b.message)
 return '<div class="ps">'+meter('All-shop allowance',b.allowance)+
 '<p>'+b.shops.filter(s=>s.open).length+' open · '+b.shops.length+' discovered</p>'+
 (b.news.length?'<strong>✦ '+b.news.length+' newly unlocked</strong>':'')+
 b.shops.map(s=>btn('psOpen:'+s.id,image62(s.banner,s.framing,'store',true)+'<span><b>'+e(s.name)+'</b><small>'+s.keepers.map(k=>e(k.name)).join(', ')+'</small></span><span>'+
 (s.open?'Open':'Closed')+'<small>'+(s.open?left(s.allowance):'Browse only')+'</small></span>','psQuick')).join('')+
 btn('psHistory','Acquisition history','psLink')+'</div>'
}
function keeper(k,people){
 const signature=JSON.stringify([k.key,k.lines])
 if(!greetings.has(signature))greetings.set(signature,k.lines[Math.floor(Math.random()*k.lines.length)])
 const speech=greetings.get(signature)
 const person62=people.find(p=>p.id===k.key)
 return '<div class="psKeeper">'+image62(person62?.Portrait,person62?.framing,'keeper',true)+'<div>'+link(k,people)+'<small>'+e(k.relationship)+'</small></div>'+
 (speech?'<q data-voice="'+e(k.key)+'">'+e(speech)+'</q>':'')+'</div>'
}
function animateShops(enabled,root=document){typeGreetings(root,enabled,played)}
function itemRow(i,people){
 const open=expanded===i.id,l=i.lock
 const status=l?'Locked':i.reason||'Available'
 const color=/^#[a-f0-9]{6}$/i.test(i.color)?i.color:'#fff5dc'
 const progress=l?'<div class="psLock">Requires '+e(l.title)+' ('+l.need+'/6) with '+link(l,people)+
 (l.best==null?'':'<br>Current friendship · '+e(l.rank)+' ('+l.best+'/6)<div class="psTrack"><i style="width:'+l.best/6*100+'%"></i></div>')+
 (l.unavailable?'Currently unavailable.':'')+'</div>':''
 return '<div class="psItem">'+btn('psExpand:'+i.id,'<span class="psName">'+image62(i.img,i.framing,'item',true)+'<span><b style="color:'+color+'">'+e(i.name)+'</b><small>'+e(i.rarity)+' · '+e(i.category)+'</small></span></span>'+
 '<span>×'+e(i.qty)+'</span><span><small class="psMobile">Stock </small>'+count(i.stock)+'</span><span>'+(i.cost?'1 allowance':'Free')+'</span><span class="'+(i.reason?'psWarn':'psOk')+'">'+e(status)+'</span><b>'+(open?'−':'+')+'</b>','psRow')+
 (open?'<div class="psDetail">'+image62(i.img,i.framing,'item')+'<div>'+e(i.desc)+'</div><small>Personal limit · '+(i.limit<0?'Unlimited':i.taken+' / '+i.limit+' used')+
 '　 Category limit · '+(i.categoryLimit<0?'Unlimited':i.categoryTaken+' / '+i.categoryLimit+' used')+'</small>'+progress+
 (i.ref!=null?btn('dashAction:'+i.ref,'Acquire ›','primary'):'')+'</div>':'')+'</div>'
}
function goods(s,people){
 const q=query.trim().toLowerCase()
 const items=s.goods.filter(i=>(category===-1||s.categories[category]===i.category)&&(i.name+' '+(i.desc||'')).toLowerCase().includes(q))
 return items.length?'<div class="psRow psLabels"><span>Item</span><span>Receive</span><span>Stock</span><span>Cost</span><span>Status</span></div>'+items.map(i=>itemRow(i,people)).join(''):'<p>No items to display.</p>'
}
function shopView(b,people,character){
 if(b.message)return '<article>'+e(b.message)+'</article>'
 shopSession(character)
 const s=b.shops.find(x=>x.id===shopId)||b.shops[0]
 if(!historyMode&&s&&s.id!==shopId)shopChange('psOpen',s.id)
 let html='<article class="ps psFull"><div class="psHead"><h2>Village Shops</h2>'+btn(historyMode?'psBrowse':'psHistory',historyMode?'Back to shops':'Acquisition history')+'</div>'
 if(b.receipt)html+='<div class="psHead">'+e(b.receipt)+btn('dashAction:'+b.clear,'Dismiss')+'</div>'
 if(historyMode)return html+'<h3>Acquisition history</h3>'+(b.history.map(h=>'<p>#'+h.n+' · '+e(h.text)+'<small>Allowance spent · '+h.cost+'</small></p>').join('')||'<p>No acquisitions recorded.</p>')+'</article>'
 if(!s)return html+'<p>No shops discovered yet.</p></article>'
 if(category>=s.categories.length)category=-1
 if(b.news.length)html+='<div class="psTools">Newly unlocked '+b.news.map(n=>btn('psOpen:'+n.shop+':'+n.item,e(n.name),'psLink')).join('')+btn('dashAction:'+b.dismiss,'Dismiss')+'</div>'
 const banner=image62(s.banner,s.framing,'psBanner')
 return html+'<div class="psStores">'+b.shops.map(x=>btn('psOpen:'+x.id,image62(x.banner,x.framing,'store',true)+'<b>'+e(x.name)+'</b><small>'+(x.open?'Open':'Closed · browse only')+'</small>',s===x?'primary':'')).join('')+'</div>'+
 '<div class="psCard"><div class="psHero">'+banner+'<div><h2>'+e(s.name)+'</h2>'+e(s.desc)+'</div></div>'+
 s.keepers.map(k=>keeper(k,people)).join('')+'</div><div class="psMeters">'+meter('All-shop allowance',b.allowance)+meter('Shop allowance',s.allowance)+'</div>'+
 '<div class="psTools"><input aria-label="Search items" id="psFind" placeholder="Search names and descriptions" value="'+e(query)+'">'+['All items',...s.categories].map((name,j)=>btn('psCategory:'+(j-1),e(name),category===j-1?'primary':'')).join('')+'</div>'+
 '<div class="psCard" id="psGoods">'+goods(s,people)+'</div></article>'
}
function shopSearch(b,people,value){
 query=value
 const s=b.shops.find(x=>x.id===shopId)
 if(s)document.getElementById('psGoods').innerHTML=goods(s,people)
}

return {shopView,shopChange,animateShops}})();
const fields4={name:'Name',role:'Occupation',age:'Age',group:'Affiliation',place:'Location',power:'Powers and abilities',notes:'GM notes',stock:'Stock',max:'Maximum stock',qty:'Quantity per claim',limit:'Personal allowance',category:'Category',rarity:'Rarity',cost:'Allowance cost',keeper:'Shopkeeper',desc:'Description'}
let pc=0
const budget=s=>{const cap=s.limits?.[pc]??s.limit;return {cap,left:Math.max(0,cap-(s.used?.[pc]||0))}}
const section4=(label,body,note='')=>'<section class="cluster"><h3>'+esc(label)+'</h3>'+(note?'<p>'+esc(note)+'</p>':'')+'<div class="cells">'+body+'</div></section>'
const select4=(key,title,options,v)=>'<label>'+esc(title)+'<select name="'+key+'">'+options.map(([id,t])=>'<option value="'+esc(id)+'" '+(String(id)===String(v)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'
const qty4=(key,title,val,lo=0)=>'<label>'+esc(title)+'<input required type="number" min="'+lo+'" max="100000" name="'+key+'" value="'+esc(val)+'"></label>'
const toggle4=(key,title,v)=>'<label class="check4"><input type="checkbox" name="'+key+'" '+(v?'checked':'')+'>'+esc(title)+'</label>'
function allowance4(s){
 const all=s===allCap
 let body=section4('Distribution',(all?'':qty4('default','Default per character',s.limit,-1))+toggle4('reset','Reset each downtime',s.reset),all?'Combined usage across all shops. Free items never spend allowance.':'Overrides replace the shop default. The combined cap still applies.')
 body+='<section class="cluster"><h3>Character limits</h3><p>Leave blank for '+(all?'unlimited':'the shop default')+'. Enter −1 for unlimited or 0 to prevent spending.</p><div class="caps"><small>Character</small><small>Spent</small><small>Limit</small><small>Reset usage</small>'+
 pcs.map((p,i)=>'<b>'+esc(p)+'</b><span>'+(s.used?.[i]||0)+'</span><input aria-label="'+esc(p)+' limit" name="cap'+i+'" type="number" min="-1" max="100000" placeholder="'+(all?'Unlimited':'Default')+'" value="'+(s.limits?.[i]??'')+'"><input aria-label="Reset '+esc(p)+'" name="clear'+i+'" type="checkbox">').join('')+'</div>'+toggle4('clear','Reset everyone on save',false)+'</section>'
 modal4(all?'All-shop allowance':s.name+' · Allowances',body,'Save limits',f=>{

 submit({op:'caps',sid:s.id||0,ids,reset:f.has('reset'),limit:all?-1:+f.get('default'),
 limits:pcs.map((_,i)=>f.get('cap'+i)===''?null:+f.get('cap'+i)),
 clear:ids.filter((id,i)=>f.has('clear')||f.has('clear'+i))})
 dialog.close()})
}
function edit4(x,keys,done,store){
 const item=keys.includes('qty'),shop=keys.includes('fill')
 const numeric=['qty','stock','max','limit','rank','keeper','cost','friendship','required']
 const bool=['open','reset','fill','enabled','hideLocked']
 if(shop)keys=keys.concat('open')
 if(item)keys=keys.concat('friendship','required','hideLocked')
 const labels={...fields4,open:'Open for acquisitions',limit:item?'Personal item limit':'Shop allowance',max:'Maximum stock',hideLocked:'Hide until unlocked',enabled:'Available to claim',fill:'Restock each downtime',reset:'Reset limits each downtime'}
 function control(k){
 const v=x[k],t=labels[k]
 if(bool.includes(k))return toggle4(k,t,v)
 if(k==='friendship'||k==='rank')return select4(k,k==='rank'?pcs[pc]+' · Friendship':'Minimum friendship',ranks.map((r,i)=>[i,!i&&k==='friendship'?'0 · Unrestricted':i+' · '+r]),v??0)
 if(k==='required')return select4(k,'Required shopkeeper',[[-1,'Any assigned shopkeeper'],...store.assigned.map(i=>[i,people[i].name])],v??-1)
 if(k==='group')return select4(k,t,[...new Set([v||'Unaffiliated',...groups])].map(g=>[g,g]),v)
 if(k==='keeper')return select4(k,t,[[-1,'Unassigned'],...people.map((p,i)=>[i,p.name])],v??-1)
 if(k==='cost')return select4(k,'Allowance cost',[[0,'Free'],[1,'1 allowance']],v??1)
 if(k==='rarity')return select4(k,t,['Mundane','Common','Uncommon','Rare','Very Rare','Legendary','Artifact'].map(y=>[y,y]),v)
 if(numeric.includes(k))return qty4(k,t,v??1,k==='qty'?1:-1)
 const long=['physical','background','power','extra','notes','personality','desc','greeting'].includes(k)
 return '<label class="'+(long||k==='name'?'wide4':'')+'">'+esc(t)+(long?'<textarea rows="'+(keys.length===1?8:3)+'" name="'+k+'">'+esc(v)+'</textarea>':'<input name="'+k+'" value="'+esc(v)+'" '+(k==='name'?'required':'')+'>')+'</label>'
 }
 const group=(t,ks,n)=>section4(t,ks.map(control).join(''),n)
 const body=item?group('Item details',['name','category','rarity','desc'])+group('Stock & distribution',['stock','max','qty','cost','limit','enabled'],'−1 means unlimited stock or personal limit.')+group('Friendship requirement',['friendship','required','hideLocked'],'Only revealed, living shopkeepers qualify. Leave hiding off to show locked items.') :
 shop?group('Storefront',['name','desc','open'])+group('Shopkeeper',['keeper','greeting'])+group('Downtime',['limit','reset','fill'],'Use the allowance meters to edit individual character limits.') :
 keys.includes('role')?group('Identity',['name','race','age','pronouns'])+group('Community',['role','group','place']):group(keys.includes('keeper')?'Shopkeeper':keys.includes('notes')?'Private GM notes':'Profile',keys)
 modal4(x.name||'New entry',body,'Save changes',f=>{
 const data={}
 for(const k of keys)data[k]=bool.includes(k)?f.has(k):numeric.includes(k)?+f.get(k):f.get(k)
 if(item){
 if(data.friendship&&!store.assigned.length)throw Error('Assign a shopkeeper first.')
 if(!data.friendship){data.required=-1;data.hideLocked=false}
 if(data.max<0&&data.stock>=0&&x.max===-1)data.max=data.stock
 else if(data.stock<0&&data.max>=0&&x.stock===-1)data.stock=data.max
 else if(data.stock===-1||data.max===-1)data.stock=data.max=-1
 else if(data.stock>data.max&&data.max!==x.max)data.stock=data.max
 else data.max=Math.max(data.stock,data.max)
 }
 done(data);dialog.close()})
 if(item){
 const form=dialog.firstChild
 const sync=()=>{for(const k of ['required','hideLocked'])form.elements[k].disabled=!+form.elements.friendship.value}
 form.elements.friendship.onchange=sync;sync()
 }
}
function displayedGoods(s){
 return s.items.flatMap((t,i)=>{
 const p=s.assigned.filter(i=>t.required<0||t.required===i).map(i=>people[i]).filter(y=>y.visible&&!y.dead).sort((a,b)=>b.rank-a.rank)[0],valid=!!p
 const best=valid?p.rank:0,locked=(t.friendship||0)>best
 if(preview&&(!t.visible||(locked&&t.hideLocked)))return []
 const restricted=t.friendship>0&&(!preview||locked)
 const rule=t.required>=0?(valid?p.name:'Assigned shopkeeper'):'Any assigned shopkeeper'
 const note=restricted?'Friendship · '+ranks[t.friendship]+' ('+t.friendship+'/6) · '+rule+(!preview&&t.hideLocked?' · Hidden until unlocked':''):''
 const counts=s.counts?.[pc]||{},taken=counts[t.id]||0,categoryTaken=counts[t.cid]||0
 const reason=!s.active?'Closed':!t.visible?'Hidden':!t.enabled?'Disabled':!t.stock?'Out of stock':t.limit>=0&&taken>=t.limit?'Personal limit reached':t.categoryLimit>=0&&categoryTaken>=t.categoryLimit?'Category limit reached':t.cost&&(!budget(s).left&&budget(s).cap>=0||!budget(allCap).left&&budget(allCap).cap>=0)?'Limit reached':''
 return [{...t,id:String(i),desc:[t.desc,note].filter(Boolean).join(' · '),taken,categoryTaken,color:t.color||colors4[t.rarity],reason,lock:locked?{title:ranks[t.friendship],need:t.friendship,key:valid&&t.required>=0?String(t.required):'',name:rule,rank:ranks[best],best,unavailable:!valid}:null}]
 })
}
const photo4=(id,label)=>'<button class="mini4" title="'+label+'" aria-label="'+label+'" data-op="photo:'+id+'"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="3" width="16" height="14" rx="2"/><circle cx="7" cy="8" r="1.5"/><path d="M2 15l4-4 3 3 5-6 4 5"/></svg></button>'
function modal4(name,body,verb,save){
 dialog.onclick=null
 dialog.innerHTML='<form><div class="title"><h1>'+esc(name)+'</h1></div><div class="bulk4">'+body+'<div role="alert"></div></div><div class="foot"><button type="button" data-dismiss4>Cancel</button><button class="primary">'+verb+'</button></div></form>'
 dialog.querySelector('[data-dismiss4]').onclick=()=>dialog.close()
 dialog.firstChild.onsubmit=ev=>{ev.preventDefault();try{save(new FormData(ev.target))}catch(err){dialog.querySelector('[role=alert]').textContent=err.message}}
 if(!dialog.open)dialog.showModal();dialog.querySelector('.bulk4').scrollTop=0
}
const examples4={npc:'Name: Sample guide\nOccupation: Guide\nLocation: Tor\n---\nName: Sample artisan\nOccupation: Weaver',shop:'Name: Sample workshop\nShopkeeper: Caleb\n---\nName: Sample stall\nShopkeeper: Anna',item:'Name: Arrows\nCategory: Archery\nStock: 12\n---\nName: Practice bow\nCategory: Archery\nStock: 2\nFriendship: 2\nShopkeeper: Any\nHide Locked: No'}
const ranks=['Stranger','Acquaintance','Friendly','Friend','Close Friend','Confidant','Unbreakable Bond']
const attrs4={'Physical Description':'physical',Personality:'personality',Background:'background','Powers and Abilities':'power','Additional Information':'extra','GM notes':'notes'}
Object.entries(attrs4).forEach(([k,v])=>fields4[v]=k)
Object.assign(fields4,{greeting:'Greeting',social:'Socializing',dead:'Deceased',reset:'Reset limits each downtime',fill:'Restock each downtime',enabled:'Available',rank:'Friendship rank',race:'Race',pronouns:'Pronouns'})
import {atlasLinks,atlasFocus} from './atlas.js'
let target6
export function adminDestination(kind,id){target6={kind,id}}
let isShop=false,preview=false
const icon=(op,label,on=true)=>'<button class="mini4 '+(on?'':'muted4')+'" data-op="'+esc(op)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(op.startsWith('eye')?'<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(on?'':'<path d="M3 3L21 21"/>'):'<path d="M4 16L16 4Q18 2 20 4Q22 6 20 8L8 20L3 21Z M14 6L18 10"/>')+'</svg></button>'
const eye=(id,label,on)=>icon('eye:'+id,(on?'Hide ':'Reveal ')+label,on)
const pen=(id,label)=>icon('edit:'+id,'Edit '+label)
const extra4=(cmd,label)=>'<button class="op4" data-op="'+cmd+'">'+esc(label)+'</button>'
const pair=(id,label,on)=>'<span class="pair4">'+pen(id,label)+eye(id,label,on)+'</span>'
const colors4={Uncommon:'#94e5a8',Rare:'#89caff',Legendary:'#ffc072'}
function models(){
 const ok=x=>!preview||x.visible
 const roster=people.map((p,i)=>{
 const get=k=>preview&&p.hidden.includes(k)?'':p[k]
 let row={id:String(i),framing:p.framing,Portrait:get("img"),Name:p.name,Occupation:get('role'),Age:get('age'),Race:get('race'),Pronouns:get('pronouns'),Affiliation:get('group'),Location:get('place'),dead:p.dead,rank:p.rank,relationship:ranks[p.rank],reason:p.social&&!p.dead?'':'Unavailable',stores:shops.flatMap((s,j)=>s.assigned.includes(i)&&ok(s)?[{id:String(j),name:s.name,open:s.active}]:[])}
 for(const [label,k] of Object.entries(attrs4))if(!preview||k!=='notes')row[label]=get(k)||(preview?'':'Add details…')
 return row}).filter(p=>ok(people[p.id])).sort((a,b)=>a.Name.localeCompare(b.Name))
 const stores=shops.map((s,j)=>{
 const p=people[s.keeper]
 const goods=displayedGoods(s)
 return {id:String(j),name:s.name,framing:s.framing,banner:s.img,desc:s.desc,open:s.active,keepers:preview&&s.public?.[pc]?s.public[pc].map(k=>({...k,key:String(people.findIndex(p=>p.id===k.key))})):s.assigned.filter(i=>ok(people[i])).map(i=>({key:String(i),name:people[i].name,lines:i===s.keeper&&s.greeting?[s.greeting]:[],relationship:ranks[people[i].rank]})),allowance:budget(s),goods,categories:(s.cats||[]).filter(c=>goods.some(t=>t.category===c.name)).map(c=>c.name)}}).filter(s=>ok(shops[s.id]))
 return {roster,stores}
}
const place4=(el,html)=>el?.insertAdjacentHTML('beforeend',html)
function decorate(){
 const q=s=>root.querySelector(s),all=s=>root.querySelectorAll(s)
 if(preview)return
 if(!isShop){
  place4(q('.line4'),extra4('defaults','Visibility defaults'))
  place4(q('.ndLine'),'<div>'+extra4('bulk:npc','Bulk import')+extra4('affiliation','Affiliations')+extra4('new','+ NPC')+'</div>')
  all('.ndPick').forEach(el=>{
   const i=el.dataset.act.split(':')[1],p=people[i]
   const wrap=document.createElement('div');wrap.className='list4'+(p.visible?'':' dim4');el.replaceWith(wrap);wrap.append(el);place4(wrap,eye('p:'+i,p.name,p.visible))
  })
  const selected=q('.ndPick.chosen');if(!selected)return
  const i=selected.dataset.act.split(':')[1],p=people[i]
  q('.ndHero h2').insertAdjacentHTML('afterend',atlasLinks('npcs',p.id))
  place4(q('.ndHero h2'),pair('p:'+i,p.name,p.visible)+photo4('p:'+i,'Choose portrait')+eye('f:'+i+':img','portrait',!p.hidden.includes('img')))
  const detail=q('.ndHero>div')
  if(detail){
   const svg=path=>'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+path+'"/></svg>'
   const sw=(key,title,path)=>'<button class="'+key+'42" data-op="status:'+i+':'+key+'" aria-pressed="'+!!p[key]+'">'+svg(path)+title+'<i></i></button>'
   q('.ndHero').insertAdjacentHTML('afterend','<div class="tools42">'+sw('social','Socializing','M3 3h14v10H9l-5 4v-4H3Z M6 7h8M6 10h5')+sw('dead','Deceased','M4 16V8a6 6 0 0 1 12 0v8M2 17h16M8 8h4M10 6v6')+'<button class="manage42" data-op="manageNPC:'+i+'">'+svg('M2 5h4m4 0h8M2 14h9m4 0h3M6 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M11 14a2 2 0 1 0 4 0a2 2 0 1 0-4 0')+'Manage NPC　›</button></div>')
   const rows=[['strong',['role','group']],['div',['race','age','pronouns']],['em',['place']]]
   for(const [tag,keys] of rows){
    const el=detail.querySelector(':scope > '+tag)
    if(el)el.innerHTML=keys.filter(k=>p[k]).map(k=>'<span class="atom4">'+esc(p[k])+(k==='age'?' years':'')+eye('f:'+i+':'+k,fields4[k],!p.hidden.includes(k))+'</span>').join(' · ')+(tag==='em'&&p.dead?' Deceased':'')
   }
  }
  if(ids.length)place4(q('.ndBond'),pen('rank:'+i,'friendship'))
  all('.ndProfile h4').forEach(h=>{
   const key=attrs4[h.textContent];if(!key)return
   const on=!p.hidden.includes(key)
   place4(h,key==='notes'?pen('notes:'+i,'GM notes'):pair('f:'+i+':'+key,h.textContent,on))
   if(!on)h.nextElementSibling.classList.add('dim4')
  })
 }else{
  const historyButton=q('[data-act="psHistory"]')
  if(historyButton){delete historyButton.dataset.act;historyButton.dataset.op='transactions'}
  place4(q('.psHead'),extra4("order","Shop order  ›"))
  place4(q('.psHead'),'<div>'+extra4('bulk:shop','Bulk shops')+extra4('new','+ Shop')+'</div>')
  all('.psStores button').forEach(el=>{
   const j=el.dataset.act.split(':')[1],s=shops[j]
   const wrap=document.createElement('div');wrap.className='store4'+(s.visible?'':' dim4');el.replaceWith(wrap);wrap.append(el);place4(wrap,eye('s:'+j,s.name,s.visible))
  })
  const j=q('.psStores .primary')?.dataset.act.split(':')[1];if(j==null)return
  const s=shops[j]
  q('.psHero h2').insertAdjacentHTML('afterend',atlasLinks('shops',s.id))
  place4(q('.psHead'),extra4('manageShop:'+j,'Manage shop  ›'))
  all('.psMeter b').forEach((el,n)=>place4(el,icon('caps:'+(n?j:'all'),'Edit '+(n?'shop':'combined')+' allowances')))
  place4(q('.psHero h2'),pair('s:'+j,s.name,s.visible)+photo4('s:'+j,'Choose banner'))
  place4(q('.psTools'),extra4('bulk:item:'+j,'Bulk items')+extra4('add:'+j,'+ Item')+extra4('restock:'+j,'Restock'))
  all('.psItem').forEach(el=>{
   const i=el.querySelector('.psRow').dataset.act.split(':')[1],t=s.items[i]
   el.classList.add('goods4');if(!t.visible)el.classList.add('dim4')
   el.querySelector('.psRow').insertAdjacentHTML('afterend','<div>'+pair('t:'+j+':'+i,t.name,t.visible)+photo4('t:'+j+':'+i,'Choose item image')+'</div>')
  })
 }
}
function content4(){
 const {roster,stores}=models()
 return '<div class="line4">'+(preview?'Player preview':'GM editing')+'<select id="pc4" aria-label="Character">'+pcs.map((p,i)=>'<option value="'+i+'" '+(i===pc?'selected':'')+'>'+esc(p)+'</option>').join('')+'</select>'+extra4('preview',preview?'Return to GM':'Player preview')+'</div>'+(isShop?shopView({shops:stores,history:(catalog.history||[]).filter(h=>!preview||h.pc===ids[pc]),news:[],allowance:budget(allCap)},roster,'sample'):directoryView({people:roster,items:[]}))
}
let version42,root,dialog,people,shops,pcs,allCap,ids,groups,catalog,registry,sendRequest,navigate
const submit=(data,shop=isShop)=>{
 const panel=shop?catalog:registry
 if(panel.ref==null)throw Error('Manager unavailable. Refresh the dashboard.')
 sendRequest(panel.ref,data)
}
function selectPhoto(target,label){
 const shop=shops.find(x=>x.id===target.sid)
 const record=target.id!=null?people.find(p=>p.id===target.id):target.iid!=null?shop?.items.find(t=>t.id===target.iid):shop
 if(record)editArtwork(dialog,modal4,select4,target,label,record,req=>submit(req,target.id==null))
}
function bulk4(mode,id){
 const shop=shops[id]
 const title=mode==='npc'?'NPC Directory':mode==='shop'?'Shop catalog':shop.name+' · Items'
 modal4('Bulk import · '+title,'<p>Save the records in the Administrator character’s Bio &amp; Info → GM Notes. Separate entries with --- on its own line. Matching names update existing records. Review before applying.</p><pre>'+esc(examples4[mode])+'</pre>','Read GM Notes',()=>{
  submit({op:'bulk',mode,sid:shop?.id});dialog.close()
 })
}
function draw4(){
 const review=preview?null:(isShop?catalog:registry).review
 const scroll=root.querySelector('.ndScroll')?.scrollTop||0
 root.innerHTML=(review?'<div class="gaCard"><h3>'+esc(review.label)+'</h3><div style="max-height:230px;overflow:auto">'+review.lines.map(s=>'<p>'+esc(s)+'</p>').join('')+'</div>'+extra4('accept:'+review.serial,'Confirm import')+extra4('discard:'+review.serial,'Discard')+'</div>':'')+content4()
 decorate()
 if(isShop)animateShops(dashboardMotion(),root)
 const list=root.querySelector('.ndScroll')
 if(list)list.scrollTop=scroll
}
function click4(ev){
 ev.stopPropagation()
 const el=ev.target.closest('button');if(!el)return
 if(!el.dataset.op){
  if(!el.dataset.act)return
  const [cmd,k,i]=el.dataset.act.split(':')
  if(cmd==='atlasOpen'){atlasFocus(+k);return navigate('atlas')}
  if(cmd.startsWith('nd')){directoryChange(cmd,k,isShop);if(isShop)return navigate('npc_edit')}
  if(cmd.startsWith('ps')){shopChange(cmd,cmd==='psCategory'?+k:k,i);if(!isShop)return navigate('shop_edit')}
  draw4();return
 }
 const [op,type,id,key]=el.dataset.op.split(':')
 if(op==='preview'){preview=!preview;if(isShop)shopChange('psEnter');draw4();return}
 if(preview)return
 if(op==='accept'||op==='discard')return submit({op,serial:+type})
 if(op==='caps')return allowance4(type==='all'?allCap:shops[type])
 if(op==='status')return submit({op:'toggle',id:people[type].id,field:id})
 if(op==='affiliation')return affiliations42()
 if(op==='defaults')return defaults42()
 if(op==='manageNPC')return npc42(+type)
 if(op==='manageShop')return manageShop42(shops[type])
 if(op==='order')return sort42(null,'shops')
 if(op==='transactions')return ask42('Acquisition history',block42('All shops',full42('Review and reverse acquisitions  ›',catalog.historyRef)+catalog.history.slice(0,10).map(x=>row42('#'+x.n+' · '+x.text,'')).join('')))
 if(op==='bulk')return bulk4(type,id)
 if(op==='restock')return modal4('Restock '+shops[type].name,'Refill all limited stock to maximum?','Restock',()=>{submit({op,sid:shops[type].id});dialog.close()})
 const item=op==='add'||type==='t',shop=shops[op==='add'?type:id]
 const person=people[id]
 const target=isShop?{sid:shop?.id,iid:item&&op!=='add'?shop.items[key].id:null}:{id:person?.id}
 if(op==='photo')return selectPhoto(target,isShop?(item?'Item artwork':'Shop banner'):'NPC portrait')
 if(op==='eye')return submit({...target,op:type==='f'?'field':'toggle',field:type==='f'?key:'revealed'})
 if(op==='edit'||op==='new'||op==='add'){
  const x=op==='new'?isShop?{name:'',keeper:-1,limit:-1,reset:true,fill:true}:{name:'',group:'Unaffiliated'}:
   op==='add'?{name:'',stock:1,max:1,qty:1,limit:-1,cost:1,enabled:true}:item?shop.items[key]:isShop?shop:person
  const keys=type==='f'?[key]:type==='rank'?['rank']:type==='notes'?['notes']:type==='keeper'?['keeper','greeting']:item?['name','category','rarity','qty','stock','max','limit','cost','desc','enabled']:isShop?['name','desc','keeper','greeting','limit','reset','fill','open']:['name','role','group','place','race','age','pronouns']
  return edit4(x,keys,values=>{
   if(type==='rank')return submit({...target,op:'rank',pc:ids[pc],rank:values.rank})
   if(item)values.required=people[values.required]?.id||''
   else if(isShop)values.keeper=people[values.keeper]?.id||''
   submit({...target,op:item?'item':isShop?'store':'edit',values})
  },shop)
 }
}
export function management4(model,section,send,go){
 const sectionData=key=>model.sections.find(x=>x.key===key)?.items||{}
 const data=sectionData(section)
 if(data.error)return '<p>'+esc(data.error)+'</p>'
 queueMicrotask(()=>{
  const mount=document.getElementById('management4')
  if(!mount)return
  if(dialog?.open)dialog.close()
  root=mount;version42=model.version
  if(!dialog){
   dialog=document.createElement('dialog');dialog.className='ask5 gmDialog4';document.body.append(dialog)
   dialog.addEventListener('close',()=>{if(!dialog.open)dialog.innerHTML=''})
  }
  registry=sectionData('npc_edit');catalog=sectionData('shop_edit')
  if(section==='shop_edit'&&!isShop)shopChange('psEnter')
  isShop=section==='shop_edit';sendRequest=send;navigate=go
  ids=model.people.map(x=>x.id);pcs=model.people.map(x=>x.character)
  if(pc>=ids.length)pc=0
  groups=registry.groups||[]
  people=(registry.rows||[]).map(x=>({...x,rank:x.ranks[pc]||0}))
  const index=k=>people.findIndex(x=>x.id===k)
  shops=(catalog.shops||[]).map(s=>({...s,keeper:index(s.keepers[0]),assigned:s.keepers.map(index).filter(n=>n>=0),items:s.items.map(t=>({...t,required:index(t.required)}))}))
  allCap=catalog.combined||{limit:-1}
  if(target6){
    preview=false
    if(isShop)shopChange('psOpen',String(shops.findIndex(x=>x.id===target6.id)))
    else directoryChange('ndPick',String(people.findIndex(x=>x.id===target6.id)),true)
    target6=null
  }
  root.onclick=click4
  root.oninput=ev=>{
   ev.stopPropagation()
   const el=ev.target
   if(el.dataset.nd==='query')directoryChange('query',el.value)
   else if(el.id==='psFind')shopChange('psQuery',el.value)
   else return
   const pos=el.selectionStart;draw4();const field=root.querySelector(el.id?'#psFind':'[data-nd=query]');field?.focus();field?.setSelectionRange(pos,pos)
  }
  root.onchange=ev=>{
   ev.stopPropagation()
   if(ev.target.id==='pc4'){pc=+ev.target.value;if(isShop)shopChange('psEnter');people.forEach(p=>p.rank=p.ranks[pc]||0)}
   else if(ev.target.dataset.nd)directoryChange(ev.target.dataset.nd,ev.target.value)
   else return
   draw4()
  }
  draw4()
  if(resume42&&isShop&&!preview&&resume42.version!==model.version){
   const {sid,kind,scroll}=resume42;resume42=null
   const store=shops.find(x=>x.id===sid)
   if(store||kind==='shops'){
    sort42(store,kind)
    dialog.querySelector('.bulk4').scrollTop=scroll
    dialog.querySelector('[role=alert]').textContent=model.message||''
   }
  }
 })
 return '<div id="management4"></div>'
}
export function closeManagement(){
 isShop=false
 resume42=null
 if(dialog?.open)dialog.close()
 if(root&&!root.isConnected){people=[];shops=[];catalog=registry=null;root=null;preview=false}
}
loadDirectory('local','gm')

// The sheet only submits intent and stable IDs. Core authorizes each request.
const row42=(label,actions)=>'<div class="row42"><span>'+esc(label)+'</span>'+actions+'</div>'
const block42=(title,html)=>'<section class="cluster"><h3>'+esc(title)+'</h3>'+html+'</section>'
const step42=(label,key,warning=false)=>'<button type="button" data-step="'+esc(key)+'" class="'+(warning?'warn':'')+'">'+esc(label)+'</button>'
const full42=(label,ref)=>ref==null?'':'<button type="button" data-act="gmTools:'+ref+'">'+esc(label)+'</button>'
function ask42(title,html,save,steps={},onSave){
 modal4(title,html,save||'Done',f=>{
  if(onSave)onSave(f)
  dialog.close()
 })
 if(!save)dialog.querySelector('[data-dismiss4]').hidden=true
 dialog.onclick=e=>{
  const el=e.target.closest('button')
  if(!el)return
  if(el.dataset.act){dialog.close();return}
  const fn=steps[el.dataset.step]
  if(typeof fn==='function')fn()
 }
}
function confirm42(title,detail,verb,request){
 ask42(title,'<p>'+esc(detail)+'</p>',verb,{},()=>submit(request))
 dialog.querySelector('.primary').classList.add('warn')
}
function affiliations42(index){
 const old=groups[index],steps={add:()=>affiliations42(-1)}
 const list=groups.map((g,i)=>{
  const count=people.filter(p=>p.group===g).length
  steps['r'+i]=()=>affiliations42(i)
  steps['d'+i]=()=>confirm42('Delete '+g+'?',count+' assigned NPCs will move to Unaffiliated. Their profiles and friendships stay intact.','Delete affiliation',{op:'removeGroup',old:g})
  return row42(g+' · '+count,g==='Unaffiliated'?'<small>Protected</small>':step42('Rename','r'+i)+step42('Delete','d'+i,true))
 }).join('')
 const edit=index!=null
 ask42('Affiliations',block42('Directory affiliations',list+step42('+ Affiliation','add'))+
 (edit?section4(old?'Rename '+old:'New affiliation','<label class="wide4">Name<input name="name" required maxlength="60" value="'+esc(old||'')+'"></label>',old?'Every assigned NPC will be updated, including hidden entries.':''):''),
 edit?'Save name':'',steps,edit?f=>{
   const name=f.get('name').trim().replace(/\s+/g,' ')
   if(!name||groups.some(g=>g!==old&&g.toLowerCase()===name.toLowerCase()))throw Error('Enter a unique affiliation name.')
   submit({op:'affiliation',old,name})
 }:null)
 if(edit)dialog.querySelector('[name=name]').focus()
}
function defaults42(){
 ask42('Visibility defaults',section4('New NPC profiles',registry.visibility.map((k,i)=>toggle4('f'+i,k,!registry.defaults.includes(k))).join(''),'Checked fields are shown on new profiles. GM notes always stay private.'),'Save defaults',{},f=>submit({op:'defaults',hidden:registry.visibility.filter((_,i)=>!f.has('f'+i))}))
}
function npc42(i){
 const p=people[i],id=p.id
 const steps={
  link:()=>ask42('Relink '+p.name,section4('Character link','<label class="wide4">Roll20 character ID<input name="sheet" placeholder="Use selected token"></label>','Select a linked token or enter a character ID.'),'Relink',{},f=>submit({op:'link',id,sheet:f.get('sheet')})),
  image:()=>selectPhoto({id},'NPC portrait'),
  toggle:()=>{submit({op:'toggle',field:'revealed',id});dialog.close()},
  remove:()=>confirm42('Delete '+p.name+'?','Permanently remove this directory entry. The Roll20 character and tokens stay intact. Check linked shops and friendship requirements before deleting.','Delete NPC',{op:'deleteNPC',id})
 }
 const rows=pcs.map((name,j)=>{
  steps['p'+j]=()=>ask42(name+' · '+p.name,section4('Friendship',select4('rank','Rank',ranks.map((r,k)=>[k,r+' · '+k]),p.ranks[j])),'Save rank',{},f=>submit({op:'rank',id,pc:ids[j],rank:+f.get('rank')}))
  return row42(name,step42(ranks[p.ranks[j]]+' · '+p.ranks[j]+'/6  ›','p'+j))
 }).join('')
 ask42('Manage NPC · '+p.name,block42('Profile',row42(p.sheet||'Character link',step42('Relink sheet','link'))+row42('Portrait',step42('Choose image','image'))+row42('Directory visibility',step42(p.visible?'Hide NPC':'Reveal NPC','toggle')))+block42('Friendship',rows||'Register a PC first.')+block42('Directory entry',row42('Keep the Roll20 sheet.',step42('Delete NPC…','remove',true))),'',steps)
}
function manageShop42(s){
 const sid=s.id
 const steps={
  order:()=>sort42(s,'items'),cats:()=>sort42(s,'cats'),staff:()=>sort42(s,'keepers'),
  newCat:()=>category(),remove:()=>confirm42('Delete '+s.name+'?','Delete this shop and all its inventory.','Delete shop',{op:'deleteShop',sid}),
  add:()=>ask42('Add shopkeeper',section4(s.name,select4('key','Directory entry',people.filter(p=>!s.keepers.includes(p.id)).map(p=>[p.id,p.name]),'')),'Assign',{},f=>submit({op:'keeper',sid,key:f.get('key')}))
 }
 function category(c){
  const cid=c?.id
  const empty=c&&!s.items.some(t=>t.cid===cid)
  ask42(c?'Edit category':'Add category',section4(s.name,'<label>Name<input required name="name" value="'+esc(c?.name||'')+'"></label>'+qty4('limit','Limit per PC',c?.limit??-1,-1),'−1 means unlimited. Only empty categories can be deleted.')+(empty?step42('Delete category…','remove',true):''),'Save category',{remove:()=>confirm42('Delete '+c.name+'?','This category is empty.','Delete',{op:'category',sid,cid,remove:true})},f=>submit({op:'category',sid,cid,name:f.get('name'),limit:+f.get('limit')}))
 }
 const keep=s.keepers.map((key,i)=>{
  const p=people.find(x=>x.id===key)
  steps['g'+i]=()=>greetings42(s,key,i)
  steps['d'+i]=()=>confirm42('Remove shopkeeper?','This also removes their greetings from this shop. Reassign any item requirements first.','Remove',{op:'keeper',sid,key,remove:true})
  return row42(p?.name||'Missing NPC',(p?step42('Greetings','g'+i):'')+step42('Remove','d'+i,true))
 }).join('')
 const cats=s.cats.map((c,i)=>{
  steps['c'+i]=()=>category(c)
  return row42(c.name+' · '+s.items.filter(t=>t.cid===c.id).length+' items',step42(c.limit<0?'Unlimited  ›':'Limit · '+c.limit+'  ›','c'+i))
 }).join('')
 ask42('Manage shop · '+s.name,block42('Shopkeepers',keep+(people.some(p=>!s.keepers.includes(p.id))?step42('+ Add shopkeeper','add'):'')+step42('Organize','staff'))+block42('Categories',cats+step42('+ Category','newCat')+step42('Organize','cats'))+block42('Inventory',row42('Items and display order',step42('Organize items  ›','order'))+row42('Acquisition history',full42('Review  ›',catalog.historyRef))+row42('Shop and inventory',step42('Delete shop…','remove',true))),'',steps)
}
function greetings42(s,key,i){
 const lines=s.greetings[key]||[],sid=s.id
 const edit=index=>{
  const g=lines[index]
  const base={op:'greeting',sid,key,index}
  ask42('Greeting',section4(s.name,select4('rank','Minimum rank',ranks.map((r,j)=>[j,r]),g?.rank||0)+'<label class="wide4">Text<textarea rows="5" required maxlength="2000" name="text">'+esc(g?.text||'')+'</textarea></label>')+(g?step42('Remove…','del',true):''),'Save greeting',{del:()=>confirm42('Remove greeting?',g.text,'Remove',{...base,rank:g.rank,remove:true})},f=>submit({...base,text:f.get('text'),rank:+f.get('rank')}))
 }
 const steps={new:()=>edit()}
 const list=lines.map((g,j)=>{steps[j]=()=>edit(j);return row42(ranks[g.rank]+' · '+g.text,step42('Edit',j))}).join('')
 ask42('Greetings · '+s.name,block42('Friendship greetings',list+step42('+ Greeting','new'))+block42('GM Notes',full42('Import, export and placeholders  ›',s.keeperRefs[i])),'',steps)
}
let resume42
function sort42(s,kind){
 const sid=s?.id,steps={}
 const keys=kind==='shops'?['shops']:['cats','items','keepers']
 const names={shops:'Shops',cats:'Categories',items:'Items',keepers:'Shopkeepers'}
 const tabs=keys.map(k=>{steps[k]=()=>sort42(s,k);return step42(names[k],k)}).join('')
 const list=kind==='shops'?shops:kind==='keepers'?s.keepers.map(id=>({id,name:people.find(p=>p.id===id)?.name||'Missing NPC'})):s[kind]
 const buckets=kind==='items'?s.cats:[{name:names[kind]}]
 const body=buckets.map((c,j)=>block42(c.name,list.map((x,i)=>{
  if(kind==='items'&&x.cid!==c.id)return ''
  steps['del'+i]=()=>confirm42('Delete '+x.name+'?','Remove this item from the shop inventory.','Delete item',{op:'deleteItem',sid,iid:x.id})
  return '<div class="drag42" draggable="true" data-index="'+i+'" data-bucket="'+j+'"><b>⠿</b><span style="flex:1">'+esc(x.name)+'</span>'+(kind==='items'?step42('Delete…','del'+i,true):'')+'</div>'
 }).join('')+'<div class="drop42" data-bucket="'+j+'">Drop here to place last</div>')).join('')
 ask42(s?.name||'Shop order','<div>'+tabs+'</div><small>Drag a row to reorder. Changes save on drop.</small>'+body,'',steps)
 dialog.querySelector('[data-step="'+kind+'"]').classList.add('primary')
 const container=dialog.querySelector('.bulk4')
 let source
 const clear=()=>container.querySelectorAll('.over42').forEach(x=>x.classList.remove('over42'))
 container.ondragstart=e=>{
  const row=e.target.closest('.drag42')
  if(!row)return
  source=list[+row.dataset.index].id
  e.dataTransfer.setData('text/plain',String(source));e.dataTransfer.effectAllowed='move';row.classList.add('moving42')
 }
 const dest=e=>{
  let r=e.target.closest('[data-bucket]')
  if(r?.classList.contains('drag42')&&e.clientY>r.getBoundingClientRect().top+r.offsetHeight/2)r=r.nextElementSibling
  return r
 }
 container.ondragover=e=>{
  clear()
  const r=dest(e);if(source==null||!r)return
  e.preventDefault();r.classList.add('over42')
  const rect=container.getBoundingClientRect()
  if(e.clientY<rect.top+40)container.scrollTop-=13
  if(e.clientY>rect.bottom-40)container.scrollTop+=13
 }
 container.ondragend=()=>{clear();source=null;container.querySelector('.moving42')?.classList.remove('moving42')}
 container.ondrop=e=>{
  e.preventDefault();clear()
  const r=dest(e);if(!r||source==null)return
  const before=list[+r.dataset.index]?.id??null
  if(source===before)return
  resume42={version:version42,sid,kind,scroll:container.scrollTop}
  submit({op:'move',kind,sid,source,before,cid:buckets[+r.dataset.bucket].id})
  dialog.close()
 }
}
