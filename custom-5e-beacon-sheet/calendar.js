    const months = ["Samonios","Dumannios","Riuros","Anagantios","Ogronios","Cutios",
        "Giamonios","Simivisonnios","Equos","Elembivios","Edrinios","Cantlos"];
    const short = ["Dumannios","Anagantios","Giamonios","Elembivios","Cantlos"];
    const halves = ["Waxing", "Waning"];
    const gold = "#eaca84", ivory = "#fff3db", mint = "#b6d9c7";
    const years = [], days = [];
    const lengths = { "Half-months": [], Months: [], Years: [] };


    // Build one complete cycle once. All subsequent cycles reuse these indices.
    for (let year = 1; year <= 5; year++) {
        const list = months.slice();
        if (year === 1) list.unshift("Quimonios");
        if (year === 3) list.splice(6, 0, "Ciallos");
        years.push(list);
        const first = days.length;
        for (const month of list) {
            const size = short.includes(month) ? 29 : 30;
            lengths.Months.push(size);
            for (let half = 0; half < 2; half++) {
                const count = half ? size - 15 : 15;
                lengths["Half-months"].push(count);
                for (let day = 1; day <= count; day++) {
                    days.push({ year, month, half, day, Years: year - 1,
                        Months: lengths.Months.length - 1, "Half-months": lengths["Half-months"].length - 1 });
                }
            }
        }
        lengths.Years.push(days.length - first);
    }
    const cycle = days.length;
    function date(n) { return days[n % cycle]; }
    function describe(n) {
        const x = date(n);
        return x.day + " " + x.month + " " + halves[x.half] + " · " + Math.floor(n / cycle) + " DG";
    }

    function clock(minutes) {
        const m = (Math.round(minutes) + 1440) % 1440;
        return (Math.floor(m / 60) % 12 || 12) + ":" + ("0" + m % 60).slice(-2) + (m < 720 ? " AM" : " PM");
    }
    // Integer revolutions per 100,000 DG. Reduce the day before multiplying
    // so the largest product stays below Number.MAX_SAFE_INTEGER.
    const orbitDays = 100000 * cycle;
    const epoch = 70139*cycle + days.findIndex(x=>x.year===3 && x.month==="Riuros" && !x.half && x.day===2);
    function phaseAt(day, turns) {
        const elapsed = ((day-epoch)%orbitDays + orbitDays)%orbitDays;
        return ((elapsed*turns + orbitDays/2)%orbitDays)/orbitDays;
    }
    const moons = [
        ["Aga", 6200000, "#4683de", 52],
        ["Toise", 8000001, "#f47740", 44],
        ["Tráth", 12400000, "#35a579", 36]
    ];
    const phases = ["New", "Waxing crescent", "First quarter", "Waxing gibbous",
        "Full", "Waning gibbous", "Last quarter", "Waning crescent"];
    function seasonOf(day) {
        const solar = (day % cycle + 26) % 367;
        return ["Autumn","Winter","Spring","Summer"][Math.floor(solar * 4 / 367)];
    }

    function latestStart(e,n) {
        if (n < e.start) return -1;
        if (e.repeat === "Once") return e.start;
        const x = date(e.start);
        const offsets = e.repeat === "Cycle" ? [e.start % cycle] : annual.get([x.month,x.half,x.day].join("/"));
        const base = n - n % cycle;
        return Math.max(...offsets.map(i=>base+i-(i>n%cycle ? cycle : 0)));
    }
    function active(e,n) {
        const start = latestStart(e,n);
        return start >= e.start && n-start < e.duration;
    }
    const annual = new Map();
    days.forEach((x,i)=>{
        const key = [x.month,x.half,x.day].join("/");
        if (!annual.has(key)) annual.set(key,[]);
        annual.get(key).push(i);
    });

// Generate stable height maps once, then light each surface for the selected day.
const maps=[],images=new Map(),size=320
function terrain(i){
 if(maps[i])return maps[i]
 let seed=951+i*409
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const h=new Float32Array(size*size),albedo=h.slice(),z=h.slice(),r=size/2
 for(let n=5;n<=320;n*=2){
  const width=n+1,grid=Float32Array.from({length:width*width},()=>rand()*3.46-1.73)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x*n/size,v=y*n/size,j=Math.floor(v)*width+Math.floor(u),a=u%1,b=v%1
   const rock=((grid[j]*(1-a)+grid[j+1]*a)*(1-b)+(grid[j+width]*(1-a)+grid[j+width+1]*a)*b)/Math.sqrt(n)
   h[y*size+x]+=rock*.018;albedo[y*size+x]+=rock*.22
  }
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)z[y*size+x]=Math.sqrt(Math.max(0,1-(x/r-1)**2-(y/r-1)**2))
 for(let j=0;j<[330,540,260][i];j++){
  const a=rand()*2-1,b=rand()*2-1,c=Math.sqrt(1-a*a-b*b)
  if(!(c>.13))continue
  const radius=j>30?.012+rand()*.03:.045+rand()*.10
  const dx=(a+1)*r,dy=(b+1)*r,limit=radius*r*1.6+2
  for(let y=Math.max(0,Math.floor(dy-limit));y<Math.min(size,dy+limit);y++)
   for(let x=Math.max(0,Math.floor(dx-limit));x<Math.min(size,dx+limit);x++){
    const k=y*size+x,d=Math.hypot((x-dx)/r,(y-dy)/r,z[k]-c)/radius
    const rim=Math.exp(-(((d-.88)/.14)**2))
    h[k]+=radius*(.12*rim-.25*Math.max(0,1-(d/.87)**2))
    albedo[k]+=.15*rim-(d<.8?.14:0)
   }
 }
 return maps[i]={h,albedo,z}
}
const clamp01=x=>Math.max(0,Math.min(1,x))
function lightMoon(i,phase,pixels){
 const {h,albedo,z}=terrain(i),r=size/2,s=Math.sin(phase*Math.PI*2),c=Math.cos(phase*Math.PI*2)
 const base=[[23,78,199],[208,55,22],[7,105,67]][i],high=[[172,220,255],[255,199,111],[118,226,159]][i]
 for(let k=0;k<z.length;k++){
  if(!z[k])continue
  const dx=(h[k+1]-h[k-1])*r/2,dy=(h[k+size]-h[k-size])*r/2
  const light=clamp01((k%size/r-1-dx)*s-z[k]*c-(dy||0)*.22)
  const t=clamp01(.46+albedo[k]),f=(.055+.97*light**.64)*(.67+.59*t)*(.53+.47*z[k])
  for(let j=0;j<3;j++)pixels[4*k+j]=(base[j]+(high[j]-base[j])*clamp01(t*1.65-.42))*f+[5,10,18][j]+high[j]*.55*Math.exp(-z[k]*6)*(.24+light)
  pixels[4*k+3]=255
 }
}
function texture(i,p){
 const key=i+'/'+p
 if(!images.has(key)){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(size,size)
  lightMoon(i,p,image.data);ctx.putImageData(image,0,0)
  if(images.size>=9)images.delete(images.keys().next().value)
  images.set(key,canvas.toDataURL('image/webp',.92))
 }
 return images.get(key)
}
const escCal=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const lineCal=(l,v)=>'<div class="line"><span>'+escCal(l)+'</span><b class="push gold">'+escCal(v)+'</b></div>'
function skyPhases(c,n){
 return moons.map(([name,rate,color,diam],i)=>{
  const forced=n===c.today?c.phases?.[name]:undefined
  const phase=forced===undefined?phaseAt(n,rate):forced/8
  const lit=Math.round(50*(1-Math.cos(2*Math.PI*phase)))
  return {name,phase,color,diam,i,label:phases[Math.round(phase*8)%8],light:(lit===100&&phase!==.5?'&gt;99':lit)+'%'}
 })
}
function sun(n){
 const m=Math.round(720-240*Math.sin(2*Math.PI*((n%cycle+26)%367)/367)),rise=Math.round(720-m/2)
 return [clock(rise),Math.floor(m/60)+' h '+m%60+' min',clock(rise+m)]
}
function moonRow(c,n,mini=false){
 return '<div class="kcMoons'+(mini?' kcMini':'')+'">'+skyPhases(c,n).map(({i,name,phase,color,diam,label,light})=>{
 const disc='<span class="kcOrbit"><img alt="'+name+' · '+label+'" src="'+texture(i,phase)+'" style="--d:'+diam/52*100+'%;--tint:'+color+'"></span>'
 return '<div>'+disc+'<b>'+name+'</b> '+(mini?light:'<span>'+label+' · '+light+' lit</span>'+ (c.hideTimes?'':'<small>↑ '+clock(360+phase*1440)+'　↓ '+clock(1080+phase*1440)+'</small>'))+'</div>'
 }).join('')+'</div>'
}
function sky(c,n){
 const triple=moons.every(([name,rate])=>(n!==c.today||c.phases?.[name]===undefined)&&phaseAt(n,rate)===.5)
 const event=[triple?'Perfect Triple Full Moon':'',n===c.today?c.event:''].filter(Boolean).join(' · ')
 return '<section class="kcSky"><div class="kcAurora"></div><div class="kcStars"></div><div class="kcTitle">✦　Celestial bodies <span>'+escCal(event)+'</span></div>'+
 moonRow(c,n)+'<div class="kcSun">'+sun(n).map((v,i)=>'<div>'+(i===1?'<i class="kcSol" role="img" aria-label="Sun"></i>':'')+'<div>'+['Sunrise','Daylight','Sunset'][i]+'<b>'+v+'</b></div></div>').join('')+'</div></section>'
}
// Calendar 3.3 converts Weather's public table to text before publishing it.
// Read each labeled value independently so an absent reading never becomes zero.
function weatherPanel(c){
 const w=c.conditions
 if(!w)return '<h3>Weather today</h3><div class="kcWeather">'+escCal(c.weather||c.summary||'No public weather report available.')+'</div>'
 const effects={'❄':'snow','☔':'rain','⛈':'storm','☀':'sun','⛅':'part','🔥':'fire','≋':'mist','✧ ✦ ✧':'magic'}
 const kind=effects[w.icon]||(/wind|fog/i.test(w.name)?'mist':'cloud')
 const metric=([label,value])=>'<div><small>'+label+'</small><strong>'+escCal(value)+'</strong></div>'
 const temps=[['Low',w.low],['Now',w.now],['High',w.high]]
 const stats=[['Humidity',w.humidity],['Wind',w.wind],['Visibility',w.visibility]]
 if(parseFloat(w.depth)>0)stats.push(['Snow depth',w.depth])
 if(w.ground)stats.push(['Ground',w.ground])
 if(w.precip)stats.push(['Precipitation',w.precip])
 return '<section class="pw"><h3>Weather today</h3><div class="pwTop pw-'+kind+'">'+
  '<div class="pwIcon" aria-hidden="true">'+(kind==='cloud'?'☁︎':escCal(w.icon))+'</div>'+
  '<div class="pwStory"><strong style="color:'+(/^#[a-f0-9]{6}$/i.test(w.tint)?w.tint:'inherit')+'">'+escCal(w.name)+'</strong><div>'+escCal(w.story)+'</div></div>'+
  '<div class="pwTemps">'+temps.map(metric).join('')+'</div></div>'+
  '<div class="pwStats">'+stats.map(metric).join('')+'</div></section>'
}
function weatherQuick(c){
 const summary=String(c.summary||'').trim()
 const condition=c.conditions?c.conditions.icon+' '+c.conditions.name:summary.split(/\b(?:LOW|NOW|HIGH)\s+(?=[+−-]?\d)/i)[0].trim()
 const source=summary+'\n'+(c.weather||'')
 function reading(key){
  if(c.conditions)return c.conditions[key.toLowerCase()]
  const match=source.match(new RegExp('\\b'+key+'\\s*:?\\s*([+−-]?\\d+(?:\\.\\d+)?)\\s*°\\s*([FC])\\b','i'))
  return match?match[1]+'°'+match[2].toUpperCase():''
 }
 const lo=reading('LOW'),hi=reading('HIGH')
 const fields=String(c.weather||'').split(/\r?\n/).map(v=>v.trim())
 function field(key){
  if(c.conditions)return c.conditions[key==='SNOW DEPTH'?'depth':key.toLowerCase()]
  const i=fields.lastIndexOf(key)
  return i<0?'':fields[i+1]||''
 }
 const depth=field('SNOW DEPTH')
 const details=[['Wind',field('WIND')],['Visibility',field('VISIBILITY')],['Ground',field('GROUND')],
  ['Snow depth',parseFloat(depth)>0?depth:'']]
 return '<div class="pqWeather"><strong>'+escCal(condition||'Weather unavailable')+'</strong><div><b>'+
  escCal(reading('NOW')||'—')+'</b><div>Today　'+escCal(lo&&hi?lo+' – '+hi:'—')+'</div></div></div>'+
  details.filter(([,v])=>v).map(([k,v])=>'<div class="pqRow"><span>'+k+'</span><strong>'+escCal(v)+'</strong></div>').join('')
}
export function calendarQuick(c){
 const n=c.today
 if(n==null)return 'The GM has not set the date yet.'
 const x=date(n)
 const rows=c.entries.filter(e=>active(e,n)).map(e=>['Today',e.name])
 for(const {day,event} of nextStarts(c).slice(0,2)){
  rows.push([day===n+1?'Tomorrow':'In '+(day-n)+' days',event.name])
 }
 const events=c.loading?'Calendar entries unavailable.':rows.map(([when,name])=>
  '<div><b>'+when+'</b><span>'+escCal(name)+'</span></div>').join('')||'No upcoming public events.'
 return '<div class="pqDate"><h1>'+x.day+' '+x.month+' '+halves[x.half]+'</h1><b>'+escCal(seasonOf(n))+'</b></div>'+
  '<div class="pqYear">'+Math.floor(n/cycle)+' DG · Year '+x.year+' of 5</div>'+weatherQuick(c)+
  '<div class="pqEvents">'+events+'</div>'
}
// Share recurrence and sorting between Quick View and the full calendar.
function nextStarts(c){
 const found=[]
 for(const event of c.entries){
  if(event.repeat==='Once'){
   if(event.start>c.today && valid(event.start))found.push({day:event.start,event})
   continue
  }
  const x=date(event.start),first=Math.max(c.today+1,event.start)
  const offsets=event.repeat==='Cycle'?[event.start%cycle]:annual.get([x.month,x.half,x.day].join('/'))
  let count=0
  for(let base=first-first%cycle;base<=maxDay && count<3;base+=cycle){
   for(const offset of offsets){
    const day=base+offset
    if(day>=first && valid(day)){found.push({day,event});if(++count===3)break}
   }
  }
 }
 return found.sort((a,b)=>a.day-b.day||a.event.name.localeCompare(b.event.name)).slice(0,3)
}
function upcoming(c){
 if(c.today==null)return ''
 const list=nextStarts(c)
 return '<section class="kcUpcoming"><h3>Upcoming Events</h3>'+
  (c.loading?'Calendar entries unavailable.':list.length?list.map(({day,event})=>{
   const x=date(day),delta=day-c.today
   return go(day,'<span>'+x.day+' '+x.month+' '+halves[x.half]+'</span><b>'+escCal(event.name)+'</b><span>'+(delta===1?'Tomorrow':'In '+delta+' days')+'　›</span>','kcVisit')
  }).join(''):'No upcoming public events.')+'</section>'
}
let browsing=null,player='',motion='system'
export function loadSky(user){
 if(player!==user)browsing=null
 player=user;motion='system'
 if(!user||user==='local')return
 try{motion=localStorage.getItem('parthas.sky.'+user)||'system'}catch{}
}
export function motionMenu(){
 return '<label class="kcMotion">Dashboard animations <select data-skymotion>'+[['system','Follow device'],['on','On'],['off','Off']].map(([k,v])=>'<option value="'+k+'" '+(motion===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
}
export function setMotion(v){
 if(!['system','on','off'].includes(v))return
 motion=v
 document.querySelectorAll('[data-skymotion]').forEach(e=>e.value=v)
 document.querySelectorAll('.kc').forEach(e=>e.dataset.motion=v)
 if(!player||player==='local')return false
 try{localStorage.setItem('parthas.sky.'+player,v);return true}catch{return false}
}
const maxDay=cycle*1e9-1
const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=maxDay
function moveYear(n,delta){
 const x=date(n),y=x.year-1+delta,target=(y+5)%5+1
 const month=years[target-1].includes(x.month)?x.month:x.month==='Ciallos'?'Giamonios':'Samonios'
 const d=x.half&&short.includes(month)?Math.min(14,x.day):x.day
 return (Math.floor(n/cycle)+Math.floor(y/5))*cycle+days.findIndex(a=>a.year===target&&a.month===month&&a.day===d&&a.half===x.half)
}
const go=(n,text,cls='')=>'<button type="button" class="'+cls+'" '+(valid(n)?'data-act="calday:'+n+'"':'disabled')+'>'+text+'</button>'
function grid(c,n,start,half){
 const x=date(n),count=half&&short.includes(x.month)?14:15
 let html='<div><h3>'+halves[half]+'</h3><div class="kcGrid">'
 for(let i=0;i<count;i++){
  const d=start+half*15+i,mark=c.entries.some(e=>active(e,d))
  html+=go(d,String(i+1)+(mark?'<small>◆</small>':''),(c.today===d?'kcToday ':'')+(browsing===d?'kcPick':''))
 }
 return html+'</div></div>'
}
export function calendarView(c){
 const n=browsing??c.today
 if(n==null)return '<article class="kc">The GM has not set the date yet. <button data-act="caljump">Go to date</button></article>'
 const x=date(n),offset=x.half*15+x.day-1,start=n-offset,last=start+(short.includes(x.month)?29:30)
 function month(d,left){
  if(!valid(d))return go(-1,left?'‹ Previous':'Next ›')
  const m=date(d).month,len=short.includes(m)?29:30
  return go((left?start-len:last)+Math.min(offset,len-1),left?'‹ '+m:m+' ›')
 }
 const events=c.entries.filter(e=>active(e,n))
 const stamp=c.today==null?'Date unset':describe(c.today)
 const crest=/^https:\/\//i.test(c.crest)?'<img alt="" width="32" src="'+escCal(c.crest)+'">':'❧'
 const today=n===c.today
 return '<article class="kc" data-motion="'+motion+'"><div class="kcBar"><h2>'+crest+'　Kodami Calendar</h2><span>Today · '+stamp+'</span></div>'+
 '<div class="kcBar"><div><h1>'+x.month+'</h1>'+Math.floor(n/cycle)+' DG · Year '+x.year+' of 5 · '+seasonOf(n)+'</div><div class="kcBtns">'+go(moveYear(n,-1),'‹ Year')+go(moveYear(n,1),'Year ›')+'<button data-act="caljump">Go to date</button><button class="primary" data-act="caltoday">Today</button></div></div>'+
 '<div class="kcHalves">'+grid(c,n,start,0)+grid(c,n,start,1)+'</div><div class="kcBar">'+month(start-1,true)+'<span><b class="gold">■ Today</b>　<span class="mint">□ Selected</span>　◆ Public event</span>'+month(last,false)+'</div>'+
 '<div class="kcBar"><h3>'+x.day+' '+x.month+' '+halves[x.half]+'</h3>'+(browsing!==null&&c.today!=null?'Free View · '+(today?'Today':Math.abs(n-c.today)+(Math.abs(n-c.today)===1?' day ':' days ')+(n<c.today?'before':'after')+' today'):'')+'</div>'+
 (c.loading?'Calendar entries unavailable.':events.map(e=>'<section class="kcEvent"><b>◆ '+escCal(e.name)+'</b> · '+escCal(e.type)+' · '+e.duration+' day'+(e.duration===1?'':'s')+' · '+escCal(e.repeat)+'<div>'+escCal(e.description)+'</div></section>').join(''))+
 upcoming(c)+
 sky(c,n)+(today&&!c.gmEditor?weatherPanel(c):'')+
 '<div class="kcBar">'+motionMenu()+(c.hideTimes?'':'<span>↑ Moonrise　↓ Moonset</span>')+'</div></article>'
}
export async function browse(cmd,num,c,ask,notify){
 if(cmd==='caltoday')browsing=null
 if(cmd==='calday'&&valid(num))browsing=num
 if(cmd!=='caljump')return
 const n=browsing??c.today??0,x=date(n)
 const field=(label,k,options,v)=>'<label>'+label+'<select name="'+k+'">'+options.map(o=>'<option '+(o===v?'selected':'')+'>'+o+'</option>').join('')+'</select></label>'
 const answer=await ask('Go to date','<div class="forms"><label>DG<input required type="number" name="dg" min="0" max="999999999" value="'+Math.floor(n/cycle)+'"></label>'+
 field('Year','year',[1,2,3,4,5],x.year)+field('Month','month',years[0].concat('Ciallos'),x.month)+field('Half','half',halves,halves[x.half])+
 '<label>Day<input name="day" type="number" required min="1" max="15" value="'+x.day+'"></label></div>','View date')
 if(!answer)return
 const i=days.findIndex(d=>d.year===+answer.get('year')&&d.month===answer.get('month')&&d.half===halves.indexOf(answer.get('half'))&&d.day===+answer.get('day'))
 const target=+answer.get('dg')*cycle+i
 if(i<0||!valid(target))return notify('Check the day and month. Quimonios occurs in year 1 and Ciallos in year 3. Short months end on Waning 14.')
 browsing=target
}

export function dashboardMotion(){return motion==='on'||(motion==='system'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)}

export {escCal,active,describe,weatherPanel,phases,moons,motion}
export const selectedDate=()=>browsing,clearDate=()=>{browsing=null}
