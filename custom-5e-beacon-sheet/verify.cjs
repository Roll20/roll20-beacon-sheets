const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const sent=[]
const vmHost={crypto:require('node:crypto').webcrypto,postMessage:data=>sent.push(data),setTimeout,clearTimeout,setInterval:()=>1,clearInterval,console}
vmHost.self=vmHost
const inject=data=>vmHost.onmessage({data})
vm.runInNewContext(fs.readFileSync('dist/worker.js','utf8'),vmHost)
assert.equal(sent.shift(),'ready')
inject({type:'init',relayId:'test',settings:{environment:'API',headless:true},character:{}})
const hello=sent.shift()
assert(hello.ready&&hello.computedSummary.parthas_equipment&&hello.actionSummary.pthdamage)
console.log('Headless handshake passed')
async function verify(){
 const wait=()=>new Promise(r=>setTimeout(r,30))
 const properties=Object.keys(hello.computedSummary).map(property=>({property}))
 inject({type:'getComputed',requestId:'test1',characterId:'test',properties})
 await wait()
 const request=sent.shift()
 if(request?.type==="error")throw Error(request.message)
 assert.equal(request?.type,'subscribe')
 const saved={npc:false,pc:{fields:{pt2_hp:14,pt2_intelligence:14,pt2_pb:2,pt2_ac:13},rows:[["inventory",{itemname:"Signet",place18:12,equipped:1,attuned:1}]]},monster:{fields:{},rows:[]}}
 inject({...request,character:{id:'test',attributes:{parthas_beacon_v2:JSON.stringify(saved)}}})
 await wait()
 const values=sent.find(x=>x.type==='computedValue')?.result
 console.log(values)
 assert.deepEqual(Array.from(values,v=>v.result),[JSON.stringify([{slot:'Ring 1',name:'Signet',attuned:true}]),2,14,0,13,0,2])
 const args=['r'+Buffer.from(JSON.stringify([[['1d6','1d6','Fire','Test']],[]])).toString('base64url')]
 inject({type:'performAction',action:'pthdamage',args,characterId:'test',requestId:'hit'})
 await wait()
 const roll=sent.find(v=>v.type==='roll')
 assert.equal(roll?.rolls.d0,'1d6')
 inject({type:'rollResults',requestId:roll.requestId,messageId:roll.messageId,results:{d0:{results:{result:4,dice:[4]}}}})
 await wait()
 const card=sent.find(v=>v.type==='post')
 assert(card?.content.includes('Fire')&&card.content.includes('Damage'))
 inject({type:'resolve',requestId:card.requestId})
 await wait()
 assert(sent.some(v=>v.type==='resolve'&&v.requestId==='hit'))
 console.log('Simulated damage action passed')
}
verify().catch(e=>{console.error(e);process.exit(1)})
