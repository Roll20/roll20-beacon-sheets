const performance=globalThis.performance||{now:()=>Date.now()}
export {performance}
// The Mod VM may lack browser encoders and message listeners.
import {Buffer} from 'buffer'
const atob=s=>Buffer.from(s,'base64').toString('binary')
class TextDecoder { decode(bytes){return Buffer.from(bytes).toString('utf8')} }
const setImmediate=(task,...args)=>setTimeout(task,0,...args)
export {atob,TextDecoder,setImmediate}
