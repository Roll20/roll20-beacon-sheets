const parthasSlots = ["","2","3","42","43","432","433","4331","4332","43331","43332","433321","433321","4333211","4333211","43332111","43332111","433321111","433331111","433332111","433332211"];
const list11=[["pt2_dexterity_acrobatics", "Acrobatics"], ["pt2_wisdom_animal_handling", "Animal Handling"], ["pt2_intelligence_arcana", "Arcana"], ["pt2_strength_athletics", "Athletics"], ["pt2_charisma_deception", "Deception"], ["pt2_intelligence_history", "History"], ["pt2_wisdom_insight", "Insight"], ["pt2_charisma_intimidation", "Intimidation"], ["pt2_intelligence_investigation", "Investigation"], ["pt2_wisdom_medicine", "Medicine"], ["pt2_intelligence_nature", "Nature"], ["pt2_wisdom_perception", "Perception"], ["pt2_charisma_performance", "Performance"], ["pt2_charisma_persuasion", "Persuasion"], ["pt2_intelligence_religion", "Religion"], ["pt2_dexterity_sleight_of_hand", "Sleight of Hand"], ["pt2_dexterity_stealth", "Stealth"], ["pt2_wisdom_survival", "Survival"]];
const classes9={Artificer:[8,"half"],Barbarian:[12],Bard:[8,"full"],Cleric:[8,"full"],Druid:[8,"full"],Fighter:[10],"Fighter · Eldritch Knight":[10,"third"],Monk:[8],Paladin:[10,"half"],Ranger:[10,"half"],Rogue:[8],"Rogue · Arcane Trickster":[8,"third"],Sorcerer:[6,"full"],Warlock:[8,"pact"],Wizard:[6,"full"]};
const sizes9=[6,8,10,12],scores9=["strength","dexterity","constitution","intelligence","wisdom","charisma"];
const count9=n=>Math.max(0,Math.trunc(+n||0));
const classKeys9=Array.from({length:13},(_,i)=>["job9"+i,"rank9"+i]).flat();
function pool9(a,o,key,max,spent=false){
 const old=count9(a[key+"max"]),used=spent?count9(a[key]):Math.max(0,old-count9(a[key]));
 o[key+"max"]=max;o[key]=spent?Math.min(max,used):Math.max(0,max-used);
}
function derive9(a){
 let total=0,full=0,half=0,third=0,pact=0,casters=0;
 const hd={6:0,8:0,10:0,12:0},names=[],seen=new Set();
 for(let i=0;i<13;i++){
  const name=a["job9"+i],n=Number(a["rank9"+i]||1);
  if(!name||name==="none")continue;
  const root=name.split(" ·")[0];
  if(seen.has(root)||!classes9[name]||!Number.isInteger(n)||n<1||total+n>20)
    return {classmsg9:"Use each class once, with 1–20 total levels. Previous totals retained."};
  seen.add(root);
  const [die,kind]=classes9[name];
  if(kind==="third"&&n<3)return {classmsg9:"Choose the base class until level 3."};
  hd[die]+=n;total+=n;names.push(name+" "+n);
  if(kind==="full"){full+=n;casters++}
  if(kind==="half"){half+=n;casters++}
  if(kind==="third"){third+=n;casters++}
  if(kind==="pact")pact=n;
 }
 if(!total&&!Number(a.managed9))return {classmsg9:"Choose your classes to enable tracking. Previous totals retained."};
 const level=full+Math.ceil(half/2)+(casters===1?Math.ceil(third/3):Math.floor(third/3));
 const o={managed9:1,classmsg9:total?"":"Choose a class.",pt2_class:names.join(" / "),pt2_level:total,pt2_pb:total?"+"+(2+Math.floor((total-1)/4)):"0",pc6caster_level:level,pt2_dice:sizes9.filter(d=>hd[d]).map(d=>hd[d]+"d"+d).join(" + ")};
 sizes9.forEach(d=>pool9(a,o,"hd9"+d,hd[d]));
 if(String(a.pc6pt6manual)!=="1"){
  for(let i=1;i<=9;i++){
   const key="pc6lvl"+i+"_slots_",max=Number(parthasSlots[level][i-1]||0);
   o[key+"total"]=max;o[key+"expended"]=Math.min(max,count9(a[key+"expended"]));
  }
 }
 o.pactlevel9=Math.min(5,Math.ceil(pact/2));
 pool9(a,o,"pact9",pact>=17?4:pact>=11?3:pact>=2?2:pact,true);
 return o;
}
const parse=v=>{if(typeof v!=="string")return v||{};try{return JSON.parse(v)}catch{return {}}};
const low=v=>String(v||'').toLowerCase(),num=v=>Number.isFinite(+v)?+v:0,sign=v=>(v<0?'':'+')+v;
const norm=v=>low(v).replace(/[^a-z0-9]/g,'');
function convert(raw){
 const c=raw.character||raw,meta=c.attributes&&!Array.isArray(c.attributes)?c.attributes:c;
 const attrs=c.attribs||c.attributes||raw.attribs;
 if(!Array.isArray(attrs))throw Error('Expected a Roll20 character export with an attribs array.');
 const a=Object.fromEntries(attrs.map(x=>[x.name,x.current])),s=parse(a.store),dict=s.integrants?.integrants;
 const name=String(meta.name||a.character_name||c.name||'Imported character');
 if(+a.npc===1||s.character?.isNPC||s.character?.isNpc||s.settings?.isNPC)throw Error('Use a player character export. NPC conversion is not included.');
 const o={npc:0},rows=[],warn=[],jobs={},rank={},misc={},saves={},tools=new Map();
 const add=(key,v)=>rows.push([key,v]),job=(k,n)=>{if(k&&+n)jobs[k]=Math.max(jobs[k]||0,+n)};
 const sense=(k,n)=>{const i=['darkvision','blindsight','tremorsense','truesight'].indexOf(low(k));if(i>=0&&num(n)>0)o['sense12'+i]=Math.max(num(o['sense12'+i]),num(n))};
 const tool=(k,abi,lvl)=>{if(k&&(!tools.has(k)||scores9.includes(low(abi))))tools.set(k,{toolname:k,ability:scores9.includes(low(abi))?low(abi)[0].toUpperCase()+low(abi).slice(1):'ask',training:lvl===2?'Expertise':'Proficient'})};
 let dcStat='',post=()=>{};
 if(dict){
  const all=Object.values(dict).filter(x=>x&&x._enabled!==false&&!x.cascades);
  const records=t=>all.filter(x=>x.type===t),first=t=>records(t)[0]?.name,flat=x=>num(x.valueFormula?.flatValue),m=parse(meta.custom_meta1);
  const kids=x=>{const ids=parse(x.childIDs);return (Array.isArray(ids)?ids:[]).map(id=>dict[id]).filter(d=>d&&d._enabled!==false)};
  const damage=x=>kids(x).filter(d=>d.type==='Damage'),dice=d=>d?.diceSize?(d._diceCount||1)+String(d.diceSize).replace(/^([0-9])/,'d$1'):d?.name==='Unarmed Strike Damage'?'1':d?.valueFormula?.flatValue||'';
  if(!records('Ability Score').length)throw Error('No active ability scores found.');
  for(const x of records('Class Level'))job(x.name,x.level);
  const ch=s.about?.characteristics||{};
  Object.assign(o,{pt2_species:first('Species'),pt2_background:first('Background'),sub7:first('Subclass'),xp7:s.classLevel?.currentExp,pronouns7:s.character?.pronouns,pt2_hp:m.hp?.current??s.hitpoints?.currentHP,pt2_maxhp:m.hp?.max,pt2_temp:m.hp?.temp,pt2_ac:m.ac?.total,pt2_inspiration:+!!s.inspiration?.isInspired,pt2_speed:records('Speed').filter(x=>x.speed==='Walk').map(flat).find(Boolean),pt3_defenses:records('Defense').map(x=>[x.defense,x.damage||x.name].join(' · ')).join('\n')});
  for(const x of m.currency||[])o[low(x.id)[0]+'p11']=x.value;
  const notes=group=>Object.values(group||{}).sort((a,b)=>a.arrayPosition-b.arrayPosition).map(x=>[x.name,x.description].filter(Boolean).join('\n')).join('\n\n');
  o.pt3_text4=notes(s.notes?.notes);o.bio1field1=meta.bio;
  const about=Object.values(s.about?.aboutItems||{});
  o.bio1field0=notes(about.filter(x=>x.category==='Appearance'));o.pt3_text5=notes(about.filter(x=>x.category!=='Appearance'));
  ['alignment','faith','lifestyle','age','height','weight','eyeColor','skinColor','hairColor','gender'].forEach((k,i)=>o['bio0field'+i]=ch[k]);
  o.bio0field10=o.pronouns7;o.bio0field11=records('Language').map(x=>x.name).join(', ');
  o.pt3_training=records('Proficiency').filter(x=>['Weapon','Armor'].includes(x.category)).map(x=>x.proficiency).join(', ');
  for(const k of scores9){
   const list=records('Ability Score').filter(x=>low(x.ability)===k);
   o['pt2_'+k]=flat(list.find(x=>x.calculation==='Set Value')||{})||((Math.max(0,...list.filter(x=>x.calculation==='Set Base').map(flat))||10)+list.filter(x=>x.calculation==='Modify').reduce((n,x)=>n+flat(x),0));
  }
  for(const x of records('Proficiency')){
   const n=/expert/i.test(x.proficiencyLevel)?2:1,k=x.proficiency;
   if(x.category==='Saving Throw')saves[low(k)]=1;
   if(x.category==='Skill')rank[norm(k)]=n;
   if(x.category==='Tool')tool(k,x.rollAbility,n);
  }
  for(const x of records('Sense'))sense(x.name,flat(x));
  const known=records('Weapon Mastery Known').map(x=>x.name.replace(/ Mastery$/i,''));
  o.masterLimit=known.length;
  for(const x of records('Weapon Mastery')){
   const names=parse(x.defaultItems),match=known.find(k=>Array.isArray(names)&&names.includes(k));
   add('master',{name:match||x.name,property:x.recordName||x.name,weaponMatch:match,source:'Weapon mastery',on:+!!(x.active&&match),body:x.description});
  }
  for(const x of Object.values(s.notes?.notes||{}))add('note',{name:x.name||x.category||'Note',body:x.description,group:x.category||'General'});
  for(const x of records('Item'))add('inventory',{itemname:x.name,itemcount:x.quantity??1,itemweight:x.weight,cost:x.cost,itemcontent:x.description,equipped:x.equipData?.equipped?'Yes':'No',attuned:x.equipData?.attuned?'Yes':'No',itemtype:/armor/i.test(x.name)?'Armor':kids(x).some(d=>d.type==='Attack')?'Weapon':'Gear'});
  for(const x of records('Features'))add('traits',{name:x.name,source:({Class:'Class Feature',Species:'Species Trait',Feat:'Feat',Background:'Background'})[x.source]||'Other',source_type:x.source,description:x.description});
  for(const x of records('Resource')){
   const max=x.maxValueFormula||{},cl=max.classLevel,rest=x.recoveryRate||{};
   add('pool',{qtyname:x.name,qty:x.value,qtymax:max.flatValue??(cl?.add?num(jobs[cl.className])*num(cl.multiplier||1):x.value),qtywhen:rest['Short Rest']?.type==='Calculation'?'one':rest['Short Rest']?'short':rest['Long Rest']?'long':'manual'});
  }
  const spells=records('Spell');
  const abr=k=>String(k||'').slice(0,3).toUpperCase();
  for(const x of spells){
   const atk=kids(x).find(y=>y.type==='Attack')||records('Attack').find(y=>y.sourceID===x._id||y.name===x.name);
   const d=damage(x)[0]||(atk&&damage(atk)[0]);
   add('pcspell-'+(+x.level||'cantrip'),{spellname:x.name,spellcastingtime:x.castingTime,spellrange:x.range,spellduration:x.duration,spelldescription:x.description,spellprepared:+!!(x._prepared||x.alwaysPrepared),always7:+!!x.alwaysPrepared,spelldamage:dice(d),spelldamagetype:d?.damageType,spellsave:abr(atk?.save?.saveAbility)});
  }
  for(const x of [...records('Attack'),...records('Action')]){
   const atk=x.attack||{},spell=dict[x.sourceID]?.type==='Spell'?dict[x.sourceID]:spells.find(t=>t.name===x.name);
   const stat=low(atk.abilityBonus),save=x.save?.saveAbility,roll=x.type==='Attack'&&!x.autoHit&&!save;
   const f={atkname:x.name,p8cat:x.type==='Attack'?'attack':({'Bonus Action':'bonus',Reaction:'reaction','No Action':'free','Free Action':'free'})[x.actionType]||'action',atkrange:x.range||spell?.range||(atk.type==='Melee'?'5 ft.':''),p8mode:roll?'yes':'no',p8prof:roll&&atk.proficiencyLevel!=='Not Proficient'?1:0,p8ability:stat||'none',p8save:abr(save)||'none',p8effect:x.save?.onFail,atk_desc:x.description||spell?.description};
   damage(x).slice(0,2).forEach((d,j)=>{f[j?'dmg2base':'dmgbase']=dice(d);f[j?'dmg2type':'dmgtype']=d.damageType;f['p8stat'+(j+1)]=d.ability==='auto'?stat||'none':low(d.ability)||'none'});
   add('attack',f);
  }
  post=()=>{
   'FIRST SECOND THIRD FOURTH FIFTH SIXTH SEVENTH EIGHTH NINTH'.split(' ').forEach((k,j)=>{
    const cur=s.spellSlots?.currentByLevel?.[k],p='pc6lvl'+(j+1)+'_slots_';
    if(cur!=null)o[p+'expended']=Math.max(0,num(o[p+'total'])-num(cur));
   });
  };
  warn.push('Check custom effects, conditional bonuses, spellcasting ability, nonstandard attacks and resource resets. Automated effects are not transferred.');
 }else{
  if(!scores9.some(k=>a[k]!=null||a[k+'_base']!=null)||a.store)throw Error('Unrecognized Roll20 PC format.');
  const max=k=>attrs.find(x=>x.name===k)?.max;
  const numeric=v=>/^[+-]?\d+$/.test(String(v??'').trim());
  const className=x=>Object.keys(classes9).find(k=>low(k)===low(x))||x;
  job(className(a.class),a.base_level||a.level);for(let j=1;j<=3;j++)job(className(a['multiclass'+j]),a['multiclass'+j+'_lvl']);
  Object.assign(o,{pt2_level:a.level,pt2_class:a.class,pt2_species:a.race||a.race_display,pt2_background:a.background,sub7:a.subclass,pt2_hp:a.hp,pt2_maxhp:max('hp'),pt2_temp:a.hp_temp,pt2_ac:a.ac,pt2_speed:a.speed,pt2_init:a.initiative_bonus,pt2_inspiration:a.inspiration==='on'?1:0,xp7:a.experience,pt3_senses:a.senses,pt3_training:a.proficiencies,pt3_text4:a.notes,bio1field0:a.character_appearance,bio1field1:a.character_backstory||meta.bio,bio1field2:a.allies_and_organizations,bio2field0:a.personality_traits,bio2field1:a.ideals,bio2field2:a.bonds,bio2field3:a.flaws,pc6spell_save_dc:a.spell_save_dc,pc6spell_attack_bonus:a.spell_attack_bonus});
  ['alignment','faith','lifestyle','age','height','weight','eyes','skin','hair','gender'].forEach((k,i)=>o['bio0field'+i]=a[k]);
  for(const k of ['pp','gp','ep','sp','cp'])o[k+'11']=a[k];
  const yes=v=>!!v&&!['off','0','false'].includes(low(v));
  for(const k of scores9){o['pt2_'+k]=numeric(a[k])?num(a[k]):num(a[k+'_base'])||10;saves[k]=+yes(a[k+'_save_prof']);if(numeric(a[k+'_save_bonus']))o['pt2_'+k+'_saving_throw']=a[k+'_save_bonus']}
  for(const [k,title] of list11){
   const t=k.split('_').slice(2).join('_');
   rank[norm(title)]=yes(a[t+'_prof'])?num(a[t+'_type'])===2?2:1:0;
   if(numeric(a[t+'_bonus']))misc[k]=num(a[t+'_bonus']);
  }
  const sets=new Map();
  for(const x of attrs){
   const m=/^repeating_([a-z0-9-]+)_([^_]+)_(.+)$/i.exec(x.name);if(!m)continue;
   const key=m[1]+'_'+m[2];if(!sets.has(key))sets.set(key,[m[1],Object.create(null)]);
   const f=sets.get(key)[1];f[m[3]]=x.current;f[m[3]+'_max']=x.max;
  }
  const stat=v=>scores9.find(k=>low(v).includes(k))||'none';
  for(const [t,f] of sets.values()){
   if(t==='inventory')add(t,{itemname:f.itemname,itemcount:f.itemcount,itemweight:f.itemweight,itemcontent:f.itemcontent,properties:f.itemproperties,equipped:yes(f.equipped)?'Yes':'No'});
   else if(t==='traits')add(t,{name:f.name,description:f.description,source_type:f.source_type,source:({Class:'Class Feature',Race:'Species Trait',Feat:'Feat',Background:'Background'})[f.source]||'Other'});
   else if(t==='tool')tool(f.toolname,stat(f.toolattr),/expert|^2$/i.test(f.toolprof)?2:1);
   else if(t==='proficiencies')o.pt3_training=[o.pt3_training,f.name].filter(Boolean).join('\n');
   else if(/^spell-(cantrip|[0-9])$/.test(t)){
    const sp={};for(const k of ['spellname','spellrange','spellcastingtime','spellduration','spelldamage','spelldamagetype','spelldescription','spellsave'])sp[k]=f[k];
    sp.spellprepared=+yes(f.spellprepared);add('pc'+t.replace(/-0$/,'-cantrip'),sp);
   }else if(t==='attack'){
    const fixed=numeric(f.atkbonus),abi=stat(f.atkattr_base),save=yes(f.saveflag);
    const z={atkname:f.atkname,p8cat:'attack',atkrange:f.atkrange,atk_desc:f.atk_desc,p8mode:f.atkflag!=null?(yes(f.atkflag)?'yes':'no'):save?'no':'auto',atkbonus:fixed?num(f.atkbonus):num(f.atkmod),p8ability:fixed?'none':abi,p8prof:fixed?0:+yes(f.atkprofflag),p8save:save?String(f.saveattr||'').slice(0,3).toUpperCase():'none',p8dc:numeric(f.savedc)?f.savedc:'',p8effect:f.saveeffect};
    for(const n of ['','2']){
     const prefix='dmg'+n;
     if(f[prefix+'flag']!=null&&!yes(f[prefix+'flag']))continue;
     for(const k of ['base','type','custcrit'])z[prefix+k]=f[prefix+k];
     z['p8stat'+(n||1)]=stat(f[prefix+'attr']);z['p8flat'+(n||1)]=num(f[prefix+'mod'])+(!n?num(f.atkmagic):0);
    }
    add(t,z);
   }else if(t==='resource')for(const k of ['resource_left','resource_right'])if(f[k+'_name'])add('pool',{qtyname:f[k+'_name'],qty:f[k],qtymax:f[k+'_max']});
  }
  for(const k of ['class_resource','other_resource'])if(a[k+'_name'])add('pool',{qtyname:a[k+'_name'],qty:a[k],qtymax:max(k)});
  post=()=>{for(let j=1;j<=9;j++){const k='lvl'+j+'_slots_';for(const e of ['total','expended'])if(numeric(a[k+e]))o['pc6'+k+e]=a[k+e]}};
  warn.push('2014 OGL mapping. Verify slot usage, magic bonuses, saves and custom attack formulas. Roll macros are omitted.');
 }
 Object.entries(jobs).forEach(([k,n],j)=>{if(Object.hasOwn(classes9,k)){o['job9'+j]=k;o['rank9'+j]=n}else warn.push('Unknown class: '+k)});
 Object.assign(o,derive9(o));
 const pb=num(o.pt2_pb)||num(a.pb)||2;o.pt2_pb=sign(pb);
 for(const k of scores9){
  const key='pt2_'+k,mod=Math.floor((o[key]-10)/2);o[key+'mod']=sign(mod);o[key+'_saving_throw_prof']=saves[k]||0;o[key+'_saving_throw']??=sign(mod+(saves[k]?pb:0));
 }
 o.pt2_init??=o.pt2_dexteritymod;
 for(const [k,title] of list11){
  const n=rank[norm(title)]||0,base=num(o['pt2_'+k.split('_')[1]+'mod'])+pb*n;
  o[k+'_prof']=n;o[k+'_misc']=(misc[k]??base)-base;o[k]=sign(misc[k]??base);
 }
 for(const [k,v] of Object.entries({pt2_passive:'wisdom_perception',ins12:'wisdom_insight',inv12:'intelligence_investigation'}))o[k]=10+num(o['pt2_'+v]);
 dcStat=Object.entries(jobs).sort((a,b)=>b[1]-a[1]).map(([k])=>/Paladin|Bard|Sorcerer|Warlock/.test(k)?'charisma':/Cleric|Ranger|Druid/.test(k)?'wisdom':/Wizard|Artificer|Knight|Trickster/.test(k)?'intelligence':'').find(Boolean);
 if(dcStat){const v=pb+num(o['pt2_'+dcStat+'mod']);o.pc6spell_save_dc??=8+v;o.pc6spell_attack_bonus??=sign(v)}
 for(const z of tools.values())add('toolkit',z);
 post();
 const clean=z=>Object.fromEntries(Object.entries(z).filter(([k,v])=>typeof v==='number'||typeof v==='string'&&v.trim()!=='').map(([k,v])=>[k,String(v)]));
 if(!o.pt2_maxhp||!o.pt2_ac)warn.push('Missing AC or maximum HP. Fill in manually.');
 return {name,format:dict?'2024':'2014',fields:clean(o),rows:rows.map(([t,z])=>[t,clean(z)]),warn};
}
export {convert,derive9,classes9,scores9,list11,sign,num,parthasSlots}
