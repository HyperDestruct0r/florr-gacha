(function(){
var DB=PETAL_DB,C=CONFIG,G=Gacha,S=Store,store=window.localStorage,$=function(i){return document.getElementById(i)};
// Pass 1.2 is an intentional clean start: remove only the previous app progress key.
if(C.legacyStorageKey)store.removeItem(C.legacyStorageKey);
var state=S.load(C,store)||G.newState(),byId={};DB.petals.forEach(function(p){byId[p.id]=p});
var ri=function(r){return C.rarities.indexOf(r)};
function save(){S.save(C,store,state);if(window.Cloud)Cloud.save(state)}
function card(e,flip,qty){var p=byId[e.petalId],d=document.createElement("div");
 d.className="card t"+ri(e.rarity)+" "+e.finish+(flip?"":" static");d.style.setProperty("--c",C.colors[e.rarity]);
 d.innerHTML='<div class="in"><div class="b">?</div><div class="f">'+(qty?'<span class="q">×'+qty+'</span>':'')+'<img src="icons/'+p.id+'.png" alt=""><div class="n">'+p.name+'</div><div class="r">'+e.rarity+'</div><div class="fin">'+(e.finish==="Normal"?"":"✨ ")+e.finish+'</div></div></div>';
 if(flip)d.onclick=function(){d.classList.add("flip");check()};return d}
var cur=[];
function check(){var all=cur.length&&document.querySelectorAll("#reveal .card.flip").length===cur.length;$("revealAll").hidden=!cur.length||all;
 if(all){var best=cur.slice().sort(function(a,b){return ri(b.rarity)-ri(a.rarity)})[0];$("summary").textContent="Results: "+cur.map(function(e){return byId[e.petalId].name+" ("+e.rarity+(e.finish!=="Normal"?", "+e.finish:"")+")"}).join(" · ")}}
$("openBtn").onclick=function(){var pulls=G.openPack(DB,C,Math.random);G.applyOpening(state,pulls);save();cur=pulls;$("summary").textContent="";var r=$("reveal");r.innerHTML="";pulls.forEach(function(e){r.appendChild(card(e,true))});check();$("revealAll").hidden=false};
$("revealAll").onclick=function(){document.querySelectorAll("#reveal .card").forEach(function(c,i){setTimeout(function(){c.classList.add("flip");check()},i*180)})};
function oddsHtml(o){return Object.keys(o).map(function(k){return'<div class="oddrow" style="--c:'+(C.colors[k]||"#999")+'"><span>'+k+'</span><span>'+o[k]+'%</span></div>'}).join("")}
$("odds").innerHTML=oddsHtml(C.rarityOdds);$("fodds").innerHTML=oddsHtml(C.finishOdds);
$("fR").innerHTML='<option value="">All rarities</option>'+C.rarities.map(function(r){return"<option>"+r+"</option>"}).join("");
$("fF").innerHTML='<option value="">All finishes</option>'+C.finishes.map(function(r){return"<option>"+r+"</option>"}).join("");
function inv(){var fr=$("fR").value,ff=$("fF").value,s=$("sort").value,l=Object.keys(state.inventory).map(function(k){return state.inventory[k]}).filter(function(e){return(!fr||e.rarity===fr)&&(!ff||e.finish===ff)});
 l=l.filter(function(e){return byId[e.petalId]&&G.isVerified(byId[e.petalId])});
 l.sort(function(a,b){return s==="rar-a"?ri(a.rarity)-ri(b.rarity):s==="name"?byId[a.petalId].name.localeCompare(byId[b.petalId].name):s==="qty"?b.qty-a.qty:s==="new"?b.first-a.first:ri(b.rarity)-ri(a.rarity)});
 var g=$("invGrid");g.innerHTML=l.length?"":'<p class="note">Nothing here yet. Open some pulls!</p>';l.forEach(function(e){g.appendChild(card(e,false,e.qty))})}
["fR","fF","sort"].forEach(function(i){$(i).onchange=inv});
function book(){var c=G.completion(DB,C,state);$("bookPct").innerHTML="<b>"+c.pct.toFixed(1)+"%</b> complete ("+c.found+" / "+c.total+" petal-rarity pairs)";$("bookBar").style.width=c.pct+"%";
 var h="";G.visiblePetals(DB).forEach(function(p){var any=false,chips=p.availableRarities.map(function(r){
  var fs=C.finishes.map(function(f){var e=state.inventory[p.id+"|"+r+"|"+f];return e?1:0}),got=fs.some(Boolean);any=any||got;
  if(!(r in C.rarityOdds))return'<div class="chip na" style="--c:'+C.colors[r]+'" title="Not obtainable from pulls">'+r+'<br>n/a</div>';
  return'<div class="chip'+(got?" got":"")+'" style="--c:'+C.colors[r]+'">'+r+'<div class="dots">'+["N","H","G"].map(function(l,i){return'<span class="'+l+(fs[i]?" on":"")+'">'+l+'</span>'}).join("")+'</div></div>'}).join("");
  h+='<div class="pet'+(any?"":" lock")+'"><img src="icons/'+p.id+'.png" alt=""><div><b>'+(any?p.name:p.name+" 🔒")+'</b>'+(p.needsVerification?' <span class="warn">⚠ needs verification</span>':'')+(p.specialCase?' <span class="warn">'+p.specialCase+'</span>':'')+'<div class="row">'+chips+'</div></div></div>'});
 $("bookList").innerHTML=h}
function prof(){var p=G.profile(DB,C,state);$("stats").innerHTML=[["Total pulls",p.totalPulls],["Openings",p.openings],["Cards collected",p.cards],["Unique petals discovered",p.uniquePetals+" / "+G.visiblePetals(DB).length],["Holographic cards discovered",p.holo],["Golden cards discovered",p.gold],["Collection completion",p.completion.pct.toFixed(1)+"%"]].map(function(x){return"<div>"+x[0]+"<b>"+x[1]+"</b></div>"}).join("")}
$("resetBtn").onclick=function(){if(confirm("Erase ALL progress? This cannot be undone.")&&confirm("Really reset everything?")){S.reset(C,store);state=G.newState();save();cur=[];$("reveal").innerHTML="";$("summary").textContent="";$("revealAll").hidden=true;show("profile")}};
function authStatus(msg){$("authStatus").textContent=msg}
function renderAuth(session){var signed=!!(session&&session.user);$("authSignedOut").hidden=signed;$("authSignedIn").hidden=!signed;$("accountEmail").textContent=signed?(session.user.email||"Signed-in user"):"";if(signed)authStatus("Cloud sync connected. Your progress is backed up.");else authStatus("Not signed in. Local saving is active.")}
if(window.Cloud&&Cloud.isConfigured()){Cloud.onReady(function(){Cloud.onAuthChange(function(session){renderAuth(session)});Cloud.getSession().then(async function(session){renderAuth(session);if(session){var remote=await Cloud.load();if(remote){state=remote;S.save(C,store,state);inv();book();prof();authStatus("Signed in. Cloud inventory loaded.")}}}).catch(function(e){authStatus("Connection error: "+e.message)})});
 $("signUpBtn").onclick=async function(){try{authStatus("Creating account…");var r=await Cloud.signUp($("authEmail").value.trim(),$("authPassword").value);if(r.needsEmail)authStatus("Check your email to confirm your account, then log in.");else authStatus("Account created.")}catch(e){authStatus(e.message)}};
 $("signInBtn").onclick=async function(){try{authStatus("Logging in…");var r=await Cloud.signIn($("authEmail").value.trim(),$("authPassword").value);var remote=await Cloud.load();if(remote){state=remote;S.save(C,store,state);cur=[];$ ("reveal").innerHTML="";$ ("summary").textContent="";inv();book();prof();authStatus("Signed in. Cloud inventory loaded.")}else{await Cloud.save(state);authStatus("Signed in. Your new cloud save is ready.")}renderAuth(await Cloud.getSession())}catch(e){authStatus(e.message)}};
 $("signOutBtn").onclick=async function(){try{await Cloud.signOut();renderAuth(null)}catch(e){authStatus(e.message)}};
}else{["signUpBtn","signInBtn"].forEach(function(id){$(id).disabled=true});authStatus("Supabase is not configured yet. Add the project URL and public anon key in js/config.js.")}
function show(p){document.querySelectorAll(".page").forEach(function(x){x.classList.toggle("on",x.id===p)});document.querySelectorAll("#nav button").forEach(function(b){b.classList.toggle("on",b.dataset.p===p)});
 if(p==="inventory")inv();if(p==="book")book();if(p==="profile")prof()}
document.querySelectorAll("#nav button").forEach(function(b){b.onclick=function(){show(b.dataset.p)}});
})();
