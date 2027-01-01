import {escCal,active,describe,calendarView,weatherPanel,phases,moons,motion,motionMenu,browse,selectedDate,clearDate} from './calendar.js'
let past=false,offset=0
export function worldView(key,c){
 if(c.error)return '<p>'+escCal(c.error)+'</p>'
 if(key==='calendar'){
  const n=selectedDate()??c.today
  if(n==null)return bar('Set the first campaign date.',b('caljump','Choose date'))
  const target=c.target>c.today?c.target:null
   const events=c.entries.map((x,i)=>active(x,n)?bar('<b>'+e(x.name)+'</b> · '+(x.visible?'Public':'GM only'),b('edit:'+i,'Edit')+b('vis:'+i,x.visible?'Hide':'Reveal')+b('del:'+i,'Delete')):'').join('')
 const tools=bar(b('set','Set as today',true)+b('add','+ Add event')+b('holiday','+ Holiday'),b('moon','Celestial settings'))
 const controls=bar(target?b('continue','Continue to '+describe(target),true)+b('stop','Cancel advance'):b('next','Advance 1 day',true)+b('more','Advance days…'),b('prefs','Settings'))
 const model={...c,gmEditor:true,entries:c.entries.map(x=>({...x,name:(x.visible?'':'GM only · ')+x.name}))}
 return (c.loading?'<p>Event storage unavailable. Check the GM handout before editing.</p>':'')+(c.today==null?'':controls)+calendarView(model).replace('◆ Public event','◆ Event').replace('No upcoming public','No upcoming').replace('<section class="kcUpcoming">',tools+events+'<section class="kcUpcoming">')
 }
 const p=c.pending
 const list=c.days.filter(x=>past?x.day<c.today:x.day>c.today)
 if(past)list.reverse()
 if(offset>=list.length)offset=0
 return '<article class="kc" data-motion="'+motion+'">'+bar('<b>'+describe(c.today)+'</b>',c.remaining?'Override · '+c.remaining+' days left':'Natural conditions')+
 (p?'<div class="gaCard"><h3>GM preview · '+p.draft.days+' days</h3>'+weatherPanel({conditions:p.report}).replace('Weather today','Proposed conditions')+
 (p.save?'<p>Applying also saves or replaces the template of this name.</p>':'')+
 bar(b('apply','Apply weather',true)+b('revise','Edit draft'),b('discard','Discard'))+'</div>':'')+
 weatherPanel(c)+bar(b('setwx','Set specific weather',true)+b('custom','Custom weather',true),b('lock','Lock current')+b('reroll','Reroll today'))+
 bar(b('front','Extended events')+b('disaster','Natural disasters'),(c.templates.length?b('template','Templates'):'')+(c.remaining?b('end','End override'):''))+
 bar('<h3>'+(past?'Weather history':'Forecast')+'</h3>',b('switch',past?'Forecast':'History'))+
 (list.slice(offset,offset+5).map(x=>bar(e(describe(x.day)),'<b>'+e(x.name)+'</b>',x.lo+'° – '+x.hi+'°F')).join('')||'No recorded days yet.')+
 bar(offset?b('prev','Previous'):'',offset+5<list.length?b('nextpage','Next'):'')+motionMenu()+'</article>'
}
export async function worldAction(c,cmd,index,ask5,notify,send){
 const ask=(title,body,ok)=>ask5(title,'<div class="worldFields">'+body+'</div>',ok)
 const n=selectedDate()??c.today,x=c.entries?.[index]
 if(cmd.startsWith('cal'))return browse(cmd,+index,c,ask,notify)
 if(cmd==='switch'){past=!past;offset=0;return}
 if(cmd==='nextpage'||cmd==='prev'){offset+=cmd==='prev'?-5:5;return}
 if(cmd==='prefs'){
  const f=await ask('Calendar settings',[['pause','Pause when events begin',c.pause],['whisper','GM alerts',c.whisper],['times','Show lunar times',!c.hideTimes],['events','Show public entries',!c.hideEvents]].map(([k,l,v])=>sel(k,l,['On','Off'],v?'On':'Off')).join(''),'Apply')
  if(f)return send({op:'prefs',options:{pause:f.get('pause')==='On',whisper:f.get('whisper')==='On',hideTimes:f.get('times')==='Off',hideEvents:f.get('events')==='Off'}})
  return
 }
 if(cmd==='moon'){
  const f=await ask('Celestial bodies · today',field('event','Celestial event',c.event,'text','maxlength="80"')+moons.map(([m])=>sel(m,m,['Automatic',...phases],phases[c.phases[m]])).join(''),'Apply')
  if(f)return send({op:'moon',options:Object.fromEntries(f)})
  return
 }
 if(cmd==='stop')return send({op:'stop'})
 if(['set','next','more','continue'].includes(cmd)){
  let day=cmd==='set'?n:cmd==='continue'?c.target:c.today+1
  if(cmd==='more'){
   const f=await ask('Advance days',number('n','Days',7,1,100000,'required'),'Advance')
   if(!f)return
   day=c.today+Number(f.get('n'))
  }
  if(cmd==='set'&&!await ask('Set campaign date',e(describe(day))+' · Bypasses alerts and cancels pending advances. Changing dates clears sky overrides.','Set date'))return
  clearDate();return send({op:cmd==='set'?'set':'advance',n:day})
 }
 if(cmd==='vis')return send({op:'visibility',i:+index})
 if(cmd==='del'){
  if(await ask('Delete event',e(x.name),'Delete'))return send({op:'delete',i:+index})
  return
 }
 if(['edit','add','holiday'].includes(cmd)){
  const k=cmd
   const f=await ask(describe(x?.start??n),field('name','Name',x?.name||'','text','required maxlength="100"')+sel('type','Type',['Event','Holiday'],x?.type||(k==='holiday'?'Holiday':'Event'))+number('duration','Duration in days',x?.duration||1,1,1835,'required')+sel('repeat','Repeat',['Once','Annual','Cycle'],x?.repeat)+story(x?.description||'')+sel('visible','Visibility',['GM only','Public'],x?.visible?'Public':'GM only'),'Save')
  if(f)return send({op:'save',i:x?+index:c.entries.length,event:{name:f.get('name'),start:x?.start??n,duration:+f.get('duration'),visible:f.get('visible')==='Public',type:f.get('type'),repeat:f.get('repeat'),description:f.get('story')}})
  return
 }
 if(['end','reroll'].includes(cmd)){
  if(await ask('Replace current conditions','This ends any active override and recalculates the forecast.',cmd==='end'?'End override':'Reroll'))return send({op:cmd})
  return
 }
 if(['apply','discard'].includes(cmd))return send({op:cmd})
 let w=cmd==='lock'?c.lock:cmd==='revise'?c.pending.draft:{}
 if(cmd==='template'){
  const f=await ask('Saved weather',sel('name','Template',c.templates.map(x=>x.name)),'Load')
  if(!f)return
  w=c.templates.find(x=>x.name===f.get('name'))
 }
 const custom=cmd==='custom'||w.kind==='Supernatural'
  const choices=cmd==='front'?fronts.map(x=>x[0]):cmd==='disaster'?disasters:natural
 const special=field('name','Weather name',w.name||'','text','required maxlength="64"')+sel('color','Colour',Object.keys(colors),w.color)+story(w.story||'').replace('<textarea','<textarea required')+field('precip','Precipitation',w.precip||'','text','maxlength="60"')+sel('affects','Affects environment',['Off','On'],w.affects===false?'Off':'On')+sel('effect','Physical conditions',[...natural,'Blizzard'],w.effect)
 const kind=['lock','revise'].includes(cmd)?field('kind','Conditions',w.kind,'text','readonly'):sel('kind','Conditions',choices,w.kind||c.conditions.name)
 const f=await ask(custom?'Custom weather':cmd==='lock'?'Lock current weather':cmd==='front'?'Extended events':cmd==='disaster'?'Natural disasters':'Set specific weather',
 (custom?special:kind)+number('days','Duration including today',w.days||1,1,365,'required')+
 '<div class="wide">Leave values blank for automatic conditions.</div>'+
 number('lo','Low °F',w.lo??'',-999,999)+number('hi','High °F',w.hi??'',-999,999)+number('wind','Wind mph',w.wind??'',0,999)+sel('dir','Direction',['Auto',...winds],w.dir)+number('humidity','Humidity %',w.humidity??'',0,100)+number('visibility','Visibility mi',w.visibility??'',0,999)+sel('land','Ground label',['Auto',...groundTypes],w.land)+(custom?sel('save','Save as template',['No','Yes'],cmd==='revise'&&c.pending.save?'Yes':'No'):''),'Preview weather')
 if(!f)return
 const v=Object.fromEntries(f)
 if(custom)v.kind='Supernatural'
 return send({op:'preview',v})
}

const e=escCal,b=(k,t,main=false)=>'<button type="button" data-act="gmWorld:'+k+'" class="'+(main?'primary':'')+'">'+e(t)+'</button>'
const bar=(...xs)=>'<div class="kcBar">'+xs.join('')+'</div>'
const field=(name,label,v='',type='text',attr='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+e(v)+'" '+attr+'></label>'
const number=(k,l,v,min,max,req='')=>field(k,l,v,'number',(['days','duration','n'].includes(k)?'':'step="any" ')+'placeholder="Auto" min="'+min+'" max="'+max+'" '+req)
const sel=(k,l,arr,v)=>'<label>'+l+'<select name="'+k+'">'+arr.map(x=>'<option '+(v===x?'selected':'')+'>'+e(x)+'</option>').join('')+'</select></label>'
const story=v=>'<label class="wide">Description<textarea name="story" maxlength="2500" rows="3">'+e(v)+'</textarea></label>'
    const natural = ["Clear skies","Partly cloudy","Overcast","Rain","Thunderstorms","Snow",
        "Fog","Heavy rain","Heavy snow","Strong winds","Drizzle","Light snow","Sleet","Hail"];
    const disasters = ["Blizzard","Tornado","Hurricane","Flash flood","Severe flooding","Wildfire","Avalanche","Earthquake"];
    const winds = ["N","NE","E","SE","S","SW","W","NW"];
    const seasons = ["Autumn","Winter","Spring","Summer"];
    // Typical highs, typical lows, absolute low and high, in Fahrenheit.
    const ranges = [[45,75,25,50,15,90],[15,40,-5,25,-30,55],[55,80,32,55,20,95],[80,100,55,75,45,115]];
    const weights = [[15,20,25,30,5,5],[10,15,20,5,1,49],[20,20,20,30,8,2],[35,25,10,15,15,0]];
    const fronts = [
        ["Heatwave",3,8,"023"], ["Cold snap",3,8,"0123"], ["Drought",7,21,"023"],
        ["Rainy spell",3,7,"023"], ["Snowstorm",1,4,"012"], ["Windstorm",1,3,"0123"],
        ["Fog bank",1,4,"0123"], ["Thunderstorm front",1,3,"023"]
    ];
    const colors = { Gold:"#eaca84", Crimson:"#ff8484", Emerald:"#6fdeb0", Sky:"#89caff", Violet:"#cca1ff", Ivory:"#fff3db" };
    const groundTypes = ["Parched","Dry","Firm","Damp","Muddy","Saturated","Waterlogged","Frozen","Icy","Snow-covered","Deep snow","Slush"];