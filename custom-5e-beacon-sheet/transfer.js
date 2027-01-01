// This dialog lives outside dashBody so selection and progress survive Core acknowledgements.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(key,label,cls='')=>'<button type="button" class="'+cls+'" data-five="'+key+'">'+esc(label)+'</button>'
const row=(name,action)=>'<div class="gaLine gmRow"><span>'+esc(name)+'</span>'+action+'</div>'
const box=(title,body)=>'<section class="cluster"><h3>'+esc(title)+'</h3>'+body+'</section>'
const card=(title,body)=>'<div class="gaCard"><h3>'+esc(title)+'</h3>'+body+'</div>'
const labels={atlas:'Atlas · replaces the full map, locations, routes and shared pins',npcs:'NPC Directory',shops:'Shops',characters:'Character progress',events:'Events and holidays',calendar:'Calendar date and settings',weather:'Weather history and templates',downtime:'Party period and activity settings',groups:'Affiliations and visibility defaults'}
let dialog,model,send,pending,file,job,download
function panel(title,body,buttons=''){
 if(!dialog){
  dialog=document.createElement('dialog');dialog.className='ask5 gmDialog4 transfer5'
  document.body.append(dialog)
  dialog.onclick=e=>{
   const key=e.target.closest('[data-five]')?.dataset.five
   if(key)run(key).catch(fail)
  }
  dialog.onclose=()=>{file=null;job=null;if(download)URL.revokeObjectURL(download);download=null
   if(pending)pending.reject(Error('Canceled.'))}
 }
 dialog.innerHTML='<div class="title"><h1>'+esc(title)+'</h1></div><div class="bulk4">'+body+'<div role="alert"></div></div><div class="foot">'+btn('close','Close')+buttons+'</div>'
 if(!dialog.open)dialog.showModal()
}
function fail(error){
 if(!dialog?.open)return
 const node=dialog.querySelector('[role=alert]')
 node.textContent=error.message
 node.scrollIntoView({block:'nearest'})
}
function request(op,values={}){
 if(pending)throw Error('Wait for the current operation.')
 const token=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>pending?.reject(Error('No reply. Refresh the Administrator Sheet and check the result before retrying.')),15000)
  function end(fn,value){clearTimeout(timer);pending=null;fn(value)}
  pending={token,resolve:v=>end(resolve,v),reject:e=>end(reject,e)}
  try{send(model.transfer.ref,{op,token,...values})}catch(e){pending.reject(e)}
 })
}
export function bindTransfer(m,post,status){
 model=m;send=post
 const answer=m.transfer?.reply
 if(pending&&!status&&answer?.token===pending.token){
  if(answer.error)pending.reject(Error(answer.error));else pending.resolve(answer)
 }else if(pending&&!status&&m.message?.startsWith('This view changed'))pending.reject(Error(m.message))
}
export function transferPage(m,backup){
 if(!m.transfer)return backup+'<p>Install the Stage 5 Core Mod to enable transfers.</p>'
 queueMicrotask(()=>{
  const area=document.getElementById('transfer5')
  if(area)area.onclick=e=>{
   const key=e.target.closest('[data-five]')?.dataset.five
   if(key)run(key).catch(fail)
  }
 })
 return backup+'<p>'+esc(m.transfer.reason||'One recovery point')+' · Replaced before a new downtime period or confirmed import.</p><div id="transfer5">'+
 card('Transfer between games',row('Export a private copy of campaign data',btn('export','Export…'))+row('Bring records into this game',btn('import','Import…')))+
 card('Recent activity',m.transfer.recent.map(x=>row(x.label,esc(new Date(x.time).toLocaleString()))).join('')||'No activity yet.')+'</div>'
}
const normalize=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ')
function choose(data,importing){
 if(data?.format!=='Parthas'||data.version!==5||!data.sections)throw Error('Choose a Stage 5 JSON file.')
 file=data
 let html='<p>'+(importing?'Choose records to import. Match each selected character to a registered PC.':'Includes private notes and hidden entries. Keep the exported file private.')+'</p>'
 for(const [key,title] of Object.entries(labels)){
  const value=data.sections[key]
  if(value==null)continue
  const list=Array.isArray(value)&&key!=='groups'
  const pick=(i,label,checked)=>'<label class="pick5"><input type="checkbox" data-section="'+key+'" data-index="'+i+'" '+(checked?'checked':'')+'>'+esc(label)+'</label>'
  if(!list){html+=pick(-1,title,!importing);continue}
  if(!value.length)continue
  html+='<details '+(key==='characters'&&importing?'open':'')+'><summary>'+esc(title)+' · '+value.length+'</summary>'+btn('all-'+key,'All')+btn('none-'+key,'None')
  value.forEach((x,i)=>{
   html+=pick(i,x.Name||x.name,!importing||key!=='characters')
   if(key==='characters'&&importing){
    const matches=model.people.filter(p=>normalize(p.character)===normalize(x.name))
    html+='<select aria-label="Match '+esc(x.name)+'" data-match="'+i+'"><option value="">Choose registered PC…</option>'+model.people.map(p=>'<option value="'+esc(p.id)+'" '+(matches.length===1&&matches[0]===p?'selected':'')+'>'+esc(p.character)+' · '+esc(p.id)+'</option>').join('')+'</select>'
   }
  })
  html+='</details>'
 }
 if(importing)html+=box('Matching records','<label>NPCs, shops and events<select id="policy5"><option value="keep">Keep existing</option><option value="update">Replace matching entries</option></select></label><p>Selected PC progress and campaign settings replace their destinations. Uncheck a character to skip it.</p>')
 panel(importing?'Import campaign data':'Export campaign data',html,btn(importing?'preview':'summary',importing?'Review import':'Review export','primary'))
}
function selection(importing){
 const out={format:'Parthas',version:5,date:file.date,links:{},sections:{}},dest=out.sections
 for(const x of dialog.querySelectorAll('[data-section]:checked')){
  const key=x.dataset.section,i=+x.dataset.index,v=file.sections[key]
  if(i<0){dest[key]=v;if(key==='groups')dest.hidden=file.sections.hidden;continue}
  const item={...v[i]}
  if(key==='characters'&&importing){
   item.target=dialog.querySelector('[data-match="'+i+'"]').value
   if(!item.target)throw Error('Match '+item.name+' or uncheck that character.')
  }
  ;(dest[key]??=[]).push(item)
 }
 if(!Object.keys(dest).length)throw Error('Select at least one record.')
 const needed=new Set((dest.npcs||[]).map(x=>x.id))
 for(const s of dest.shops||[])for(const k of s.keepers||[s.keeper])if(k)needed.add(k)
 for(const x of dest.characters||[])for(const k of Object.keys(x.pc.progress.socializing||{}))needed.add(k.slice(3))
 out.links.npcs=Object.fromEntries(Object.entries(file.links?.npcs||{}).filter(([k])=>needed.has(k)))
 if(dest.atlas)out.links.npcs=file.links?.npcs||{};
 if(dest.characters||dest.atlas)out.links.shops=file.links?.shops||[]
 return out
}
function busy(title){panel(title,'<p id="progress5">Waiting for the GM sandbox…</p>')}
async function upload(data,op,update){
 const text=JSON.stringify(data)
 busy('Preparing transfer')
 job=(await request('begin')).job
 for(let offset=0;offset<text.length;){
  let n=Math.min(3350,text.length-offset)
  while(JSON.stringify([JSON.stringify({text:text.slice(offset,offset+n)})]).length>3800)n=Math.floor(n*.8)
  const answer=await request('chunk',{job,offset,text:text.slice(offset,offset+n)})
  offset=answer.offset
  dialog.querySelector('#progress5').textContent='Transferred '+Math.floor(100*offset/text.length)+'%'
 }
 return request(op,{job,size:text.length,update})
}
async function run(key){
 if(key==='close'){dialog.close();return}
 if(pending)return
 if(key.startsWith('all-')||key.startsWith('none-')){
  for(const x of dialog.querySelectorAll('[data-section="'+key.split('-')[1]+'"]'))x.checked=key.startsWith('all-')
  return
 }
 if(key==='import'){
  panel('Import campaign data',box('JSON file','<input type="file" id="file5" accept=".json,application/json"><p>Use a trusted Parthas Stage 5 export.</p>')+box('Private handout','<p>Paste the JSON into Parthas • Transfer → GM Notes and save it.</p>'+btn('workspace','Prepare handout')+btn('read','Read GM Notes')))
  dialog.querySelector('#file5').onchange=async e=>{try{
   const f=e.target.files[0];if(f)choose(JSON.parse(await f.text()),true)
  }catch(err){fail(err)}}
 }else if(key==='workspace'){
  dialog.querySelector('[role=alert]').textContent=(await request('workspace')).message
 }else if(key==='export'||key==='read'){
  busy('Reading campaign data')
  const a=await request(key);let raw=a.text
  while(raw.length<a.total)raw+=(await request('more',{job:a.job,offset:raw.length})).text
  choose(JSON.parse(raw),key==='read')
 }else if(key==='summary'){
  file=selection(false)
  const lines=Object.entries(file.sections).filter(([k])=>labels[k]).map(([k,v])=>row(labels[k],Array.isArray(v)?v.length:'Included')).join('')
  download=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}))
  panel('Review export',box('Parthas · JSON',lines)+'<p>Keep this file private. The handout option replaces the Transfer handout’s GM Notes.</p>',btn('write','Save to handout')+'<a class="download5" href="'+download+'" download="Parthas-'+new Date().toISOString().slice(0,10)+'.json">Download JSON</a>')
 }else if(key==='write'){
  const a=await upload(file,'write');panel('Private export',esc(a.message))
 }else if(key==='preview'){
  const selected=selection(true),update=dialog.querySelector('#policy5').value==='update'
  const a=await upload(selected,'preview',update)
  panel('Review import',box('Proposed changes',a.notes.map(n=>'<div class="gmRow">'+esc(n)+'</div>').join(''))+'<p>Confirming replaces your single backup with the current campaign, then applies the listed changes.</p>',btn('commit','Confirm import','primary'))
 }else if(key==='commit'){
  busy('Creating recovery point and importing')
  const a=await request('commit',{job});panel('Transfer complete',esc(a.message))
 }
}
