import {image62} from './framing.js'
import {typeGreetings} from './greeting.js'
// Local browsing only. All transactions use Core's scoped dashboard actions.
const e=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(act,text,cls='')=>'<button type="button" data-act="'+e(act)+'" class="'+cls+'">'+text+'</button>'
const count=n=>n<0?'Unlimited':e(n)
const left=a=>a.cap<0?'Unlimited':a.left+' / '+a.cap+' left'
const meter=(title,a)=>'<div class="psMeter"><b>'+title+'</b><strong>'+left(a)+'</strong>'+
 (a.cap<0?'':'<div><i style="width:'+Math.min(100,100*a.left/(a.cap||1))+'%"></i></div>')+'</div>'
const link=(person,people)=>people.some(p=>p.id===person.key)?btn('ndPick:'+person.key,e(person.name)+' ›','psLink'):e(person.name)
let session,shopId,category,query,expanded,historyMode
const greetings=new Map(),played=new Map()
export function shopSession(character){
 if(session!==character){session=character;shopChange('psOpen',null)}
}
export function shopChange(cmd,id,item){
 if(cmd==='psEnter'){historyMode=false;greetings.clear();played.clear();return}
 if(cmd==='psHistory'){historyMode=true;return}
 if(cmd==='psBrowse'){historyMode=false;return}
 if(cmd==='psCategory'){category=id;expanded=null;return}
 if(cmd==='psQuery'){query=id;return}
 if(cmd==='psExpand'){expanded=expanded===id?null:id;return}
 historyMode=false;shopId=id;category=-1;query='';expanded=item||null;greetings.clear();played.clear()
}
export function shopQuick(b){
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
export function animateShops(enabled,root=document){typeGreetings(root,enabled,played)}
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
export function shopView(b,people,character){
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
 '<div class="psCard"><div class="psHero">'+banner+'<div><h2>'+e(s.name)+'</h2>'+atlasLinks('shops',s.id)+''+e(s.desc)+'</div></div>'+
 s.keepers.map(k=>keeper(k,people)).join('')+'</div><div class="psMeters">'+meter('All-shop allowance',b.allowance)+meter('Shop allowance',s.allowance)+'</div>'+
 '<div class="psTools"><input aria-label="Search items" id="psFind" placeholder="Search names and descriptions" value="'+e(query)+'">'+['All items',...s.categories].map((name,j)=>btn('psCategory:'+(j-1),e(name),category===j-1?'primary':'')).join('')+'</div>'+
 '<div class="psCard" id="psGoods">'+goods(s,people)+'</div></article>'
}
export function shopSearch(b,people,value){
 query=value
 const s=b.shops.find(x=>x.id===shopId)
 if(s)document.getElementById('psGoods').innerHTML=goods(s,people)
}

import {atlasLinks} from './atlas.js'
