// Each inventory row owns its last location, including when unequipped.
// The carried area has no capacity. Nothing here consumes the item.
export const slots=['Head','Neck','Shoulders','Chest','Wrists','Hands','Waist','Feet','Main Hand','Off Hand','Ranged Weapon','Secondary Weapon','Ring 1','Ring 2','Ring 3','Ring 4','Ring 5','Carried']
export const carried=17
const on=x=>[true,1,'1','Yes'].includes(x)
export function where(v){return Number.isInteger(v?.place18)&&slots[v.place18]?v.place18:carried}
export function worn(items){
 return items.filter(v=>on(v.equipped)).map(v=>({id:v.id3,name:v.itemname,slot:where(v),attuned:on(v.attuned)}))
}
export function checkPlan(items,plan){
 const ids=new Set(),places=new Set()
 for(const p of plan){
  const item=items.find(v=>v.id3===p.id)
  if(!item)throw Error('Missing item: '+p.name+'. Update the preset before applying it.')
  if(!Number.isInteger(p.slot)||!slots[p.slot]||ids.has(p.id)||(p.slot!==carried&&places.has(p.slot)))throw Error('Duplicate item or invalid equipment slot.')
  if(p.attuned&&!on(item.requires))throw Error(item.itemname+' no longer requires attunement. Update this preset.')
  ids.add(p.id);places.add(p.slot)
 }
}
export function writePlan(items,plan){
 checkPlan(items,plan)
 const selected=new Map(plan.map(p=>[p.id,p]))
 for(const v of items){
  const p=selected.get(v.id3)
  v.equipped=p?'Yes':'No';v.attuned=p?.attuned?'Yes':'No'
  if(p)v.place18=p.slot
 }
}
export function place(plan,item,slot,attuned){
 const next=plan.filter(p=>p.id!==item.id3&&(slot===carried||p.slot!==slot))
 next.push({id:item.id3,name:item.itemname,slot,attuned})
 return next
}
export function silhouette(plan,focus){
 const areas=[
 'M82 57 Q82 14 100 14 Q118 14 118 57 L110 65 H90Z M89 41 L100 32 L111 41 L100 57Z',
 'M84 64 L100 78 L116 64 L100 96Z',
 'M86 60 L57 66 L39 90 L65 100 L76 78Z M114 60 L143 66 L161 90 L135 100 L124 78Z',
 'M75 79 L100 100 L125 79 L135 103 L123 138 L100 144 L77 138 L65 103Z',
 'M41 133 L60 139 L49 170 L29 164Z M159 133 L140 139 L151 170 L171 164Z',
 'M29 167 L47 173 L40 192 L26 189 L22 180Z M171 167 L153 173 L160 192 L174 189 L178 180Z',
 'M75 141 L100 147 L125 141 L130 156 L100 161 L70 156Z',
 'M60 243 L85 246 L81 299 L43 299 L60 284Z M140 243 L115 246 L119 299 L157 299 L140 284Z',
 'M10 163 L17 163 L19 280 L13 295 L8 280Z M2 199 H26 V205 H2Z',
 'M146 181 L170 173 L194 181 Q196 224 170 242 Q144 224 146 181Z'
 ]
 const shape=(i,d)=>'<path data-act="eqSlot:'+i+'" data-place="'+i+'" class="'+(focus===i?'focus':plan.some(p=>p.slot===i)?'filled':'vacant')+'" d="'+d+'"><title>'+slots[i]+'</title></path>'
 return '<svg class="eqFigure" viewBox="0 0 200 312" aria-label="Worn equipment" fill-rule="evenodd" stroke-linejoin="round"><circle cx="100" cy="142" r="94" fill="none" stroke="#335449"/><path fill="#183d33" stroke="#46695c" d="M55 81 L145 81 L163 234 L100 267 L37 234Z"/><path fill="#37564e" d="M45 92 L65 94 L56 141 L40 135Z M155 92 L135 94 L144 141 L160 135Z M73 153 L127 153 L140 246 L115 250 L100 190 L85 250 L60 246Z"/>'+areas.map((d,i)=>shape(i,d)).join('')+'<path d="M70 159 L100 165 L130 159 L140 200 L110 213 L100 191 L90 213 L60 200Z" fill="#326251" stroke="#668678"/>'+[12,13,14,15,16].map((i,n)=>'<circle data-act="eqSlot:'+i+'" data-place="'+i+'" class="'+(focus===i?'focus':plan.some(p=>p.slot===i)?'filled':'vacant')+'" cx="'+(44+n*28)+'" cy="304" r="6"><title>'+slots[i]+'</title></circle>').join('')+'</svg>'
}
