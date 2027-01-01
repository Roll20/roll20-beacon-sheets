import template from "./atlas.html";
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const fallback = template.match(/url\((data:image\/svg\+xml;base64,[^)]+)\)/)[1];
let jump,
  ctx,
  history6 = new Map();
export function atlasContext(data, user, id, go) {
  const key = "parthas.atlas." + JSON.stringify([user, id]);
  let local = { stars: [], pins: [] };
  try {
    if (user && user !== "local")
      local = JSON.parse(localStorage.getItem(key)) || local;
  } catch {}
  ctx = { data, user, go, key, local };
}
export function atlasLinks(kind, id) {
  return (ctx?.data?.entries || [])
    .filter((x) => x[kind]?.includes(id))
    .map(
      (x) =>
        '<button type="button" class="atlasLink" data-act="atlasOpen:' +
        x.id +
        '">◆ ' +
        esc(x.name) +
        " ›</button>",
    )
    .join("");
}
export function atlasFocus(id) {
  jump = id;
}
export function atlasQuick(d) {
  if (d.error) return esc(d.error);
  const loc = d.entries.find((x) => x.id === d.party),
    stars = d.entries.filter((x) => ctx.local.stars.includes(x.id));
  const src = d.map || fallback,
    [x, y] = loc?.pos || [500, 500];
  return (
    '<button type="button" class="atlasMini" data-act="atlasOpen:' +
    (loc?.id || 0) +
    '"><img alt="" src="' +
    esc(src) +
    '" style="left:' +
    (50 - x * 0.22) +
    "%;top:50%;transform:translateY(-" +
    y / 10 +
    '%)">' +
    (loc ? "<b>◆</b>" : "") +
    "</button><h1>" +
    esc(loc?.name || "Party location unset") +
    "</h1><small>" +
    d.entries.length +
    " discovered · " +
    stars.length +
    " favorites</small>" +
    stars
      .map(
        (x) =>
          '<button type="button" class="atlasLink" data-act="atlasOpen:' +
          x.id +
          '">★ ' +
          esc(x.name) +
          " ›</button>",
      )
      .join("")
  );
}
let active;
const cameras=new Map()
function remember(key,camera){
 cameras.set(key,camera)
 try{sessionStorage.setItem(key+'.camera',JSON.stringify(camera))}catch{}
}
function recall(key){
 try{return cameras.get(key)||JSON.parse(sessionStorage.getItem(key+'.camera'))}catch{return cameras.get(key)}
}
function syncFrame(){
 if(active?.ready && active.pending){
  active.frame.contentWindow.postMessage({atlasUpdate:active.pending},'*')
  active.pending=null
 }
}
window.addEventListener("message", (event) => {
  if (
    !active ||
    !active.frame.isConnected ||
    event.source !== active.frame.contentWindow
  )
    return;
  const { atlas, payload } = event.data || {};
  const { send, frame, scope, data, admin } = active;
  try {
    if(atlas==='ready'){active.ready=true;syncFrame();return}
    if(atlas==='camera'){remember(scope.key,payload);return}
    if (atlas === "save") {
      const { req, focus, ...camera } = payload;
      remember(scope.key,camera);history6.set(scope.key, {
        camera,
        focus: req.op === "create" ? data.serial + 1 : focus,
      });
      send(data.ref, req);
    } else if (atlas === "go") scope.go(payload.k, payload.id, admin);
    else if (atlas === "local") {
      if (!scope.user || scope.user === "local")
        throw Error(
          "Player identity unavailable. Local changes were not saved.",
        );
      localStorage.setItem(scope.key, JSON.stringify(payload));
      scope.local = payload;
    }
  } catch (e) {
    frame.contentWindow.postMessage({ error: e.message }, "*");
  }
});
export function atlasView(data, admin, send) {
  if (data.error) return "<p>" + esc(data.error) + "</p>";
  const scope = ctx;
  queueMicrotask(() => {
    const frame = document.getElementById("atlasFrame");
    if (!frame || scope !== ctx) return;
    const previous = history6.get(scope.key) || {};
    const packet = {
      ...data,
      admin,
      user: scope.user,
      local: scope.local,
      camera: previous.camera||recall(scope.key),
      focus: jump || previous.focus,
    };
    const jumpTo=jump; jump = null;
    const existing=active?.frame===frame&&active.scope.key===scope.key&&active.admin===admin
    const signature=JSON.stringify({...data,ref:null})
    if(existing){
      Object.assign(active,{send,scope,data})
      if(active.signature!==signature||jumpTo){
        active.signature=signature
        active.pending={...packet,focus:jumpTo,created:previous.focus===data.serial&&data.serial>active.lastSerial}
        syncFrame()
      }
      active.lastSerial=data.serial
      history6.delete(scope.key)
      return
    }
    history6.delete(scope.key)
    active = {send,frame,scope,data,admin,signature,lastSerial:data.serial}
    frame.srcdoc = template.replace("__ATLAS_DATA__", () =>
      JSON.stringify(packet).replaceAll("<", "\\u003c"),
    );
  });
  return '<div id="atlasNotice" role="status"></div><iframe id="atlasFrame" sandbox="allow-scripts allow-forms" title="Atlas of Parthas" style="display:block;width:100%;height:clamp(600px,80vh,900px);border:0"></iframe>';
}
