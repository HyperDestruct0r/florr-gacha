// Pass 2.0 referral helpers (browser + tests). CLIENT SIDE ONLY NEEDS TO CARRY A CODE: the database validates it, creates the attribution
// at signup, counts qualifying openings and pays rewards. Nothing here is trusted by the server.
(function(r){
var RE=/^[A-HJ-NP-Z2-9]{8}$/,KEY="florr.pendingReferral",TTL=30*24*3600*1000,mem=null;
// Canonical form (8 chars, no I/O/0/1) or null. Whatever the browser sends is only a claim; the server re-validates it.
function normalize(v){if(typeof v!=="string")return null;var s=v.trim().toUpperCase();return RE.test(s)?s:null}
function fromSearch(search){try{return normalize(new URLSearchParams(search||"").get("ref"))}catch(_){return null}}
function store(code){mem={code:code,at:Date.now()};try{localStorage.setItem(KEY,JSON.stringify(mem))}catch(_){}}
function pending(){var o=mem;if(!o){try{o=JSON.parse(localStorage.getItem(KEY)||"null")}catch(_){o=null}}
 if(!o||typeof o!=="object"||!normalize(o.code)||!(Date.now()-Number(o.at)<TTL))return null;return normalize(o.code)}
function clear(){mem=null;try{localStorage.removeItem(KEY)}catch(_){}}
// Called once on page load: remembers a valid ?ref= code and removes it from the address bar.
function capture(loc,hist){
 var code=fromSearch(loc&&loc.search);if(!code)return null;store(code);
 try{var q=String(loc.search||"").replace(/^\?/,"").split("&").filter(function(x){return x&&x.split("=")[0]!=="ref"}).join("&");if(hist&&hist.replaceState)hist.replaceState(null,"",loc.pathname+(q?"?"+q:"")+(loc.hash||""))}catch(_){}
 return code}
function link(base,code){var c=normalize(code);return c?String(base||"").replace(/\/*$/,"/")+"?ref="+encodeURIComponent(c):""}
var API={normalize:normalize,fromSearch:fromSearch,pending:pending,clear:clear,capture:capture,link:link,_store:store};
if(typeof module!=="undefined")module.exports=API;else{r.Referral=API;try{capture(r.location,r.history)}catch(_){}}})(this);
