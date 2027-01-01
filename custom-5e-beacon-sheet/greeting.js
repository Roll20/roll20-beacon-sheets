// A replacement greeting node resumes the same timeline during a dashboard refresh.
export function typeGreetings(root,enabled,starts){
 for(const node of root.querySelectorAll('.psKeeper q')){
  const text=node.getAttribute('aria-label')??node.textContent
  const key=JSON.stringify([node.dataset.voice,text])
  if(!enabled||!text){node.textContent=text;continue}
  if(!starts.has(key))starts.set(key,performance.now())
  const start=starts.get(key),chars=Array.from(text),delay=Math.min(30,4000/chars.length)
  node.setAttribute('aria-label',text)
  function tick(now){
   if(!node.isConnected||starts.get(key)!==start)return
   const count=Math.max(1,Math.floor((now-start)/delay)+1)
   node.textContent=chars.slice(0,count).join('')
   if(count<chars.length)requestAnimationFrame(tick)
  }
  tick(performance.now())
 }
}
