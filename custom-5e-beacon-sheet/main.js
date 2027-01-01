import {beastView,beastFocus,beastQuick} from './bestiary.js'
const beastUser=()=>'parthas.beasts.'+JSON.stringify([who5,campaign?.id])
import {closeManagement} from './management.js'
import {worldAction} from './world.js'
import {expectTools,activeAdmin,fruitPreview,administrator,navigateAdmin} from './administrator.js';
import {slots as gearSlots,carried,where,worn,writePlan,place,silhouette} from './equipment.js';
import {shopSession,shopChange,shopQuick,shopView,shopSearch,animateShops} from './shops.js';
import {dashboardMotion} from './calendar.js';
import {loadDirectory,directoryView,directoryQuick,directoryChange,restoreDirectory,rememberDirectory} from './directory.js';
import {calendarQuick,calendarView,motionMenu,loadSky,setMotion,browse} from './calendar.js';
import {initRelay} from '@roll20-official/beacon-sdk';
import {convert,derive9,classes9,scores9 as stats,list11 as skills,sign,num,parthasSlots} from './model.js';
const $=x=>document.getElementById(x),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]),cap=x=>x.charAt(0).toUpperCase()+x.slice(1),short=x=>x.slice(0,3).toUpperCase(),clamp=(v,max=999999)=>Math.max(0,Math.min(max,num(v))),yes=v=>v===true||v==='1'||v===1||v==='Yes',signed=n=>sign(num(n));
const path={gear:'M10 2h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',edit:'M4 16L17 3l4 4-13 13-5 1zM14 6l4 4',add:'M12 4v16M4 12h16',down:'M5 9l7 7 7-7',up:'M5 15l7-7 7 7',chat:'M3 4h18v13H9l-6 4zM7 9h10M7 13h6',close:'M5 5l14 14M19 5L5 19'};
path.lock="M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3";path.unlock="M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0M12 14v3";
const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+path[k]+'"/></svg>';
const tree='<svg class="tree" viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="2"><circle cx="30" cy="30" r="26"/><path d="M12 49Q30 44 28 31L12 18m16 13-17-3m17 11L16 36m14-5V10m0 14-9-10m9 11 10-11M48 49Q30 44 32 31l16-13M32 31l17-3M32 39l12-3M22 54l8-8 8 8"/><g fill="currentColor">'+[[12,18],[21,14],[30,10],[40,14],[48,18],[11,28],[49,28],[16,36],[44,36]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2"/>').join('')+'</g></svg>';
const btn=(act,txt,cls='',title='')=>'<button type="button" class="'+cls+'" data-act="'+esc(act)+'" title="'+esc(title)+'">'+txt+'</button>',ico=(a,k,t)=>btn(a,svg(k),'ico',t),gear=k=>ico('edit:'+k,'gear','Edit '+k),panel=(name,content,tools='',cls='')=>'<article class="'+cls+'"><div class="title"><h2>'+esc(name)+'</h2><div class="flex">'+tools+'</div></div>'+content+'</article>',line=(k,v)=>'<div class="line"><span>'+esc(k)+'</span><b class="push gold">'+esc(v)+'</b></div>',copy=v=>v?'<div class="copy">'+esc(v)+'</div>':'',empty=t=>'<div class="empty">'+esc(t)+'</div>';
const tabs=['Combat','Spells','Inventory','Features & Traits','Notes','About'],pages=['Character Sheet','Dashboard','Settings'],cats={attack:'Attacks',action:'Actions',bonus:'Bonus Actions',reaction:'Reactions',free:'No Action'},key='parthas_beacon_v2';
const local=location.protocol==='file:'||window===parent&&!window.opener;
let dispatch,id,hostName='',apiAttrs={},state,pc,a,rows,npc,page=0,tab=0,mode=0,whisper=false,query='',filter=0,amount=1,open=new Set(),revision=0,sent=0,busy=false,delayed,toastTimer,rollCard='',latest=null,connected=local?'Local preview':'Waiting for Roll20';
const blank=()=>({fields:{pt2_hp:10,pt2_maxhp:10,pt2_temp:0,pt2_pb:2,pt2_level:1,pt2_ac:10,pt2_speed:30,...Object.fromEntries(stats.map(k=>['pt2_'+k,10]))},rows:[]});
const reset=()=>({pc:blank(),monster:{...blank(),fields:{...blank().fields,name:'New creature',dice:'2d8+1',caster:0}},npc:false});
const rules3={
 Attack:'Make a weapon attack or an Unarmed Strike. If a feature grants multiple attacks, you can move between them. You may equip or unequip one weapon before or after each attack.',
 Dash:'Gain extra movement for this turn equal to your current Speed, including modifiers. If your Speed changes, the extra distance changes too.',
 Disengage:'Your movement avoids Opportunity Attacks for the remainder of this turn.',
 Dodge:'Until your next turn starts, attacks from creatures you can see have Disadvantage against you and your Dexterity saves have Advantage. This ends early if you become Incapacitated or your Speed drops to zero.',
 Help:'Assist an ally with a skill or tool you are proficient in when the DM agrees you can help. Their next relevant check before your next turn has Advantage. Alternatively, distract an enemy within 5 feet. The next attack an ally makes against it before your next turn has Advantage.',
 Hide:'While out of enemy sight and heavily obscured or behind at least three-quarters cover, attempt a DC 15 Dexterity (Stealth) check. Success grants Invisible while hidden. Your total becomes the DC to find you. The benefit ends if someone finds you, you make a loud sound, attack, or cast with a Verbal component.',
 Influence:'Describe how you try to change a creature’s decision. The DM determines whether the creature agrees, refuses, or hesitates. For hesitation, roll the skill the DM calls for, such as Persuasion, Deception, Intimidation, Performance or Animal Handling. The usual DC is 15 or the creature’s Intelligence, whichever is higher.',
 Magic:'Cast a spell with a casting time of one action or use a feature or item requiring the Magic action. Longer spells can require the action on successive turns and Concentration throughout.',
 Ready:'Specify an observable trigger and an action or movement up to your Speed. Until your next turn, use your Reaction just after the trigger or ignore it. Readying a spell requires a one-action spell, casting it now and maintaining Concentration until release.',
 Search:'Use Wisdom to notice something. The DM can call for Insight to read intentions, Medicine to assess an ailment, Perception to locate a hidden thing, or Survival to follow tracks or find food.',
 Study:'Use Intelligence to recall or work out information. Depending on the subject, use Arcana, History, Investigation, Nature, or Religion.',
 Utilize:'Use an object that requires an action, or interact with another object after using your free interaction. Follow the object’s instructions for any required check.',
 'Opportunity Attack':'When a visible creature leaves your reach, use your Reaction to make one melee weapon attack or Unarmed Strike immediately before it leaves. Disengaging, teleportation, and movement that does not use the creature’s movement, action, Bonus Action or Reaction can prevent this trigger.',

 'Object Interaction':'Once on your turn, interact with one object or feature of the environment during your movement or action. Additional interactions usually require Utilize.',
 'Communicate':'During your turn, brief speech or gestures ordinarily cost no action. A lengthy explanation or an attempt to influence someone may require an action.'
};
const conditions3='Blinded Charmed Deafened Exhaustion Frightened Grappled Incapacitated Invisible Paralyzed Petrified Poisoned Prone Restrained Stunned Unconscious'.split(' ');
const mastery3={Cleave:'After a melee hit, you may attack a second creature within reach and 5 ft of the first once per turn. Omit a positive ability modifier from the extra damage.',Graze:'On a miss, you may deal the attack ability modifier in damage of the weapon’s type.',Nick:'Move the Light extra attack into the Attack action once per turn.',Push:'On a hit you can push a Large or smaller target up to 10 ft away.',Sap:'On a hit the target has Disadvantage on its next attack before your next turn.',Slow:'On damaging a target, reduce its Speed by 10 ft until your next turn. Multiple Slow hits do not stack.',Topple:'On a hit, call for a Constitution save against 8 + proficiency + attack ability modifier. Failure knocks the target Prone.',Vex:'On a damaging hit, gain Advantage on your next attack against that target before the end of your next turn.'};
const defs=['Resistances','Vulnerabilities','Immunities','Condition Immunities'],dtypes='Acid Bludgeoning Cold Fire Force Lightning Necrotic Piercing Poison Psychic Radiant Slashing Thunder'.split(' '),ft=['Class Features','Species Traits','Feats','Other'],ranks=['Automatic','Untrained','Half proficient','Proficient','Expertise'],ranges=['None','Armor class','Speed','Attack','Damage','Saves','Checks','Skills','Initiative','Spell DC','Spell attack','Proficiency',...stats.map(cap),...stats.map(k=>short(k)+' save'),...skills.map(x=>x[1])];
let lock3=new Set(),fold=false,editing=false,show3='',popup=null;
const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),csv=s=>String(s||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean),entryName=v=>v.name||v.itemname||v.atkname||v.toolname||v.qtyname||'Untitled',norm3=x=>String(x).toLowerCase().trim();
// Recover the numbered descriptions retained by the previous importer.
function rays9(v){
 if(v.choices9||!/^eye rays$/i.test(v.atkname||''))return;
 const lines=String(v.atk_desc||'').split(/\n(?=\d+[.:] )/);
 if(lines.length!==11)return;
 const options=[];
 for(const [i,line] of lines.slice(1).entries()){
 const [title,...text]=line.split(' — '),desc=text.join(' — ');
 if(parseInt(title)!==i+1||!desc)return;
 const modern=desc.match(/(\w+) save DC (\d+)/i),old=desc.match(/DC (\d+) (\w+) saving throw/i);
 const stat=short(modern?.[1]||old?.[2]||'');
 if(!stats.some(k=>short(k)===stat))return;
 const choice={id3:uid(),atkname:title,atk_desc:desc,p8mode:'no',p8dc:Number(modern?.[2]||old?.[1]),p8save:stat,p8cat:v.p8cat};
 const damage=desc.match(/\((\d+d\d+(?:\s*[+-]\s*\d+)?)\)\s+(\w+) damage/i);
 if(damage){choice.dmgbase=damage[1].replace(/\s/g,'');choice.dmgtype=damage[2]}
 else if(/\d+d\d+/i.test(desc))return;
 options.push(choice)
 }
 v.choices9=options;v.random9=/three of/i.test(lines[0])?3:1;
 for(const key of ['p8save','p8dc','dmgbase','dmgtype','dmg2base','dmg2type'])delete v[key]
}
function setup3(){
 if(npc){for(const [kind,v] of rows)if(kind==='attack')rays9(v);return}
 for(let i=rows.length-1;i>=0;i--){
 const [t,v]=rows[i];
 if(t==='attack'&&yes(v.standard)&&v.atkname==='Bonus Action'&&v.p8cat==='bonus'&&/^Use one Bonus Action on your turn only when/.test(v.atk_desc))rows.splice(i,1)
 }
 if(!a.v3){
  a.v3=1;for(const [k,n] of skills)a[k+'_passive']=+['Perception','Investigation','Insight'].includes(n);a.attuneLimit=3;a.size3='Medium';a.notes3=['Organizations','Allies','Enemies'];
  for(const {v} of by('note'))if(v.group&&!a.notes3.includes(v.group))a.notes3.push(v.group);
  if(a.pt3_text4&&!by('note').length){a.notes3.push('General');rows.push(['note',{name:'Notes',body:a.pt3_text4,group:'General'}])}
  for(const [idx,key] of ['pt3_text2','pt3_text3','pt3_text5'].entries())if(a[key]){if(!a.notes3.includes('General'))a.notes3.push('General');rows.push(['note',{name:['Inventory','Features','About'][idx],body:a[key],group:'General'}])}
  a.lang3=a.bio0field11||'';a.weapons3=a.pt3_training||'';
  const unknown=[];
  for(const d of String(a.pt3_defenses||'').split('\n').filter(Boolean)){
   const m=d.match(/^(resistance|vulnerability|immunity|condition immunity)\s*[·:]\s*(.+)$/i);
   if(!m){unknown.push(d);continue}
   const k='def'+['resistance','vulnerability','immunity','condition immunity'].indexOf(m[1].toLowerCase());a[k]=[a[k],m[2]].filter(Boolean).join(', ')
  }
  a.defnote=unknown.join('\n');
  for(const name of csv(a.pt3_conditions))rows.push(['condition',{name,on:'0',level:1}]);
  for(const [name,body] of Object.entries(rules3)){
   const cat=name==='Opportunity Attack'?'reaction':name==='Bonus Action'?'bonus':['Object Interaction','Communicate'].includes(name)?'free':'action';
   if(!rows.some(([t,v])=>t==='attack'&&v.atkname===name))rows.push(['attack',{atkname:name,atk_desc:body,p8cat:cat,p8mode:'no',standard:1,brief:body.split('.')[0]+'.'}])
  }
  if(!rows.some(([t,v])=>t==='attack'&&v.atkname==='Unarmed Strike'))rows.push(['attack',{atkname:'Unarmed Strike',kind:'Melee',p8cat:'attack',p8ability:'strength',p8prof:1,p8mode:'yes',atkrange:'5 ft.',dmgbase:'1',dmgtype:'Bludgeoning',p8stat1:'strength',atk_desc:'Strike for damage or choose the Grapple or Shove option.'}]);
 }
 for(const [t,v] of rows){
  if(t==='attack')v.p8cat||='attack';if(!v.id3)v.id3=uid();
  if(t==='inventory'&&yes(v.attuned)){v.requires='1';if(!yes(v.equipped))v.attuned='No'}
  if(t==='skill')v.key='custom'+v.id3;
 }
}
function active3(t,v){
 if(t==='inventory')return (!yes(v.requires)||yes(v.attuned))&&yes(v.equipped);
 if(t==='traits')return v.on!=='0';
 return yes(v.on)
}
function fx(target,data=pc){
 if(data===state.monster)return 0;
 return (data===pc?sum4(30,target):0)+data.rows.reduce((n,[t,v])=>n+(['effect','traits','condition','inventory'].includes(t)&&!(t==='condition'&&yes(data.fields.noConditions))&&active3(t,v)?[1,2,3].reduce((sum,j)=>sum+(v['fx'+j]===target?num(v['delta'+j]):0),0):0),0)
}
const condition3=k=>!npc&&!yes(a.noConditions)&&by('condition').some(({v})=>v.name===k&&yes(v.on)),exhaust=()=>condition3('Exhaustion')?clamp(by('condition').find(({v})=>v.name==='Exhaustion').v.level,6):0,score3=k=>calc4(0,numkey('pt2_'+k)+fx(cap(k)),k),check3=()=>fx('Checks')-2*exhaust(),save3=k=>calc4(19,mod(k)+pb()*(yes(a['pt2_'+k+'_saving_throw_prof'])||active4(14,k).length>0)+numkey(k+'SaveExtra')+fx('Saves')+fx(short(k)+' save')-2*exhaust(),k);
function skillList(){return [...skills,...by('skill').map(({v})=>[v.key,v.name])]}
function skillAbi(k){return a[k+'_abi']||k.split('_')[1]||'wisdom'}
function rank3(k){const val=a[k+'_rank'];return ranks4(k,val&&val!=='Automatic'?val:['Untrained','Proficient','Expertise'][numkey(k+'_prof')]||'Untrained')}
function skill3(k,ability=skillAbi(k)){
 const n=rank3(k),p=pb(),bonus=n==='Expertise'?p*2:n==='Proficient'?p:n==='Half proficient'?(yes(a.halfUp)?Math.ceil(p/2):Math.floor(p/2)):0;
 return calc4(20,mod(ability)+bonus+numkey(k+'_misc')+fx('Skills')+fx(skillList().find(x=>x[0]===k)?.[1])+check3(),k)
}
function rollMode3(m,type,k,active=[]){
 if(npc)return m;
 let adv=m===1||active.some(x=>x.kind==='Advantage'),dis=m===2||active.some(x=>x.kind==='Disadvantage');
 if(type==='attack'){adv||=condition3('Invisible')&&by('condition').some(x=>x.v.name==='Invisible'&&yes(x.v.context));dis||=['Blinded','Poisoned','Prone','Restrained'].some(condition3)}
 if(type==='check'||type==='initiative')dis||=condition3('Poisoned');
 if(type!=='save'&&condition3('Frightened')&&by('condition').some(x=>x.v.name==='Frightened'&&yes(x.v.context)))dis=true;
 if(type==='initiative')dis||=['Incapacitated','Stunned','Paralyzed','Petrified','Unconscious'].some(condition3);
 if(type==='save'&&k==='dexterity')dis||=condition3('Restrained');
 return adv===dis?0:adv?1:2
}
function load3(){
 const items=by('inventory'),coins=['cp','sp','ep','gp','pp'].reduce((n,k)=>n+numkey(k+'11'),0);
 const weights=items.map(({v})=>{
 let w=clamp(v.itemcount)*clamp(v.itemweight),seen=new Set([v.id3]),parent=v.container;
 while(parent&&!seen.has(parent)){seen.add(parent);const bag=items.find(x=>x.v.id3===parent)?.v;if(!bag)break;w*=num(bag.factor??100)/100;parent=bag.container}
 return w
 });
 const total=weights.reduce((n,w)=>n+w,0)+(yes(a.coinWeight)?coins/50:0),cap=score3('strength')*({Tiny:7.5,Small:15,Medium:15,Large:30,Huge:60,Gargantuan:120}[a.size3]||15);
 return {total,cap:calc4(27,cap),weights}
}
function speed3(){
 if(npc)return a.pt2_speed;
 let s=Math.max(0,calc4(22,num(String(a.pt2_speed).match(/\d+/)?.[0])+fx('Speed'),'Walk')-5*exhaust());
 if(['Grappled','Paralyzed','Petrified','Restrained','Unconscious'].some(condition3))s=0;
 const {total,cap}=load3();if(yes(a.slow)&&total>cap)s=Math.min(s,5);
 return s
}
function matches3(m,v){return m.link?m.link===v.id3:m.weaponMatch?norm3(v.atkname).includes(norm3(m.weaponMatch)):true}
function masteryText(v){
 return by('master').filter(x=>yes(x.v.on)&&matches3(x.v,v)&&!v['skip'+x.v.id3]).map(({v:m})=>m.name+' · '+m.property+' — '+(m.body||mastery3[m.property]||'')).join('\n')
}
const maxPool=v=>yes(v.scale)?Math.max(0,pb()*(num(v.multiplier)||1)+num(v.offset)):num(v.qtymax);
function syncPools(){
 for(const {v} of by('pool'))if(yes(v.scale)){
 const max=maxPool(v);v.qty=clamp(max-Math.max(0,num(v.qtymax)-num(v.qty)),max);v.qtymax=max
 }
}
function featureLinks(v){
 const prev=rows.filter(([t,z])=>z.owner===v.id3);
 for(const type of ['attack','pool']){
 const want=type==='attack'?v.linkAction&&v.linkAction!=='none':yes(v.linkPool);
 const old=prev.find(([t])=>t===type);
 if(!want){if(old)rows.splice(rows.indexOf(old),1);continue}
 const z=old?.[1]||{id3:uid(),owner:v.id3};
 if(type==='attack')Object.assign(z,{atkname:v.name,p8cat:v.linkAction,atk_desc:v.description,p8mode:z.p8mode||'no'});
 else Object.assign(z,{qtyname:v.name,qty:num(v.uses),qtymax:old&&yes(v.scale)?z.qtymax:num(v.limit),qtywhen:v.recharge,scale:v.scale,multiplier:v.multiplier,offset:v.offset});
 if(!old)rows.push([type,z]);
 }
}
function changes3(t,v){
 if(t==='master'&&!v.link&&!v.weaponMatch)v.weaponMatch='';
 if(t==='inventory'&&v.id3&&!yes(v.bag)&&by('inventory').some(z=>z.v.container===v.id3))throw Error('Move the contents out before disabling the container.');
 if(t==='skill'&&skillList().some(([k,name])=>k!==v.key&&norm3(name)===norm3(v.name)))throw Error('That skill already exists.');
 if(t==='condition'&&v.name==='Exhaustion')v.level=clamp(v.level,6);

 v.id3||=uid();
 if(t==='inventory'){
  if(!yes(v.equipped))v.attuned='0';
  if(yes(v.attuned)&&!yes(by('inventory').find(x=>x.v.id3===v.id3)?.v.attuned)&&by('inventory').filter(x=>x.v.id3!==v.id3&&yes(x.v.attuned)).length>=limit4())throw Error('Attunement limit reached. Change the limit in Settings.');
  if(yes(v.attuned))v.requires='1';
  const ids=new Set([v.id3]);let id=v.container;
  while(id){if(ids.has(id))throw Error('A container cannot carry itself.');ids.add(id);id=by('inventory').find(x=>x.v.id3===id)?.v.container}
  if(num(v.factor)<0||num(v.itemcount)<0||num(v.itemweight)<0)throw Error('Weight, quantity and factor must be nonnegative.')
 }
 if(t==='condition'){
  if(by('condition').some(x=>x.v.id3!==v.id3&&norm3(x.v.name)===norm3(v.name)))throw Error('Already added. Edit the existing condition.');
  if([...csv(a.def3),...grant4('def3')].some(s=>norm3(s)===norm3(v.name))&&!yes(v.override))throw Error('Immune to this condition. Check Override immunity to continue.');
  v.level=Math.max(1,Math.trunc(clamp(v.level,6)))
 }
 if(t==='traits')featureLinks(v);
 if(t==='skill'){v.key='custom'+v.id3;a[v.key+'_passive']=v.passive}
}
function remove3(i){
 const z=rows[i][1];if(z.src4)return notify('Edit the source item to remove this entry.');rows.splice(i,1);
 if(!npc){for(let j=rows.length-1;j>=0;j--){const v=rows[j][1];if(v.owner===z.id3)rows.splice(j,1);else{if(v.container===z.id3)v.container='';if(v.link===z.id3){v.link='';v.on='0'}}}}
 open.clear();latest=null;rollCard='';changed()
}
const modifierFields=()=>[1,2,3].flatMap(j=>[['fx'+j,'Affects '+j,[...ranges,...by('skill').map(x=>x.v.name)]],['delta'+j,'Modifier',N]]);
const scaling=[['scale','Scale maximum with proficiency','?'],['multiplier','PB multiplier (default 1)','#'],['offset','Plus','#']];
function form3(t,fs,v){
 if(npc)return fs;
 const options={
 'Skill settings':skillList().map(([k,name])=>[k+'_passive',name+' passive',check]),

 attack:[['kind','Type',['Melee','Ranged','Spell attack','Spell save','Other']],['brief','Action details']],
 traits:[['health4','Extra HP per level',N],['for4','Levels counted',['All',...jobs4]],['linkAction','Linked combat entry',['none',...Object.keys(cats)]],['linkPool','Linked resource',check],...scaling,['on','Enable passive modifiers',check],...modifierFields()],
 inventory:[['group','Section',['Equipment','Other Possessions']],['requires','Requires attunement',check],['bag','Container',check],['factor','Contents weight %',N],['container','Inside',['',...by('inventory').filter(x=>yes(x.v.bag)&&x.v.id3!==v.id3).map(x=>x.v.id3)]],['group4','Nonstacking group (optional)'],['weapon4','Create equipped weapon attack',check]],
 pool:[...scaling,['partial','Rest recovery (blank for full)']],
 effect:[['name','Effect'],['on','Enabled',check],['body','Details',long]],
 master:[['name','Weapon'],['property','Mastery',[...Object.keys(mastery3),'Custom']],['weaponMatch','Or match weapon name'],['link','Applies to',['',...by('attack').filter(x=>(x.v.p8cat||'attack')==='attack').map(x=>x.v.id3)]],['source','Source'],['on','Active',check],['body','Custom description',long]],
 condition:[['name','Condition'],['on','Apply modifiers',check],['context','Source visible / target cannot see me',check],['override','Override immunity',check],['level','Exhaustion level',N],...modifierFields(),['body','Notes',long]],
 note:[['name','Title'],['group','Category',a.notes3],['body','Notes',long]],
 skill:[['name','Custom skill'],['passive','Show passive score',check]],
 Preferences:[['damage51','Chat damage',['Roll on click','Reveal in attack card','Show immediately']],['hpMode','HP gain on level up',['Fixed','Rolled','Manual']],['halfUp','Round half proficiency up',check],['coinWeight','Count coins (50 per lb)',check],['slow','Cap speed at 5 ft when moving an overload',check],['size3','Size',['Tiny','Small','Medium','Large','Huge','Gargantuan']],['attuneLimit','Attunement limit',N],['noConditions','Disable condition automation',check],['masterLimit','Masteries known',N]],
 Defense:[['pt2_ac','Armor class',N],['pt2_speed','Speed (ft)'],...defs.map((s,j)=>['def'+j,s+' (comma separated)']),['defnote','Other defenses',long]],
 Proficiencies:[['weapons3','Weapons',long],['armor3','Armor',long],['lang3','Languages',long]]
 };
 let arr=[...(fs||[]),...(options[t]||[])];
 if(['Defense','Proficiencies'].includes(t))arr=options[t];
 if(t==='traits')arr=arr.map(f=>f[0]==='source'?['source','Category',['Class Feature','Species Trait','Feat','Other']]:f);
 
 return arr
}
const toggle3=(act,on,title)=>btn(act,'<i></i>','switch3 '+(on?'on':''),title);
function tags3(values){if(!values.filter(Boolean).length)return '';return '<div class="tags3">'+values.filter(Boolean).map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>'}
const choices31={
 weapons3:['Simple','Martial','Club','Dagger','Greatsword','Handaxe','Longbow','Longsword','Rapier','Shortbow','Shortsword','Trident','Warhammer'],
 armor3:['Light','Medium','Heavy','Shields'],
 lang3:['Common','Common Sign Language','Draconic','Dwarvish','Elvish','Giant','Gnomish','Goblin','Halfling','Orc','Abyssal','Celestial','Deep Speech','Druidic','Infernal','Primordial','Sylvan','Thieves’ Cant','Undercommon']
};
const titles31={weapons3:'Weapons',armor3:'Armor',lang3:'Languages',def0:defs[0],def1:defs[1],def2:defs[2],def3:defs[3]};
function field31(k){
 const label=titles31[k],choices=choices31[k]||(k==='def3'?conditions3:dtypes);
 return '<div class="field31"><div class="flex"><label for="direct-'+k+'">'+label+'</label>'+ico('sharefield:'+k,'chat','Share '+label.toLowerCase())+'</div><div class="input31"><textarea id="direct-'+k+'" rows="1" data-direct="'+k+'" placeholder="Add…">'+esc(a[k])+'</textarea><select aria-label="Add to '+label+'" data-choose="'+k+'"><option value="">＋ Choose</option>'+choices.map(x=>'<option>'+esc(x)+'</option>').join('')+'</select><span aria-hidden="true">⌄</span></div>'+tags3(grant4(k))+'</div>'
}
function size31(el){el.style.height='auto';el.style.height=Math.min(220,el.scrollHeight+2)+'px'}
function resize31(){document.querySelectorAll('[data-direct]').forEach(size31)}
window.addEventListener('resize',resize31);
document.addEventListener('input',e=>{
 const el=e.target,k=el.dataset.direct;if(!k)return;
 a[k]=el.value;if(k==='lang3')a.bio0field11=el.value;size31(el);changed(false)
});
document.addEventListener('change',e=>{
 const k=e.target.dataset.choose;if(!k||!e.target.value)return;
 const input=$('direct-'+k),v=e.target.value;e.target.value='';
 if(!csv(input.value).some(z=>norm3(z)===norm3(v))){
 input.value=[input.value.trim().replace(/[,;]+$/,''),v].filter(Boolean).join(', ');
 input.dispatchEvent(new Event('input',{bubbles:true}))
 }
 input.focus()
});
function tools3(){
 const tool=by('toolkit');
 return panel('Tools',tool.map(({v,i})=>'<div class="line"><div class="name3">'+btn('tool:'+i,esc(v.toolname),'flat')+'<small>'+esc(v.ability==='ask'?'Choose ability':v.ability)+' · '+esc(v.training)+'</small></div><div class="right">'+ico('toolshare:'+i,'chat','Share tool')+pen(i)+'</div></div>').join('')||'<small>No tools</small>',addrow('toolkit'))+
 panel('Proficiencies & Languages',Object.keys(choices31).map(field31).join(''),ico('sharefield:all','chat','Share all proficiencies and languages'))
}
function grid31(shown,v){
 const paired=shown.filter(([k])=>/^fx[123]$/.test(k));
 const basic=shown.filter(([k])=>! /^(fx|delta)[123]$/.test(k)).map(f=>input(f,v)).join('');
 return basic+(paired.length?'<div class="full pairs31"><h2>Modifiers</h2>'+paired.map(([k],i)=>'<div>'+input(shown.find(f=>f[0]===k),v)+input(['delta'+(i+1),'Modifier '+(i+1),N],v)+'</div>').join('')+'</div>':'')
}
function defenses3(){
 const picks='<select id="cond3"><option value="">Add condition…</option>'+[...conditions3,'Custom'].map(x=>'<option>'+x+'</option>').join('')+'</select>';
 return panel('Defenses',defs.map((s,j)=>field31('def'+j)).join('')+copy(a.defnote),gear('Defense'))+panel('Conditions',(by('condition').map(({i,v})=>'<div class="line">'+btn('row:'+i,esc(v.name)+(v.name==='Exhaustion'?' '+v.level:''),'flat')+ico('clear3:'+i,'close','Remove')+'</div>').join('')||'<p class="muted">No conditions</p>')+picks+(['Incapacitated','Paralyzed','Petrified','Stunned','Unconscious'].some(condition3)?copy('Incapacitated · no actions or reactions'):'')+(exhaust()===6?copy('Exhaustion 6 · Death'):'')+(yes(a.noConditions)?copy('Automatic modifiers off'):''),ico('new:condition','gear','Custom condition'))
}
function skillPanel3(){
 const items=skillList().map(([k,title],i)=>{
 const rank=rank3(k),abi=skillAbi(k);
 const dot=btn('rank3:'+i,{'Untrained':'○','Half proficient':'◐','Proficient':'●','Expertise':'◆'}[rank],'flat rank3',title+' · '+rank);
 const bonus=editing?'<input type="number" title="Extra bonus" data-mod3="'+i+'" value="'+numkey(k+'_misc')+'">':btn('skill:'+i,sign(skill3(k)),'tile');
 const ability=editing?'<select data-abi3="'+i+'">'+stats.map(x=>'<option value="'+x+'" '+(abi===x?'selected':'')+'>'+short(x)+'</option>').join('')+'</select>':btn('temp3:'+i,short(abi),'flat','Choose a different ability for one check');
 const editCustom=editing&&i>=skills.length;
 return '<div class="skill3">'+btn(editCustom?'row:'+by('skill')[i-skills.length].i:'skill:'+i,esc(title),'flat')+ability+bonus+dot+'</div>'
 }).join('');
 return panel('Skills',items+btn('new:skill','＋ Custom Skill','flat'),ico('fold3','down','Collapse skills')+gear('Skill settings')+(editing?btn('skills3','Done'):ico('skills3','edit','Edit skills')))
}
function groups(){
 if(tab===0)return ['Attacks','Weapon Mastery','Effects','Actions','Bonus Actions','Reactions','Free Actions'];
 if(tab===2)return ['Equipment','Attunement','Other Possessions'];
 if(tab===3)return ft;
 return a.notes3
}
function order3(){const g=groups();return [...new Set([...(a['order'+tab]||[]).filter(x=>g.includes(x)),...g])]}
function groupOf(t,v){
 if(t==='attack')return v.p8cat==='free'?'Free Actions':cats[v.p8cat]||'Attacks';
 if(t==='traits')return ({'Class Feature':ft[0],'Species Trait':ft[1],Feat:ft[2]})[v.source]||ft[3];
 if(t==='inventory')return v.group||'Equipment';
 return t==='note'?v.group:t==='master'?'Weapon Mastery':'Effects'
}
function rows3(g){
 const types=tab===0?['attack','master','effect']:tab===2?['inventory']:tab===3?['traits']:['note'];
 return rows.map(([t,v],i)=>({t,v,i})).filter(x=>types.includes(x.t)&&(tab===2&&g==='Attunement'?yes(x.v.requires)||yes(x.v.attuned):groupOf(x.t,x.v)===g))
}
function control3(g,i){
 const j=groups().indexOf(g);
 return lock3.has(tab+'-'+j)?'<div class="flex">'+ico('move3:'+i+':'+j,'up','Move up')+ico('lower3:'+i+':'+j,'down','Move down')+ico('delete3:'+i,'close','Delete')+'</div>':'<div class="flex">'+pen(i)+expand(i)+'</div>'
}
function isRelaxPool(v){
 return !!v.relax15 || /^relaxation\s+(?:die|dice)(?:\s*\(?d6\)?)?$/i.test(String(v.qtyname||'').trim())
}
function relaxEffect(){
 return managedEffects().find(e=>e.source==='recreation' && e.counter)
}
// One real resource row mirrors the Mod ledger. Never derive charges from the row.
function syncRelaxPool(){
 if(npc||!dispatch||!campaign||campaign.id!==id)return;
 const effect=relaxEffect(),pools=by('pool').filter(({v})=>isRelaxPool(v));
 let dirty=false;
 const existing=pools.find(x=>!x.v.autoRelax15);
 let row=existing?.v||pools[0]?.v;
 for(const {v} of pools){
  if(v.autoRelax15 && (!effect||v!==row)){
   rows.splice(rows.findIndex(([,z])=>z===v),1);dirty=true
  }else if(v.relax15 && (!effect||v!==row)){
   v.qty=0;v.qtymax=0;delete v.relax15;dirty=true
  }
 }
 if(effect){
  if(!row){
   row={id3:'parthas-relaxation-dice',qtyname:'Relaxation Dice',autoRelax15:true};
   rows.push(['pool',row]);dirty=true
  }
  const values={relax15:true,qty:effect.counter.left,qtymax:effect.counter.max,qtywhen:'manual',scale:'0'};
  for(const [key,value] of Object.entries(values))if(row[key]!==value){
   row[key]=value;dirty=true
  }
 }
 // Linked effect pools are rebuilt on each sync. Persist only an actual balance change.
 const stamp=effect?[effect.instance,effect.counter.left,effect.counter.max,row.id3].join('/'):'';
 if((a.relaxStamp15||'')!==stamp || (dirty&&!row?.src4)){
  a.relaxStamp15=stamp;
  const owner=a;
  queueMicrotask(()=>{if(owner===a&&dispatch)changed(false)})
 }
}
function pool3({i,v}){
 if(!npc && v.relax15)return '<div class="counter"><b>Relaxation Dice</b><span title="Spend from eligible chat cards">'+num(v.qty)+' / '+num(v.qtymax)+'</span></div>';
 return '<div class="counter"><b>'+esc(v.qtyname)+'</b>'+btn('dec:'+i,'−')+'<span>'+num(v.qty)+' / '+maxPool(v)+'</span>'+btn('inc:'+i,'+')+(v.owner?ico('row:'+rows.findIndex(([,z])=>z.id3===v.owner),'edit','Edit linked feature'):pen(i))+'</div>'
}
function row3(g,{i,t,v}){
 const attackRow=t==='attack'&&g==='Attacks',x=t==='attack'?attack(v):{},ctrl=control3(g,i);
 const category=t==='attack'?v.kind||(!x.tohit&&x.save?'Spell save':v.atkrange&&parseInt(v.atkrange)>5?'Ranged':'Melee'):'';
 const heading='<div class="name3">'+btn(t==='attack'?'attack:'+i:'open:'+i,esc(entryName(v)),'flat')+ico('share3:'+i,'chat','Share in chat')+(attackRow?'<small>'+esc(category)+'</small>':'')+'</div>';
 let middle='',style='wide3',description=v.body||v.description||v.atk_desc||'',extra='';
 if(attackRow){
 style='atk3';
 middle='<span>'+esc(v.atkrange)+'</span>'+btn('attack:'+i,esc([x.tohit?sign(x.bonus)+' Attack':'',x.save].filter(Boolean).join(' / ')||'—'),'flat gold')+(x.parts.length?btn('dmg:'+i,esc(x.parts.map(p=>p.f+' '+p.type).join(' + ')),'flat mint'):'<span>—</span>');
 extra=by('master').filter(u=>matches3(u.v,v)).map(u=>'<div class="line">'+esc(u.v.property)+' · '+esc(u.v.name)+toggle3('skip3:'+i+':'+u.i,!v['skip'+u.v.id3],'Use mastery for this attack when active')+'</div>').join('');
 description=[v.p8effect,description].filter(Boolean).join('\n')
 }else if(t==='attack')middle='<div class="brief3">'+esc(v.brief||description||'—')+'</div>';
 else if(t==='master'||t==='effect'){
 style='fx3';middle='<span>'+esc(t==='master'?v.property:(v.mods4||[]).length+' mods')+'</span><span>'+esc(t==='master'?v.source:(v.mods4||[]).map(m=>m.t===31?m.dice51+' '+(m.type51||''):m.target||types4[m.t]).join(', '))+'</span>'+toggle3('toggle3:'+i,yes(v.on),'Toggle '+entryName(v));description||=mastery3[v.property];if(t==='effect')extra=tracker4(v)
 }else if(t==='inventory'){
 style='inv3';middle=(g==='Attunement'?btn('attune3:'+i,yes(v.attuned)?'Attuned':'Attune',yes(v.attuned)?'trained':''):btn('equip:'+i,yes(v.equipped)?'Equipped':'Equip',yes(v.equipped)?'trained':''))+'<span>'+Number((num(v.itemweight)*num(v.itemcount)).toFixed(2))+' lb</span><span>'+num(v.itemcount)+'</span>';
 description=[v.itemtype,v.location,v.cost,rows.find(([,z])=>z.id3===v.container)?.[1].itemname,v.properties,v.itemcontent,v.mods4?.length?v.mods4.length+' item modifiers':''].filter(Boolean).join('\n')
 }else if(t==='traits'){
 const linked=by('pool').find(z=>z.v.owner===v.id3);
 middle=linked?pool3(linked):v.limit?btn('use:'+i,num(v.uses)+' / '+num(v.limit)):'<small>'+esc(v.source_type)+'</small>';
 extra=v.fx1&&v.fx1!=='None'?toggle3('toggle3:'+i,yes(v.on),'Enable feature'):''
 }else middle='<div class="brief3">'+esc(description)+'</div>';
 return '<div class="entry3" data-index="'+i+'" data-group="'+groups().indexOf(g)+'" draggable="'+lock3.has(tab+'-'+groups().indexOf(g))+'" data-search="'+esc([entryName(v),description,v.source,v.property,v.itemtype,v.atkrange].join(' '))+'"><div class="record3 '+style+'">'+heading+middle+ctrl+'</div>'+(open.has(i)?'<div class="detail">'+copy(description)+extra+(t==='inventory'?tracker4(v):'')+'</div>':'')+'</div>'
}
function group3(g){
 const j=groups().indexOf(g),items=rows3(g),unlocked=lock3.has(tab+'-'+j);
 const subtotal=tab===2&&g!=='Attunement'?Number(items.reduce((n,{v})=>n+num(v.itemweight)*num(v.itemcount),0).toFixed(2)):0;
 const title=tab===2&&g!=='Attunement'?g+' · '+subtotal+' lb':tab===2&&g==='Attunement'?g+' '+by('inventory').filter(x=>yes(x.v.attuned)).length+'/'+limit4():g==='Weapon Mastery'?g+' '+items.length+'/'+numkey('masterLimit'):g;
 const sub=tab===0&&g==='Attacks'?['Range','Hit / DC','Damage']:tab===0&&j===1?['Property','Source','']:tab===0&&j===2?['Mod','Affects','']:tab===2?['','Weight','Qty']:['Details'];
 const style=tab===0?j===0?'atk3':j<3?'fx3':'wide3':tab===2?'inv3':'wide3';
 return '<div class="group3"><div class="bar3 record3 '+style+'"><div class="flex">'+btn('lock3:'+j,svg(unlocked?'unlock':'lock'),'ico',unlocked?'Finish reordering':'Unlock delete and reorder')+'<b class="cap">'+esc(title)+'</b></div>'+sub.map(x=>'<small>'+x+'</small>').join('')+'<div class="right">'+ico('add3:'+j,'add','Add to '+g)+'</div></div>'+((g==='Effects'?managedPanel():'')+standard5(items.filter(x=>tab===0&&g==='Actions'&&(x.v.standard||x.v.atkname==='Actions in Combat')))+items.filter(x=>tab!==0||g!=='Actions'||(!x.v.standard&&x.v.atkname!=='Actions in Combat')).map(x=>row3(g,x)).join('')||'<div class="empty3">No '+esc(g.toLowerCase())+'</div>')+'</div>'
}
function center3(){
 const g=order3(),list=g.filter(t=>show3?t===show3:!(a['hidden3'+tab]||[]).includes(t));
 let inventory='';
 if(tab===2){
 const {total,cap}=load3();
 inventory=(eqActive()?btn('eqOpen','<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M10 2 17 4.5V10Q17 15 10 18Q3 15 3 10V4.5Z"/></svg><span>Manage Equipment</span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="m5 3 5 5-5 5"/></svg>','eqShortcut'):'')+'<div class="coins3">'+['Copper','Silver','Electrum','Gold','Platinum'].map((x,i)=>'<label>'+x+'<input type="number" min="0" data-live="'+['cp','sp','ep','gp','pp'][i]+'11" value="'+numkey(['cp','sp','ep','gp','pp'][i]+'11')+'"></label>').join('')+'</div><p class="'+(total>cap?'red':'mint')+'">Total weight　'+Number(total.toFixed(2))+' / '+cap+' lb · '+(total>cap*2?'Beyond push / drag limit':total>cap?'Over capacity':'Unencumbered')+'</p>'
 }
 return '<article class="center3">'+inventory+'<div class="flex"><input type="search" id="find" placeholder="Search…" value="'+esc(query)+'"><select id="show3"><option value="">Show all</option>'+g.map(x=>'<option '+(x===show3?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'+ico('order3','gear','Arrange sections')+'</div>'+list.map(group3).join('')+(tab===4?btn('category3','＋ Add New Category','flat'):'')+'</article>'
}
function rankPop(i,ability,button){
 popup?.remove();popup=document.createElement('div');popup.className='pop3';
 const [k,title]=skillList()[i],items=ability?stats:ranks;
 popup.innerHTML='<small>'+esc(title)+'</small>'+items.map((x,j)=>btn((ability?'pick3':'set3')+':'+i+':'+j,cap(x),x===(ability?skillAbi(k):a[k+'_rank']||'Automatic')?'active':'flat')).join('');
 document.body.append(popup);const rect=button.getBoundingClientRect();popup.style.left=Math.max(2,Math.min(innerWidth-175,rect.right+2))+'px';popup.style.top=Math.max(0,Math.min(innerHeight-popup.offsetHeight-8,rect.top))+'px'
}
document.addEventListener('pointerdown',e=>{if(popup&&!popup.contains(e.target))popup.remove()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')popup?.remove()});
function orderModal(){
 const arr=order3(),hidden=new Set(a['hidden3'+tab]||[]);
 modal('Section order','<div id="sort3"></div>'+copy('Uncheck to hide a section. Empty sections are visible by default.'),()=>{a['order'+tab]=arr;a['hidden3'+tab]=[...hidden];show3='';changed()});
 function paint(){
 $('sort3').innerHTML=arr.map((g,i)=>'<div class="line"><input type="checkbox" data-section="'+i+'" '+(hidden.has(g)?'':'checked')+'>'+esc(g)+'<div class="right"><button type="button" data-shift="-1" data-pos="'+i+'">↑</button><button type="button" data-shift="1" data-pos="'+i+'">↓</button></div></div>').join('')
 }
 paint();$('sort3').onchange=e=>{const g=arr[+e.target.dataset.section];if(e.target.checked)hidden.delete(g);else hidden.add(g)};$('sort3').onclick=e=>{const i=+e.target.dataset.pos,j=i+Number(e.target.dataset.shift);if(j>=0&&j<arr.length){[arr[i],arr[j]]=[arr[j],arr[i]];paint()}}
}
function add3(i){
 const g=groups()[i];let type='',category='';
 if(tab===0){type=i===1?'master':i===2?'effect':'attack';category=['attack','','','action','bonus','reaction','free'][i]}
 if(tab===2){type='inventory';category=g}
 if(tab===3){type='traits';category=['Class Feature','Species Trait','Feat','Other'][i]}
 if(tab===4){type='note';category=g}
 edit(type,-1,category)
}
function ability3(i,idx){const [k,title]=skillList()[i],ability=stats[idx];return doCheck(title+' · '+short(ability),skill3(k,ability),null,'check',ability)}
function options3(t,k,o){if(k==='target')return skillList().find(x=>x[0]===o)?.[1]||by('pool').find(x=>x.v.id3===o)?.v.qtyname;if(k==='container'||k==='link')return o?entryName(rows.find(([,v])=>v.id3===o)?.[1]||{}):k==='link'?'All attacks':'Carried directly';return null}
function decorate3(t){
 if(t==='Defense'){
  for(const j of [0,1,2,3]){
   const box=dlg.querySelector('[name=def'+j+']');
   const sel=document.createElement('select');sel.innerHTML='<option value="">Add type or enter your own…</option>'+(j===3?conditions3:dtypes).map(x=>'<option>'+x+'</option>').join('');box.after(sel);
   sel.onchange=()=>{box.value=Array.from(new Set([...csv(box.value),sel.value])).filter(Boolean).join(', ');sel.value=''}
  }
 }
}
async function act3(cmd,i,c,v,b){
 switch(cmd){
 case 'order3':return orderModal();
 case 'rank3':case 'temp3':return rankPop(i,cmd==='temp3',b);
 case 'set3':popup.remove();a[skillList()[i][0]+'_rank']=ranks[+c];return changed();
 case 'pick3':popup.remove();return ability3(i,+c);
 case 'skills3':editing=!editing;break;
 case 'fold3':fold=!fold;break;
 case 'toggle3':v.on=yes(v.on)?'0':'1';return changed();
 case 'skip3':{const key='skip'+rows[+c][1].id3;v[key]=!v[key];return changed()}
 case 'clear3':return remove3(i);
 case 'attune3':if(eqActive()&&yes(v.equipped))return await eqActions('eqTune',i,v);if(!yes(v.attuned)&&!yes(v.equipped))return notify('Equip this item before attuning to it.');if(!yes(v.attuned)&&by('inventory').filter(x=>yes(x.v.attuned)).length>=limit4())return notify('Attunement limit reached');v.attuned=yes(v.attuned)?'No':'Yes';return changed();
 case 'category3':return modal('Add category','<input name="category" required maxlength="60">',f=>{const text=f.get('category').trim();if(!text||a.notes3.some(k=>norm3(k)===norm3(text)))throw Error('Enter a unique name');a.notes3.push(text);show3='';changed()});
 case 'add3':return add3(i);
 case 'lock3':{const key=tab+'-'+i;if(lock3.has(key))lock3.delete(key);else lock3.add(key);break}
 case 'delete3':if(await ask5('Remove entry',copy('Remove this entry and any linked records?'),'Remove'))remove3(i);return;
 case 'move3':case 'lower3':{
 const arr=rows3(groups()[+c]).map(x=>x.i),j=arr[arr.indexOf(i)+(cmd==='move3'?-1:1)];
 if(j!=null){[rows[i],rows[j]]=[rows[j],rows[i]];open.clear();changed()}return}
 case 'share3':return post(entryName(v),plain([v.property,v.body||v.atk_desc||v.description||v.itemcontent||mastery3[v.property],v.source].filter(Boolean).join('\n')))
 }
 render()
}
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='show3'){show3=el.value;render()}
 if(el.id==='cond3'&&el.value){const s=el.value;el.value='';edit('condition',-1,s==='Custom'?'':s)}
 for(const k of ['abi3','mod3'])if(el.dataset[k]!=null){const id=skillList()[+el.dataset[k]][0];a[id+(k==='abi3'?'_abi':'_misc')]=k==='abi3'?el.value:num(el.value);changed()}
});

let dragged3;
document.addEventListener('dragstart',e=>{
 const line=e.target.closest('.entry3[draggable=true]');if(!line)return;
 dragged3=line.dataset;e.dataTransfer.setData('text/plain','Parthas row');e.dataTransfer.effectAllowed='move'
});
document.addEventListener('dragover',e=>{if(dragged3&&e.target.closest('.entry3')?.dataset.group===dragged3.group)e.preventDefault()});
document.addEventListener('drop',e=>{
 const target=e.target.closest('.entry3[draggable=true]');if(!dragged3||target?.dataset.group!==dragged3.group)return;
 e.preventDefault();const indices=rows3(groups()[+dragged3.group]).map(x=>x.i);
 const seq=indices.map(j=>rows[j]),from=indices.indexOf(+dragged3.index),to=indices.indexOf(+target.dataset.index);
 if(from<0||to<0)return;seq.splice(to,0,seq.splice(from,1)[0]);indices.forEach((j,i)=>rows[j]=seq[i]);dragged3=null;open.clear();changed()
});
document.addEventListener('dragend',()=>dragged3=null);

state=reset();
function bind(){npc=state.npc;pc=npc?state.monster:state.pc;a=pc.fields;rows=pc.rows;setup3()}
bind();
const numkey=k=>num(a[k]),pb=()=>numkey('pt2_pb')+fx('Proficiency'),mod=k=>stats.includes(k)?Math.floor((score3(k)-10)/2)+sum4(1,k):0;
const skill=k=>mod(k.split('_')[1])+pb()*numkey(k+'_prof')+numkey(k+'_misc'),dc=()=>(a.casting?8+pb()+mod(a.casting):numkey('pc6spell_save_dc'))+fx('Spell DC')+sum4(23,'Spell DC'),name=()=>a.name||hostName||'New adventurer';
function notify(t){clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=t;toastTimer=setTimeout(()=>$('toast').hidden=true,4500)}
function status(t){connected=t;if($('status'))$('status').textContent=t}
function changed(redraw=true){
 bind();sync4();revision++;clearTimeout(delayed);
 if(dispatch){status('Saving…');delayed=setTimeout(save,380)}else status(local?'Preview · unsaved':'Offline · unsaved');
 if(redraw)render();
}
let baseline9,pending9,outgoing9;
const equal9=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
function merge9(b,l,r,path,conflicts,answers){
 if(equal9(l,r)||equal9(r,b))return l;
 if(equal9(l,b))return r;
 if(path.endsWith('.rows')&&[b,l,r].every(x=>Array.isArray(x)&&x.every(y=>y[1].id3)&&new Set(x.map(y=>y[1].id3)).size===x.length)){
 const maps=[b,l,r].map(x=>new Map(x.map(y=>[y[1].id3,y])));
 return [...new Set([...maps[1].keys(),...maps[2].keys()])].map(id=>{
 const parts=maps.map(x=>x.get(id));
 if(parts.every(x=>x&&x[0]===parts[0][0]))return [parts[0][0],merge9(...parts.map(x=>x[1]),path+'.'+id,conflicts,answers)];
 return merge9(...parts,path+'.'+id,conflicts,answers)
 }).filter(Boolean)
 }
 if([b,l,r].every(x=>x&&typeof x==='object'&&!Array.isArray(x))){
 return Object.fromEntries([...new Set([...Object.keys(l),...Object.keys(r)])].map(k=>[k,merge9(b[k],l[k],r[k],path+'.'+k,conflicts,answers)]))
 }
 const key='resolve'+conflicts.length;
 conflicts.push('<label>'+esc(path.slice(1))+'<select required name="'+key+'"><option value="">Choose a version</option><option value="mine">Mine · '+esc(JSON.stringify(l)??'Removed')+'</option><option value="remote">Incoming · '+esc(JSON.stringify(r)??'Removed')+'</option></select></label>');
 return answers?.get(key)==='remote'?r:l
}
function receive9(){
 if(!pending9||busy||sent!==revision||dlg.open)return;
 state=pending9;pending9=null;bind();render();baseline9=structuredClone(state)
}
document.addEventListener('close',()=>setTimeout(receive9),true);
async function save(){
 if(!dispatch||!id)return notify('Use a Roll20 sandbox or export a backup.');
 if(busy)return;
 busy=true;const seq=revision;status('Saving…');
 try{
 if(pending9){
 if(dlg.open){delayed=setTimeout(save,500);return}
 const incoming=pending9,issues=[];
 let next=merge9(baseline9,state,incoming,'',issues);
 if(issues.length){
 const answers=await ask5('Shared edits',issues.join(''),'Save choices');
 if(!answers){status('Unsaved · Save to review');return}
 if(incoming!==pending9||seq!==revision){delayed=setTimeout(save,300);return}
 next=merge9(baseline9,state,incoming,'',[],answers)
 }
 baseline9=incoming;pending9=null;state=structuredClone(next);bind();render()
 }
 if(!npc)a.dashboardInt=mod("intelligence");
 const snapshot=outgoing9=structuredClone(state);
 await dispatch.updateCharacter({character:{id,attributes:{...apiAttrs,...(state.npc?legacy8(state.monster.fields):{}),[key]:JSON.stringify(snapshot)}}});
 if(pending9){
 // Incoming edits during dispatch still refer to the previous baseline.
 revision++;status('Reconciling edits…')
 }else{sent=seq;baseline9=snapshot;status('Saved · Beacon')}
 }catch(e){status('Save failed · Retry');notify(String(e))}
 finally{outgoing9=null;busy=false;if(seq!==revision)save();else receive9()}
}
function restore(c){
 if(c.name)hostName=c.name;
 apiAttrs={...apiAttrs,...c.attributes};delete apiAttrs.parthas_dashboard_v1;delete apiAttrs['user.parthas_dashboard_v1'];
 const text=apiAttrs[key];
 if(text)state=decode(text);
 else if(yes(apiAttrs.npc)||apiAttrs.appState==='npc'){state.npc=true;state.monster.fields.name=apiAttrs.npc_name||hostName||'New creature'}
 else if(apiAttrs.parthas_probe_v1){
  const q=JSON.parse(apiAttrs.parthas_probe_v1),b=state.pc.fields;
  for(const k of ['hp','max','temp','mastery',...stats.map(short)])if(Number.isFinite(q[k]))b[({hp:'pt2_hp',max:'pt2_maxhp',temp:'pt2_temp',mastery:'mastery'})[k]||'pt2_'+stats.find(x=>short(x)===k)]=q[k];
 }
 bind();
}
function decode(t){
 const s=typeof t==='string'?JSON.parse(t):t;
 if(!s||typeof s.npc!=='boolean')throw Error('Invalid backup');
 for(const p of [s.pc,s.monster])if(!p?.fields||typeof p.fields!=='object'||!Array.isArray(p.rows)||!p.rows.every(x=>Array.isArray(x)&&/^(attack|pcspell-(cantrip|[1-9])|inventory|pool|traits|toolkit|note|effect|condition|skill|master)$/.test(x[0])&&x[1]&&typeof x[1]==='object'))throw Error('Invalid Parthas backup');
 return s;
}
function inline(k,label,cls=''){return '<label class="'+cls+'"><input type="number" min="0" data-live="'+k+'" value="'+numkey(k)+'">'+label+'</label>'}
function segment(values,current,cmd){return '<div class="segment">'+values.map((n,i)=>btn(cmd+':'+i,n,i===current?'active':'')).join('')+'</div>'}
function profile(){
 const img=/^https:\/\/(files|s3\.amazonaws)\.(d20\.io|com)\//.test(a.avatar||'')?'<img alt="" referrerpolicy="no-referrer" onerror="this.remove()" src="'+esc(a.avatar)+'">':'';
 return '<article><div class="profile"><div class="portrait">'+tree+img+'<div class="badge"><b>'+numkey('pt2_level')+'</b></div></div><div><div class="flex"><h1>'+esc(name())+'</h1><div class="right">'+gear('Identity')+ico('edit:Classes','edit','Edit classes')+'</div></div><small>'+esc(a.pronouns7)+'</small><p>'+esc([a.pt2_class||'Choose a class',a.subclasses9?classes7().map(x=>a.subclasses9[x]&&(classes7().length>1?x+' · ':'')+a.subclasses9[x]).filter(Boolean).join(' / '):a.sub7].filter(Boolean).join(' · '))+'</p><p>'+esc([a.pt2_species,a.pt2_background].filter(Boolean).join(' · '))+'</p><small>XP '+esc(a.xp7||0)+'　 Proficiency <b class="gold">'+sign(pb())+'</b></small></div></div><div class="herofoot flex wrap">'+btn('edit:Classes','✧ Level up')+btn('inspire',yes(a.pt2_inspiration)?'◆ Inspired':'◇ Inspiration',yes(a.pt2_inspiration)?'primary':'')+btn('init','Initiative '+sign(mod('dexterity')+numkey('initExtra')+fx('Initiative')+sum4(12)+check3()),'primary')+'</div></article>';
}
function health(){
 const dice=[6,8,10,12].filter(x=>numkey('hd9'+x+'max')).map(x=>'<span class="die flex">'+btn('die:'+x,'d'+x,'','Spend and roll one die')+inline('hd9'+x,'')+' / '+numkey('hd9'+x+'max')+'</span>').join('');
 return panel('Hit points','<div class="hp">'+inline('pt2_hp','Current')+(npc?inline('pt2_maxhp','Max'):btn('health4',a.pt2_maxhp+'<br><small>Max ✎</small>','',logs4.join(' · ')))+inline('pt2_temp','Temp')+'<div class="adj">'+btn('hurt','♥−','red','Take damage')+'<input aria-label="Amount" data-amount type="number" value="'+amount+'">'+btn('heal','♥+','mint','Heal')+'</div></div><div class="meter"><i style="width:'+clamp(100*numkey('pt2_hp')/Math.max(1,numkey('pt2_maxhp')),100)+'%"></i></div><div class="flex wrap"><small>Hit dice</small>'+(dice||'Set class levels to track')+'</div>',btn('rest:short','Short rest')+btn('rest:long','Long rest'))
}
function abilityGrid(){
 return panel('Abilities','<div class="ability">'+stats.map(k=>{const b=mod(k),pro=yes(a['pt2_'+k+'_saving_throw_prof'])||active4(14,k).length;return '<div><span class="cap">'+short(k)+'</span> <b>'+score3(k)+'</b><div class="flex">'+btn('ability:'+k,sign(b),'',cap(k)+' check')+btn('savecheck:'+k,sign(save3(k)),pro?'trained':'',cap(k)+' save')+'</div><small>Mod　Save</small></div>'}).join('')+'</div>',gear('Abilities'))
}
function by(type){return rows.map(([t,v],i)=>({t,v,i})).filter(r=>r.t===type)}
function skillsPanel(){
 return panel('Skills',skills.map(([k,s],i)=>btn('skill:'+i,esc(s)+'<small>'+short(k.split('_')[1])+'</small><b>'+sign(skill(k))+'</b><i>'+(['○','●','◆'][numkey(k+'_prof')]||'○')+'</i>','skill',s+' check')).join(''),gear('Skills'))+panel('Tools',by('toolkit').map(({v,i})=>'<div class="line">'+btn('tool:'+i,esc(v.toolname),'flat')+ico('row:'+i,'edit','Edit tool')+'</div>').join('')||empty('Add a tool'),ico('new:toolkit','add','Add tool'))+panel('Proficiencies',copy(a.pt3_training||'—'),gear('Proficiencies'))
}
function senses(){
 return panel('Senses',skillList().filter(([k])=>yes(a[k+'_passive'])).map(([k,s])=>line('Passive '+s,calc4(28,10+skill3(k),k))).join('')+['Darkvision','Blindsight','Tremorsense','Truesight'].map((s,i)=>calc4(8,numkey('sense12'+i),s)?line(s,calc4(8,numkey('sense12'+i),s)+' ft'):active4(8,s).length?line(s,'Granted'):'').join('')+copy(a.pt3_senses),gear('Senses'))
}
function resources(){if(!npc)return panel("Resources",by("pool").filter(({v})=>!relaxEffect()||!isRelaxPool(v)||v.relax15).map(pool3).join("")||empty("No resources"),btn("reset","↻","flat","Reset resources")+addrow("pool"));
 return panel('Resources',by('pool').map(({v,i})=>'<div class="counter"><b>'+esc(v.qtyname)+'</b>'+btn('dec:'+i,'−')+'<span>'+num(v.qty)+' / '+num(v.qtymax)+'</span>'+btn('inc:'+i,'+')+ico('row:'+i,'edit','Edit resource')+'</div>').join('')||empty('No resources'),btn('reset','↻','flat','Reset resources')+ico('new:pool','add','Add resource'))
}
function armor(){return panel('AC / Speed','<div class="line"><span class="cap">Armor class</span><b class="shield">'+esc(ac4())+'</b></div><div class="line"><span class="cap">Speed</span><b class="shield">'+esc(speed3())+'</b></div>'+speeds4.slice(1).map(k=>active4(22,k).length?line(k,calc4(22,0,k)+' ft'):'').join(''),gear('Defense'))}
const addrow=(k,c='')=>ico('new:'+k+':'+c,'add','Add '+(cats[c]||k)),pen=i=>ico('row:'+i,'edit','Edit entry'),expand=i=>ico('open:'+i,open.has(i)?'up':'down','Toggle details'),details=(i,t)=>open.has(i)?'<div class="detail">'+copy(t)+'</div>':'';
function attack(v){
 const tohit=v.p8mode==='yes'||(v.p8mode!=='no'&&(String(v.atkbonus??'')!==''||stats.includes(v.p8ability)||yes(v.p8prof)));
 const bonus=fx('Attack')-2*exhaust()+(v.kind==='Spell attack'?fx('Spell attack')+sum4(23,'Spell attack'):sum4(24,v.kind||'Melee'))+num(v.atkbonus)+mod(v.p8ability)+num(v.p8magic)+(yes(v.p8prof)?pb():0);
 const save=v.p8save&&v.p8save!=='none'?v.p8save+' DC '+(num(v.p8dc)||dc()):'';
 const parts=[];
 for(const j of [1,2]){
 const k=j===1?'dmg':'dmg2',base=String(v[k+'base']??'').replace(/\s+/g,'');if(!base)continue;
 const extra=mod(v['p8stat'+j])+num(v['p8flat'+j])+(j===1?num(v.p8magic)+fx('Damage'):0);
 const f=base+(extra?sign(extra):''),crit=v[k+'custcrit']||(base.match(/[+-]?\d*d\d+/gi)||[]).join('').replace(/^\+/,'');
 parts.push({f,crit,rider:j===2,stat:stats.includes(v['p8stat'+j])?cap(v['p8stat'+j]):'',type:v[k+'type']||''})
 }
 return {tohit,bonus,save,parts};
}
function attacks(){
 return Object.entries(cats).map(([c,title])=>{
 const group=by('attack').filter(({v})=>(v.p8cat||'attack')===c);
 if(npc&&c!=='action'&&!group.length&&!yes(a['show'+c])||npc&&a['hide'+c]==='1')return '';
 return '<div class="bar"><b class="cap">'+title+'</b><span>Range</span><span>Hit / DC</span><span>Damage</span>'+addrow('attack',c)+'</div>'+group.map(({v,i})=>{
 const {tohit,bonus,save,parts}=attack(v),desc=[v.p8effect,v.atk_desc].filter(Boolean).join('\n');
 return '<div class="attack" data-search="'+esc(v.atkname)+'">'+btn('attack:'+i,esc(v.atkname),'flat')+'<span>'+esc(v.atkrange)+'</span>'+btn('attack:'+i,esc([tohit?sign(bonus):'',save].filter(Boolean).join(' · ')||'—'),'flat')+(parts.length?btn('dmg:'+i,esc(parts.map(p=>p.f+' '+p.type).join(' + ')),'flat'):'<span>—</span>')+'<div class="flex">'+pen(i)+(desc?expand(i):'')+'</div></div>'+details(i,desc)
 }).join('')
 }).join('')
}
function spellbook(){
 let text='<div class="line wrap"><small>Caster '+numkey('pc6caster_level')+'</small><b>DC '+dc()+'</b><span>Attack '+signed((a.casting?mod(a.casting)+pb():numkey('pc6spell_attack_bonus'))+fx('Spell attack')+sum4(23,'Spell attack')+fx('Attack')-2*exhaust())+'</span>'+gear('Spellcasting')+(!npc?btn('prepared',filter?'Prepared':'All spells','push'):'')+'</div>';
 if(numkey('pact9max'))text+='<div class="line">Pact · Level '+a.pactlevel9+slots('pact9',a.pact9max)+'</div>';
 text+='<div class="'+(npc?'npcbook':'')+'">';
 for(let j=0;j<=9;j++){
 const t='pcspell-'+(j||'cantrip'),p='pc6lvl'+j+'_slots_',max=numkey(p+'total'),group=by(t);
 if(!npc&&j&&!max&&!group.length&&!yes(a.showLevels))continue;
 text+='<div><div class="line"><b class="gold">'+(j?'Level '+j:'Cantrips')+'</b>'+(j&&max?slots(p+'expended',max):'<span class="push"></span>')+addrow(t)+'</div>';
 for(const {v,i} of group){
 const ready=yes(v.spellprepared)||yes(v.always7)||!j;
 if(filter&&!ready&&!npc)continue;
 text+='<div class="item" data-search="'+esc(v.spellname)+'">'+(j&&!npc?btn('prep:'+i,ready?'◆':'◇','flat','Toggle preparation'):'')+btn('cast:'+i,esc(v.spellname),'name flat')+'<small class="meta">'+esc([source7(v),v.source6,v.spellcastingtime,v.spellrange,dice6(v)].filter(Boolean).join(' · '))+'</small>'+pen(i)+expand(i)+'</div>'+(open.has(i)?'<div class="detail">'+spellCard81(v,j)+'</div>':'');
 }
 text+='</div>';
 }
 return text+'</div>'+(!npc?btn('levels',yes(a.showLevels)?'Hide unused levels':'Show all levels','flat'):'');
}
function slots(k,max){return '<span class="right slots"><small class="dots">'+'◆'.repeat(clamp(max-numkey(k),12))+'◇'.repeat(clamp(numkey(k),12))+'</small>'+btn('spend:'+k,'−','','Spend a slot')+'<small class="nowrap" title="Slots remaining">'+Math.max(0,max-numkey(k))+' / '+num(max)+'</small>'+btn('restore:'+k,'+','','Restore a slot')+'</span>'}
const casting7=v=>stats.includes(v?.ability7)?v.ability7:a.casting;
function classes7(){return [...new Set(Array.from({length:13},(_,i)=>a['job9'+i]).filter(x=>x&&x!=='none'))]}
function source7(v){
 return [v.job7,casting7(v)?short(casting7(v)):''].filter(Boolean).join(' · ')
}
function types7(v){
 return ['spelldamagetype','dmgtype','dmg2type'].map(k=>[k,k==='dmg2type'?'Secondary damage type':'Damage type',[...new Set(str6(v[k]).split('|').map(s=>s.trim()).filter(Boolean))]]).filter(z=>z[2].length>1)
}
async function choose7(v,action){
 const options=types7(v);if(!options.length)return action(v);
 const fd=await ask5(v.spellname||v.atkname,options.map(x=>input(x,{})).join(''));
 if(fd)return action({...v,...Object.fromEntries(fd)})
}
function spellDC81(v){
 const ability=casting7(v);
 const total=stats.includes(ability)?8+pb()+mod(ability)+fx('Spell DC')+sum4(23,'Spell DC'):dc();
 return total>0?String(total):'—'
}
function spellCard81(v,level,slot=''){
 const current=dice6(v),healing=yes(v.heal51),type=v.spelldamagetype||'';
 const meta=[level?'Level '+level:'Cantrip',v.school6,v.source6].filter(Boolean);
 const tags=[source7(v),v.components6,yes(v.ritual6)?'Ritual':''].filter(Boolean);
 const facts=[['Casting time',v.spellcastingtime],['Range',v.spellrange],['Duration',v.spellduration]].filter(x=>x[1]);
 const save=v.spellsave?String(v.spellsave).toUpperCase()+' save':'';
 const hit=v.spellhit6&&v.spellhit6!=='None'?v.spellhit6+' spell attack':'';
 const stat=(k,x)=>'<div style="display:inline-block;vertical-align:top;margin:3px 5px 3px 0;padding:6px 9px;background:#1b493c;border:1px solid #386352;border-radius:6px"><div style="font:bold 10px Arial;text-transform:uppercase;color:#a9d6c5">'+plain(k)+'</div><strong style="color:#ffe1a6;font: bold 17px/1.5 Georgia">'+plain(x)+'</strong></div>';
 const head='<div style="background:#143b31;padding:8px 12px;border-bottom:1px solid #54715b;font:12px Arial;color:#c3e0d3">❧　'+plain(name())+'</div>';
 const title='<div style="padding:10px 12px 8px;border-bottom:2px solid #be9a5e"><b style="color:#ffe1a6;font:bold 19px Georgia">'+plain(v.spellname)+'</b><div style="margin-top:4px;color:#bbd9ca">'+plain(meta.join(' · '))+'</div></div>';
 const chips=(save?stat(save,'DC '+spellDC81(v)):'')+(current?stat(healing?'Healing':type?type+' damage':'Damage',current):'');
 const row=(k,x)=>'<div style="border-bottom:1px solid #25493e;padding:4px 0"><span style="display:inline-block;min-width:80px;color:#a4caba">'+plain(k)+'</span> '+plain(x)+'</div>';
 const desc=String(v.spelldescription||'');
 const blocks=desc.split(/\n+|(?=Cantrip Upgrade\b|At Higher Levels\b|Using a Higher-Level Spell Slot\b)/i).map(x=>x.trim()).filter(Boolean);
 const scaled=!!(current&&v.scale6?.[1]&&v.scale6[1]!==current);
 const details=(scaled?'<div style="color:#e2c08b;font-size:11px;font-weight:bold">BASE EFFECT · BEFORE SCALING</div>':'')+blocks.map(x=>{
 const z=x.match(/^(Cantrip Upgrade|At Higher Levels|Using a Higher-Level Spell Slot)\b[. :—-]*(.*)$/i);
 return z?'<div style="padding:8px 0;border-top:1px solid #476554;color:#c4dece"><b style="color:#e3c38c">'+plain(z[1])+'</b><br>'+plain(z[2])+'</div>':'<div style="padding:5px 0">'+plain(x)+'</div>'
 }).join('');
 return '<div style="text-align:left;white-space:normal;overflow-wrap:anywhere;background:#0a211c;color:#ecf4ee;border:1px solid #5c775c;border-radius:10px;overflow:hidden;font:13px/1.45 Arial,sans-serif">'+head+title+'<div style="padding:8px 12px">'+(slot?'<div style="color:#9ae3c5;font-weight:bold">'+plain(slot)+'</div>':'')+chips+(hit?row('Attack',hit):'')+facts.map(x=>row(...x)).join('')+'<div style="font-size:11px;color:#a0c9b8;margin-top:6px">'+plain(tags.join(' · '))+'</div></div>'+(details||v.material6?'<details style="border-top:1px solid #365447"><summary style="padding:7px 12px;color:#f3d59d;text-align:center;cursor:pointer">Spell details</summary><div style="padding:0 12px 10px">'+(v.material6?row('Material',v.material6):'')+details+'</div></details>':'')+'</div>'
}
async function share81(v,level,slot=''){
 let content=spellCard81(v,level,slot);
 if(saveDamage91(v)){
 const control=dispatch?chatDamage(spellPack91(v),false,undefined,v):'<button type="button" id="preview91" style="'+cardButton+'">⚔ Damage</button>';
 content=content.slice(0,-6)+'<div style="padding:6px 12px 10px">'+control+'</div></div>'
 }
 if(dispatch)return dispatch.post({characterId:id,content,options:whisper?{whisper:'gm'}:{}});
 if(local){await new Promise(r=>setTimeout(r,20));if(!dlg.open)modal('Chat preview','<div style="max-width:285px;margin:0 auto">'+content+'</div>',()=>{},'Done');if($('preview91'))$('preview91').onclick=()=>rollSpell6(v)}
}
function npcSections81(t,v,groups){
 const root=dlg.querySelector('form>.forms');
 if(!root)return;
 dlg.classList.add('npc81');
 dlg.querySelector('.title h1').insertAdjacentHTML('afterend',selector5());
 const tabs=groups||({
 attack:[['Action',['atkname','p8cat','atkrange','atk_desc']],['To hit',['p8mode','atkbonus','p8ability','p8prof','p8magic','p8threshold']],['Damage',['dmgbase','dmgtype','p8stat1','p8flat1','dmgcustcrit']],['Rider',['dmg2base','dmg2type','p8stat2','p8flat2','dmg2custcrit']],['Save',['p8save','p8dc','p8effect']],['Uses',['limit','uses','charge8','spent8','cost8']]],
 traits:[['Trait',['name','description','source','source_type']],['Uses',['limit','uses','recharge','charge8','spent8']]],
 spell:[['Spell',['spellname','level','book8','max8','used8','ability7','job7','source6','school6']],['Casting',['spellcastingtime','spellrange','spellduration','components6','material6','ritual6']],['Rolls',['spellhit6','spellsave','spelldamage','spelldamagetype','heal51','addmod6','up6']],['Description',['spelldescription']]],
 Spellcasting:[['Casting',['casting','pc6spell_save_dc','pc6spell_attack_bonus','pc6caster_level','pc6pt6manual']],['Slots 1–5',slots9.slice(0,5).map(x=>x[0])],['Slots 6–9',slots9.slice(5).map(x=>x[0])]]
 })[t];
 if(!tabs)return;
 if(t==='attack')summary5(t,v);
 const find=k=>tabs.find(([,names])=>names.includes(k))?.[0]||'Other';
 const order=tabs.flatMap(x=>x[1]);
 const nodes=[...root.children].filter(x=>x.querySelector('[name]')).sort((x,y)=>order.indexOf(x.querySelector('[name]').name)-order.indexOf(y.querySelector('[name]').name));
 root.replaceChildren(...nodes);sections5(root,find,true,{},true);
 const form=dlg.querySelector('form');
 function refresh(){
 const input=k=>form.elements.namedItem(k);
 const hide=(keys,flag)=>keys.forEach(k=>{const el=input(k);if(el)el.closest('label').hidden=flag});
 if(t==='attack')hide(['cost8'],input('p8cat').value!=='legendary');
 if(t==='spell')hide(['max8','used8'],input('book8').value!=='Daily');
 if(input('charge8'))hide(['spent8'],!Number(input('charge8').value))
 }
 form.addEventListener('input',refresh);refresh();
 form.addEventListener('invalid',e=>{const d=e.target.closest('.sections5>details');if(d){root.dataset.index=[...root.children].indexOf(d)-1;layoutBox5(root);d.open=true}},true)
}

function spellText(v){return [[source7(v),v.school6,v.source6,yes(v.ritual6)?'Ritual':'',v.components6,v.material6].filter(Boolean).join(' · '),[v.spellcastingtime,v.spellrange,v.spellduration,v.spellhit6&&v.spellhit6!=='None'?v.spellhit6+' spell attack':'',v.spellsave&&v.spellsave+' DC '+spellDC81(v),[dice6(v),v.spelldamagetype].filter(Boolean).join(' ')].filter(Boolean).join(' · '),v.spelldescription].filter(Boolean).join('\n')}
function list(t){
 const inv=t==='inventory',group=by(t);
 return group.map(({v,i})=>'<div class="item" data-search="'+esc(inv?v.itemname:v.name)+'">'+btn('open:'+i,esc(inv?v.itemname:v.name),'flat name')+'<small>'+esc(inv?(v.itemcount||0)+' × '+(v.itemweight||0)+' lb':v.source)+'</small>'+(inv?btn('equip:'+i,yes(v.equipped)?'Equipped':'Equip',yes(v.equipped)?'trained':'flat'):v.limit?btn('use:'+i,num(v.uses)+' / '+num(v.limit)):'')+pen(i)+expand(i)+'</div>'+details(i,(inv?[v.itemtype,v.location,v.cost,yes(v.attuned)?'Attuned':'',v.properties,v.itemcontent,v.mods4?.length?v.mods4.length+' item modifiers':'']:[v.source_type,v.recharge,v.description]).filter(Boolean).join('\n'))).join('')||empty('Use + to add an entry')
}
const bio=['Alignment','Faith','Lifestyle','Age','Height','Weight','Eyes','Skin','Hair','Gender','Pronouns','Languages'],story=['Appearance','Backstory','Allies & Organizations','Enemies','Other Information'],traits=['Personality Traits','Ideals','Bonds','Flaws'];
function content(){if([0,2,3,4].includes(tab))return center3();
 const search='<input type="search" id="find" placeholder="Search '+tabs[tab].toLowerCase()+'…" value="'+esc(query)+'">';
 const coins=['pp','gp','ep','sp','cp'];
 switch(tab){
 case 0:return '<article>'+search+attacks()+'</article>';
 case 1:return '<article>'+search+spellbook()+'</article>';
 case 2:return panel('Currency','<div class="flex wrap">'+coins.map(k=>'<b class="tile">'+numkey(k+'11')+' '+k.toUpperCase()+'</b>').join('')+'</div>',gear('Currency'))+panel('Inventory',search+list('inventory')+copy(a.pt3_text2),'<small>'+Number(by('inventory').reduce((n,{v})=>n+num(v.itemcount)*num(v.itemweight),0).toFixed(2))+' lb</small>'+addrow('inventory'));
 case 3:return panel(tabs[3],search+list('traits')+copy(a.pt3_text3),addrow('traits'));
 case 4:return panel('Notes',copy(a.pt3_text4)||empty('Edit to write notes.'),gear('Notes'),'notes');
 case 5:return [bio,story,traits].map((arr,j)=>panel(['About','Biography','Personality'][j],arr.map((title,i)=>{const val=a['bio'+j+'field'+i];return val?j?'<h2>'+esc(title)+'</h2>'+copy(val):line(title,val):''}).join('')||empty('Add details with the gear.'),gear(['About','Biography','Personality'][j]))).join('');
 }
}
function pcView(){return '<div class="top">'+profile()+health()+'</div><div class="stats">'+abilityGrid()+armor()+'</div><div class="layout '+(fold?'fold3':'')+'"><aside>'+(fold?btn('fold3','»','flat','Show skills'):skillPanel3()+tools3())+'</aside><section><nav class="tabs">'+tabs.map((t,i)=>btn('tab:'+i,t,i===tab?'active':'')).join('')+'</nav>'+content()+'</section><aside>'+resources()+defenses3()+senses()+'</aside></div>'}
function legacy8(f){
 const con=num(f.pt2_constitution),formula=String(f.dice||'').toLowerCase().replace(/\s/g,'').replace(/−/g,'-');
 return {constitution:String(con),constitution_base:String(con),constitution_mod:String(Math.floor((con-10)/2)),npc_hpformula:formula};
}
const sections8={action:'Actions',bonus:'Bonus Actions',reaction:'Reactions',free:'Without an Action',legendary:'Legendary Actions',mythic:'Mythic Actions',lair:'Lair Actions'};
function groups8(){
 return [
 ['Creature',[['name','Name'],['kind','Size, type and alignment'],['pt2_ac','Armor Class',N],['armor8','Armor type'],['pt2_hp','Current HP',N],['pt2_maxhp','Published average HP',N],['dice','Full HP formula, including CON'],['pt2_speed','Speed']]],
 ['Abilities & saves',stats.flatMap(k=>[['pt2_'+k,cap(k),N],['save8'+k,short(k)+' save total (optional)']])],
 ['Skills · total bonuses',skills.map(([k,t])=>['sk8'+k,t])],
 ['Defenses & senses',[['vul8','Vulnerabilities'],['res8','Resistances'],['imm8','Damage immunities'],['cond8','Condition immunities'],['pt3_senses','Senses'],['languages8','Languages'],['pt3_training','Additional proficiencies'],['pt3_defenses','Other defenses'],['pt3_conditions','Conditions']]],
 ['Encounter & actions',[['cr','Challenge'],['xp8','XP'],['pt2_pb','Proficiency bonus',N],['size8','Token size in squares',N],['initExtra','Bonus beyond Dexterity',N],['initTotal92','Fixed initiative (optional)'],['legend8','Legendary actions per round',N],['damage51','Chat damage',['Roll on click','Reveal in attack card','Show immediately']],['showTraits82','Show traits',check],['showbook','Spellcasting NPC',check],...Object.entries(sections8).map(([k,t])=>['show'+k,t,check])]]]
}
function options8(){
 const g=groups8();const values={...a,showTraits82:a.showTraits82??1};for(const k of Object.keys(sections8))values['show'+k]=+visible92(k);
 modal('NPC options','<div class="forms">'+g.flatMap(z=>z[1]).map(f=>input(f,values)).join('')+'</div>',fd=>{
 const next={};
 for(const [k,label,t] of g.flatMap(z=>z[1])){
 const x=String(fd.get(k)||'').trim();
 if(/^(save8|sk8|initTotal92)/.test(k)&&x&&!/^[+-]?\d+$/.test(x))throw Error(label+' requires a whole number.');
 next[k]=t===check?+fd.has(k):t===N?num(x):x
 }
 if(next.dice&&!/^\s*\d+\s*d\s*\d+(?:\s*[+−-]\s*\d+)?\s*$/i.test(next.dice))throw Error('Use a full hit point formula such as 12d10 + 60.');
 if(next.legend8<0||next.legend8%1)throw Error('Use a whole number for legendary actions.');
 next.visibility92=1;Object.assign(a,next);a.hidespells=0;changed()
 },'Save changes')
 npcSections81('options',a,g.flatMap(([label,fields],i)=>i===2?[['Skills A–M',fields.slice(0,10).map(x=>x[0])],['Skills N–S',fields.slice(10).map(x=>x[0])]]:[[['Creature','Abilities','','Defenses','Encounter'][i],fields.map(x=>x[0])]]))
}
const missing8=x=>x===undefined||x===null||x==='';
function npcNumber8(k,fallback){return missing8(a[k])?fallback:numkey(k)}
function visible92(k){
 const flag=a['show'+k];
 if(yes(a.visibility92)&&flag!=null)return yes(flag);
 return yes(flag)||k==='action'||(k==='legendary'&&numkey('legend8')>0)||by('attack').some(({v})=>(sections8[v.p8cat]?v.p8cat:'action')===k)
}
function initiative92(){
 return npcNumber8('initTotal92',mod('dexterity')+numkey('initExtra'))
}
function monsterView(){
 const entry=(label,value)=>value?'<p><b>'+label+'</b>　'+esc(value)+'</p>':'';
 const heading=(title,tools='')=>'<h2><span>'+title+'</span><span>'+tools+'</span></h2>';
 const tile=(t,x)=>'<div><small>'+t+'</small><strong>'+x+'</strong></div>';
 const stat=stats.map(k=>btn('ability:'+k,tile(short(k),numkey('pt2_'+k))+'<span>'+signed(mod(k))+'</span>','flat','Roll '+k)).join('');
 const saves=stats.filter(k=>!missing8(a['save8'+k])||yes(a['pt2_'+k+'_saving_throw_prof'])||numkey(k+'SaveExtra')).map(k=>btn('nsave8:'+k,short(k)+' '+signed(npcNumber8('save8'+k,save3(k))),'flat')).join(', ');
 const trained=skills.map(([k,t],j)=>missing8(a['sk8'+k])&&!numkey(k+'_prof')&&!numkey(k+'_misc')?'':btn('nskill8:'+j,t+' '+signed(npcNumber8('sk8'+k,skill(k))),'flat')).filter(Boolean).join(', ');
 const summary='<div class="tiles8">'+tile('Armor Class',numkey('pt2_ac'))+tile('Hit Points',inline('pt2_hp','')+' / '+numkey('pt2_maxhp'))+tile('Speed',esc(a.pt2_speed))+'</div><p class="sub8">'+esc([a.armor8,a.dice].filter(Boolean).join('  ·  '))+'</p><div class="tiles8 six8">'+stat+'</div>'+
 (saves?'<p><b>Saving Throws</b>　'+saves+'</p>':'')+(trained?'<p><b>Skills</b>　'+trained+'</p>':'')+
 [['Vulnerabilities',a.vul8],['Resistances',a.res8],['Immunities',a.imm8],['Condition Immunities',a.cond8],['Defenses',a.pt3_defenses],['Conditions',a.pt3_conditions],['Senses',a.pt3_senses],['Languages',a.languages8],['Training',a.pt3_training],['Challenge',(a.cr||'—')+(a.xp8?' ('+a.xp8+' XP)':'')+'  ·  PB '+sign(pb())]].map(x=>entry(...x)).join('');
 function row({i,v}){
 const limited=num(v.limit)>0,recharge=num(v.charge8);
 return '<section class="row8">'+pen(i)+btn('nuse8:'+i,esc(v.atkname||v.name),'flat title8','Use or roll')+
 (limited?' <small>'+num(v.uses)+' / '+num(v.limit)+'</small> '+btn('refill8:'+i,'↻','flat','Restore uses'):'')+
 (recharge&&yes(v.spent8)?btn('recharge8:'+i,'↻ Recharge '+recharge+'+','flat'):'')+
 (v.cost8?' <small>Costs '+esc(v.cost8)+'</small>':'')+' '+esc(v.description||v.atk_desc||'')+'</section>'
 }
 const left=summary+(yes(a.showTraits82??1)?heading('Traits',addrow('traits'))+by('traits').map(row).join(''):'');
 let right='';
 for(const [k,t] of Object.entries(sections8)){
 const group=by('attack').filter(({v})=>(sections8[v.p8cat]?v.p8cat:'action')===k);
 const tracker=k==='legendary'&&numkey('legend8')?btn('legend8',Math.max(0,numkey('legend8')-numkey('spent8'))+' / '+numkey('legend8')+' ↻','flat','Restore legendary actions'):'';
 if(visible92(k))right+=heading(t,tracker+addrow('attack',k))+group.map(row).join('')
 }
 return '<article class="monster8"><div class="title"><h1>'+esc(name())+'</h1>'+btn('init','Initiative '+signed(initiative92()),'flat')+gear('Monster')+'</div><em>'+esc(a.kind)+'</em><div class="split"><div>'+left+'</div><div>'+right+'</div></div>'+
 (!yes(a.hidespells)&&(yes(a.showbook)||numkey('pc6caster_level')||rows.some(([t])=>t.startsWith('pcspell')))?book8():'')+'</article>'
}
function book8(){
 const daily=yes(a.daily8);
 function card({v,i}){
 return '<section class="row8">'+pen(i)+btn('cast:'+i,esc(v.spellname),'flat title8','Cast')+(daily&&num(v.max8)>0?' <small>'+Math.max(0,num(v.max8)-num(v.used8))+' / '+num(v.max8)+'</small>'+btn('refill8:'+i,'↻','flat','Restore casts'):'')+'<details><summary>'+esc([v.spellcastingtime,v.spellrange,dice6(v)].filter(Boolean).join(' · ')||'Details')+'</summary>'+copy(spellText(v))+'</details></section>'
 }
 let html='<h2>Spellcasting<span>'+gear('Spellcasting')+'</span></h2><div class="tiles8"><div>Caster '+numkey('pc6caster_level')+'</div><div>'+esc(a.casting?cap(a.casting):'Manual')+'</div><div>DC '+dc()+'</div><div>Attack '+signed(a.casting?pb()+mod(a.casting):numkey('pc6spell_attack_bonus'))+'</div></div><div class="line wrap">'+segment(['Spell slots','Casts per day'],+daily,'nbook8')+btn('restore8','↻ Restore this list','flat')+'</div>';
 const list=rows.map(([t,v],i)=>({t,v,i})).filter(x=>x.t.startsWith('pcspell-')&&(x.v.book8==='Daily')===daily);
 if(daily){
 const limits=[...new Set([0,...list.map(x=>num(x.v.max8))])].sort((a,b)=>a-b);
 return html+'<div class="daily8">'+limits.map(n=>'<div><h3>'+(n?n+'/day each':'At will')+(n?'':addrow('pcspell-cantrip'))+'</h3>'+list.filter(x=>num(x.v.max8)===n).map(card).join('')+'</div>').join('')+'</div>'
 }
 return html+'<div class="daily8">'+[[0,1,2],[3,4,5],[6,7,8,9]].map(col=>'<div>'+col.map(j=>{
 const t='pcspell-'+(j||'cantrip'),p='pc6lvl'+j+'_slots_';
 return '<div class="level8"><h3>'+(j?'Level '+j:'Cantrips')+addrow(t)+'</h3>'+(j&&numkey(p+'total')?slots(p+'expended',numkey(p+'total')):'')+list.filter(x=>x.t===t).map(card).join('')+'</div>'
 }).join('')+'</div>').join('')+'</div>'
}
async function use8(v){
 if(yes(v.spent8)&&num(v.charge8))return notify('Roll recharge first.');
 if(num(v.limit)&&!num(v.uses))return notify('No uses left.');
 const cost=v.p8cat==='legendary'&&numkey('legend8')?num(v.cost8)||1:0;
 if(cost&&cost+numkey('spent8')>numkey('legend8'))return notify('Insufficient legendary actions.');
 let selected=[v];
 if(v.choices9?.length){
 const options=v.choices9;
 const answer=await ask5(v.atkname,'<p>'+plain(v.atk_desc.split('\n')[0])+'</p><label>Resolve<select name="pick">'+(v.random9?'<option value="random">Random · '+v.random9+'</option>':'')+options.map((o,i)=>'<option value="'+i+'">'+esc(o.atkname)+'</option>').join('')+'</select></label>','Use action');
 if(!answer)return;
 const pick=answer.get('pick');
 if(pick==='random'){
 selected=[];const pool=options.slice();
 while(pool.length&&selected.length<v.random9){
 const index=pool.length===1?0:(await dice({choice:'1d'+pool.length})).values[0].n-1;
 selected.push(pool.splice(index,1)[0])
 }
 }else selected=[options[Number(pick)]]
 }else if(/eye rays/i.test(v.atkname)&&/2[.:] /.test(v.atk_desc||'')){
 return ask5('Older Eye Rays entry','<p>Reimport this monster to separate its rays. Combined damage is disabled.</p>'+plain(v.atk_desc),'Close')
 }
 for(const item of selected){
 const success=await choose7(item,async x=>{
 if(x.atkname){const roll=attack(x);if(roll.tohit){if(await doCheck(x.atkname,roll.bonus,x)!==true)return}else await attackCard31(x)}
 else await post(v.name,plain(v.description||''));
 return true});if(!success)return
 }
 if(cost)a.spent8=numkey('spent8')+cost;
 if(num(v.limit))v.uses--;
 if(num(v.charge8))v.spent8=1;
 if(cost||num(v.limit)||num(v.charge8))changed()
}
function convert8(m,library){
 if(!m?.name||!Number.isFinite(m.hp?.average)||!Number.isFinite(m.con))throw Error('Choose a complete creature with a published HP average and Constitution.');
 const list=x=>Array.isArray(x)?x:x==null?[]:[x],join=x=>list(x).map(y=>typeof y==='object'?y.special||[y.preNote,join(y.resist||y.immune||y.conditionImmune||y.vulnerable||y.alignment),y.note].filter(Boolean).join(' '):clean6(y)).filter(Boolean).join(', ');
 const cr=String(m.cr?.cr??m.cr??''),ac=list(m.ac)[0],speed=Object.entries(m.speed||{}).filter(([k,v])=>typeof v==='number'||v?.number).map(([k,v])=>(k==='walk'?'':k+' ')+(v.number||v)+' ft. '+clean6(v.condition)).map(x=>x.trim()).join(', ');
 const size=list(m.size)[0],align=list(m.alignment).map(x=>({L:'lawful',N:'neutral',G:'good',C:'chaotic',E:'evil',U:'unaligned',A:'any alignment'})[x]||join(x)).join(' ');
 const f={...blank().fields,name:m._displayName||m.name,kind:[({T:'Tiny',S:'Small',M:'Medium',L:'Large',H:'Huge',G:'Gargantuan'})[size],m.type?.type||m.type].filter(Boolean).join(' ')+(align?', '+align:''),size8:({T:.5,L:2,H:3,G:4})[size]||1,pt2_ac:num(ac?.ac??ac),armor8:join(ac?.from),pt2_hp:m.hp.average,pt2_maxhp:m.hp.average,dice:m.hp.formula||'',pt2_speed:speed,cr,pt2_pb:Math.max(2,Math.ceil(num(cr)/4)+1),pt3_senses:[join(m.senses),m.passive?'passive Perception '+m.passive:''].filter(Boolean).join(', '),languages8:join(m.languages),res8:join(m.resist),vul8:join(m.vulnerable),imm8:join(m.immune),cond8:join(m.conditionImmune),legend8:m.legendary?.length?m.legendaryActions||3:0,pc6pt6manual:1};
 // The bestiary encodes trained initiative as a proficiency multiplier.
 const init=m.initiative;
 const fixed=typeof init==='object'?init?.total??init?.modifier??init?.initiative:init;
 if(/^[+-]?\d+$/.test(String(fixed??'').trim()))f.initTotal92=Number(fixed);
 else if(init)f.initExtra=Math.floor(num(init.proficiency)*f.pt2_pb)+num(init.bonus);
 const xp=[10,200,450,700,1100,1800,2300,2900,3900,5000,5900,7200,8400,10000,11500,13000,15000,18000,20000,22000,25000,33000,41000,50000,62000,75000,90000,105000,120000,135000,155000];
 f.xp8=m.cr?.xp||xp[cr]||({'1/8':25,'1/4':50,'1/2':100})[cr]||'';
 for(const k of stats){const short=k.slice(0,3);f['pt2_'+k]=m[short]??10;if(m.save?.[short]!=null)f['save8'+k]=parseInt(m.save[short])||0}
 for(const [k,t] of skills){const x=m.skill?.[t.toLowerCase()];if(x!=null)f['sk8'+k]=parseInt(x)||0}
 const out=[];
 for(const [src,cat] of Object.entries({trait:'trait',action:'action',bonus:'bonus',reaction:'reaction',legendary:'legendary',mythic:'mythic',lairActions:'lair'})){
 for(const z of list(m[src])){
 const raw=JSON.stringify(z.entries||z),desc=prose6(z.entries||z).replace(/^m,r /,'Melee or ranged attack ').replace(/^(?:mw|m) /,'Melee attack ').replace(/^(?:rw|r) /,'Ranged attack ').replace(/^mw,rw /,'Melee or ranged attack '),label=z.name||cap(cat),charge=label.match(/\{@recharge(?: (\d))?\}|recharge (\d)/i),title=clean6(label.replace(/\{@recharge(?: (\d))?\}/gi,(_,n)=>'(Recharge '+(n?n+'–6':'6')+')'));
 const n=Number(label.match(/(\d+)\s*\/\s*day/i)?.[1]||0),v={id3:uid(),limit:n,uses:n,charge8:charge?Number(charge[1]||charge[2]||6):0};
 if(cat==='trait'){out.push(['traits',{...v,name:title,description:desc}]);continue}
 const group=list(z.entries).find(x=>x?.items?.length>1&&x.items.every(y=>/^\d+[.:]\s/.test(y.name||'')));
 if(group){
 const choices9=group.items.map(y=>make9(JSON.stringify(y.entries||y.entry),clean6(y.name),prose6(y.entries||[y.entry])));
 out.push(['attack',{...make9('',title,desc),choices9,random9:/random/i.test(desc)?(/three of/i.test(desc)?3:1):0}]);continue
 }
 const split=[...raw.matchAll(/\{@damage [^}]+\}/g)];
 if(split.length===2&&/\bor\b/i.test(raw.slice(split[0].index+split[0][0].length,split[1].index))){
 const choices9=split.map((part,i)=>make9(raw.replace(split[1-i][0],''),title+' · '+clean6(part[0]),desc));
 out.push(['attack',{...make9('',title,desc),choices9}]);continue
 }
 out.push(['attack',make9(raw,title,desc)]);
 function make9(raw,title,desc){
 const hit=raw.match(/\{@hit ([+-]?\d+)\}/),save=raw.match(/\{@actSave (\w+)\}.*?\{@dc (\d+)/)||raw.match(/\{@dc (\d+)\}\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)/i)?.slice(0,3).map((x,i,m)=>i?m[3-i]:x);
 const attack={...v,atkname:title,atk_desc:desc,p8cat:cat,atkbonus:Number(hit?.[1]||0),p8mode:hit?'yes':'no',p8threshold:20,atkrange:desc.match(/(?:reach|range) [\d/]+ ft\./ig)?.join(' or ')||'',cost8:cat==='legendary'?Number(label.match(/costs (\d+)/i)?.[1]||1):0};
 if(save){attack.p8save=short(save[1]);attack.p8dc=Number(save[2])}
 const dmg=[...raw.matchAll(/\{@damage ([^}|]+)[^}]*\}\)?\s*([a-z]+)?/ig)];
 for(const [i,match] of dmg.slice(0,2).entries()){
 const prefix=i?'dmg2':'dmg';
 try{attack[prefix+'base']=formula(match[1].replace(/\s/g,''));attack[prefix+'type']=match[2]||''}catch{}
 }
 return {...attack,id3:uid()}
 }
 }}
 let unresolved=0;
 for(const block of list(m.spellcasting)){
 const header=prose6(block.headerEntries),stat=stats.find(k=>k.startsWith(block.ability||'---'));
 if(stat)f.casting=stat;
 f.showbook=1;f.pc6caster_level=Number(header.match(/(\d+)(?:st|nd|rd|th)[- ]level/i)?.[1]||f.pc6caster_level||0);
 const desc=[header,prose6(block.footerEntries)].filter(Boolean).join('\n');
 if(['reaction','bonus','action'].includes(block.displayAs))out.push(['attack',{p8cat:block.displayAs,atkname:block.name||'Spellcasting',atk_desc:desc,p8mode:'no',id3:uid()}]);
 else out.push(['traits',{name:block.name||'Spellcasting',description:desc,id3:uid()}]);
 function add(items,j,daily,max){
 for(const item of list(items)){
 const raw=typeof item==='string'?item:item.entry||item.name||'';
 const match=raw.match(/\{@spell ([^}|]+)(?:\|([^}|]+))?/i);
 const name=match?.[1]||clean6(raw);if(!name)continue;
 const candidates=library.filter(z=>norm3(z.v.spellname)===norm3(name)),found=candidates.find(z=>z.v.source6===(match?.[2]||'PHB'))||candidates[0];
 if(!found)unresolved++;
 const level=j??found?.j??0;
 out.push(['pcspell-'+(level||'cantrip'),{...(found?structuredClone(found.v):{spellname:name,spelldescription:clean6(raw)+' · Reference only. Edit to add mechanics.'}),id3:uid(),ability7:stat||'Main',book8:daily?'Daily':'Slots',max8:max,used8:0}])
 }}
 for(const [level,z] of Object.entries(block.spells||{})){if(+level)f['pc6lvl'+level+'_slots_total']=z.slots||0;add(z.spells,+level,false,0)}
 add(block.will,null,true,0);add(block.constant,null,true,0);
 for(const [n,items] of Object.entries(block.daily||{}))add(items,null,true,parseInt(n)||1)
 }
 f.daily8=+(!out.some(([t,v])=>t.startsWith('pcspell-')&&v.book8==='Slots')&&out.some(([,v])=>v.book8==='Daily'));
 return {fields:f,rows:out,unresolved}
}
function review8(m,lib=book6){
 if(dlg.open)return notify('Close the current editor before importing.');
 const {fields,rows:entries,unresolved}=convert8(m,lib),dest=pc;
 modal('Import '+fields.name,copy([fields.kind,'HP '+fields.pt2_maxhp+' ('+fields.dice+')','AC '+fields.pt2_ac,entries.length+' entries'].join(' · '))+copy('This opens NPC mode and replaces the NPC record for '+(hostName||name())+'. Your player record is preserved. Export a backup first if needed.')+copy(unresolved?unresolved+' spell references have no matching mechanics. Load a spell library before import for matching spell data.':''),()=>{
 if(pc!==dest)throw Error('Destination changed.');
 state.npc=true;state.monster={fields,rows:entries};open.clear();page=0;changed();if(dispatch){clearTimeout(delayed);save()}
 },'Replace NPC')
}
function import8(){
 const el=document.createElement('input');el.type='file';el.accept='.js,.json';
 el.onchange=async()=>{try{
 const text=await el.files[0].text(),isJSON=/^\s*[[{]/.test(text);
 let records=[],library=book6;
 if(isJSON){const data=JSON.parse(text);records=[data.monster||data].flat()}
 else{
 for(const line of text.split(/\r?\n/)){
 if(!line.startsWith('JSON_DATA[`data/bestiary/bestiary-'))continue;
 const m=line.match(/JSON\.parse\((.*)\);?\s*$/);
 if(m)try{records.push(...(JSON.parse(JSON.parse(m[1])).monster||[]))}catch{}
 }
 try{library=collection6(read6(text))}catch{}
 }
 records=records.filter(x=>x?.name&&Number.isFinite(x.hp?.average)&&Number.isFinite(x.con));
 if(!records.length)throw Error('Choose a complete 5etools monster JSON or Better20 file.');
 if(records.length===1)return review8(records[0],library);
 find8(records,m=>review8(m,library))
 }catch(e){notify(e.message)}};el.click()
}
let port8;
function find8(records,pick){
 if(dlg.open)return;
 if(!records.length)return notify('No complete records available. Use Import file with Better20 or bestiary JSON.');
 modal('Find a monster',copy('Complete records only. Search by name or source.')+'<input id="lookup8" type="search" placeholder="Name or source"><select size="10" style="height:300px" name="record" required></select>',fd=>{const m=records[+fd.get('record')];if(m){dlg.close();pick(m)}return false},'Review');
 const search=$('lookup8'),select=dlg.querySelector('select');
 search.oninput=()=>{select.replaceChildren();for(const [i,m] of records.entries()){if(norm3(m.name+' '+m.source).includes(norm3(search.value)))select.add(new Option(m.name+' · '+m.source,i));if(select.length>=120)break}};
 if(records.some(m=>norm3(m.name)===norm3(hostName)))search.value=hostName;search.oninput();if(select.length===1)select.selectedIndex=0;search.focus()
}
const rankNames='Nascent Awakened Practiced Adept Expert Master Grandmaster Ascendant Transcendent Divine Primordial Absolute'.split(' ');
let campaign=null,selectedTab='',dashboardStatus='',waiting=null;
// API effects remain outside player-editable rows. The saved receipt owns only
// the unspent part of a one-time temp HP grant, never another source's pool.
function managedEffects(){
 return !npc && campaign && campaign.id===id && Array.isArray(campaign.effects)?campaign.effects:[]
}
function managedPanel(){
 return managedEffects().map(e=>'<div style="padding:10px 6px;border-bottom:1px solid var(--edge)">'+
  line(e.name,'API')+copy(e.description||'')+(e.counter?line(e.counter.label,e.counter.left+' / '+e.counter.max):'')+'</div>').join('')
}
function reconcileAwards(){
 if(npc||!dispatch||!id||campaign===null)return;
 const effects=managedEffects(),prior=a.apiGrants14||{},next={};
 const token=e=>e.source+'/'+e.instance;
 if(a.apiTemp14&&!effects.some(e=>token(e)===a.apiTemp14)){
  a.pt2_temp=0;delete a.apiTemp14
 }
 for(const e of effects){
  const key=token(e);
  next[key]=true;
  if(!prior[key] && num(e.tempHP)>numkey('pt2_temp')){
   a.pt2_temp=num(e.tempHP);a.apiTemp14=key
  }
 }
 if(!equal9(next,prior)){
  a.apiGrants14=next;
  const owner=a;
  queueMicrotask(()=>{if(owner===a&&dispatch)changed(false)})
 }
}
function relaxationButton(){
 const effect=managedEffects().find(e=>e.source==='recreation'&&e.counter?.left>0);
 if(!effect || !/^[\w-]+$/.test(effect.instance))return '';
 return nativeButton52('pthrelax','Use Relaxation Die',[effect.instance,uid(),+!!whisper].join('_'))
}

function readDashboard(character){let effectsChanged=false;
 const previousAtlasTabs=atlasNav(campaign);
 const wasAdmin=!!campaign?.administrator
 const field='parthas_dashboard_v1';
 for(const data of [character.customAttributes,character.attributes]){
 for(const key of [field,'user.'+field]){
 if(!data||!Object.hasOwn(data,key))continue;
 try{
 const raw=data[key]?.current??data[key];
 const next=!raw?{id:character.id,tabs:[],schema:1,version:'clear-0',effects:[]}:typeof raw==='string'?JSON.parse(raw):raw;
 if(next&&(next.id!==character.id||next.schema!==1||!Array.isArray(next.tabs)||!/^\w+-\d+$/.test(next.version)))throw Error();
 if(next&&campaign?.version===next.version)return;
 effectsChanged=!equal9(campaign?.effects,next?.effects);
 campaign=next;clearTimeout(waiting);waiting=null;dashboardStatus='';
 if(!campaign?.tabs.some(t=>t.key===selectedTab))selectedTab='';
 }catch{campaign=null;dashboardStatus='Unsupported Dashboard message. Refresh from Core.'}
 if(previousAtlasTabs===atlasNav(campaign)&&keepAtlas())return
 if(wasAdmin||campaign?.administrator){
  if(wasAdmin!==!!campaign?.administrator){
   navigateAdmin('overview')
   document.querySelectorAll('dialog[open]').forEach(d=>d.close())
  }
  if(dispatch)render()
  return
 }
 if(effectsChanged && dispatch && !npc)render();
 else if(page===1&&!npc&&$('dashBody'))$('dashBody').innerHTML=dashboardBody();
 return
 }
 }
}
function dashItems(items,actions){
 return items.map(item=>{
 if(item.type==='heading')return '<h1>'+esc(item.text)+'</h1>';
 if(item.type==='text')return copy(item.text);
 if(item.type==='meter'){
 const pct=item.max>0?clamp(num(item.value)/item.max*100,100):0;
 return line(item.label,item.value+' / '+item.max+' '+(item.unit||''))+'<div class="meter"><i style="width:'+pct+'%"></i></div>'
 }
 if(item.type==='action')return actions?btn('dashAction:'+item.ref,esc(item.label),'primary'):'';
 return line(item.label,item.value)
 }).join('')
}
function activityStack(block){

 const icons=['M3 20l11-11m-5-5 4-2 9 9-4 4-5-6-3 3-4-4z','M12 22V10m0 6C3 16 2 9 2 5c6 0 10 4 10 11zm0-4C12 5 16 2 22 2c0 5-4 10-10 10z','M12 6Q7 2 2 4v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15','M3 21l6-6m-4-4 8 8m-5-5L19 3l3-1-1 4-10 11M4 20l-1-1','M3 4h15v11H9l-5 4v-4H3zM8 9h5m6-1h3v11h-3v3l-5-3h-3','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12zM17 2v8m-4-4h8','M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM4 2v4M2 4h4']

 const names=['crafting','beannu','studying','training','socializing','recreation','arcana'];
 return '<div class="activityStack">'+block.items.map(item=>{
  if(item.type!=='action'||!Number.isInteger(item.ref))return '';
  const tile=item.tile||{},i=names.indexOf(tile.icon);
  const path=icons[i]||'M12 2L22 12 12 22 2 12Z M8 12h8M12 8v8';
  const valid=Number.isFinite(tile.done)&&Number.isFinite(tile.target)&&tile.target>0;
  const progress=valid?esc(tile.done+' / '+tile.target+' h')+'<i><u style="width:'+clamp(100*tile.done/tile.target,100)+'%"></u></i>':'';
  return '<button type="button" data-act="dashAction:'+item.ref+'"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg><strong>'+esc(tile.title||item.label)+'</strong><small>'+esc(tile.hint||'')+'</small><b>'+progress+'</b><em aria-hidden="true">›</em></button>'
 }).join('')+'</div>'
}
const shopBlock=()=>campaign?.tabs.find(t=>t.key==='shops')?.blocks[0]
const shopPeople=()=>campaign?.tabs.find(t=>t.key==='directory')?.blocks[0]?.people||[]
// Equipment dashboard. Only item IDs, positions and attunement are stored in presets.
let eqFocus=8,eqPick='',eqFilter='',eqDrag='',eqPreset=''
const eqItems=()=>by('inventory').map(r=>r.v)
const eqPlan=()=>worn(eqItems())
const eqSlot=n=>eqItems().find(v=>yes(v.equipped)&&where(v)===n)
const eqBlock=()=>campaign?.tabs.find(t=>t.key==='equipment')?.blocks[0]
const eqActive=()=>!npc&&(local||eqBlock())
const eqPresets=()=>a.presets18||[]
function eqQuick(){
 const plan=eqPlan(),att=plan.filter(p=>p.attuned),count=plan.filter(p=>p.slot!==carried).length
 return '<div class="eqQuick"><div class="eqStats">'+[[count+' / 17','Slots filled'],[att.length+' / '+limit4(),'Attuned'],[plan.length-count,'Carried']].map(([n,l])=>'<span><b>'+n+'</b>'+l+'</span>').join('')+'</div>'+
 [8,9,10,11].map(n=>'<div>'+gearSlots[n]+'<strong>'+esc(eqSlot(n)?.itemname||'Empty')+'</strong></div>').join('')+
 '<h3>Attuned items</h3>'+ (att.map(p=>'<p>◆　'+esc(p.name)+'</p>').join('')||'None')+'</div>'
}
function eqTile(n){
 const v=eqSlot(n)
 return '<button type="button" data-act="eqSlot:'+n+'" data-place="'+n+'" class="eqTile '+(v?'filled ':'')+(eqFocus===n?'focus':'')+'"><small>'+gearSlots[n]+(yes(v?.attuned)?' ◆':'')+'</small>'+esc(v?.itemname||'＋ Empty')+'</button>'
}
function eqList(){
 return by('inventory').filter(({v})=>[v.itemname,v.itemtype,v.properties].join(' ').toLowerCase().includes(eqFilter.trim().toLowerCase())).map(({v,i})=>
 '<button type="button" draggable="true" data-draggear="'+esc(v.id3)+'" data-act="eqPick:'+i+'" class="'+(v.id3===eqPick?'focus':'')+'">'+esc(v.itemname)+'<small>'+esc([v.itemtype,yes(v.equipped)?gearSlots[where(v)]:'',yes(v.attuned)?'◆ Attuned':yes(v.requires)?'Needs attunement':''].filter(Boolean).join(' · '))+'</small></button>').join('')||copy('No matching items.')
}
function eqDetails(v){
 const i=rows.findIndex(r=>r[1]===v)
 return '<div class="eqDetails"><h3>'+esc(v.itemname)+'</h3>'+copy([v.properties,v.itemcontent].filter(Boolean).join('\n'))+
 (v.mods4||[]).map(m=>copy([types4[m.t]||'Bonus',m.target,m.text,m.beh,m.value].filter(x=>x!=null&&x!=='').join(' · '))).join('')+
 '<div class="flex wrap">'+(!yes(v.equipped)||where(v)!==eqFocus?btn('eqAssign:'+i,'Assign · '+gearSlots[eqFocus],'primary'):'')+
 (yes(v.equipped)?btn('eqRemove:'+i,'Unequip')+(yes(v.requires)?btn('eqTune:'+i,yes(v.attuned)?'Unattune':'Attune'):''):'')+
 btn('row:'+i,'Edit item')+'</div></div>'
}
function equipmentView(){
 const plan=eqPlan(),car=plan.filter(p=>p.slot===carried),pick=eqItems().find(v=>v.id3===eqPick)
 const old=eqBlock()?.legacy||[]
 const presets=eqPresets()
 if(!presets.some(p=>p.id===eqPreset))eqPreset=presets[0]?.id||''
 return '<article class="eq18"><div class="flex wrap"><h2>Equipment</h2><span>'+ (plan.length-car.length)+' / 17 slots filled　·　◆ '+plan.filter(p=>p.attuned).length+' / '+limit4()+' attuned</span>'+btn('eqInventory','Open Inventory ›','push')+'</div>'+
 '<div class="eqTools">'+(presets.length?'<select id="eqPreset" aria-label="Equipment preset">'+presets.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===eqPreset?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select>'+btn('eqApply','Apply preset','primary')+btn('eqReplace','Update')+btn('eqDelete','Delete'):'')+btn('eqSave','＋ Save preset')+'</div>'+
 (old.length&&!a.legacyGearReviewed?'<details><summary>Previous equipment list · '+old.length+'</summary>'+old.map(x=>copy(x.slot+' · '+x.name)).join('')+btn('eqImport','Review matches')+btn('eqHide','Hide list')+'</details>':'')+
 '<div class="eqGrid"><div><h3>Worn equipment</h3><div class="eqBody">'+silhouette(plan,eqFocus)+Array.from({length:10},(_,i)=>eqTile(i)).join('')+'</div>'+
 '<div class="eqPair">'+eqTile(10)+eqTile(11)+'</div><h3>Rings</h3><div class="eqRings">'+[12,13,14,15,16].map(eqTile).join('')+'</div>'+
 '<div data-place="17" class="eqCarry '+(eqFocus===17?'focus':'')+'"><div class="flex"><h3>Carried items</h3>'+btn('eqSlot:17','＋ Assign carried item','push')+'</div>'+
 car.map(p=>btn('eqCarry:'+rows.findIndex(r=>r[1].id3===p.id),esc(p.name)+(p.attuned?' ◆':''))).join('')+copy('Active without using a worn slot. Attunement requirements still apply.')+'</div></div>'+
 '<aside><h3>'+gearSlots[eqFocus]+'</h3>'+copy('Choose an item and assign it, or drag it onto a slot.')+
 '<input type="search" placeholder="Search inventory…" id="eqSearch" value="'+esc(eqFilter)+'"><div id="eqList">'+eqList()+'</div>'+
 (pick?eqDetails(pick):'')+btn('eqNew','＋ Add inventory item')+'</aside></div></article>'
}
// Evaluate the proposed equipment with the normal modifier engine, without applying HP or resource changes.
function eqValidate(plan){
 const saved={rows,mods4,logs4}
 try{
  rows=structuredClone(rows)
  writePlan(eqItems(),plan)
  sync4(true)
  const total=plan.filter(p=>p.attuned).length,cap=limit4()
  if(total>cap)throw Error('This combination needs '+total+' attunement slots and provides '+cap+'. Unattune an item or update the preset.')
 }finally{rows=saved.rows;mods4=saved.mods4;logs4=saved.logs4}
}
function eqCommit(plan){
 eqValidate(plan);writePlan(eqItems(),plan);changed()
}
function eqStamp(){return JSON.stringify([id,eqItems(),eqPresets()])}
async function eqAsk(title,body,ok){
 const before=eqStamp(),owner=pc
 const result=await ask5(title,body,ok)
 if(result&&(owner!==pc||before!==eqStamp()))throw Error('Equipment changed. Review it and try again.')
 return result
}
async function eqAssign(v,slot,tune=yes(v.attuned)){
 if(!v||!eqItems().includes(v)||!gearSlots[slot])return
 const old=slot===carried?null:eqSlot(slot)
 if(old&&old!==v&&!await eqAsk('Replace '+gearSlots[slot]+'?',copy('Unequip '+old.itemname+(yes(old.attuned)?' and end its attunement':'')+' to equip '+v.itemname+'?'),'Replace'))return
 eqFocus=slot;eqPick=v.id3
 eqCommit(place(eqPlan(),v,slot,tune))
}
async function eqEquip(v,tune=false){
 if(yes(v.equipped))return eqRemove(v)
 let slot=v.place18
 if(!Number.isInteger(slot)||!gearSlots[slot]){
  const answer=await eqAsk('Equip '+v.itemname,copy('Choose a location. This item will remember your choice.')+'<label>Location<select name="place">'+gearSlots.map((n,i)=>'<option value="'+i+'" '+(i===carried?'selected':'')+'>'+n+(i!==carried&&eqSlot(i)?' · '+esc(eqSlot(i).itemname):'')+'</option>').join('')+'</select></label>','Equip')
  if(!answer)return
  slot=Number(answer.get('place'))
 }
 return eqAssign(v,slot,tune)
}
function eqRemove(v){eqCommit(eqPlan().filter(p=>p.id!==v.id3))}
async function eqActions(cmd,n,v){
 const presets=eqPresets(),p=presets.find(x=>x.id===eqPreset)
 switch(cmd){
 case 'eqOpen':case 'eqInventory':
  lock3.clear();query='';show3='';page=cmd==='eqOpen'?1:0;tab=2;selectedTab=page?'equipment':'';render();return
 case 'eqNew':return edit('inventory',-1,'Equipment')
 case 'eqSlot':eqFocus=n;eqPick=n===carried?'':eqSlot(n)?.id3||'';break
 case 'eqCarry':eqFocus=carried;eqPick=v.id3;break
 case 'eqPick':eqPick=v.id3;break
 case 'eqAssign':return eqAssign(v,eqFocus)
 case 'eqRemove':return eqRemove(v)
 case 'eqTune':return eqCommit(eqPlan().map(x=>x.id===v.id3?{...x,attuned:!x.attuned}:x))
 case 'eqSave':{
  const fd=await eqAsk('Save equipment preset','<label>Preset name<input name="name" maxlength="60" required></label>'+copy('Includes worn items, carried gear and current attunement.'),'Save')
  if(!fd)return
  const name=String(fd.get('name')).trim()
  if(!name||presets.some(x=>norm3(x.name)===norm3(name)))throw Error('Choose a unique preset name.')
  eqPreset=uid();a.presets18=[...presets,{id:eqPreset,name,plan:eqPlan()}];return changed()
 }
 case 'eqApply':{
  eqValidate(p.plan)
  const names=p.plan.map(x=>gearSlots[x.slot]+' · '+eqItems().find(v=>v.id3===x.id).itemname+(x.attuned?' ◆':''))
  const removed=eqPlan().filter(x=>!p.plan.some(y=>y.id===x.id)).map(x=>x.name)
  if(await eqAsk('Apply '+p.name+'?',copy('Switch equipment and attunement together. ◆ marks attuned items.')+copy(names.join('\n'))+copy(removed.length?'Unequip · '+removed.join(', '):''),'Apply preset')){
   eqPick='';eqCommit(p.plan)
  }return
 }
 case 'eqReplace':case 'eqDelete':{
  const del=cmd==='eqDelete'
  if(!await eqAsk((del?'Delete ':'Overwrite ')+p.name+'?',copy(del?'Your inventory stays unchanged.':'Save the current equipment and attunement in this preset.'),del?'Delete':'Overwrite'))return
  if(del)a.presets18=presets.filter(x=>x!==p);else p.plan=eqPlan()
  return changed()
 }
 case 'eqHide':a.legacyGearReviewed=true;return changed()
 case 'eqImport':{
  let plan=eqPlan();const notes=[],used=new Set()
  for(const x of eqBlock().legacy){
   const found=eqItems().filter(v=>norm3(v.itemname)===norm3(x.name)),slot=gearSlots.indexOf(x.slot),item=found[0]
   if(found.length!==1||slot<0||used.has(item.id3)||(slot!==carried&&eqSlot(slot)&&eqSlot(slot)!==item)){
    notes.push('Skipped · '+x.name);continue
   }
   used.add(item.id3);plan=place(plan,item,slot,yes(item.attuned));notes.push(x.slot+' · '+x.name)
  }
  if(await eqAsk('Review previous equipment',copy('Only unique inventory matches are linked. No items will be created.')+copy(notes.join('\n')),'Link matches'))eqCommit(plan)
  return
 }
 }
 const list=$('eqList'),y=list?.scrollTop||0
 $('dashBody').innerHTML=dashboardBody()
 if($('eqList'))$('eqList').scrollTop=y
}
document.addEventListener('input',e=>{if(e.target.id==='eqSearch'){eqFilter=e.target.value;$('eqList').innerHTML=eqList()}})
document.addEventListener('change',e=>{if(e.target.id==='eqPreset')eqPreset=e.target.value})
document.addEventListener('dragstart',e=>{
 const tile=e.target.closest('[data-draggear]');if(!tile)return
 eqDrag=tile.dataset.draggear;e.dataTransfer.setData('text/plain','Parthas equipment');e.dataTransfer.effectAllowed='move'
})
function eqEnd(){eqDrag='';document.querySelectorAll('.eqDrop').forEach(x=>x.classList.remove('eqDrop'))}
document.addEventListener('dragend',eqEnd)
document.addEventListener('dragover',e=>{
 if(!eqDrag)return
 const tile=e.target.closest('[data-place]')
 document.querySelectorAll('.eqDrop').forEach(x=>{if(x!==tile)x.classList.remove('eqDrop')})
 if(tile){e.preventDefault();tile.classList.add('eqDrop')}
})
document.addEventListener('drop',async e=>{
 const tile=e.target.closest('[data-place]');if(!tile||!eqDrag)return
 e.preventDefault();const v=eqItems().find(x=>x.id3===eqDrag);eqEnd()
 try{await eqAssign(v,Number(tile.dataset.place))}catch(err){notify(err.message)}
})

import {atlasView,atlasQuick,atlasContext,atlasFocus} from './atlas.js'
import {adminDestination} from './management.js'
function atlasNav(c){
 return JSON.stringify(c?.administrator?c.tabs[0]?.blocks[0]?.sections?.map(x=>[x.key,x.title]):c?.tabs?.map(x=>[x.key,x.title]))
}
function keepAtlas(){
 if(!document.getElementById('atlasFrame')||!campaign)return false
 const a=campaign.administrator
 const m=campaign.tabs[0]?.blocks[0]
 if(a?activeAdmin()!=='atlas':selectedTab!=='atlas'||page!==1||npc)return false
 const d=a?m.sections.find(x=>x.key==='atlas')?.items:campaign.tabs.find(t=>t.key==='atlas')?.blocks[0]
 if(!d||d.error)return false
 // Refresh action bindings without replacing the frame or resetting a draft.
 dashboardBody()
 const notice=document.getElementById('atlasNotice')
 if(notice)notice.textContent=dashboardStatus||(a&&m.message)||''
 return true
}
function dashboardBody(){
 const atlasPacket=campaign
 const map6=campaign?.administrator?campaign.tabs[0].blocks[0].sections.find(x=>x.key==='atlas')?.items:campaign?.tabs.find(t=>t.key==='atlas')?.blocks[0]
 atlasContext(map6,who5,campaign?.id,(kind,key,admin)=>{
 if(admin){
 adminDestination(kind,key)
 navigateAdmin(kind==='shops'?'shop_edit':'npc_edit')
 }else if(kind==='shops'){shopChange('psOpen',key);selectedTab='shops'}
 else{directoryChange('ndPick',key,true);selectedTab='directory'}
 render()
 })
 if(campaign?.administrator){
  const packet=campaign
  return administrator({...packet.tabs[0].blocks[0],version:packet.version},dashItems,dashboardStatus,(ref,data)=>{
   if(waiting||campaign!==packet)throw Error('Dashboard changed. Refresh and try again.')
   const raw=JSON.stringify([JSON.stringify(data)])
   if(raw.length>4096)throw Error('Shorten the entry or use bulk import from GM Notes.')
   const payload='f'+raw.split('').map(x=>x.charCodeAt(0).toString(16).padStart(4,'0')).join('')
   sendDashboard(packet.version+' '+ref+' '+payload)
  },page=>{navigateAdmin(page);render()})
 }
 shopSession(campaign?.id)
 loadDirectory(who5,campaign?.id)
 if(selectedTab==='directory')queueMicrotask(()=>restoreDirectory())
 const tabs=local?[{key:'equipment',title:'Equipment',blocks:[{layout:'equipment'}]}]:campaign?.tabs||[],index=tabs.findIndex(t=>t.key===selectedTab);
 const title=t=>[t.icon,t.title].filter(Boolean).join(' ');
 const style=t=>' style="--accent:'+(/^#[0-9a-f]{6}$/i.test(t.accent)?t.accent:'#efd19a')+'"';
 const nav='<div class="dashNav">'+btn('dashTab:0','Quick View',index<0?'active':'')+
 tabs.map((t,i)=>btn('dashTab:'+(i+1),esc(title(t)),index===i?'active':'')).join('')+
 btn('dashSync','↻ Refresh','push flat')+'</div>'+copy(dashboardStatus);
 if(!tabs.length)return nav+empty(campaign?'No visible campaign modules.':'Waiting for Parthas Core. Register this PC through the GM handout, then refresh.');
 if(index<0)return nav+'<div class="dashGrid">'+tabs.map((t,i)=>'<article class="dashSummary"'+style(t)+'><h2>'+esc(t.blocks?.[0]?.layout==='kodami'?'Kodami Calendar':title(t))+'</h2><section>'+(t.key==='bestiary'?beastQuick(t.blocks[0],beastUser()):t.key==='atlas'?atlasQuick(t.blocks[0]):t.blocks?.[0]?.layout==='kodami'?calendarQuick(t.blocks[0].calendar):t.blocks?.[0]?.layout==="directory"?directoryQuick(t.blocks[0]):t.blocks?.[0]?.layout==="shops"?shopQuick(t.blocks[0]):t.blocks?.[0]?.layout==="equipment"?eqQuick():dashItems(t.quick,false))+'</section>'+btn('dashTab:'+(i+1),'Open '+esc(t.title)+' →','primary')+'</article>').join('')+'</div>';
 const tab=tabs[index];
 if(tab.key==='bestiary')return nav+beastView(tab.blocks[0],false,(ref,data)=>{
 if(waiting||campaign!==atlasPacket)throw Error('Refresh the Bestiary and try again.')
 const raw=JSON.stringify([JSON.stringify(data)])
 selectedTab='downtime'
 sendDashboard(campaign.version+' '+ref+' f'+raw.split('').map(x=>x.charCodeAt(0).toString(16).padStart(4,'0')).join(''))
 },beastUser())
 if(tab.key==='atlas')return nav+atlasView(map6,false,(ref,data)=>{
 if(waiting||campaign!==atlasPacket)throw Error('Refresh the Atlas and try again.')
 const raw=JSON.stringify([JSON.stringify(data)])
 if(raw.length>4096)throw Error('Shorten your Atlas entry.')
 sendDashboard(campaign.version+' '+ref+' f'+raw.split('').map(x=>x.charCodeAt(0).toString(16).padStart(4,'0')).join(''))
 })
 if(tab.key==="equipment")return nav+equipmentView();
 if(tab.blocks[0]?.layout==="shops"){
  queueMicrotask(()=>animateShops(dashboardMotion()))
  return nav+shopView(shopBlock(),shopPeople(),campaign.id)
 }
 if(tab.blocks[0]?.layout==="directory"){
  const stores=shopBlock()?.shops||[]
  return nav+directoryView({...tab.blocks[0],people:shopPeople().map(p=>({...p,stores:stores.filter(s=>s.keepers.some(k=>k.key===p.id))}))})
 }
 if(tab.blocks[0]?.layout==='kodami')return nav+calendarView(tab.blocks[0].calendar);
 if(tab.blocks.some(b=>b.layout==='activities')){
  return nav+tab.blocks.map(b=>b.layout==='activities'?activityStack(b):'<div class="dashGrid"'+style(tab)+'><article><h2>'+esc(b.title)+'</h2>'+dashItems(b.items,true)+'</article></div>').join('')
 }
 return nav+'<div class="dashGrid"'+style(tab)+'>'+tab.blocks.map(block=>'<article><h2>'+esc(block.title)+'</h2>'+dashItems(block.items,true)+'</article>').join('')+'</div>'
}
function dashboard(){
 const b=state.pc.fields;
 const prior=['gift','mastery','hours','project','progress','bank','fruit'].some(k=>b[k]&&b[k]!=='0');
 return '<div id="dashBody">'+dashboardBody()+'</div>'+(prior?'<details><summary>Previous sheet records · separate from Core</summary>'+legacyDashboard()+'</details>':'')
}
async function sendDashboard(command){
 if(waiting||!dispatch)return;
 const status=text=>{dashboardStatus=text;if(!keepAtlas()&&$('dashBody'))$('dashBody').innerHTML=dashboardBody()};
 status('Waiting for Core…');
 waiting=setTimeout(()=>{waiting=null;status('No confirmation. Refresh and check your progress before retrying.')},7000);
 try{await dispatch.post({characterId:id,content:(campaign?.administrator?'!padmin ':'!pdash ')+id+' '+command})}
 catch(e){clearTimeout(waiting);waiting=null;status('Send failed. Refresh to check progress.')}
}
// Render only declared controls. API labels and defaults are plain text.
function dashboardForm(item){
 const spec=item.form, dialog=document.createElement('dialog');
 dialog.className='ask5';
 dialog.innerHTML='<form method="dialog"><div class="title"><h1>'+esc(item.label)+'</h1></div><div class="dashFields" style="display:grid;gap:10px"></div><div role="alert" style="color:#ffafa2"></div><div class="foot"><button type="button">Cancel</button><button class="primary" type="submit">'+esc(spec.submit||'Confirm')+'</button></div></form>';
 const form=dialog.firstChild, container=form.querySelector('.dashFields');
 if(spec.preview)container.insertAdjacentHTML("beforeend",'<div class="ga">'+fruitPreview(spec.preview)+"</div>");
 const inputs=spec.fields.map((f,i)=>{
  const label=document.createElement('label');
  const el=document.createElement(['select','textarea'].includes(f.type)?f.type:'input');
  if(el.tagName==='INPUT')el.type=f.type;
  if(f.type==='text'&&f.value!=null)el.value=f.value
  el.name='field'+i;el.required=!!f.required;
  if(f.type==='select')for(const o of f.options)el.add(new Option(o.label,o.value));
  if(f.type==='number'){el.min=f.min??-1000000;el.max=f.max??1000000;el.step=f.step||1}
  if(f.value!=null&&["number","select"].includes(f.type))el.value=f.value;
  if(['text','textarea'].includes(f.type))el.maxLength=f.maxLength||80;
  label.textContent=f.label;
  if(f.type==='checkbox'){label.style.display='flex';el.style.width='auto';label.prepend(el)}
  else label.append(el);
  container.append(label);
  return el
 });
 return new Promise(resolve=>{
  let payload=null;
  form.querySelector('button').onclick=()=>dialog.close();
  form.onsubmit=e=>{
   e.preventDefault();
   const values=inputs.map(el=>el.type==='checkbox'?el.checked:el.value.trim());
   const bad=inputs.find((el,i)=>el.required && values[i]==='');
   const error=form.querySelector('[role=alert]');
   if(bad){error.textContent='Enter a value for '+spec.fields[inputs.indexOf(bad)].label+'.';bad.focus();return}
   const raw=JSON.stringify(values);
   if(raw.length>4096){error.textContent='Please shorten the form entries.';return}
   payload='f'+raw.split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
   dialog.close()
  };
  dialog.onclose=()=>{dialog.remove();resolve(payload)};
  document.body.append(dialog);dialog.showModal();
  (inputs.find(el=>el.type==='text')||inputs[0])?.focus()
 })
}
async function dashAction(ref,tools=false){
 const packet=campaign,tab=packet?.tabs.find(t=>t.key===selectedTab);
 const item=tab?.blocks.flatMap(b=>b.items).find(x=>x.type==='action'&&x.ref===ref);
 if(!item||waiting)return;
 let suffix='';
 if(item.form){
  const payload=await dashboardForm(item);
  if(!payload)return;
  suffix=' '+payload
 }else if(item.amount||item.confirm){
 const spec=item.amount;
 const answer=await ask5(item.label,(tab.key==='shops'?'<div style="white-space:pre-line">'+esc(item.confirm)+'</div>':copy(item.confirm))+(spec?'<label>Hours · up to '+num(spec.max)+'<input name="hours" required type="number" min="'+num(spec.step)+'" step="'+num(spec.step)+'" max="'+num(spec.max)+'" value="'+num(spec.step)+'"></label>':''),'Confirm');
 if(!answer)return;
 if(spec)suffix=' '+Number(answer.get('hours'))
 }
 if(packet!==campaign)return notify('Campaign data changed. Review the new values.');
 if(tools)expectTools(packet.version)
 return sendDashboard(packet.version+' '+ref+suffix)
}

function legacyDashboard(){
 const b=state.pc.fields,mastery=num(b.mastery),tier=[0,25,50,75,100,150,200,300,400,500,750,1000].filter(v=>mastery>=v).length-1,h=(8*(tier+1)+Math.max(0,Math.floor((mastery-1000)/250))*8)/(yes(b.fruit)?2:1);
 const snapshot=Object.keys(apiAttrs).filter(k=>/^pth01_(period|detail|left|gift|rank|mastery|training|stamp)$/.test(k));
 return '<div class="split">'+panel('Beannú','<h1>'+esc(b.gift||'Unnamed gift')+'</h1>'+line('Mastery',mastery)+line('Rank',rankNames[tier]||'Nascent')+line('Training',num(b.bank)+' / '+h+' h')+'<div class="meter"><i style="width:'+clamp(num(b.bank)/h*100,100)+'%"></i></div>'+line('Next increase',5+Math.floor((num(b.pt2_intelligence)-10)/2)),gear('Beannú'))+panel('Downtime',line('Available',num(b.hours)+' h')+line('Current project',b.project||'—')+copy(b.progress),gear('Downtime'))+'</div>'+panel('Campaign data',snapshot.length?snapshot.map(k=>line(k.slice(6),apiAttrs[k])).join(''):empty('No Parthas Mod data received. The two panels above are independent sheet records.'))
}
let book6=[],saved6=false,adapter6=false,loading6=false;
const schol6={A:'Abjuration',C:'Conjuration',D:'Divination',E:'Enchantment',V:'Evocation',I:'Illusion',N:'Necromancy',T:'Transmutation'};
const str6=x=>['number','string'].includes(typeof x)?String(x).trim():'';
function clean6(x){
 let s=str6(x).replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,' ');
 for(let n=0;n<5&&s.includes('{@');n++)s=s.replace(/\{@([\w]+)\s+([^{}]*)\}/g,(_,k,v)=>{
 const [first,second,third]=v.split('|');
 return /^scale/.test(k)?third||first:k==='dc'?'DC '+first:k==='hit'?'+'+first:k==='atk'||k==='atkr'?({rs:'Ranged spell attack',ms:'Melee spell attack'}[first]||first):k==='actSave'?first.toUpperCase()+' save':third||first
 });
 return s.replace(/\{@h\}/g,'Hit: ').replace(/\{@actSaveFail\}/g,'Failed save: ').replace(/\{@actSaveSuccess\}/g,'Successful save: ').replace(/\{@actSaveSuccessOrFail\}/g,'Either outcome: ').replace(/\{@actTrigger\}/g,'Trigger: ').trim()
}
function prose6(x){
 if(Array.isArray(x))return x.map(prose6).filter(Boolean).join('\n');
 if(!x||typeof x!=='object')return clean6(x);
 if(x.rows)return [x.caption,x.colLabels?.join(' · '),...x.rows.map(r=>prose6(r.row||r).replaceAll('\n',' · '))].filter(Boolean).join('\n');
 return [clean6(x.name),prose6(x.entries||x.items||x.entry||x.result||x.text)].filter(Boolean).join(' — ')
}
function spell6(record){
 const x=record?.Vetoolscontent||record,d=record?.data||{};
 if(!x||typeof x!=='object'||!(d.Category==='Spells'||x.level!=null&&(x.school||x.entries)&&!x.className))return;
 const name=clean6(record.name||x.name),raw=x.level??d.Level,j=/cantrip/i.test(raw)?0:Number(raw);
 if(!name||!Number.isInteger(j)||j<0||j>9)return;
 const r=x.range||{},dist=r.distance||{},c=x.components||{},duration=Array.isArray(x.duration)?x.duration:[],body=prose6(x.entries)||clean6(record.content||d['data-description']),higher=prose6(x.entriesHigherLevel)||clean6(d['Higher Spell Slot Desc']);
 const format=(n,u)=>[n,u+(n>1&&!/s$/.test(u)?'s':'')].filter(Boolean).join(' ');
 const reach=dist.amount?dist.amount+' '+(dist.type==='feet'?'ft.':dist.type||''):cap(dist.type||r.type||'');
 const txt=JSON.stringify(x.entries||[]),damage=txt.match(/\{@damage ([^}|]+)/i),heals=!damage&&(x.miscTags?.includes('HL')||/heal/i.test(d['Damage Type']||''));
 const healing=heals&&txt.match(/\{@dice ([^}|]+)/i);
 const scale=JSON.stringify(x.entriesHigherLevel||[]).match(/\{@scale(?:dice|damage) [^|}]+\|[^|}]+\|([\dd]+)[|}]/i);
 const save=str6(d.Save||x.savingThrow?.[0]);
 let diceText=str6(d.Damage||damage?.[1]||healing?.[1]).replace(/\s/g,'');
 try{if(diceText)formula(diceText)}catch{diceText=''}
 const up=scale?.[1]||'',sk=x.scalingLevelDice?.scaling;
 const item={spellname:name,school6:clean6(d.School||schol6[x.school]||x.school),source6:clean6(x.source||d.Source),ritual6:+!!(x.meta?.ritual||d.Ritual==='Yes'),components6:clean6(d.Components||[c.v?'V':'',c.s?'S':'',c.m?'M':''].filter(Boolean).join(', ')),material6:clean6(d.Material||c.m?.text||c.m),classes6:clean6(d.Classes),
 spellcastingtime:clean6(d['Casting Time']||(Array.isArray(x.time)?x.time:[]).map(t=>format(t.number,t.unit==='bonus'?'bonus action':t.unit||'action')+(t.condition?' · '+t.condition:'')).join(' or ')),
 spellrange:clean6(d.Range||(!r.type||['point','special'].includes(r.type)?reach:'Self · '+reach+' '+r.type)),
 spellduration:((d.Concentration==='Yes'||duration.some(y=>y.concentration))&&!/^concentration/i.test(d.Duration||'')?'Concentration · ':'')+clean6(d.Duration||duration.map(y=>y.type==='instant'?'Instantaneous':y.type==='timed'?(y.concentration?'Up to ':'')+format(y.duration.amount,y.duration.type):cap(y.type||'')).join(' or ')),
 spelldescription:body+(higher&&!body.includes(higher)?'\n\n'+higher:''),spellsave:save.slice(0,3).toUpperCase(),
 spellhit6:x.spellAttack?.includes('R')?'Ranged':x.spellAttack?.includes('M')?'Melee':/melee|ranged/i.test(d.Attack||'')?cap(d.Attack.toLowerCase().split(' ')[0]):'None',
 spelldamage:diceText,spelldamagetype:heals?'Healing':x.damageInflict?.length>1&&(/chromatic orb|dragon.s breath/i.test(name)||/choose (?:one|a) (?:of the following )?damage type/i.test(body))?x.damageInflict.map(x=>cap(String(x))).join(' | '):clean6(d['Damage Type']||cap(x.damageInflict?.length===1?x.damageInflict[0]:'')),heal51:+!!heals,addmod6:+!!(heals&&/spellcasting ability modifier/i.test(body)),up6:up,scale6:j===0&&sk&&diceText?sk:null};
 return {j,v:item}
}
function read6(text){
 const s=text.trim();
 if(/^(?:\[|\{)/.test(s))return JSON.parse(s);
 const list=[];
 for(const line of s.split(/\r?\n/)){
 if(!line.startsWith('JSON_DATA[`data/spells/spells-'))continue;
 const match=line.match(/^JSON_DATA\[`data\/spells\/spells-[^`]+`\]\s*=\s*JSON\.parse\((.*)\);?\s*$/);
 if(!match)continue;
 try{const pack=JSON.parse(JSON.parse(match[1]));if(Array.isArray(pack.spell))list.push(...pack.spell)}catch{}
 }
 if(!list.length)throw Error('No embedded spell data found. Use a Jumpgate userscript with JSON_DATA or spell JSON.');
 return {spell:list}
}
function recordKey6(z){return norm3(z.v.spellname)+'|'+z.j}
function collection6(raw){
 const result=[],seen=new Set();
 for(const record of Array.isArray(raw)?raw:Array.isArray(raw?.spell)?raw.spell:Array.isArray(raw?.spells)?raw.spells:[raw]){
 let z;try{z=spell6(record)}catch{continue}
 if(!z)continue;
 const key=recordKey6(z)+'|'+norm3(z.v.source6);
 if(Array.isArray(raw)||!seen.has(key)){seen.add(key);result.push(z)}
 }
 return result.sort((a,b)=>a.v.spellname.localeCompare(b.v.spellname)||Number(b.v.source6==='XPHB')-Number(a.v.source6==='XPHB'))
}
function storage6(data){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('parthas-spells-v1',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('local');
 req.onerror=()=>reject(req.error);
 req.onsuccess=()=>{const db=req.result,tx=db.transaction('local',data?'readwrite':'readonly'),store=tx.objectStore('local'),user=who5||'local';
 const op=data?store.put(data,user):store.get(user);
 tx.oncomplete=()=>{db.close();resolve(op.result)};tx.onabort=()=>{db.close();reject(tx.error)}}
 })
}
function label6(){return (book6.length?book6.length+' spells · '+(saved6?'saved locally':'session only'):'No local spell library')+(adapter6?' · Journal adapter connected':'')}
function status6(){document.querySelectorAll('.status6').forEach(e=>e.textContent=label6())}
async function load6(){
 if(loading6)return;loading6=true;
 try{const data=await storage6();if(Array.isArray(data)&&!book6.length){book6=data;saved6=true;status6()}}catch{}
}

function importFile6(){
 const el=document.createElement('input');el.type='file';el.accept='.js,.json,.txt';
 el.onchange=async()=>{try{
 const file=el.files[0];if(!file)return;
 const payload=read6(await file.text()),data=collection6(payload);
 if(!data.length)return bridge31(payload);
 modal('Load spell library',copy(data.length+' spells from '+file.name+'. Replaces only your local search library. No spells will be added to '+name()+' until you select them. The file is read locally as text.'),()=>{
 book6=data;saved6=false;status6();storage6(data).then(()=>{saved6=true;status6()}).catch(()=>notify('Storage unavailable. Library loaded for this session.'));setTimeout(()=>picker6(),0)
 },'Load library')
 }catch(err){notify(err.message)}};el.click()
}
function picker6(data=book6,q='',once=false){
 if(!data.length)return notify('Choose Load library and select your Better20 .user.js or a spell JSON file.');
 const existing=new Set(rows.filter(([t])=>t.startsWith('pcspell-')).map(([t,v])=>norm3(v.spellname)+'|'+(Number(t.split('-')[1])||0)));
 const picks=new Map(),target=pc,source=[...new Set(data.map(x=>x.v.source6).filter(Boolean))].sort(),single=data.length===1;
 const opts=xs=>xs.map(x=>'<option>'+esc(x)+'</option>').join('');
 modal(once?'Review spell import':'Spell library',copy('Add to '+name()+'. Each selection adds a new copy. Existing spells stay unchanged.')+'<div class="filters6"><input id="q6" type="search" placeholder="Search by name or school" value="'+esc(q)+'"><select id="lvl6" aria-label="Level"><option value="">All levels</option>'+opts([0,1,2,3,4,5,6,7,8,9])+'</select><select id="src6" aria-label="Source"><option value="">All sources</option>'+opts(source)+'</select></div><div class="line"><small id="count6"></small><span id="picked6"></span></div><div id="results6"></div>'+ '<div class="forms">'+input(['job7','Assign class',['',...classes7()]],{})+input(['ability7','Casting ability',['Main',...stats]],{})+(npc&&yes(a.daily8)?input(['limit8','Casts per day each (0 = at will)',N],{}):'')+'</div>',fd=>{
 if(npc&&(!Number.isInteger(num(fd.get('limit8')))||num(fd.get('limit8'))<0))throw Error('Enter whole daily uses.');if(!picks.size)throw Error('Select a spell first.');
 if(target!==pc)throw Error('The active character changed. Reopen the spell browser.');
 let count=0;
 for(const i of picks.values()){
 const {j,v}=data[i],t='pcspell-'+(j||'cantrip');
 
 rows.push([t,{...structuredClone(v),id3:uid(),spellprepared:0,always7:0,job7:fd.get('job7'),ability7:fd.get('ability7'),...(npc?{book8:yes(a.daily8)?'Daily':'Slots',max8:num(fd.get('limit8')),used8:0}:{})}]);count++
 }
 if(!count)throw Error('Select at least one spell.');
 page=0;tab=1;query=show3='';filter=0;if(npc)a.showbook='1';changed();notify('Added '+count+' spell'+(count===1?'':'s'))
 },'Add selected');
 let limit=40;
 const count=()=>{$('picked6').textContent=picks.size+' selected';dlg.querySelector('.primary').disabled=!picks.size};
 function draw(){
 const query=norm3($('q6').value),level=$('lvl6').value,src=$('src6').value;
 const found=data.map((x,i)=>i).filter(i=>{const {j,v}=data[i];return (!src||src===v.source6)&&(!level||+level===j)&&norm3(v.spellname+' '+v.school6).includes(query)});
 $('count6').textContent=found.length+' matches';
 $('results6').innerHTML=found.slice(0,limit).map(i=>{
 const z=data[i],v=z.v,key=i,known=existing.has(recordKey6(z));
 if(single&&!$('results6').dataset.loaded){picks.set(key,i);$('results6').dataset.loaded='1'}
 return '<div class="result6"><input type="checkbox" aria-label="'+esc(v.spellname+' '+v.source6)+'" data-pick6="'+i+'" '+(picks.get(key)===i?'checked':'')+'><details '+(single?'open':'')+'><summary>'+esc(v.spellname)+' <small>'+esc(v.source6)+' · '+(z.j?'Level '+z.j:'Cantrip')+(known?' · Add another copy':'')+'</small></summary>'+copy(spellText(v))+'</details></div>'
 }).join('')+(found.length>limit?'<button type="button" id="more6">More results</button>':'');
 if($('more6'))$('more6').onclick=()=>{limit+=40;draw()};count()
 }
 $('results6').onchange=e=>{if(!e.target.hasAttribute('data-pick6'))return;const i=+e.target.dataset.pick6,k=i;if(e.target.checked)picks.set(k,i);else picks.delete(k);
 for(const el of $('results6').querySelectorAll('[data-pick6]'))el.checked=picks.get(+el.dataset.pick6)===+el.dataset.pick6;count()};
 for(const k of ['q6','lvl6','src6'])$(k).oninput=()=>{limit=40;draw()};
 draw();$('q6').focus()
}
function store6(raw){
 const c=raw.character||raw,attrs=c.attribs||c.attributes||c;
 const parse=x=>{try{return typeof x==='string'?JSON.parse(x):x}catch{return null}};
 let s=Array.isArray(attrs)?attrs.find(x=>x.name==='store')?.current:attrs.store||attrs;
 s=parse(s?.current??s);
 const dict=s?.integrants?.integrants;if(!dict)return [];
 const result=[],list=Object.values(dict).filter(x=>x&&x._enabled!==false);
 const kids=x=>{const ids=parse(x?.childIDs);return Array.isArray(ids)?ids.map(k=>dict[k]).filter(Boolean):[]};
 for(const x of list.filter(x=>x.type==='Spell')){
 const atk=kids(x).find(y=>y.type==='Attack')||list.find(y=>y.type==='Attack'&&((x._id&&y.sourceID===x._id)||(!y.sourceID&&y.name===x.name)));
 const d=[...kids(x),...kids(atk)].find(z=>['Damage','Healing'].includes(z.type));
 const up=kids(d).find(z=>z.type==='Upcasting'&&z.target==='$._diceCount'&&+z.level===1);const j=Number(x.level||0);if(!x.name||!Number.isInteger(j)||j<0||j>9)continue;
 result.push({j,v:{spellname:x.name,source6:str6(x.source)||'Roll20',school6:str6(x.school),components6:str6(x.components)||['verbal','somatic','material'].filter(k=>x.components?.[k]).map(k=>k[0].toUpperCase()).join(', '),spellcastingtime:str6(x.castingTime),spellrange:str6(x.range),spellduration:str6(x.duration),spelldescription:clean6(x.description),spellprepared:+!!x._prepared,always7:+!!x.alwaysPrepared,spelldamage:d?.diceSize?(d._diceCount||1)+String(d.diceSize).replace(/^(\d)/,'d$1')+(Number(d._bonus)?sign(Number(d._bonus)):''):Number(d?._bonus)?String(Number(d._bonus)):'',addmod6:+(d?.ability==='auto'),up6:up&&d?.diceSize&&Number(up.value)?String(Number(up.value))+String(d.diceSize).replace(/^(\d)/,'d$1'):'',heal51:+(d?.type==='Healing'),spelldamagetype:d?.type==='Healing'?(d.isTemp?'Temporary hit points':'Healing'):str6(d?.damageType),spellsave:str6(atk?.save?.saveAbility).slice(0,3).toUpperCase(),spellhit6:!atk?.autoHit&&/spell attack/i.test(atk?.attack?.type||'')?(/melee spell attack/i.test(x.description||'')?'Melee':'Ranged'):'None'}})
 }
 return result
}
function dice6(v){
 let f=str6(v.spelldamage);
 if(v.scale6&&v.scale6[1]===f){
 for(const [lvl,scaled] of Object.entries(v.scale6))if(+lvl<=numkey(npc?'pc6caster_level':'pt2_level'))f=scaled
 }
 if(f&&yes(v.addmod6)&&casting7(v))f+=sign(mod(casting7(v)));
 return f
}
function hit6(v){
 const hit=(casting7(v)?mod(casting7(v))+pb():numkey('pc6spell_attack_bonus'))+fx('Spell attack')+sum4(23,'Spell attack')+fx('Attack')-2*exhaust();
 const roll={atkname:v.spellname,p8mode:'yes',kind:'Spell attack',atkbonus:hit-fx('Spell attack')-sum4(23,'Spell attack')-fx('Attack')+2*exhaust(),dmgbase:dice6(v),dmgtype:v.spelldamagetype,atkrange:v.spellrange,atk_desc:v.spelldescription,p8threshold:20,id3:v.id3};
 return doCheck(roll.atkname,hit,roll)
}
function offer6(raw,hint=''){
 if(dlg.open){notify('Close the current editor before importing a spell.');return}
 const z=collection6(raw);
 if(z.length)return picker6(z,'',true);
 const query=str6(hint).replace(/\s*\((?:2014|2024)\)$/,'');
 if(query&&book6.length)return picker6(book6,query);
 notify(query?'Received '+query+'. Load a spell library to match names.':'No spell record received.')
}
function drop6(e){
 const x=e?.dropData;if(!x||!/^spells?$/i.test(x.categoryName||''))return;
 offer6(x,x.pageName)
}
function connect6(){
 load6();if(parent===window||!dispatch)return;
 const channel=new MessageChannel();port8=channel.port1;
 channel.port1.onmessage=({data})=>{
 if(data?.op==='ready'){adapter6=data.enabled!==false;status6();if(!dlg.open&&(npc||page===2))render()}
 if(data?.op==='list8'&&data.character===id)return find8(data.items,m=>port8.postMessage({...m,op:'pick8'}));
 if(data?.op==='monster'&&data.character===id){try{review8(data.monster,[...collection6(data.spells||[]),...book6])}catch(e){notify(e.message)}return}
 if(data?.op==='spell'&&data.character===id)try{
 if(dlg.open){notify('Finish the open dialog and retry the drop.');return}
 offer6(data.spell||{},data.title)
 }catch(err){notify(err.message)}
 };
 parent.postMessage({kind:'parthas-spells-81',character:id},'https://app.roll20.net',[channel.port2])
}
function saveDamage91(v){
 return !!(v.spelldamage&&v.spellsave&&!/^(none|—)$/i.test(v.spellsave)&&!yes(v.heal51)&&!/heal|temporary hit points/i.test(v.spelldamagetype||''))
}
function spellPack91(v){
 const f=formula(dice6(v)),extra=fx('Damage');
 return riders51({actor:name(),effects:sources31(['Damage']),parts:[{f:f+(extra?sign(extra):''),type:v.spelldamagetype,source:v.spellname}]})
}
async function rollSpell6(v){
 const f=formula(dice6(v));
 if(/heal|temporary hit points/i.test(v.spelldamagetype||'')||yes(v.heal51)){
 const {values,msg}=await dice({spell:f});return post(v.spellname,face(values[0],false,'spell')+' '+plain(v.spelldamagetype),msg)
 }
 return damage(spellPack91(v))
}

function bridge31(raw){
 const data=store6(raw);
 if(data.length)return picker6(data,'',true);
 if(raw?.spell||raw?.Vetoolscontent||raw?.data?.Category==='Spells'||raw?.school||Array.isArray(raw)){
 const lib=collection6(raw);if(lib.length)return picker6(lib,'',true)
 }

 const source=raw.character||raw,attrs=source.attribs||raw;
 const map=Array.isArray(attrs)?Object.fromEntries(attrs.filter(x=>x?.name&&x.current!=null).map(x=>[x.name,x.current])):attrs;
 const out=[],group=new Map(),found=new Set(rows.map(([t,v])=>t+'|'+norm3(entryName(v)||v.spellname)));
 const text=x=>typeof x==='string'||typeof x==='number'?String(x).trim():'';
 let skipped=0;
 function take(t,v){
  const title=v.spellname||entryName(v),k=t+'|'+norm3(title);
  if(!title||found.has(k)||rows.some(([s,z])=>s===t&&norm3(z.spellname||entryName(z))===norm3(title))){skipped++;return}
  found.add(k);out.push([t,v])
 }
 for(const x of Array.isArray(raw)?raw:[raw]){
  const d=x?.data;if(!d||!(d.Category==='Spells'||x.Vetoolscontent?.level!=null))continue;
  const j=Number(d.Level??x.Vetoolscontent?.level);
  if(!Number.isInteger(j)||j<0||j>9||!text(x.name))continue;
  take('pcspell-'+(j||'cantrip'),{spellname:text(x.name),spellrange:text(d.Range),spellcastingtime:text(d['Casting Time']),spellduration:(d.Concentration==='Yes'?'Concentration · ':'')+text(d.Duration),spellsave:text(d.Save),spelldamage:text(d.Damage),spelldamagetype:text(d['Damage Type']),spelldescription:text(x.content||d['data-description'])})
 }
 for(const [k,val] of Object.entries(map)){
  const m=/^repeating_(spell-(?:cantrip|[0-9])|npcaction(?:-l|-m)?|npcbonusaction|npcreaction|npctrait)_(.+?)_(spellname|spellcastingtime|spellrange|spellduration|spellsave|spelldamage|spelldamagetype|spelldescription|spellprepared|spellconcentration|name|attack_tohit|attack_range|attack_damage2?|attack_damagetype2?|description|desc)$/i.exec(k);
  if(!m)continue;
  const id=m[1]+'_'+m[2];if(!group.has(id))group.set(id,[m[1],Object.create(null)]);
  group.get(id)[1][m[3]]=text(val?.current??val)
 }
 for(const [t,v] of group.values()){
  if(t.startsWith('spell-')&&v.spellname){
   const sp={};for(const k of ['spellname','spellcastingtime','spellrange','spellduration','spellsave','spelldamage','spelldamagetype','spelldescription','spellprepared'])sp[k]=v[k]||'';
   if(v.spellconcentration==='Yes')sp.spellduration='Concentration · '+sp.spellduration;
   take('pc'+t.replace(/-0$/,'-cantrip'),sp)
  }else if(npc&&v.name){
   if(t==='npctrait')take('traits',{name:v.name,description:v.description||v.desc,source:'Other'});
   else{
    const prefix=t.endsWith('-l')?'Legendary · ':t.endsWith('-m')?'Mythic · ':'';
    const hit=/^[+-]?\d+$/.test(v.attack_tohit||'');
    take('attack',{atkname:prefix+v.name,atk_desc:v.description||v.desc||'',p8cat:({npcbonusaction:'bonus',npcreaction:'reaction'})[t]||'action',atkrange:v.attack_range||'',atkbonus:hit?num(v.attack_tohit):0,p8mode:hit?'yes':'no',dmgbase:v.attack_damage||'',dmgtype:v.attack_damagetype||'',dmg2base:v.attack_damage2||'',dmg2type:v.attack_damagetype2||''})
   }
  }
 }
 if(!out.length)throw Error(skipped?'All matching entries already exist.':'No compatible '+(npc?'NPC or spell':'spell')+' records found. Try an OGL export or Better20 spell handout JSON.');
 modal('Review Better20 entries',copy('Append to '+name()+'. Existing entries and base statistics stay unchanged. Skipped duplicates: '+skipped)+copy(out.map(([t,v])=>(t.startsWith('pcspell')?'Spell · ':t==='traits'?'Trait · ':'Action · ')+(v.spellname||entryName(v))).join('\n')),()=>{
  rows.push(...out);if(out.some(([t])=>t.startsWith('pcspell'))){a.showLevels=1;if(npc)a.showbook='1'}
  page=0;tab=out.some(([t])=>t.startsWith('pcspell'))?1:0;query=show3='';filter=0;changed()
 },'Add '+out.length+' entries')
}
$('bridgefile').onchange=async()=>{
 try{const f=$('bridgefile').files[0];if(f)bridge31(JSON.parse((await f.text()).replace(/^\uFEFF/,'')))}
 catch(e){notify(e.message)}finally{$('bridgefile').value=''}
};

function settings(){return (npc?'':panel('Calendar',motionMenu()+copy('Saved for this player in this browser. Follow device respects reduced motion.')))+panel('Editor layout',copy('Hybrid uses tabs for inventory, features and settings. Saved in this browser.')+selector5())+(npc?'':panel('Character settings',copy('Encumbrance, coins, attunement, proficiency rounding and conditions.'),gear('Preferences')))+'<div class="split">'+panel('Sheet type',segment(['Character','NPC'],+npc,'type')+copy('Character and NPC records are stored separately. Switching keeps both.')+btn('browse8','Recover NPC from Better20','flat')+btn('nimport8','Import monster file','flat'))+panel('Character files','<div class="flex wrap">'+btn('import','Import JSON','primary')+btn('export','Export backup')+'</div>'+copy('Accepts Roll20 2024 or 2014 PC exports and Parthas Beacon backups. Review the result before replacing any data.'))+'</div>'+panel('Beacon connection',line('Status',connected)+line('Roll20 character',hostName||'Local preview')+line('Build','Parthas 1.1 · SDK 0.3.0')+copy('Edits save automatically when connected. Local previews are temporary. Use Export backup before leaving a local preview.'))}
function render(){
 if(!campaign?.administrator||!['npc_edit','shop_edit'].includes(activeAdmin()))closeManagement()
 if(campaign?.administrator){
  selectedTab='administrator'
  $('app').innerHTML='<div id="dashBody">'+dashboardBody()+'</div>'
  return
 }
 bind();sync4();if(npc&&page===1)page=0;const y=scrollY;
 $('app').innerHTML='<header>'+tree+'<strong>PARTHAS</strong><nav>'+pages.slice(0,npc?1:2).map((p,i)=>btn('page:'+i,p,i===page?'active':'')).join('')+'</nav><div class="right"><span id="status">'+esc(connected)+'</span>'+btn('save','Save','flat')+'</div></header><main><div class="flex wrap toolbar">'+segment(['Public','Whisper GM'],+whisper,'whisper')+segment(['Normal','Advantage','Disadvantage','Query'],mode,'mode')+btn('page:2',svg('gear')+' Sheet settings','flat')+'</div>'+(page===1?dashboard():page===2?settings():npc?monsterView():pcView())+'</main>';
 search();resize31();tips4();window.scrollTo(0,y)
}
function search(){document.querySelectorAll('[data-search]').forEach(e=>{const hide=!e.dataset.search.toLowerCase().includes(query.toLowerCase());e.style.display=hide?'none':'';if(e.nextElementSibling?.matches('.detail'))e.nextElementSibling.style.display=hide?'none':''})}
const check='?',long='~',N='#',abilities=['none',...stats],training=['None','Proficient','Expertise'],slots9=Array.from({length:9},(_,i)=>['pc6lvl'+(i+1)+'_slots_total','Level '+(i+1)+' slots',N]);
const casting=[['casting','Spell ability',['',...stats]],['pc6spell_save_dc','DC if no ability',N],['pc6spell_attack_bonus','Attack if no ability',N],['pc6caster_level','Caster level',N],['pc6pt6manual','Override class slots',check],...slots9];
const senseFields=['Darkvision','Blindsight','Tremorsense','Truesight'].map((t,i)=>['sense12'+i,t+' (ft)',N]);
const forms={
 Identity:[['name','Display name'],['pronouns7','Pronouns'],['pt2_species','Species'],['pt2_background','Background'],['xp7','XP',N],['initExtra','Initiative bonus',N],['avatar','Roll20 portrait URL']],
 Classes:Array.from({length:13},(_,i)=>[['job9'+i,'Class '+(i+1),['none',...Object.keys(classes9)]],['rank9'+i,'Level',N],['track9'+i,'Subclass '+(i+1)]]).flat(),
 Abilities:stats.flatMap(k=>[['pt2_'+k,cap(k),N],['pt2_'+k+'_saving_throw_prof','Save proficiency',check],[k+'SaveExtra','Additional save bonus',N],['','']]),
 Skills:skills.flatMap(([k,s])=>[[k+'_prof',s,training],[k+'_misc','Extra bonus',N]]),
 Senses:[...senseFields,['pt3_senses','Other senses',long]],Defense:[['pt2_ac','Armor class',N],['pt2_speed','Speed (ft)'],['pt3_defenses','Resistances, vulnerabilities and immunities',long]],
 Conditions:[['pt3_conditions','Active conditions',long]],Proficiencies:[['pt3_training','Weapons, armor and languages',long]],
 Currency:['pp','gp','ep','sp','cp'].map(k=>[k+'11',k.toUpperCase(),N]),Notes:[['pt3_text4','Notes',long]],Spellcasting:casting,
 Beannú:[['gift','Gift'],['mastery','Mastery',N],['bank','Training hours',N],['fruit','Blessing fruit',check]],Downtime:[['hours','Available hours',N],['project','Current project'],['progress','Progress',long]],
 Monster:[['damage51','Chat damage',['Roll on click','Reveal in attack card','Show immediately']],['initExtra','Initiative bonus',N],['name','Name'],['kind','Size, type and alignment'],['pt2_ac','Armor class',N],['pt2_maxhp','Average HP',N],['dice','Hit dice'],['pt2_speed','Speed'],['cr','Challenge'],['pt2_pb','Proficiency',N],['pt3_training','Skills and languages',long],['pt3_senses','Senses',long],['pt3_defenses','Defenses',long],['pt3_conditions','Conditions',long],['hideskills','Hide skill list',check],['showbook','Show spellcasting',check],['hidespells','Hide spells',check],...Object.entries(cats).flatMap(([k,t])=>[['show'+k,'Show empty '+t,check],['hide'+k,'Hide '+t,check]])],
 pool:[['qtyname','Name'],['qty','Remaining',N],['qtymax','Maximum',N],['qtywhen','Recharge',['manual','short','long','one']]],
 toolkit:[['toolname','Tool'],['ability','Ability',['ask',...stats.map(cap)]],['training','Training',['Proficient','Expertise','None']],['extra','Extra bonus',N]],
 inventory:[['itemname','Item'],['itemtype','Type'],['itemcount','Quantity',N],['itemweight','Unit weight (lb)',N],['cost','Cost'],['location','Container'],['equipped','Equipped',check],['attuned','Attuned',check],['properties','Properties'],['itemcontent','Description',long]],
 traits:[['name','Name'],['source','Source'],['source_type','Source detail'],['uses','Remaining',N],['limit','Maximum',N],['recharge','Recharge',['','short','long']],['description','Description',long]],
 spell:[['spellname','Spell'],['job7','Class (optional)'],['ability7','Casting ability',['Main',...stats]],['source6','Source'],['school6','School'],['components6','Components'],['material6','Material'],['ritual6','Ritual',check],['spellhit6','Spell attack',['None','Ranged','Melee']],['addmod6','Add casting modifier',check],['up6','Extra dice per higher slot'],['level','Level',Array.from({length:10},(_,i)=>String(i))],['spellcastingtime','Casting time'],['spellrange','Range'],['spellduration','Duration'],['spellsave','Save'],['spelldamage','Damage'],['spelldamagetype','Type (use | for choices)'],['heal51','Healing (skip damage effects)',check],['spellprepared','Prepared',check],['always7','Always prepared',check],['spelldescription','Description',long]],
 attack:[['atkname','Name'],['p8cat','Section',Object.keys(cats)],['atkrange','Range'],['p8mode','Attack roll',['auto','yes','no']],['p8ability','Attack ability',abilities],['p8prof','Proficient',check],['atkbonus','Additional hit bonus',N],['p8magic','Magic bonus',N],['p8threshold','Critical threshold',N],['p8save','Save',['none',...stats.map(short)]],['p8dc','DC (0 uses spell DC)',N],['p8effect','Save effect'],...['dmg','dmg2'].flatMap((k,i)=>[[k+'base','Damage '+(i+1)+' dice'],[k+'type','Type (use | for choices)'],['p8stat'+(i+1),'Damage ability',abilities],['p8flat'+(i+1),'Flat bonus',N],[k+'custcrit','Extra critical dice'],['','']]),['atk_desc','Description',long]]
};
[bio,story,traits].forEach((arr,j)=>forms[['About','Biography','Personality'][j]]=arr.map((s,i)=>['bio'+j+'field'+i,s,j?long:'']));
const dlg=$('editor');
function modal(title,body,apply,ok='Apply',del=null){
 dlg.classList.remove('npc81');dlg.innerHTML='<form><div class="title"><h1>'+esc(title)+'</h1>'+ico('cancel','close','Close')+'</div>'+body+'<div id="err" class="red"></div><div class="foot">'+(del?btn('delete','Delete','red'):'')+btn('cancel','Cancel','push')+'<button class="primary">'+esc(ok)+'</button></div></form>';
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();try{if(apply(new FormData(e.target))!==false)dlg.close()}catch(x){$('err').textContent=x.message}};
 if(del)dlg.querySelector('[data-act=delete]').onclick=async()=>{if(await ask5('Delete entry',copy('Delete this entry?'),'Delete')){dlg.close();del()}};
 dlg.showModal();dlg.scrollTop=0;
}
function input([k,t,type],v){
 if(!k)return '<div></div>';
 if(k==='brief'||k==='material6'||(!type&&String(v[k]??'').length>44))type=long;
 const val=v[k]??'',sel=Array.isArray(type);
 return '<label class="'+(type===long?'full':'')+'">'+esc(t)+(type===long?'<textarea name="'+k+'">'+esc(val)+'</textarea>':sel?'<select name="'+k+'">'+type.map((o,i)=>{const p=type===training?i:o;return '<option value="'+esc(p)+'" '+(String(p)===String(val)?'selected':'')+'>'+esc(options3(t,k,o)||(type===training?o:cats[o]||({one:'Short +1 / long full',short:'Short or long rest',long:'Long rest',ask:'Ask each roll'})[o]||cap(o))||'—')+'</option>'}).join('')+'</select>':'<input name="'+k+'" type="'+(type===N?'number':type===check?'checkbox':'text')+'" step="any" value="'+esc(val)+'" '+(type===check&&yes(val)?'checked':'')+'>')+'</label>'
}
function classRows(v){
 const root=dlg.querySelector('.forms');
 const rows=Array.from({length:13},(_,i)=>{
  const [job,level,track]=['job','rank','track'].map(key=>root.querySelector('[name="'+key+'9'+i+'"]'));
  const group=document.createElement('div');
  group.className='classLine';
  for(const field of [job,level,track]){
   const label=field.closest('label');
   field.setAttribute('aria-label',label.textContent.split(/\d/)[0].split('None')[0].trim()+' '+(i+1));
   group.append(field)
  }
  level.min=1;level.max=20;level.step=1;
  const remove=document.createElement('button');
  remove.type='button';remove.textContent='−';remove.setAttribute('aria-label','Remove class '+(i+1));
  group.append(remove);
  let previous=job.value;
  job.addEventListener('change',()=>{
   if(previous!=='none')v.subclasses9[previous]=track.value;
   previous=job.value;
   track.value=v.subclasses9[previous]||'';
   level.value=previous==='none'?'':level.value||1;
   refreshRows()
  });
  remove.onclick=()=>{
   const kept=values().filter((_,index)=>index!==i);
   fill(kept);
   rows[Math.max(0,Math.min(i,kept.length-1))].job.focus()
  };
  return {group,job,level,track,set(data){
   job.value=previous=data?.[0]||'none';
   level.value=data?.[1]||'';track.value=data?.[2]||''
  }}
 });
 root.classList.add('classRows');
 root.innerHTML='<div class="classLine"><span>Class</span><span>Level</span><span>Subclass</span></div>';
 for(const row of rows)root.append(row.group);
 root.insertAdjacentHTML('beforeend','<div class="classFoot"><button type="button">＋ Add class</button><span aria-live="polite"></span></div>');
 const add=root.querySelector('.classFoot button'),total=add.nextElementSibling;
 let count=13;
 function values(){return rows.slice(0,count).map(r=>[r.job.value,r.level.value,r.track.value])}
 function fill(items){
  count=Math.max(1,items.length);
  rows.forEach((row,i)=>row.set(items[i]));
  refreshRows()
 }
 function refreshRows(){
  rows.forEach((row,i)=>{
   row.group.hidden=i>=count;
   row.track.disabled=row.level.disabled=row.job.value==='none';
  });
  add.disabled=count>=rows.length;
  root.dispatchEvent(new Event('input',{bubbles:true}))
 }
 root.addEventListener('input',()=>{
  const sum=values().reduce((n,[job,level])=>n+(job==='none'?0:Number(level||1)),0);
  total.textContent='Total level   '+sum+' / 20';
  total.style.color=sum>20?'#ffafa2':''
 });
 add.onclick=()=>{if(count<rows.length){count++;refreshRows();rows[count-1].job.focus()}};
 fill(values().filter(([job])=>job!=='none'))
}
function edit(k,i=-1,category=null){
 const isRow=i>=0||category!==null,t=k.startsWith('pcspell-')?'spell':k;
 const base=isRow?(i>=0?rows[i][1]:{p8cat:category||'attack',p8threshold:20,itemcount:1,qty:1,qtymax:1}):(['Beannú','Downtime'].includes(k)?state.pc.fields:a);
 const v=structuredClone(base);if(t==='spell')v.level=Number(k.split('-')[1])||0;
 if(!npc&&isRow){
 if(i<0)Object.assign(v,{on:'1',factor:100,multiplier:1,level:t==='spell'?v.level:1,source:t==='traits'?category:'',group:t==='inventory'&&category==='Attunement'?'Equipment':category,requires:category==='Attunement'?'1':'0',name:t==='condition'?category:'',p8mode:category&&category!=='attack'?'no':'auto'});
 if(t==='inventory')v.factor??=100;if(t==='attack'&&!v.kind)v.kind=v.p8save&&v.p8save!=='none'?'Spell save':parseInt(v.atkrange)>5?'Ranged':'Melee';if(t==='traits')v.on??='1';if(t==='skill'&&i>=0)v.passive=a[v.key+'_passive'];
 if(t==='traits'){v.on??='1';const pool=by('pool').find(x=>x.v.owner===v.id3&&v.id3);if(pool){v.uses=pool.v.qty;v.limit=pool.v.qtymax}}
 }
 const fs=npc?forms[t]:form3(t,forms[t],v);let shown=fs;
 if(npc&&isRow){
 v.id3??=uid();
 if(t==='spell'){
 v.book8??=i<0&&yes(a.daily8)?'Daily':'Slots';
 shown=[...fs.filter(x=>!['spellprepared','always7'].includes(x[0])),['book8','Spell list',['Slots','Daily']],['max8','Casts per day (0 = at will)',N],['used8','Daily casts spent',N]]
 }
 if(t==='attack'){
 if(i<0){v.p8mode=category==='attack'?'yes':'no';v.p8cat=category||'action'}
 shown=[...fs.map(x=>x[0]==='p8cat'?['p8cat','Section',['attack',...Object.keys(sections8)]]:x),['limit','Uses per day',N],['uses','Uses left',N],['cost8','Legendary cost',N]]
 }
 if(t==='traits'||t==='attack')shown=[...shown,['charge8','Recharge on d6 (0 = off)',N],['spent8','Needs recharge',check]]
 }
 if(k==='Classes'){
 v.subclasses9??={};
 if(v.job90&&v.sub7)v.subclasses9[v.job90]??=v.sub7;
 for(let j=0;j<13;j++)v['track9'+j]=v.subclasses9[v['job9'+j]]||''
 }

 modal((isRow?(i<0?'Add ':'Edit '):'')+cap(t),'<div class="forms">'+grid31(shown,v)+'</div>'+(!npc&&['inventory','effect'].includes(t)?'<section id="weaponFields" class="forms"></section><h2>Item modifiers</h2><div class="line"><select id="pick4">'+[...types4,'Flat bonus · Attack, Damage or other',...(t==='effect'?['Universal damage dice']:[])].map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select><button id="add4" type="button">＋ Add</button></div><div id="list4"></div>':''),fd=>{
  for(const [key,label,type] of shown)if(key)v[key]=type===check?(fd.has(key)?'1':'0'):type===N?num(fd.get(key)):String(fd.get(key)).trim();
  if(isRow){
   if(npc){
 for(const key of ['max8','used8','limit','uses','charge8','cost8'])if(v[key]!=null&&(v[key]<0||num(v[key])%1))throw Error('Use nonnegative whole numbers.');
 if(num(v.charge8)>6)throw Error('Recharge cannot exceed 6.');
 if(i<0&&v.limit&&!v.uses)v.uses=v.limit;
 if(!v.charge8)v.spent8=0;
 }
 if(!v[fs[0][0]])throw Error('Enter a name.');
   if(t==='attack'&&v.p8threshold===0)v.p8threshold=20;
   if(t==='attack'&&(v.p8threshold<1||v.p8threshold>20))throw Error('Critical threshold must be 1–20');
   if(t==='attack')for(const p of attack(v).parts){formula(p.f);if(p.crit)formula(p.crit)}
   if(v.partial)formula(v.partial);
 if(!npc&&['inventory','effect'].includes(t)){
 for(const m of v.mods4){
 if(m.t===31){m.dice51=formula(m.dice51);if(!/d/i.test(m.dice51))throw Error('Include dice, such as 1d6.')}
 if(m.t===6&&(!Number.isInteger(m.value)||m.value<1||m.value>20))throw Error('Critical value must be 1–20.');if(m.t===5&&value4(m)<0)throw Error('Attunement slots cannot be negative.');
 if(m.partial)formula(m.partial);
 if(m.t===9&&!m.qtyname||m.t===10&&!m.target||[2,13,16,17,18].includes(m.t)&&!m.text)throw Error('Complete the modifier name or resource.');
 }
 if(yes(v.weapon4))for(const p of attack(v.weaponData).parts){formula(p.f);if(p.crit)formula(p.crit)}
 }
 if(!npc)changes3(t,v);
   const entry=[t==='spell'?'pcspell-'+(num(v.level)||'cantrip'):k,v];
   const needsSlot=t==='inventory'&&eqActive()&&yes(v.equipped)&&!yes(base.equipped)
   const requestedAttune=needsSlot&&yes(v.attuned)
   if(needsSlot){v.equipped='No';v.attuned='No'}
   if(i>=0)rows[i]=entry;else rows.push(entry);
   if(needsSlot)queueMicrotask(()=>eqEquip(v,requestedAttune).catch(err=>notify(err.message)))
   if(t==='inventory'&&selectedTab==='equipment'){eqPick=v.id3;eqFilter=''}
   if(t==='spell'&&npc)a.showbook='1';if(t==='spell'&&!npc)a.showLevels=1;
  }else{
   if(k==='Preferences'&&(!Number.isInteger(v.attuneLimit)||v.attuneLimit<0))throw Error('Use a whole number for attunement');if(k==='Preferences'&&v.attuneLimit<by('inventory').filter(x=>yes(x.v.attuned)).length)throw Error('Unattune items before lowering the limit');if(k==='Classes'){
    const picks=Array.from({length:13},(_,i)=>['job','rank','track'].map(key=>v[key+'9'+i])).filter(([job])=>job&&job!=='none');
    for(let i=0;i<13;i++)[v['job9'+i],v['rank9'+i],v['track9'+i]]=picks[i]||['none',0,''];
    for(let j=0;j<13;j++)if(v['job9'+j]&&v['job9'+j]!=='none'&&!v['rank9'+j])v['rank9'+j]=1;
    for(let j=0;j<13;j++){
 const job=v['job9'+j];if(job&&job!=='none')v.subclasses9[job]=v['track9'+j];
 delete v['track9'+j]
 }
 v.sub7=v.subclasses9[v.job90]||'';
    const out=derive9(v);if(out.classmsg9||!out.pt2_level)throw Error(out.classmsg9||'Select a class.');
    Object.assign(v,out);gains4(v);
    if(!v.casting&&!v.pc6spell_save_dc)v.casting=/Wizard|Artificer/.test(v.job90)?'intelligence':/Paladin|Bard|Sorcerer|Warlock/.test(v.job90)?'charisma':/Druid|Cleric|Ranger/.test(v.job90)?'wisdom':'';
   }
   if(k==='Spellcasting'&&!yes(v.pc6pt6manual)){
    if(npc){for(let j=1;j<=9;j++)v['pc6lvl'+j+'_slots_total']=num(parthasSlots[clamp(Math.floor(v.pc6caster_level),20)]?.[j-1])}
    else Object.assign(v,derive9(v));
   }
   if(k==='About'&&!npc)v.lang3=v.bio0field11||'';Object.assign(base,v)
  }
  changed()
 },'Apply',i<0||!npc&&['attack','inventory','traits','master','effect','note'].includes(t)?null:()=>remove3(i));if(t==='Spellcasting'){casting91();return}if(!npc){decorate3(t);if(['inventory','effect'].includes(t))editor4(v);design5(t,v);
 if(k==='Classes')classRows(v);
 if(t==='inventory'){
 const {equipped,attuned}=dlg.querySelector('form').elements;
 const sync=()=>{if(!equipped.checked)attuned.checked=false;attuned.disabled=!equipped.checked;attuned.closest('label').title=equipped.checked?'':'Equip this item before attuning to it.'};
 equipped.addEventListener('input',sync);sync()
 }
 }else if(['attack','spell','traits','Spellcasting'].includes(t))npcSections81(t,v)
}
function formula(raw){
 const s=String(raw).replace(/\s/g,'');
 if(s.length>95||!/^[-+]?(?:\d{0,2}d[1-9]\d{0,3}|\d{1,5})(?:[+-](?:\d{0,2}d[1-9]\d{0,3}|\d{1,5}))*$/i.test(s))throw Error('Check dice formula: '+s);
 return s;
}
async function dice(expr){
 for(const f of Object.values(expr))formula(f);
 if(dispatch){
  const result=await dispatch.roll({rolls:expr});
  return {msg:result.messageId,values:Object.entries(expr).map(([k,f])=>{const r=result.results[k].results;if(!Number.isFinite(r.result))throw Error('Roll20 did not return a numeric roll');return {n:r.result,tip:f+' · '+(r.dice||r.rolls?.flatMap(x=>x.results)||[]).join(', ')}})}
 }
 if(!local)throw Error('Waiting for Beacon');
 return {values:Object.values(expr).map(f=>{let n=0;const d=[];for(const [,sg,count,size,flat] of f.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/ig)){let m=num(flat);if(size)for(let i=0;i<Number(count||1);i++){const x=1+Math.floor(Math.random()*size);m+=x;d.push(x)}n+=sg==='-'?-m:m}return {n,tip:f+' · '+d.join(', ')}})}
}
const plain=s=>esc(s).replace(/[{}@%[\]~]/g,'').replace(/\n/g,'<br>');
const cardButton='background:#204e40;color:#f8dfab;border:1px solid #558571;padding:5px 9px;border-radius:5px;font:bold 12px Arial;margin:3px 4px 0 0;cursor:pointer';
const badge52=(txt,gold=false)=>'<span style="display:inline-block;padding:2px 6px;margin:1px 2px;border-radius:5px;background:'+(gold?'#493d26;color:#ffe2a7':'#1b493d;color:#b7f2d8')+';font:bold 12px/16px Arial">'+plain(txt)+'</span>';
function part31(label,value,html=false){
 if(value===''||value==null)return '';
 if(!html&&['Mastery','Effect','Description'].includes(label)&&String(value).length>85){
 const ix=String(value).indexOf(' — ');
 return '<details style="margin:7px 0;padding:6px 8px;background:#14362d;border-radius:5px"><summary style="color:#ebce93;cursor:pointer;font-weight:bold">'+plain(ix>0?String(value).slice(0,ix):label)+'</summary><div style="margin:6px 0;color:#c4dbd0;line-height:1.55">'+plain(ix>0?String(value).slice(ix+3):value)+'</div></details>'
 }
 const metric=['Roll','Modifier','Mode','Save','Damage','Rider'].includes(label)||/^[-+0-9d ]+ · /i.test(String(value));
 const bits=String(value).split(' · ');
 const text=html?value:metric?bits.map(x=>badge52(x,label==='Modifier'||label==='Save')).join(' '):bits.length>1?'<b style="color:#c0e6d2">'+plain(bits.shift())+'</b><br>'+plain(bits.join(' · ')):plain(value);
 return '<div style="padding:7px 1px;border-bottom:1px solid #28483e;overflow-wrap:anywhere"><span style="color:#cfb37b;letter-spacing:1px;text-transform:uppercase;font:bold 10px/16px Arial;'+(metric?'display:inline-block;min-width:68px':'display:block;margin-bottom:3px')+'">'+plain(label)+'</span><span style="font:13px/18px Arial;color:#ebf4ef">'+text+'</span></div>'
}
function row52(p,i,r,bonus,sub){
 const label=p.source||(p.rider||i?'Rider':'Base damage');
 const die=(x,key,f)=>'<span title="'+esc(x.tip)+'" style="color:#b6ccbf">'+plain(f)+'</span> <span style="color:#7ab7a0">→</span> <b data-rollname="'+key+'" title="'+esc(x.tip)+'" style="color:#f3f7ec">'+x.n+'</b>';
 return '<div style="margin:7px 0;background:#102e27;border:1px solid #335548;border-left:3px solid '+(i?'#80c7ae':'#e4be75')+';padding:8px;border-radius:6px"><b style="float:right;font:bold 19px Georgia;color:#ffdf99;margin-left:6px">'+sub+'</b><b style="color:#f4e6c7">'+plain(label)+'</b><div style="margin:4px 0">'+badge52(p.type||'Untyped')+'</div>'+die(r,'d'+i,p.f)+(bonus?'<div style="border-top:1px dotted #547666;margin-top:5px;padding-top:5px">'+badge52('CRIT',true)+' '+die(bonus,'c'+i,p.crit)+'</div>':'')+'</div>'
}
function face31(r,key='',dim=false){
 const attr=key?' data-computed="true" data-rollname="'+key+'"':'';
 return '<span'+attr+' title="'+esc(r.tip||'')+'" style="display:inline-block;min-width:36px;text-align:center;font:bold '+(dim?'16':'22')+'px/34px Arial;color:'+(dim?'#a6afac;background:#303b36;border:1px solid #515f58':'#fff0c5;background:#20513f;border:1px solid #bb9b61')+';border-radius:6px;margin:2px;padding:2px 5px">'+num(r.n)+'</span>'
}
const face=(r,dim=false,k='')=>face31(r,k,dim);
function card31(who,title,result,caption,buttons,detail){
 return '<div style="background:#0a201b;color:#eaf4ee;border:1px solid #667551;border-radius:9px;overflow:hidden;font:13px/1.45 Arial,sans-serif;text-align:left;white-space:normal;overflow-wrap:anywhere"><div style="background:#12362c;padding:6px 11px;border-bottom:1px solid #42634f;color:#b9dbc7;font-size:11px">❧　'+plain(who)+'</div><div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:10px 11px;border-bottom:2px solid #bf9d60"><div style="flex:1;min-width:0"><div style="color:#f5d598;font:bold 16px/1.25 Georgia,serif">'+plain(title)+'</div>'+(caption?'<div style="font-size:12px;color:#c4dcd0;margin-top:4px">'+caption+'</div>':'')+(buttons||'')+'</div>'+(result?'<div style="text-align:right">'+result+'</div>':'')+'</div>'+(detail?'<details style="background:#0c241e"><summary style="padding:6px;cursor:pointer;text-align:center;color:#edd4a7;font-size:12px">Details</summary><div style="padding:0 12px 10px">'+detail+'</div></details>':'')+'</div>'
}
async function emit31(title,result,caption,detail,msg,localBtns='',chatBtns='',public4=false){
 const who=name();
 if(local)notify(title+' · '+(result.replace(/<[^>]*>/g,'').trim()||caption||'Chat preview'));
 if(dispatch)await dispatch.post({characterId:id,...(msg?{messageId:msg}:{}),content:card31(who,title,result,caption,chatBtns,detail),options:whisper&&!public4?{whisper:'gm'}:{}})
}
async function post(title,body,msg){
 if(msg&&body.includes('data-rollname'))return emit31(title,body,'','',msg);
 const long=body.length>95||body.includes('<br>');
 return emit31(title,'',long?'':body,long?body:'',msg)
}
function sources31(targets){
 if(npc)return [];
 return [...mods4.filter(m=>m.t===30&&targets.includes(m.target)).map(m=>m.source+' · '+m.target+' '+signed(m.value)),...rows.flatMap(([t,v])=>['effect','traits','inventory','condition'].includes(t)&&active3(t,v)&&!(t==='condition'&&yes(a.noConditions))?[1,2,3].filter(j=>targets.includes(v['fx'+j])&&num(v['delta'+j])).map(j=>entryName(v)+' · '+v['fx'+j]+' '+signed(v['delta'+j])):[])]
}
function riders51(pack){
 if(!pack.parts.length||npc)return pack;
 for(const m of active4(31)){
 const f=formula(m.dice51);
 pack.parts.push({source:m.source,rider:true,type:m.type51||pack.parts[0].type||'',f,crit:yes(m.double51)?(f.match(/[+-]?\d*d\d+/ig)||[]).join('').replace(/^\+/,''):''})
 }
 return pack
}
function damageMode51(){return a.damage51||'Roll on click'}
async function showDamage51(pack,crit,msg,base){
 let values=base;
 if(!values){
 const expr=plan31(pack,crit),r=await dice(expr);
 msg=r.msg;values=Object.fromEntries(Object.keys(expr).map((k,i)=>[k,r.values[i]]))
 }else if(crit){
 const extra=Object.fromEntries(Object.entries(plan31(pack,true)).filter(([k])=>k.startsWith('c')));
 if(Object.keys(extra).length){
 const r=await dice(extra);
 Object.keys(extra).forEach((k,i)=>values[k]=r.values[i])
 }}
 const draw=(critical)=>{
 const data=critical?values:Object.fromEntries(Object.entries(values).filter(([k])=>k.startsWith('d')));
 const out=breakdown31(pack,data,critical);
 const title=critical?'✦ Critical damage':'⚔ Damage';
 if(damageMode51()==='Show immediately'&&critical===crit)return '<div style="margin-top:6px;color:#e8cd92">'+title+' '+out.result+'</div><details><summary>Damage details</summary>'+out.detail.replace(/ data-rollname="c[0-9]+"/g,'')+'</details>';
 return '<details style="margin-top:6px"><summary style="'+cardButton+';display:list-item">'+title+' ▾</summary><div style="padding:6px">'+out.result+out.detail.replace(/ data-rollname="c[0-9]+"/g,'')+'</div></details>'
 };
 return {msg,html:(crit?draw(true):'')+draw(false)}
}
async function tracker51(value){
 if(!dispatch)return 'Preview only';
 const who=name(),characterId=id;
 try{
 const result=await dispatch.getTokens({characterId});
 const linked=(result.tokens||[]).filter(t=>t.id&&(!t.represents||t.represents===characterId));
 const selected=(result.selected||[]).filter(t=>t.id&&(t.represents===characterId||linked.some(x=>x.id===t.id)));
 const choices=selected.length?selected:linked;
 let token=choices[0];
 if(choices.length>1){
 const labels=choices.map((t,i)=>(i+1)+' · '+(t.name||who)+' ('+(t.left??'?')+', '+(t.top??'?')+')');
 const f=await ask5('Initiative · '+value,input(['choice','Choose a linked token',labels],{}),'Add to tracker');
 if(!f)return 'Tracker update canceled';
 token=choices[labels.indexOf(f.get('choice'))]
 }
 if(!token&&!await ask5('Initiative · '+value,copy('No linked token found. Add '+who+' as a custom turn?'),'Add custom turn'))return 'No token added';
 await dispatch.addToTracker(token?{tokenId:token.id,value}:{custom:{name:who},value});
 return 'Added to turn tracker · '+(token?.name||who)
 }catch(err){const message='Could not update tracker · '+String(err?.message||err);notify(message);return message}
}

function snap31(v){
 const x=attack(v);
 return riders51({parts:x.parts,actor:name(),effects:[...mods4.filter(m=>(m.t===0||m.t===1)&&x.parts.some(p=>p.stat===cap(m.target))).map(m=>m.source+' · '+(types4[m.t]||m.target)+' '+value4(m)),...sources31(['Damage',...x.parts.map(p=>p.stat).filter(Boolean)]),...(v.p8effect?[v.p8effect]:[]),...(npc?[]:masteryText(v).split('\n').filter(Boolean))]});
}
// Store only recent compact damage formulas as a fallback when the host omits data-args.
function cache52(characterId,msg,payload){
 if(!msg||!characterId)return;
 try{
 const key='parthas.damage52.'+characterId,now=Date.now();
 const arr=JSON.parse(localStorage.getItem(key)||'[]').filter(x=>now-x.at<1800000);
 if(payload)arr.unshift({at:now,msg,payload});
 localStorage.setItem(key,JSON.stringify(arr.slice(0,48)));
 return arr.find(x=>x.msg===msg)?.payload
 }catch{}
}
function packet52(pack){
 const bytes=new TextEncoder().encode(JSON.stringify([pack.parts.map(p=>[p.f,p.crit||'',p.type||'',p.source||'']),pack.effects||[]]));
 return 'r'+btoa(Array.from(bytes,x=>String.fromCharCode(x)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function nativeButton52(action,title,arg=''){
 return '<button type="button" data-sheet-action="'+action+'"'+(arg?' data-args="'+arg+'"':'')+' style="'+cardButton+'">'+title+'</button>'
}
function chatDamage(pack,crit=false,msg,v){
 if(!pack.parts.length)return '';

 const parent=String(v.id3||uid()).replace(/[^a-zA-Z0-9_-]/g,'')||uid();
 const child='damage-'+uid();
 const snapshot={parent,child,priv:whisper,packet:packet52(pack),critical:!!crit};
 cache52(id,child,snapshot);
 if(cache52(id,child)?.parent===parent){
 const make=(mode,text)=>'<button type="button" class="dnd-2024__roll-action" data-sheet-action="damage" data-args="'+mode+':I|'+parent+':I|'+child+'" style="'+cardButton+'">'+text+'</button>';
 return make('normal','⚔ Damage')+(crit?make('critical','✦ Crit damage'):'')
 }
 const arg=packet52({parts:pack.parts});
 cache52(id,msg,packet52(pack));
 const prefix=whisper?'pthprivate':'pth';
 return nativeButton52(prefix+'damage','⚔ Damage',arg)+(crit?nativeButton52(prefix+'critical','✦ Crit damage',arg):'')
}
function plan31(pack,crit){
 const parts=pack.parts;if(!Array.isArray(parts)||!parts.length)throw Error('Invalid damage');
 const expr={};parts.forEach((p,i)=>{expr['d'+i]=formula(p.f);if(crit&&p.crit)expr['c'+i]=formula(p.crit)});
 return expr
}
function breakdown31(pack,values,crit){
 let total=0,detail='';
 pack.parts.forEach((p,i)=>{
 const key='d'+i,bonus=values['c'+i],r=values[key],sub=r.n+(bonus?.n||0);
 total+=sub;
 detail+=row52(p,i,r,bonus,sub);
 });
 for(const label of pack.effects||[])detail+=part31('Effect',label);
 const tip=Object.values(values).map(x=>x.tip).join(' | ');
 return {title:crit?'Critical damage':'Damage',result:face31({n:total,tip}),detail}
}
const actions={parthasDamage:{description:'Roll damage from a Parthas attack card',method:async({dispatch:api,character,actionId},arg,crit,priv)=>{
 let data;
 if(arg?.startsWith('p5')){
 crit=arg[2];priv=arg[3];
 data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(arg.slice(4).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))))
 }else data=JSON.parse(decodeURIComponent(arg));
 const pack=Array.isArray(data)?{parts:data}:data;
 const rolls=plan31(pack,crit==='1'),out=await api.roll({rolls}),values={};
 for(const [k,f] of Object.entries(rolls)){
  const r=out.results[k].results;
  values[k]={n:num(r.result),tip:f+' · '+(r.dice||r.rolls?.flatMap(x=>x.results)||[]).join(', ')}
 }
 const card=breakdown31(pack,values,crit==='1');
 await api.post({characterId:character.id,actionId,messageId:out.messageId,options:priv==='1'?{whisper:'gm'}:{},content:card31(pack.actor||character.name,card.title,card.result,'','',card.detail)});
}}};
actions.pthrelax={description:'Spend a Relaxation Die',method:async({dispatch:api,character,actionId},arg)=>{
 const match=String(arg).match(/^([a-z0-9-]+)_([0-9-]+)_(?:-?\d+(?:\.\d+)?_)?([01])$/);
 if(!match)return;
 await api.post({characterId:character.id,actionId,content:'!prelax '+character.id+' '+match.slice(1).join(' ')})
}};
actions.damage={description:'Roll linked attack damage',method:async(ctx,...args)=>{
 const {dispatch:api,character}=ctx;
 const parts=args.join(':').split(':');
 const [mode,parent,child]=parts;

 if(mode?.startsWith('p5')||mode?.startsWith('%'))return actions.parthasDamage.method(ctx,...args);
 const snap=child?.startsWith('I|')&&cache52(character.id,child.slice(2));
 if(!snap||parent!=='I|'+snap.parent||child!=='I|'+snap.child||!['critical','normal'].includes(mode)||mode==='critical'&&!snap.critical){

 return api.post({characterId:character.id,options:{whisper:'gm'},content:card31(character.name,'Damage reference unavailable','','Roll a fresh attack in the original browser.','','')})
 }
 const route=(snap.priv?'pthprivate':'pth')+(mode==='critical'?'critical':'damage');
 return actions[route].method({...ctx,messageId:undefined},snap.packet)
}};
for(const priv of [false,true])for(const crit of [false,true]){
 const action=(priv?'pthprivate':'pth')+(crit?'critical':'damage');
 actions[action]={description:crit?'Roll critical damage':'Roll damage',method:async(ctx,arg)=>{
 const {character,dispatch:api,messageId}=ctx;
 let stage='read button';

 try{
 const cached=cache52(character.id,messageId);
 if(cached)arg=cached;
 if(!arg||!arg.startsWith('r'))throw Error('No damage argument');
 const [rows,effects]=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(arg.slice(1).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))));
 const pack={actor:character.name,effects,parts:rows.map(([f,crit,type,source])=>({f,crit,type,source}))};
 stage='roll damage';
 const rolls=plan31(pack,crit),out=await api.roll({rolls}),values={};
 for(const [k,f] of Object.entries(rolls)){
 const r=out.results[k].results;
 if(!Number.isFinite(r.result))throw Error('Missing result');
 values[k]={n:r.result,tip:f+' · '+(r.dice||r.rolls?.flatMap(x=>x.results)||[]).join(', ')}
 }
 stage='post result';
 const card=breakdown31(pack,values,crit);
 await api.post({characterId:character.id,messageId:out.messageId,options:priv?{whisper:'gm'}:{},content:card31(character.name,card.title,card.result,'','',card.detail)});

 }catch(e){

 await api.post({characterId:character.id,options:priv?{whisper:'gm'}:{},content:card31(character.name,'Damage unavailable','','Could not '+stage+'. Try a new attack card.','','')})
 }
 }}
}

async function attackCard31(v,result='',detail='',msg,crit=false,base=null,extraButton=''){
 const pack=snap31(v),x=attack(v);latest=pack;if(x.save&&!num(v.p8dc))for(const m of active4(23,'Spell DC'))detail+=part31(m.source,'Spell DC '+signed(m.value));
 detail+=part31('Save',x.save)+part31('Save effect',v.p8effect)+part31('Description',v.atk_desc)+part31('Mastery',npc?'':masteryText(v));
 for(const s of sources31(['Attack',...(v.kind==='Spell attack'?['Spell attack']:[])]))detail+=part31('Effect',s);
 for(const p of pack.parts)detail+=part31(p.source||(p.rider?'Rider':'Damage'),p.f+' · '+(p.type||'Untyped'));
 const caption=[crit?'✦ Critical hit':'',v.atkrange?plain(v.atkrange):'',!result?plain(x.save):''].filter(Boolean).join(' · ');
 const controls=pack.parts.length?btn('last','⚔ Damage','primary')+(crit?btn('crit','✦ Crit damage','primary'):''):'';
 let html=damageMode51()==='Roll on click'?chatDamage(pack,crit,msg,v):'';
 if(pack.parts.length&&damageMode51()!=='Roll on click'){
 const view=await showDamage51(pack,crit,msg,base);msg=view.msg;html=view.html
 }
 await emit31(v.atkname,result,caption,detail,msg,controls,html+extraButton)
}
async function doCheck(title,bonus,v=null,kind='check',ability=''){
 let m=mode;
 if(m===3){const x=await ask5(title,input(['mode','Roll mode',['Normal','Advantage','Disadvantage']],{}),'Roll');if(!x)return;m=['Normal','Advantage','Disadvantage'].indexOf(x.get('mode'))}
 const {key:abi,skill:sk,init,save:sv,candidates,ask}=situation4(title,v,kind,ability);
 const chosen=ask.length?await query4(ask):[];if(!chosen)return;
 const active=candidates.filter(z=>!z.situation||chosen.includes(z));
 trace4=new Set();
 if(v){mod(v.p8ability);if(v.kind==='Spell attack')sum4(23,'Spell attack');else sum4(24,v.kind||'Melee')}else if(sv)save3(abi);else if(sk)skill3(sk[0],abi);else mod(abi);
 if(init)sum4(12);
 if(kind==='tool')active4(18).filter(m=>norm3(m.text)===norm3(title.split(' · ')[0])).forEach(m=>trace4.add(m.source+' · Tool proficiency'));if(!v)bonus+=sv?sum4(25,abi):sum4(26,abi);
 if(sv)active4(14,abi).forEach(z=>trace4.add(z.source+' · Save proficiency'));
 const lines=[...trace4,...sources31(v?[cap(v.p8ability||'')]:sv?['Saves',short(abi)+' save',cap(abi)]:['Checks',cap(abi),...(sk?['Skills',sk[1]]:[]),...(init?['Initiative']:[])]),...active.map(z=>z.source+' · '+z.kind+(z.t===21?' '+z.value+' · '+z.where:''))];trace4=null;
 const adj=(n,where)=>active.filter(z=>z.t===21&&z.where===where).reduce((x,z)=>z.kind==='Minimum'?Math.max(x,z.value):z.kind==='Maximum'?Math.min(x,z.value):x+num(z.value),n);
 m=rollMode3(m,v?'attack':title==='Initiative'?'initiative':kind==='tool'?'check':kind,ability,active);
 const expr='1d20'+sign(Math.trunc(bonus)),requested=m?{first:expr,second:expr}:{first:expr};
 const pack=v&&snap31(v),combined=pack?.parts.length&&damageMode51()!=='Roll on click';
 if(combined)Object.assign(requested,plan31(pack,false));
 const {values:all,msg}=await dice(requested),vls=all.slice(0,m?2:1);
 const base=combined?Object.fromEntries(pack.parts.map((p,i)=>['d'+i,all[i+vls.length]])):null;
 const raw=vls.map(x=>x.n-Math.trunc(bonus));vls.forEach((x,i)=>x.n=adj(adj(raw[i],'Each Die')+bonus,'Total Roll'));
 const keep=(m===1&&vls[1].n>vls[0].n)||(m===2&&vls[1].n<vls[0].n)?1:0;
 let threshold=num(v?.p8threshold)||20;
 if(v)for(const z of active4(6)){threshold=z.kind==='Set'?num(z.value):threshold-num(z.value);lines.push(z.source+' · Critical '+threshold)}
 const crit=v&&raw[keep]>=Math.max(1,threshold);
 const result=vls.map((x,i)=>face31(x,i?'second':'first',i!==keep)).join(' ');
 const detail=lines.map(x=>part31('Source',x)).join('')+part31('Roll',raw.join(' / '))+part31('Modifier',sign(bonus))+(m?part31('Mode',m===1?'Advantage':'Disadvantage'):'');
 if(v){await attackCard31(v,result,detail,msg,crit,base,relaxationButton());return true}
 if(init){
 const status=await tracker51(vls[keep].n);
 return emit31(title,result,plain(status),detail,msg)
 }
 await emit31(title,result,m===1?'Advantage':m===2?'Disadvantage':'',detail,msg,'',relaxationButton())
}
async function damage(v,crit=false){
 const pack=v?.parts?v:snap31(v);if(!pack.parts.length)return;
 const expr=plan31(pack,crit),{msg,values}=await dice(expr);
 const out=breakdown31(pack,Object.fromEntries(Object.keys(expr).map((k,i)=>[k,values[i]])),crit);
 await emit31(out.title,out.result,'',out.detail,msg)
}
function backup(){
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({parthasVersion:2,state},null,2)],{type:'application/json'}));link.download='Parthas-'+name().replace(/[^\p{L}0-9-]+/gu,'_')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
$('file').onchange=async()=>{
 try{
 const f=$('file').files[0];if(!f)return;
 const raw=JSON.parse((await f.text()).replace(/^\uFEFF/,''));const full=raw.parthasVersion===2;
 const data=full?decode(raw.state):convert(raw),p=full?data.pc:data;
 if(!full){
 const b=p.fields;b.name=p.name;
 const cast=/Paladin|Bard|Sorcerer|Warlock/.test(b.job90)?'charisma':/Wizard|Artificer/.test(b.job90)?'intelligence':/Cleric|Druid|Ranger/.test(b.job90)?'wisdom':'';
 if(cast&&8+num(b.pt2_pb)+Math.floor((num(b['pt2_'+cast])-10)/2)===num(b.pc6spell_save_dc))b.casting=cast;
 b.initExtra=num(b.pt2_init)-Math.floor((num(b.pt2_dexterity)-10)/2);
 b.avatar=raw.character?.attributes?.avatar||'';
 for(const k of stats)b[k+'SaveExtra']=num(b['pt2_'+k+'_saving_throw'])-Math.floor((num(b['pt2_'+k])-10)/2)-(yes(b['pt2_'+k+'_saving_throw_prof'])?num(b.pt2_pb):0);
 }
 modal('Review import',line('Source',full?'Parthas backup':'Roll20 '+data.format)+line('Character',p.fields.name||'Unnamed')+line('Class',p.fields.pt2_class||'—')+line('HP / AC',(p.fields.pt2_hp||0)+' / '+p.fields.pt2_ac)+line('Entries',p.rows.length)+copy(full?'Replace both character and monster records.':'Replace the PC record only. The NPC record and Roll20 Journal name stay unchanged.')+copy(data.warn?.join('\n'))+btn('export','Back up current sheet'),()=>{
 if(full)state=data;else{state.pc={fields:p.fields,rows:p.rows};state.npc=false}
 show3='';lock3.clear();page=tab=filter=0;query=rollCard='';latest=null;open.clear();changed();window.scrollTo(0,0)
 },'Replace and save')
 }catch(e){notify(e.message)}finally{$('file').value=''}
};
document.addEventListener('input',e=>{const x=e.target;if(x.id==='find'){query=x.value;search()}if(x.hasAttribute('data-amount'))amount=clamp(x.value)});
document.addEventListener('change',e=>{
 if(e.target.hasAttribute('data-skymotion')){
   if(!setMotion(e.target.value))notify('Sky setting applies to this session only.');
   return
 }
 const k=e.target.dataset.live;if(!k)return;
 const n=clamp(e.target.value,k==='pt2_hp'&&!npc?numkey('pt2_maxhp'):k.startsWith('hd9')?numkey(k+'max'):999999);if(k==='pt2_temp' && n>numkey(k))delete a.apiTemp14;
 a[k]=n;e.target.value=n;
 changed(/^[csegp]p11$/.test(k));const meter=document.querySelector('.meter i');if(meter)meter.style.width=clamp(100*numkey('pt2_hp')/Math.max(1,numkey('pt2_maxhp')),100)+'%'
});
let rolling=false;
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-act]')||e.target.closest('.dashSummary')?.querySelector(':scope > button');if(!b)return;
 const [cmd,k,c]=b.dataset.act.split(':'),i=+k,v=rows[i]?.[1];
 const rolls=['nuse8','recharge8','nsave8','nskill8','init','ability','savecheck','skill','attack','dmg','crit','last','ping','tool','die','spellhit6'].includes(cmd);
 if(cmd.endsWith('3')){try{await act3(cmd,i,c,v,b)}catch(err){notify(err.message)}return}if(rolls&&rolling)return;if(rolls)rolling=true;
 try{
 switch(cmd){
 case 'gmWorld':case 'calday':case 'caltoday':case 'caljump':{
  if(!campaign?.administrator){
   const cal=campaign?.tabs.find(t=>t.key==='calendar')?.blocks[0]?.calendar
   if(cmd!=='gmWorld'&&cal){await browse(cmd,i,cal,ask5,notify);if($('dashBody'))$('dashBody').innerHTML=dashboardBody()}
   return
  }
  const packet=campaign,section=activeAdmin()
  if(waiting||!['calendar','weather'].includes(section))return
  const model=packet.tabs[0].blocks[0].sections.find(x=>x.key===section)?.items
  if(!model)return
  await worldAction(model,cmd==='gmWorld'?k:cmd,cmd==='gmWorld'?c:k,ask5,notify,data=>{
   if(packet!==campaign||section!==activeAdmin())return notify('Dashboard changed. Review before trying again.')
   const raw=JSON.stringify([JSON.stringify(data)])
   if(raw.length>4096)return notify('Shorten the description to fit the dashboard message.')
   const payload='f'+raw.split('').map(x=>x.charCodeAt(0).toString(16).padStart(4,'0')).join('')
   return sendDashboard(packet.version+' '+model.ref+' '+payload)
  })
  if($('dashBody'))$('dashBody').innerHTML=dashboardBody()
  return
 }
 case 'gmTools':
  if(campaign?.administrator&&!waiting)await dashAction(i,true)
  return
 case 'beastOpen':beastFocus(beastUser(),i);selectedTab='bestiary';render();return
 case 'atlasOpen':atlasFocus(i);selectedTab='atlas';render();return
 case 'gmPage':if(campaign?.administrator){navigateAdmin(k,c);render()}return
 case 'gmDowntime':if(campaign?.administrator&&dispatch){await dispatch.post({characterId:id,content:'!pd'});notify('Open Parthas • Administration in the Journal for Downtime.')}return
 case 'eqOpen':case 'eqInventory':case 'eqNew':case 'eqSlot':case 'eqPick':case 'eqCarry':case 'eqAssign':case 'eqRemove':case 'eqTune':case 'eqSave':case 'eqApply':case 'eqDelete':case 'eqReplace':case 'eqHide':case 'eqImport':
  return await eqActions(cmd,i,v)
 case 'psHistory':case 'psBrowse':case 'psOpen':case 'psCategory':case 'psExpand':{
  shopChange(cmd,i,+c)
  selectedTab='shops'
  $('dashBody').innerHTML=dashboardBody()
  if(cmd==='psOpen'&&c)document.querySelector('.psDetail')?.scrollIntoView({block:'nearest'})
  return
 }
 case 'ndPick':case 'ndStar':case 'ndAll':case 'ndPart':case 'ndReset':case 'ndSort':{
  const quick=selectedTab!=='directory'
  directoryChange(cmd,k,quick)
  selectedTab='directory'
  $('dashBody').innerHTML=dashboardBody()
  queueMicrotask(()=>restoreDirectory(quick))
  return
 }
 case 'dashTab':{
  const tab=local&&i===1?{key:'equipment'}:campaign?.tabs[i-1];
  selectedTab=tab?.key||'';
  if(selectedTab==='shops')shopChange('psEnter')
  render();
  // Use Downtime's existing return action, including when switching from another tab.
  if(selectedTab==='downtime'){
   const back=tab.blocks.flatMap(block=>block.items).find(item=>item.type==='action'&&item.label==='← All activities');
   if(back)return dashAction(back.ref)
  }
  return
 }
 case 'dashSync':return sendDashboard('sync');
 case 'dashAction':return dashAction(i);
 case 'browse8':if(!adapter6||!port8)return notify('Connect Parthas Integration or use Import monster file.');return port8.postMessage({op:'browse8'});case 'nimport8':return import8();
 case 'nsave8':return await doCheck(cap(k)+' save',npcNumber8('save8'+k,save3(k)),null,'save',k);
 case 'nskill8':return await doCheck(skills[i][1],npcNumber8('sk8'+skills[i][0],skill(skills[i][0])));

 case 'nuse8':return await use8(v);
 case 'nbook8':a.daily8=i;return changed();
 case 'legend8':a.spent8=0;return changed();
 case 'refill8':v.used8=0;v.uses=v.limit;return changed();
 case 'recharge8':{
 const {values,msg}=await dice({recharge:'1d6'});v.spent8=+(values[0].n<num(v.charge8));changed();
 return await post((v.atkname||v.name)+' · Recharge',face(values[0],false,'recharge')+(v.spent8?' · Not recharged':' · Ready'),msg)}
 case 'restore8':{
 const daily=yes(a.daily8);
 if(!await ask5('Restore '+(daily?'daily casts':'spell slots'),copy('Only the visible spell list will be restored.'),'Restore'))return;
 if(daily){for(const [t,x] of rows)if(t.startsWith('pcspell-')&&x.book8==='Daily')x.used8=0}
 else for(let j=1;j<=9;j++)a['pc6lvl'+j+'_slots_expended']=0;
 return changed()}
 case 'library6':return picker6();
 case 'file6':return importFile6();
 case 'spellhit6':return await choose7(v,hit6);
 case 'forget6':if(await ask5('Forget library',copy('Remove the local search library? Existing character spells stay on the sheet.'),'Forget')){book6=[];saved6=false;status6();await storage6([])}return;
 case 'bfile':return $('bridgefile').click();
 case 'bscan':return bridge31(apiAttrs);
 case 'bpaste':return modal('Paste Better20 JSON','<textarea name="payload" required></textarea>',fd=>{const raw=read6(fd.get('payload'));bridge31(raw);return false},'Review');
 case 'sharefield':{
 const keys=k==='all'?Object.keys(choices31):[k];
 const data=keys.filter(z=>a[z]?.trim()||grant4(z).length).map(z=>(keys.length>1?titles31[z]+' · ':'')+[a[z],...grant4(z)].filter(Boolean).join(', '));
 if(!data.length)return notify('Enter a value before sharing.');
 return await post(k==='all'?'Proficiencies & Languages':titles31[k],plain(data.join('\n')))}
 case 'toolshare':return await post(v.toolname,plain([v.ability==='ask'?'Choose ability':v.ability,v.training,v.extra?signed(v.extra):''].filter(Boolean).join(' · ')));
 case 'dismiss':rollCard='';break;
 case 'cancel':return dlg.close();
 case 'page':lock3.clear();selectedTab='';page=i;break;
 case 'tab':lock3.clear();tab=i;query='';show3='';break;
 case 'type':show3='';lock3.clear();state.npc=!!i;page=0;query=rollCard='';filter=0;open.clear();return changed();
 case 'mode':mode=i;break;
 case 'whisper':whisper=!!i;break;
 case 'save':return await save();
 case 'export':return backup();
 case 'import':return $('file').click();
 case 'edit':if(k==='Monster')return options8();return edit(k,-1,null);
 case 'new':return edit(k,-1,c||'');
 case 'row':if(v.src4){const j=rows.findIndex(x=>x[1].id3===v.src4);if(j>=0)return edit(rows[j][0],j);return}return edit(rows[i][0],i);
 case 'open':if(open.has(i))open.delete(i);else open.add(i);break;
 case 'inspire':a.pt2_inspiration=+!yes(a.pt2_inspiration);return changed();
 case 'init':return await doCheck('Initiative',npc?initiative92():mod('dexterity')+numkey('initExtra')+fx('Initiative')+sum4(12)+check3());
 case 'ability':return await doCheck(cap(k),mod(k)+check3());
 case 'savecheck':if(['strength','dexterity'].includes(k)&&['Paralyzed','Petrified','Stunned','Unconscious'].some(condition3))return await post(cap(k)+' save','Automatic failure');return await doCheck(cap(k)+' save',save3(k),null,'save',k);
 case 'skill':return await doCheck(skillList()[i][1],npc?skill(skills[i][0]):skill3(skillList()[i][0]));
 case 'tool':{
 let s=v.ability;if(!s||s==='ask'){s=(await ask5(v.toolname,input(['stat','Ability',stats],{stat:'dexterity'}),'Roll'))?.get('stat');if(!s)return}
 const ability=stats.find(x=>short(x)===short(s.trim()));if(!ability)throw Error('Unknown ability');
 return await doCheck(v.toolname+' · '+short(ability),mod(ability)+check3()+num(v.extra)+pb()*(v.training==='None'&&!active4(18).some(m=>norm3(m.text)===norm3(v.toolname))?0:v.training==='Expertise'?2:1),null,'tool',ability)}
 case 'attack':return await choose7(v,async v=>{
 const x=attack(v);if(x.tohit)return await doCheck(v.atkname,x.bonus,v);
 return await attackCard31(v)});
 case 'dmg':return await choose7(v,x=>damage(x));case 'last':case 'crit':return await damage(latest,cmd==='crit');
 case 'ping':return await share81(v,num(rows[i][0].split('-')[1]));
 case 'spellroll':return await choose7(v,rollSpell6);
 case 'cast':{
 const level=num(rows[i][0].split('-')[1]),options=[],daily=npc&&v.book8==='Daily';
 const exhausted=daily&&num(v.max8)&&num(v.used8)>=num(v.max8);
 if(level&&!daily){
 for(let l=level;l<=9;l++){const pre='pc6lvl'+l+'_slots_',left=numkey(pre+'total')-numkey(pre+'expended');if(left>0)options.push([pre+'expended','Level '+l+' · '+left+' remaining'])}
 if(numkey('pactlevel9')>=level&&numkey('pact9max')>numkey('pact9'))options.push(['pact9','Pact slot · Level '+numkey('pactlevel9')]);
 }
 if(daily)options.push(['daily',num(v.max8)?'Use one daily cast · '+(num(v.max8)-num(v.used8))+' remaining':'At will']);else options.push(['free',level?'Cast without a slot':'Cantrip']);
 modal('Cast '+v.spellname,spellCard81(v,level)+types7(v).map(x=>input(x,{})).join('')+'<select name="slot">'+options.map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')+'</select>'+copy(v.up6?'Adds '+v.up6+' per higher slot to this cast card.':'Additional targets and special effects are manual.')+(v.spelldamage&&!saveDamage91(v)||v.spellhit6&&v.spellhit6!=='None'?input(['roll6',v.spellhit6&&v.spellhit6!=='None'?'Roll spell attack after casting':yes(v.heal51)?'Roll healing after casting':'Roll damage after casting',check],{}):''),fd=>{
 if(exhausted)throw Error('No casts left today.');
 const slot=fd.get('slot'),castLevel=slot==='pact9'?numkey('pactlevel9'):Number(slot.match(/lvl(\d+)/)?.[1]||level),cast={...v};if(fd.has('spelldamagetype'))cast.spelldamagetype=fd.get('spelldamagetype');
 if(v.up6&&castLevel>level&&v.spelldamage){
 const match=v.up6.match(/^(\d+)d(\d+)$/i);if(!match)throw Error('Extra dice must look like 1d6.');
 cast.spelldamage=formula(v.spelldamage+'+'+(Number(match[1])*(castLevel-level))+'d'+match[2])
 }
 if((fd.has('roll6')||saveDamage91(cast))&&cast.spelldamage)formula(dice6(cast));if(slot==='daily'){if(num(v.max8)){v.used8=num(v.used8)+1;changed()}}else if(slot!=='free'){a[slot]=numkey(slot)+1;changed()}
 share81(cast,level,options.find(z=>z[0]===slot)[1].split(' · ')[0]).then(()=>fd.has('roll6')?(cast.spellhit6&&cast.spellhit6!=='None'?hit6(cast):rollSpell6(cast)):null).catch(e=>notify('Check spent slots. '+e.message))
 },'Cast');
 if(exhausted)dlg.querySelector('.foot .primary').disabled=true;
 const share=document.createElement('button');share.type='button';share.textContent='Show card';
 share.onclick=()=>{const data=new FormData(dlg.querySelector('form'));dlg.close();share81({...v,...Object.fromEntries(types7(v).map(([key])=>[key,data.get(key)]))},level).catch(e=>notify(e.message))};
 dlg.querySelector('.foot').prepend(share);return}

 case 'prepared':filter=+!filter;break;
 case 'levels':a.showLevels=+!yes(a.showLevels);return changed();
 case 'prep':if(yes(v.always7))return notify('Always prepared');v.spellprepared=+!yes(v.spellprepared);return changed();
 case 'spend':case 'restore':a[k]=clamp(numkey(k)+(cmd==='spend'?1:-1),numkey(k==='pact9'?'pact9max':k.replace('expended','total')));return changed();
 case 'inc':case 'dec':if(v.relax15)return;v.qty=clamp(num(v.qty)+(cmd==='inc'?1:-1),num(v.qtymax));capture4();return changed();
 case 'use':v.uses=clamp(num(v.uses)-1);return changed();
 case 'equip':if(eqActive())return await eqEquip(v);v.equipped=yes(v.equipped)?'No':'Yes';if(!yes(v.equipped))v.attuned='No';return changed();
 case 'reset':if(await ask5('Reset resources',copy('Restore all resources to maximum?'),'Reset')){by('pool').forEach(({v})=>{if(!v.relax15)v.qty=v.qtymax});capture4();changed()}return;
 case 'health4':return healthEditor4();case 'rest':return rest4(k==='long');
 case 'die':{
 const field='hd9'+k;if(!numkey(field))return notify('No dice remaining');
 const target=a;const {values,msg}=await dice({heal:'1d'+k+sign(mod('constitution'))});
 const heal=Math.max(1,values[0].n);target[field]--;target.pt2_hp=clamp(num(target.pt2_hp)+heal,num(target.pt2_maxhp));changed();return await post('Hit die · d'+k,face(values[0],false,'heal')+' HP',msg)}
 case 'hurt':{const t=Math.min(amount,numkey('pt2_temp'));a.pt2_temp=numkey('pt2_temp')-t;a.pt2_hp=clamp(numkey('pt2_hp')-amount+t);return changed()}
 case 'heal':a.pt2_hp=clamp(numkey('pt2_hp')+amount,numkey('pt2_maxhp'));return changed()
 }
 render()
 }catch(x){notify(x.message)}finally{if(rolls)rolling=false}
});
const types4='Ability Score Total|Ability Score Modifier|New Action|Advantage/Disadvantage|Armor Class Modifier|Attunement Slot Modifier|Critical Threshold|New Defense|New Sense|New Resource|Existing Resource|Hitpoint Maximum Modifier|Initiative Modifier|New Language|Saving Throw Proficiency|Skill Proficiency|Weapon Proficiency|Armor Proficiency|Tool Proficiency|Saving Throw Score|Skill Modifier|Skill Roll Bonus|New/Improved Speed|Global Spell Attack/DC Bonus|Global Weapon Attack Bonus|Saving Throw Roll Bonus|Ability Check Roll Bonus|Carrying Capacity Modifier|Passive Skill Modifier|Rest Notes'.split('|');
const senses4=['Darkvision','Blindsight','Tremorsense','Truesight'], speeds4=['Walk','Fly','Swim','Climb','Burrow'],jobs4=Object.keys(classes9),beh4=['Modify','Base','Override','Minimum','Maximum','Multiplier'];
const multi4=[0,4,5,8,11,19,20,22,27,28],active4=(t,target)=>npc?[]:mods4.filter(m=>m.t===t&&(target===undefined||m.target===target||m.target==='All'));
let mods4=[],logs4=[],trace4=null;
function value4(m){
 if(m.mode!=='Detailed')return num(m.value);
 let n=(yes(m.flat)?num(m.value):0)+(yes(m.level)?num(m.lm)*numkey('pt2_level'):0)+(yes(m.prof)?num(m.pm)*pb():0);
 if([4,5,11,19,27,28].includes(m.t)&&yes(m.stat))n+=mod(m.abi)*num(m.am);
 if([4,5,11,27,28].includes(m.t)&&yes(m.job))for(let j=0;j<13;j++)if(a['job9'+j]===m.cls)n+=numkey('rank9'+j)*num(m.cm);
 return m.round==='Down'?Math.floor(n):m.round==='Up'?Math.ceil(n):n
}
function calc4(t,base,target){
 let n=base;
 const ms=active4(t,target);
 for(const b of ['Base','Modify','Multiplier','Minimum','Maximum','Override'])for(const m of ms)if(m.beh===b&&(t!==8||yes(m.range))){
 const x=value4(m);n=b==='Modify'?n+x:b==='Multiplier'?n*x:b==='Minimum'?Math.max(n,x):b==='Maximum'?Math.min(n,x):x;
 trace4?.add(m.source+' · '+types4[t]+' · '+b+' '+x)
 }
 return n
}
function sum4(t,target){return active4(t,target).reduce((s,m)=>{trace4?.add(m.source+' · '+types4[t]+' '+signed(m.value));return s+num(m.value)},0)}
function limit4(){return Math.max(0,Math.floor(calc4(5,numkey('attuneLimit'))))}
function ac4(){return calc4(4,numkey('pt2_ac')+fx('Armor class'))}
function grant4(k){
 return mods4.filter(m=>({13:'lang3',16:'weapons3',17:'armor3'})[m.t]===k||m.t===7&&'def'+defs.indexOf(m.category)===k).map(m=>m.text||m.target)
}
function ranks4(k,r){for(const m of active4(15,k))if(ranks.indexOf(m.rank)>ranks.indexOf(r)){r=m.rank;trace4?.add(m.source+' · '+r)}return r}
function hp4(){
 let n=0,con=mod('constitution'),list=[];
 for(let j=0;j<13;j++){
 const job=a['job9'+j],d=classes9[job]?.[0];if(!d)continue;
 for(let i=1;i<=Math.min(20,numkey('rank9'+j));i++){
 const key='gain4'+job.split(' ·')[0]+i,base=list.length?num(a[key])||d/2+1:d;
 if(list.length&&!a[key])a[key]=base;list.push({job,i,d,key,base});n+=Math.max(1,base+con)
 }}
 if(!list.length){a.unclass4??=numkey('pt2_maxhp');a.pt2_maxhp=Math.max(1,calc4(11,a.unclass4)+numkey('tempMax4'));return []}
 for(const {v} of by('traits'))if(v.on!=='0'&&num(v.health4)){
 const count=list.filter(x=>!v.for4||v.for4==='All'||v.for4===x.job).length;n+=count*num(v.health4);if(count)logs4.push(v.name+' '+signed(count*num(v.health4)))
 }
 logs4.unshift('Levels '+list.length+' · CON '+signed(con)+' per level');
 a.pt2_maxhp=Math.max(1,Math.floor(calc4(11,n)+numkey('tempMax4')));
 return list
}
function capture4(){
 for(const {v} of by('pool'))if(v.src4&&!v.relax15){const m=[...by('inventory'),...by('effect')].find(x=>x.v.id3===v.src4)?.v.mods4?.find(x=>x.id===v.id3);if(m)Object.assign(m,{qty:v.qty,qtymax:v.qtymax})}
}
function sync4(preview=false){
 mods4=[];logs4=[];if(npc)return;
 if(!preview)reconcileAwards();
 for(const e of managedEffects())for(const m of e.modifiers||[])mods4.push({...m,source:e.name});
 const used=new Set(),links=new Map();
 for(const {v,t} of [...by('inventory'),...by('effect')]){
 v.mods4??=[];for(let j=1;j<=3;j++)if(v['fx'+j]&&v['fx'+j]!=='None'){
 v.mods4.push({t:30,target:v['fx'+j],value:v['delta'+j],id:uid()});delete v['fx'+j];delete v['delta'+j]}
 const g=norm3(v.group4||'');v.block4=!!g&&used.has(g);
 if(!active3(t,v)||v.block4)continue;
 if(g)used.add(g);
 for(const m of v.mods4){
 mods4.push({...m,source:v.itemname||v.name});
 let x;
 if(m.t===2)x=['attack',{atkname:m.text,p8cat:m.cat,p8mode:'no',atk_desc:m.note,brief:m.note}];
 if(m.t===9)x=['pool',m];
 if(m.t===18&&!by('toolkit').some(z=>!z.v.src4&&norm3(z.v.toolname)===norm3(m.text)))x=['toolkit',{toolname:m.text,ability:'ask',training:'Proficient'}];
 if(x)links.set(m.id,[x[0],{...x[1],src4:v.id3,id3:m.id}])
 }
 if(yes(v.weapon4))links.set(v.id3+'w',['attack',{...v.weaponData,atkname:v.itemname,p8cat:'attack',src4:v.id3,id3:v.id3+'w'}])
 }
 if(preview)return
 for(let i=rows.length-1;i>=0;i--){const z=rows[i][1];if(!z.src4)continue;
 if(!links.has(z.id3))rows.splice(i,1);else{rows[i]=links.get(z.id3);links.delete(z.id3)}}
 rows.push(...links.values());
 trace4=new Set();hp4();logs4.push(...trace4);trace4=null;
 a.ac4=ac4();if((campaign || !Object.keys(a.apiGrants14||{}).length)&&numkey('pt2_hp')>numkey('pt2_maxhp'))a.pt2_hp=a.pt2_maxhp;
 syncPools();syncRelaxPool();
 for(const {v} of by('pool'))if(v.src4&&!v.relax15){const m=[...by('inventory'),...by('effect')].find(x=>x.v.id3===v.src4)?.v.mods4?.find(x=>x.id===v.id3);if(m)Object.assign(m,{qty:v.qty,qtymax:v.qtymax})}
 if(by('inventory').filter(x=>yes(x.v.attuned)).length>limit4())notify('Over attunement limit. Choose an item to unattune.')
}
function fields4(m){
 const t=m.t,s=skillList().map(x=>x[0]),f=[],sel=(k,l,o)=>f.push([k,l,o]),val=()=>sel('value','Value',N);
 if([0,1,14,19,25,26].includes(t))sel('target','Ability',t===26?['All',...stats]:stats);
 if([15,20,21,28].includes(t))sel('target','Skill',t===21?['All',...s]:s);
 if(t===2)f.push(['text','Action name'],['cat','Action type',['action','bonus','free','reaction']],['note','Description',long]);
 if(t===3){
 const sets={'Ability Checks':stats,'Skill Checks':s,'Attack Rolls':['Melee','Ranged','Spell attack'],'Initiative Checks':[],'Saving Throws':stats};
 f.push(['kind','Type',['Advantage','Disadvantage']],['scope','Applies to',Object.keys(sets)],['target','Details',['All',...sets[m.scope||'Ability Checks']]],['situation','Situation',long])}
 if(t===6)sel('kind','Critical threshold',['Set','Reduce']);
 if(t===7)f.push(['category','Defense',defs],['target','Type',m.category===defs[3]?conditions3:dtypes]);
 if(t===8)f.push(['target','Sense',senses4],['range','Has range',check]);
 if(t===9)f.push(...forms.pool,...scaling,['partial','Recovery amount (empty for full)']);
 if(t===10)sel('target','Resource',[...new Set(['',...by('pool').map(x=>x.v.id3),m.target].filter(x=>x!=null))]);
 if([13,16,17,18].includes(t))sel('text',types4[t]);
 if(t===15)sel('rank','Training',['Proficient','Half proficient','Expertise']);
 if(t===21)f.push(['kind','Bonus type',['Modifier','Minimum','Maximum']],['where','Applies to',['Each Die','Total Roll']],['situation','Situation',long]);
 if(t===22)sel('target','Speed',speeds4);
 if(t===23)sel('target','Applies to',['All','Spell attack','Spell DC']);
 if(t===24)sel('target','Weapon attacks',['All','Melee','Ranged']);
 if(t===29)f.push(['when','Rest',['Both','Short','Long']],['note','Reminder',long]);
 if(t===31)f.push(['dice51','Damage dice (e.g. 1d6 + 2)'],['type51','Damage type (blank inherits base)'],['double51','Double dice on critical hits',check]);
 if(t===30)sel('target','Target',[...ranges.slice(1),...by('skill').map(x=>x.v.name)]);
 if(multi4.includes(t)){
 if(t===8&&!yes(m.range))return f;
 f.push(['beh','Behavior',beh4],['mode','Mode',['Flat','Detailed']]);
 if(m.mode==='Detailed'){
 for(const [k,label,b] of [['flat','Flat value','value'],['stat','Ability modifier','am'],['job','Class level','cm'],['level','Character level','lm'],['prof','Proficiency bonus','pm']]){
 if(k==='stat'&&![4,5,11,19,27,28].includes(t)||k==='job'&&![4,5,11,27,28].includes(t))continue;
 sel(k,label,check);{if(k==='stat')sel('abi','Ability',stats);if(k==='job')sel('cls','Class',jobs4);sel(b,k==='flat'?'Value':'Multiplier',N)}}
 sel('round','Round',['Down','Up','None'])
 }else val()
 }else if([1,6,12,21,23,24,25,26,30].includes(t))val();
 return f
}
function form4(root,fields,obj,refresh){
 root.innerHTML=grid31(fields,obj);
 for(const [k,l,type] of fields)if(k){
 const el=root.querySelector('[name="'+k+'"]');
 function read(){obj[k]=type===check?+el.checked:type===N?num(el.value):el.value}
 read();el.oninput=()=>{read();if(refresh&&type===N)refresh(k)};el.onchange=()=>{read();if(refresh)refresh(k)}
 }
}
function editor4(v){
 const host=$('list4');
 v.mods4=structuredClone(v.mods4||[]);
 const weapon=()=>{const box=$('weaponFields');box.hidden=!dlg.querySelector('[name=weapon4]').checked;
 if(!box.hidden){v.weaponData??={p8threshold:20,p8ability:'strength',p8prof:1,p8stat1:'strength'};form4(box,[['kind','Weapon type',['Melee','Ranged']],...forms.attack.slice(2)],v.weaponData);sections5(box,attackGroup5)}};
 if(dlg.querySelector('[name=weapon4]')){dlg.querySelector('[name=weapon4]').onchange=weapon;weapon()}else $('weaponFields').hidden=true;
 function row(m,opened){
 const node=document.createElement('details');node.open=opened;host.append(node);
 function draw(){
 node.innerHTML='<summary></summary><div class="forms"></div><div class="line"><small></small><button type="button" class="red">Remove</button></div>';
 node.querySelector('button').onclick=()=>{v.mods4.splice(v.mods4.indexOf(m),1);node.remove()};
 const lines=[];
 function label(){
 for(const [key,box,check,amount] of lines){
 box.classList.toggle('off9',!check.checked);
 for(const field of box.querySelectorAll('select,input[type=number]'))field.disabled=!check.checked;
 amount.textContent=check.checked?String(+value4({...m,flat:0,stat:0,job:0,level:0,prof:0,[key]:1,round:'None'}).toFixed(5)):'—'
 }
 const target=skillList().find(x=>x[0]===m.target)?.[1]||by('pool').find(x=>x.v.id3===m.target)?.v.qtyname||m.target;
 node.querySelector('summary').textContent=m.t===31?'Universal damage · '+m.dice51+' '+(m.type51||''):[types4[m.t]||'Flat bonus',m.category,m.kind,m.scope,target,m.text,m.qtyname,m.rank,m.beh,m.value!=null?value4(m):null].filter(x=>x!==undefined&&x!==null&&x!=='').join('  ›  ');
 node.querySelector('small').textContent=m.mode==='Detailed'?'Calculated value · '+value4(m):''
 }
 form4(node.querySelector('.forms'),fields4(m),m,k=>{if(['scope','category','range','mode'].includes(k)){if(['scope','category'].includes(k))delete m.target;draw();node.querySelector('[name="'+k+'"]')?.focus()}else label()});
 const field=k=>node.querySelector('[name="'+k+'"]');
 if(field('round')&&field('flat')){
 const group=document.createElement('div');group.className='full sources9';
 field('round').closest('label').before(group);
 for(const [k,...fields] of [['flat','value'],['stat','abi','am'],['job','cls','cm'],['level','lm'],['prof','pm']]){
 const check=field(k);if(!check)continue;
 const box=document.createElement('div'),amount=document.createElement('strong');
 const toggle=check.closest('label');toggle.prepend(check);
 box.append(toggle);
 for(const x of fields)box.append(field(x).closest('label'));
 box.append(amount);group.append(box);lines.push([k,box,check,amount])
 }
 }
 label()
 }draw()
 }
 v.mods4.forEach(m=>row(m,false));
 $('add4').onclick=()=>{const t=+$('pick4').value,m={id:uid(),t,dice51:'1d6',double51:1,value:t===6?20:0,range:1,flat:1,lm:1,pm:1,am:1,cm:1,qty:1,qtymax:1,multiplier:1};v.mods4.push(m);row(m,true);host.lastChild.scrollIntoView({block:'nearest'})}
}
function tracker4(v){return (v.block4?'Shared group already active':'')+v.mods4.filter(m=>m.t===9||m.t===10).map(m=>{const p=by('pool').find(x=>x.v.id3===(m.t===9?m.id:m.target));return p?pool3(p):copy(m.qtyname||'Resource unavailable')}).join('')}
function healthEditor4(){
 logs4=[];const levels=hp4(),fields=[...(!levels.length?[['unclass4','Base HP until class is chosen',N]]:[]),['tempMax4','Temporary max HP adjustment',N],...levels.slice(1).map(x=>[x.key,x.job+' '+x.i+' · d'+x.d,N])];
 modal('Maximum HP · '+a.pt2_maxhp,copy(logs4.join('\n'))+copy('Enter Hit Die gains before Constitution. The first level uses the full die.')+'<div class="forms">'+grid31(fields,{...a,...Object.fromEntries(levels.map(x=>[x.key,x.base]))})+'</div>',fd=>{
 for(const x of levels.slice(1))if(+fd.get(x.key)<1||+fd.get(x.key)>x.d||!Number.isInteger(+fd.get(x.key)))throw Error('Enter a valid die result.');
 for(const [k] of fields)a[k]=+fd.get(k);changed()})
}
function gains4(v){
 let first=true;
 for(let j=0;j<13;j++){
 const job=v['job9'+j],d=classes9[job]?.[0];if(!d)continue;
 for(let i=1;i<=v['rank9'+j];i++){
 const k='gain4'+job.split(' ·')[0]+i;if(first){first=false;continue}
 if(!v[k]){
 const n=v.hpMode==='Rolled'?1+Math.floor(Math.random()*d):v.hpMode==='Manual'?Number(dlg.querySelector('[name="'+k+'"]')?.value):d/2+1;
 if(!Number.isInteger(n)||n<1||n>d)throw Error('Level gain must be 1–'+d);
 v[k]=n
 }}}
}
function rest4(full){
 const title=full?'Long rest':'Short rest',notes=active4(29).filter(m=>m.when==='Both'||m.when===(full?'Long':'Short')).map(m=>m.source+' · '+m.note);
 const ds=[6,8,10,12],fields=full?[['clear','Clear temporary max HP adjustment',check],['book','Open spells after resting',check]]:ds.filter(d=>numkey('hd9'+d)).map(d=>['hd9'+d,'Spend d'+d+' · '+a['hd9'+d]+' available',N]);
 const ending=by('condition');for(const {v,i} of ending)fields.push(['end4'+i,'Remove '+v.name,check]);
 modal(title,copy(full?'Restore HP, hit dice, spell slots and eligible resources.':'Spend available Hit Dice and recover short-rest resources.')+copy(notes.join('\n'))+'<div class="forms">'+grid31(fields,{})+'</div>',fd=>{
 const rolls={},pools=by('pool'),target=a;
 if(!full)for(const d of ds){const k='hd9'+d,n=+fd.get(k);if(n<0||!Number.isInteger(n)||n>numkey(k))throw Error('Check available dice');for(let j=0;j<n;j++)rolls[k+'x'+j]='1d'+d}
 for(const {v,i} of pools)if(v.partial&&(v.qtywhen==='short'||full&&v.qtywhen==='long'))rolls['p'+i]=formula(v.partial);
 const rev=revision;
 (async()=>{
 const keys=Object.keys(rolls),out=keys.length?await dice(rolls):{values:[]},get=k=>out.values[keys.indexOf(k)]?.n;
 if(target!==a||revision!==rev)throw Error('Sheet changed. Retry rest.');
 let detail='',count=0,old=numkey('pt2_hp'),healing=0;
 const add=(s,n)=>detail+=part31(s,String(n));
 if(full&&fd.has('clear')){add('Temporary max cleared',numkey('tempMax4'));a.tempMax4=0;hp4()}
 for(const d of ds){
 const k='hd9'+d;if(full){const n=numkey(k+'max')-numkey(k);if(n)add('Recovered d'+d,n);a[k]=numkey(k+'max')}
 else for(let j=0;j<+fd.get(k);j++){a[k]--;const r=get(k+'x'+j),h=Math.max(0,r+mod('constitution'));healing+=h;add('Spent d'+d,r+' '+signed(mod('constitution'))+' → '+h+' HP')}
 }
 for(const {v,i} of pools){
 const before=num(v.qty),max=maxPool(v);
 if(v.qtywhen==='short'||full&&['long','one'].includes(v.qtywhen))v.qty=clamp(before+Math.max(0,get('p'+i)??max),max);
 else if(v.qtywhen==='one')v.qty=clamp(before+1,max);
 if(num(v.qty)>before){count++;add(v.qtyname,'+'+(v.qty-before))}
 }
 for(const {v} of by('traits'))if(v.recharge==='short'||full&&v.recharge==='long'){if(num(v.limit)>num(v.uses))add(v.name,num(v.limit)-num(v.uses));v.uses=v.limit}
 if(numkey('pact9'))add('Pact slots',a.pact9);a.pact9=0;
 if(full){if(!a.apiTemp14)a.pt2_temp=0;for(let j=1;j<=9;j++){const k='pc6lvl'+j+'_slots_expended';if(numkey(k))add('Level '+j+' slots',a[k]);a[k]=0}
 if(fd.has('book')){tab=1;page=0}}
 capture4();a.pt2_hp=full?a.pt2_maxhp:clamp(old+healing,a.pt2_maxhp);
 notes.forEach(x=>add('Reminder',x));for(const {v,i} of ending.reverse())if(fd.has('end4'+i)){add('Condition removed',v.name);rows.splice(i,1)}
 changed();await emit31(title,'',Math.max(0,a.pt2_hp-old)+' HP healed · '+count+' resources recovered'+(full?' · All Hit Dice restored':''),detail,out.msg,'','',true)
 })().catch(e=>notify(e.message))
 },'Take '+title)
}
function situation4(title,v,kind,ability){
 const skill=skillList().find(x=>title===x[1]||title.startsWith(x[1]+' ·'));
 const init=title==='Initiative',save=kind==='save',key=ability||(skill?skillAbi(skill[0]):init?'dexterity':title.toLowerCase());
 const candidates=active4(3).filter(m=>{
 const x={'Ability Checks':!v&&!save?key:null,'Skill Checks':skill?.[0],'Attack Rolls':v?.kind|| (v?'Melee':null),'Saving Throws':save?key:null,'Initiative Checks':init?'All':null}[m.scope];
 return x&&(m.target==='All'||m.target===x)
 });
 if(skill)candidates.push(...active4(21,skill[0]));
 const ask=candidates.filter(m=>m.situation);
 return {key,skill,init,save,candidates,ask}
}
function query4(ask){
 return new Promise(resolve=>{
 dlg.addEventListener('close',()=>resolve(null),{once:true});
 modal('Situational modifiers',ask.map((m,i)=>input(['ask'+i,m.source+' · '+(m.kind||'')+' · '+m.situation,check],{})).join(''),fd=>resolve(ask.filter((_,i)=>fd.has('ask'+i))),'Roll')
 })
}
function tips4(){
 if(npc)return;
 for(const el of document.querySelectorAll('#app [data-act],.shield')){
 const [cmd,k]=(el.dataset.act||'').split(':');trace4=new Set();
 if(cmd==='skill'&&skillList()[k])skill3(skillList()[k][0]);
 if(cmd==='ability')mod(k);if(cmd==='savecheck')save3(k);
 if(cmd==='attack'&&rows[k])attack(rows[k][1]);
 if(cmd==='init'){mod('dexterity');sum4(12)}
 if(el.classList.contains('shield'))el.parentNode.textContent.includes('Armor')?ac4():speed3();
 if(trace4.size)el.title=[el.title,...trace4].filter(Boolean).join('\n');trace4=null
 }
}

let layout5='Hybrid',who5='';
function preference5(user){
 who5=user||'';loadSky(who5);
 try{layout5=localStorage.getItem('parthas.editor.'+who5)||'Hybrid'}catch{}
}
preference5('preview');
function setLayout5(x){
 layout5=x;
 try{localStorage.setItem('parthas.editor.'+who5,x)}catch{notify('Layout applies for this session only.')}
 document.querySelectorAll('[data-layout5]').forEach(el=>el.value=x);
 document.querySelectorAll('.sections5').forEach(box=>layoutBox5(box))
}
function selector5(){return '<select aria-label="Editor layout" data-layout5>'+['Hybrid','Compact','Tabbed'].map(x=>'<option '+(x===layout5?'selected':'')+'>'+x+'</option>').join('')+'</select>'}
document.addEventListener('change',e=>{if(e.target.hasAttribute('data-layout5'))setLayout5(e.target.value)})
function layoutBox5(box){
 const tabs=layout5==='Tabbed'||layout5==='Hybrid'&&box.dataset.tabbed==='yes';
 box.firstChild.hidden=!tabs;
 const nodes=[...box.children].slice(1);
 nodes.forEach((d,i)=>{d.hidden=tabs&&i!==+box.dataset.index;d.firstChild.hidden=tabs;d.open=tabs||i<2||i===+box.dataset.index;
 box.firstChild.children[i].classList.toggle('chosen5',i===+box.dataset.index)})
}
function sections5(root,group,tabbed=false,extra={},preserve=false){
 const mapped=new Map(),add=(label,x)=>{if(!mapped.has(label))mapped.set(label,[]);mapped.get(label).push(x)};
 for(const el of [...root.children]){
 const k=el.querySelector('[name]')?.name;
 if(k)add(group(k),el)
 }
 for(const [name,nodes] of Object.entries(extra))nodes.forEach(x=>add(name,x));
 if(mapped.has("Notes")){const notes=mapped.get("Notes");mapped.delete("Notes");mapped.set("Notes",notes)}
 root.replaceChildren();root.className='sections5';root.dataset.index=0;root.dataset.tabbed=tabbed?'yes':'no';
 const nav=document.createElement('div');nav.className='nav5';root.append(nav);
 const order=["Item","Modifiers","Weapon","Storage","Attack","Damage","Second damage","Save","Notes"];for(const [label,nodes] of (preserve?[...mapped]:[...mapped].sort(([a],[b])=>order.indexOf(a)-order.indexOf(b)))){
 const i=nav.children.length,d=document.createElement('details'),b=document.createElement('button');
 b.type='button';b.textContent=label;b.onclick=()=>{root.dataset.index=i;layoutBox5(root)};nav.append(b);
 d.innerHTML='<summary>'+esc(label)+'</summary><div class="forms"></div>';d.lastChild.append(...nodes);root.append(d)
 }
 layoutBox5(root)
}
function attackGroup5(k){
 if(['atkname','kind','atkrange','p8cat','p8prof','atkbonus','p8mode','p8magic','p8threshold','p8ability'].includes(k))return 'Attack';
 if(['p8save','p8dc','p8effect'].includes(k))return 'Save';
 if(['brief','atk_desc'].includes(k))return 'Notes';
 return /^(dmg2|p8stat2|p8flat2)/.test(k)?'Second damage':'Damage'
}
function casting91(){
 const root=dlg.querySelector('form>.forms'),field=k=>root.querySelector('[name="'+k+'"]');
 const ability=field('casting'),manual=field('pc6pt6manual'),level=field('pc6caster_level');
 ability.options[0].textContent='Manual DC and attack';
 function section(title,keys){
 const box=document.createElement('section');box.className='full cast91';
 box.innerHTML='<h2>'+title+'</h2>';
 root.append(box);for(const key of keys)box.append(field(key).closest('label'));return box
 }
 section('Spellcasting',['casting','pc6caster_level','pc6spell_save_dc','pc6spell_attack_bonus']);
 const slots=section('Spell slots', ['pc6pt6manual',...slots9.map(x=>x[0])]);
 slots.classList.add('counts91');manual.closest('label').prepend(manual);
 const hint=document.createElement('small');manual.closest('label').after(hint);
 function update(){
 for(const key of ['pc6spell_save_dc','pc6spell_attack_bonus'])field(key).closest('label').hidden=!!ability.value;
 hint.textContent=manual.checked?'Enter the maximum for each spell level.':npc?'Calculated from caster level.':'Calculated from your classes.';
 level.readOnly=!npc&&!manual.checked;
 for(const [key] of slots9){
 const el=field(key);el.readOnly=!manual.checked;el.min=0;el.step=1;
 if(!manual.checked)el.value=npc?num(parthasSlots[clamp(Math.floor(+level.value),20)]?.[Number(key[6])-1]):num(derive9({...a,pc6pt6manual:0})[key])
 }
 }
 root.addEventListener('change',update);update()
}
function design5(t,v){
 const root=dlg.querySelector('form>.forms');
 if(!root)return;
 if(t==='Classes'&&v.hpMode==='Manual'){
 const gains=document.createElement('div');gains.className='forms';root.after(gains);
 const update=()=>{const data=new FormData(dlg.querySelector('form'));let first=true;gains.innerHTML='';
 for(let j=0;j<13;j++){const job=data.get('job9'+j),die=classes9[job]?.[0];if(!die)continue;
 for(let i=1;i<=Math.min(20,+data.get('rank9'+j)||1);i++){
 const k='gain4'+job.split(' ·')[0]+i;if(!first&&!v[k])gains.insertAdjacentHTML('beforeend',input([k,job+' '+i+' · d'+die+' before CON',N],{[k]:data.get(k)??die/2+1}));first=false
 }}};
 root.addEventListener('input',update);update()
 }
 if(!['inventory','effect','attack','traits','Preferences'].includes(t))return;
 dlg.querySelector('.title h1').insertAdjacentHTML('afterend',selector5());
 if(["attack","inventory","effect"].includes(t))summary5(t,v);
 if(t==='attack')sections5(root,attackGroup5);
 else if(t==='inventory'||t==='effect'){
 const list=$('list4'),pick=list.previousElementSibling;pick.previousElementSibling.remove();
 const wrap=document.createElement('div');wrap.className='full';wrap.append(pick,list);
 const weapon=$('weaponFields');weapon.classList.add('full');
 sections5(root,k=>t==='effect'?(k==='body'?'Notes':'Effect'):['itemcontent','properties'].includes(k)?'Notes':k==='weapon4'?'Weapon':['bag','factor','container','location','group4'].includes(k)?'Storage':'Item',t==='inventory',t==='inventory'?{Weapon:[weapon],Modifiers:[wrap]}:{Modifiers:[wrap]})
 }else sections5(root,k=>t==='traits'?(/^(fx|delta|on)/.test(k)?'Modifiers':/^(uses|limit|recharge|scale|offset|multiplier|linkPool)/.test(k)?'Resources':'Feature'):['size3','coinWeight','slow','attuneLimit'].includes(k)?'Inventory':'Character',true)
}
function ask5(title,body,ok='Continue'){
 return new Promise(resolve=>{
 const d=document.createElement('dialog');d.className='ask5';
 d.innerHTML='<form method="dialog"><div class="title"><h1>'+esc(title)+'</h1></div>'+body+'<div class="foot"><button value="cancel" formnovalidate>Cancel</button><button class="primary" value="ok">'+esc(ok)+'</button></div></form>';
 document.body.append(d);d.onclose=()=>{resolve(d.returnValue==='ok'?new FormData(d.firstChild):null);d.remove()};d.showModal();d.querySelector('select,.primary')?.focus()
 })
}
function standard5(items){
 if(!items.length)return '';
 const ref=items.find(x=>x.v.atkname==='Actions in Combat');
 if(ref&&items.length>1)items=items.filter(x=>x!==ref);
 return '<details class="std5" data-search="'+esc(items.map(x=>x.v.atkname).join(' '))+'"><summary>Actions in Combat <small>'+items.length+' actions</small></summary>'+(ref&&items.length>1?copy(ref.v.atk_desc||ref.v.brief)+pen(ref.i):'')+items.map(({v,i})=>'<details><summary>'+esc(v.atkname)+'</summary>'+copy(v.atk_desc||v.brief)+btn('share3:'+i,'Send to chat')+pen(i)+'</details>').join('')+'</details>'
}
function summary5(t,v){
 const form=dlg.firstChild,strip=document.createElement('div');strip.className='strip5';form.querySelector('.title').after(strip);
 function update(){
 const read=(k)=>form.querySelector('[name="'+k+'"]');
 const name=read(t==='inventory'?'itemname':t==='attack'?'atkname':'name')?.value;
 let info=[];
 if(t==='attack'||t==='inventory'&&read('weapon4')?.checked){
 const w={};
 for(const el of form.querySelectorAll(t==='attack'?'[name]':'#weaponFields [name]'))w[el.name]=el.type==='checkbox'?+el.checked:el.value;
 const x=attack(w);info=[x.tohit?sign(x.bonus)+' to hit':'',w.atkrange,x.save,...x.parts.map(p=>p.f+' '+p.type)]
 }else if(t==='inventory')info=[read('equipped')?.checked?'Equipped':'Carried',read('attuned')?.checked?'Attuned':'',num(read('itemweight')?.value)*num(read('itemcount')?.value)+' lb'];
 else info=[read('on')?.checked?'Active':'Inactive'];
 if(t!=='attack')info.push((v.mods4||[]).length+' modifiers');
 strip.innerHTML='<b>'+esc(name||cap(t))+'</b><span>'+esc(info.filter(Boolean).join(' · '))+'</span>'
 }
 form.addEventListener('input',update);form.addEventListener('change',update);form.addEventListener('click',()=>queueMicrotask(update));update()
}

if(local){render();load6()}else $('app').innerHTML='<main>Opening Parthas…</main>';
window.addEventListener('beforeunload',e=>{if(dispatch&&sent!==revision){e.preventDefault();e.returnValue=''}});
const noop=()=>{};
const computed={parthas_equipment:{description:'Equipped inventory and attunement',cacheable:false,get:({character})=>{
 const saved=decode(character.attributes[key]).pc
 return JSON.stringify(worn(saved.rows.filter(([t])=>t==='inventory').map(([,v])=>v)).map(p=>({slot:gearSlots[p.slot],name:p.name,attuned:p.attuned})))
}},parthas_int_mod:{description:'Saved Parthas Intelligence modifier',cacheable:false,get:({character})=>{
 try{const b=decode(character.attributes[key]).pc.fields;return b.dashboardInt??Math.floor((num(b.pt2_intelligence)-10)/2)}catch{return ''}
}}};
for(const [prop,field,label] of [['hp','pt2_hp','Hit points'],['hp_max','pt2_maxhp','Maximum hit points'],['ac','pt2_ac','Armor class'],['hp_temp','pt2_temp','Temporary hit points'],['pb','pt2_pb','Proficiency bonus']]){
 computed[prop]={description:label,tokenBarValue:prop==='hp'||prop==='ac',cacheable:false,get:({character})=>{
 const raw=character.attributes?.[key];if(!raw)return 0;
 const s=decode(raw);if(prop==='ac'&&!s.npc&&s.pc.fields.ac4!=null)return s.pc.fields.ac4;return num((s.npc?s.monster:s.pc).fields[field])+(s.npc?0:fx(prop==='ac'?'Armor class':prop==='pb'?'Proficiency':'__unused',s.pc))
 }};
}
// The SDK checks for a character first, but its mancer initializer then reads
// data.character.id unconditionally. An empty object permits lazy subscription.

if(!local)window.addEventListener('message',e=>{
 const data=e.data;
 if(e.source!==window.parent||data?.type!=='init'||!data.settings?.headless||!e.ports.length)return;

 const missing=data.character==null;
 if(missing)data.character={};
});
if(!local)initRelay({actions,computed,handlers:{
 onInit:({character,settings},api)=>{preference5(settings?.currentUserId||'local');
 if(!character?.id)return status('No character');
 try{readDashboard(character);restore(character);id=character.id;dispatch=api;status('Connected · Beacon');if(!campaign?.administrator)connect6();render();baseline9=structuredClone(state)}catch(e){status('Read error · Save blocked');notify(e.message)}
 },
 onChange:({character})=>{
 if(character?.id!==id)return;
 readDashboard(character);
 apiAttrs={...apiAttrs,...character.attributes};delete apiAttrs.parthas_dashboard_v1;delete apiAttrs['user.parthas_dashboard_v1'];
 if(character.attributes?.[key]){
 try{const remote=decode(character.attributes[key]);if(!equal9(remote,baseline9)&&!equal9(remote,outgoing9)){pending9=remote;receive9()}}catch(e){notify(e.message)}
 }
 },onSettingsChange:noop,onSharedSettingsChange:noop,onTranslationsRequest:()=>({}),onDragOver:noop,onDropOver:drop6
}}).catch(e=>{if(String(e)==='Headless')return;status('Connection failed');notify(String(e))});

document.addEventListener('scroll',e=>{
 if(e.target.classList?.contains('ndScroll'))rememberDirectory(e.target)
},true)
document.addEventListener('error',e=>{
 if(e.target.matches?.('.ndFace img'))e.target.remove()
},true)
function directoryInput(e){
 const field=e.target.dataset.nd
 if(!field||e.isComposing||((field==='query')!==(e.type==='input')))return
 const caret=e.target.selectionStart
 directoryChange(field,e.target.value)
 $('dashBody').innerHTML=dashboardBody()
 const input=document.querySelector('[data-nd="'+field+'"]')
 input?.focus({preventScroll:true})
 if(caret!=null)input?.setSelectionRange(caret,caret)
}
document.addEventListener('input',directoryInput)
document.addEventListener('change',directoryInput)

document.addEventListener('input',event=>{
 if(event.target.id==='psFind')shopSearch(shopBlock(),shopPeople(),event.target.value)
})
document.addEventListener('error',event=>{
 if(event.target.matches?.('.ps img'))event.target.remove()
},true)
