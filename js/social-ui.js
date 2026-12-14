// Pass 1.5 UI: username gate, leaderboards, public profiles.
// Presentation only. Scores, ranks and usernames are produced and validated by the database.
(function(){
var C=CONFIG,S=Scoring,$=function(i){return document.getElementById(i)};
var LB={
 value:{label:"Collection Value",desc:"Total score of the cards you currently own.",main:function(r){return[fmt(r.score),"points"]}},
 cards:{label:"Total Cards",desc:"Number of cards currently owned.",main:function(r){return[fmt(r.total_cards),"cards"]}},
 unique:{label:"Unique Collection",desc:"Number of Unique cards currently owned.",main:function(r){return[fmt(r.unique_cards),"Unique"]}},
 level:{label:"Player Level",desc:"Level and total XP. Ties go to whoever reached that XP first.",main:function(r){return["Level "+fmt(r.level),fmtXpT(r.xp_tenths)+" XP"]}},
completion:{label:"Collection Completion",desc:"Distinct petal-rarity combinations owned (duplicates and finishes count once).",main:function(r){return[fmt(r.distinct_combos),"pairs"]}}};
var cat="value",offset=0,total=0,seq=0,myName=null,pageSize=C.leaderboard.pageSize,levelCosmetics={};
function fmt(n){return Number(n).toLocaleString("en-US")}
function fmtXpT(t){return window.Progression?Progression.fmtXp(t):String(Math.floor(t/10))}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}
function cloudOn(){return window.Cloud&&Cloud.isConfigured()}

// ---------------- username gate ----------------
function gateValidate(){var n=$("gateName").value,p=S.usernameProblem(n);$("gateBtn").disabled=!!p;$("gateHint").textContent=p&&n?p:"Letters, numbers and underscores only. Case does not matter for uniqueness.";$("gateError").textContent=""}
async function gateSubmit(){
 var n=$("gateName").value.trim();if(S.usernameProblem(n))return;
 if(!await Kit.confirm('Your username will be "'+n+'" permanently. It cannot be changed afterwards. Continue?',{title:"Confirm username",confirmLabel:"Use this username"}))return;
 $("gateBtn").disabled=true;$("gateError").textContent="Saving…";
 try{var name=await Cloud.claimUsername(n);setName(name);$("gateError").textContent=""}
 catch(e){$("gateError").textContent=e.message||"Could not save your username.";$("gateBtn").disabled=false}}
function setName(n){myName=n;if(window.UIKit&&UIKit.setIdentity)UIKit.setIdentity(n||null);$("usernameGate").hidden=!!n||!isSigned;$("accountUsernameRow").hidden=!n;$("accountUsername").textContent=n||""}
var isSigned=false;
async function checkSession(session){
 isSigned=!!(session&&session.user);
 if(!isSigned){setName(null);$("usernameGate").hidden=true;return}
 try{var n=await Cloud.getMyUsername();setName(n);if(!n){$("gateName").value="";gateValidate();$("gateName").focus()}}
 catch(e){$("usernameGate").hidden=true;var a=$("authStatus");if(a)a.textContent=e.message+" (Have the Pass 1.5 SQL migrations been run?)"}}

// ---------------- leaderboards ----------------
function tabs(){var t=$("lbTabs");t.innerHTML="";C.leaderboard.categories.forEach(function(k){var b=el("button",k===cat?"on":"",LB[k].label);b.type="button";b.setAttribute("role","tab");b.onclick=function(){cat=k;offset=0;tabs();loadLb()};t.appendChild(b)});$("lbDesc").textContent=LB[cat].desc}
function openPlayer(name,publicId){location.hash="#player/"+(publicId||encodeURIComponent(name))}
function subStats(r){var w=el("div","lb-sub");if(r.level!==undefined&&r.public_id){var sp0=el("span","");sp0.appendChild(el("i","","Total XP"));sp0.appendChild(document.createTextNode(" "+fmtXpT(r.xp_tenths)));w.appendChild(sp0);return w}[["Score",r.score],["Cards",r.total_cards],["Unique",r.unique_cards],["Pairs",r.distinct_combos]].forEach(function(x){var sp=el("span","");sp.appendChild(el("i","",x[0]));sp.appendChild(document.createTextNode(" "+fmt(x[1])));w.appendChild(sp)});return w}
function avatarForLevel(r){if(cat!=="level"||!window.ProfileCard)return null;var f=levelCosmetics[r.frame_id],de=levelCosmetics[r.avatar_deco_id],url=r.has_avatar&&r.public_id&&C.supabase&&C.supabase.url?C.supabase.url+"/functions/v1/serve-avatar?public_id="+encodeURIComponent(r.public_id):null;return ProfileCard.avatar(r.username,f,{deco:de,avatarUrl:url})}
function bgForLevel(node,r){var bg=cat==="level"&&levelCosmetics[r.background_id];if(bg&&bg.asset_path&&/^assets\/[a-z0-9/_-]+\.(webp|png|jpg)$/i.test(bg.asset_path)){node.style.backgroundImage="linear-gradient(90deg,var(--p),rgba(0,0,0,.22)),url(\""+bg.asset_path+"\")";node.style.backgroundSize="cover";node.style.backgroundPosition="center"}}
function podiumTile(r,place){var d=el("div","pod p"+place);d.tabIndex=0;d.setAttribute("role","link");bgForLevel(d,r);d.appendChild(el("div","pod-medal","#"+place));var av=avatarForLevel(r);if(av)d.appendChild(av);d.appendChild(el("div","pod-name",r.username));var m=LB[cat].main(r);d.appendChild(el("div","pod-main",m[0]));d.appendChild(el("div","pod-unit",m[1]));d.appendChild(subStats(r));d.onclick=function(){openPlayer(r.username,r.public_id)};d.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();openPlayer(r.username,r.public_id)}};return d}
function row(r){
 var d=el("div","lb-row"+(myName&&r.username.toLowerCase()===myName.toLowerCase()?" me":""));d.tabIndex=0;d.setAttribute("role","link");bgForLevel(d,r);
 var m=LB[cat].main(r);d.appendChild(el("div","lb-rank","#"+fmt(r.rank)));var nm=el("div","lb-name");var av=avatarForLevel(r);if(av)nm.appendChild(av);nm.appendChild(document.createTextNode(r.username));d.appendChild(nm);d.appendChild(el("div","lb-main",m[0]+" "+m[1]));
 d.appendChild(subStats(r));
 d.onclick=function(){openPlayer(r.username,r.public_id)};d.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();openPlayer(r.username,r.public_id)}};return d}
async function loadLb(){
 var my=++seq,box=$("lbList");box.innerHTML="";box.appendChild(Kit.spinner("Loading leaderboard…"));$("lbPrev").disabled=$("lbNext").disabled=true;
 if(!cloudOn()){box.innerHTML="";box.appendChild(Kit.errorBox("Supabase is not configured."));return}
 try{
  var rows;if(cat==="level"){var both=await Promise.all([Cloud.levelLeaderboard(pageSize,offset),Cloud.cosmeticCatalog()]);var lv=both[0];levelCosmetics=Progression.catalogMap(both[1]);rows=(lv.players||[]).map(function(x){x.total_players=lv.total;return x})}else{levelCosmetics={};rows=await Cloud.loadLeaderboard(cat,pageSize,offset)}if(my!==seq)return;
  box.innerHTML="";total=rows.length?Number(rows[0].total_players):0;
  if(!rows.length){box.appendChild(el("p","note",offset?"No more players.":"No players on the leaderboard yet."))}
  var pod=$("lbPodium"),rest=rows;pod.innerHTML="";pod.hidden=true;
  if(offset===0&&rows.length>=3){pod.hidden=false;[0,1,2].forEach(function(i){pod.appendChild(podiumTile(rows[i],i+1))});rest=rows.slice(3)}
  rest.forEach(function(r){box.appendChild(row(r))});
  var pages=Math.max(1,Math.ceil(total/pageSize));$("lbPage").textContent="Page "+(Math.floor(offset/pageSize)+1)+" of "+pages+" · "+fmt(total)+" players";
  $("lbPrev").disabled=offset<=0;$("lbNext").disabled=offset+pageSize>=total;
 }catch(e){if(my!==seq)return;box.innerHTML="";$("lbPodium").hidden=true;box.appendChild(Kit.errorBox("Could not load the leaderboard: "+e.message,loadLb));$("lbPage").textContent=""}
 loadMine(my)}
async function loadMine(my){
 var m=$("lbMine");m.hidden=true;if(!isSigned||!myName)return;
 try{var e;if(cat==="level"){var mp=await Cloud.getMyProgression(),lt=await Cloud.levelLeaderboard(1,0);e={rank:mp.rank,total_players:lt.total,username:myName,level:mp.level,xp_tenths:mp.xp_tenths,public_id:mp.public_id}}else e=await Cloud.loadMyLeaderboardEntry(cat);if(my!==seq||!e)return;m.hidden=false;m.innerHTML="";var w=el("div","lb-mine");w.appendChild(el("b","","Your rank: #"+fmt(e.rank)+" of "+fmt(e.total_players)));var mm=LB[cat].main(e);w.appendChild(el("span","",e.username+" · "+mm[0]+" "+mm[1]));var b=el("button","","View my profile");b.type="button";b.onclick=function(){openPlayer(e.username,e.public_id)};w.appendChild(b);m.appendChild(w)}catch(_){}}
async function doSearch(){
 var q=$("lbSearch").value.trim(),out=$("lbSearchResults");out.innerHTML="";if(!q)return;
 try{var r=await Cloud.searchPlayers(q);if(!r.length)out.appendChild(el("span","note","No players found."));r.forEach(function(x){var b=el("button","",x.username);b.type="button";b.onclick=function(){openPlayer(x.username)};out.appendChild(b)})}catch(e){out.appendChild(el("span","note lb-err",e.message))}}
function scoreTable(){var t=$("scoreTable");if(t.childNodes.length)return;C.scoring.rarityOrder.slice().reverse().forEach(function(r){var d=el("div","",r);d.style.borderLeft="4px solid "+(C.colors[r]||"#999");d.appendChild(el("b","",fmt(C.scoring.rarityPoints[r])));t.appendChild(d)});
 Object.keys(C.scoring.finishMultipliers).forEach(function(f){var d=el("div","",f+" finish");d.appendChild(el("b","","×"+C.scoring.finishMultipliers[f]));t.appendChild(d)})}

// ---------------- public profile ----------------
async function showProfile(name){
 UIKit.show("player");var body=$("playerBody");body.innerHTML="";body.appendChild(el("div","panel","Loading profile…"));
 try{
  var p=await Cloud.loadPlayerProfile(name);body.innerHTML="";
  if(!p){body.appendChild(el("div","panel","Player not found."));return}
  var head=el("div","panel profile-head");head.appendChild(el("h2","",p.username));head.appendChild(el("p","note","Member since "+new Date(p.member_since+"T00:00:00Z").toLocaleDateString(undefined,{timeZone:"UTC",year:"numeric",month:"long",day:"numeric"})));if(window.TradeUI&&isSigned&&myName&&p.username.toLowerCase()!==myName.toLowerCase()){var tb=el("button","","Propose a trade");tb.type="button";tb.onclick=function(){TradeUI.startWith(p.username)};head.appendChild(tb)}body.appendChild(head);
  var st=el("div","panel"),g=el("div","stats");
  [["Collection score",fmt(p.score)],["Total cards",fmt(p.total_cards)],["Petal-rarity pairs",fmt(p.distinct_combos)],["Unique cards",fmt(p.unique_cards)],["Highest rarity",p.highest_rarity||"None yet"]].forEach(function(x){var d=el("div","",x[0]);d.appendChild(el("b","",x[1]));g.appendChild(d)});st.appendChild(el("h3","","Collection"));st.appendChild(g);body.appendChild(st);
  var rk=el("div","panel"),g2=el("div","stats");rk.appendChild(el("h3","","Leaderboard positions"));
  C.leaderboard.categories.forEach(function(k){var d=el("div","",LB[k].label);d.appendChild(el("b","",p.ranks&&p.ranks[k]?"#"+fmt(p.ranks[k])+" / "+fmt(p.total_players):"—"));g2.appendChild(d)});rk.appendChild(g2);body.appendChild(rk);
  var rc=el("div","panel"),g3=el("div","rar-grid");rc.appendChild(el("h3","","Cards by rarity"));
  C.scoring.rarityOrder.slice().reverse().forEach(function(r){var d=el("div","",r);d.style.setProperty("--c",C.colors[r]||"#999");d.appendChild(el("b","",fmt((p.rarity_counts||{})[r]||0)));g3.appendChild(d)});rc.appendChild(g3);body.appendChild(rc);
 }catch(e){body.innerHTML="";var pn=el("div","panel lb-err","Could not load profile: "+e.message);body.appendChild(pn)}}
function route(){var m=/^#\/?player\/(.+)$/.exec(location.hash);if(m){var v;try{v=decodeURIComponent(m[1])}catch(_){return}if(window.ProgressionUI){ProgressionUI.showPlayer(v,function(){showProfile(v)})}else showProfile(v)}}

// ---------------- wiring ----------------
$("gateName").oninput=gateValidate;$("gateName").onkeydown=function(e){if(e.key==="Enter"&&!$("gateBtn").disabled)gateSubmit()};
$("gateBtn").onclick=gateSubmit;$("gateSignOut").onclick=function(){$("signOutBtn").click()};
$("lbPrev").onclick=function(){offset=Math.max(0,offset-pageSize);loadLb()};$("lbNext").onclick=function(){offset+=pageSize;loadLb()};
$("lbSearchBtn").onclick=doSearch;$("lbSearch").onkeydown=function(e){if(e.key==="Enter")doSearch()};
$("playerBack").onclick=function(){history.replaceState(null,"",location.pathname+location.search);UIKit.show(window.ProgressionUI&&ProgressionUI.backTo?ProgressionUI.backTo():"leaderboard")};
$("viewMyProfile").onclick=function(){if(myName)openPlayer(myName)};
window.addEventListener("hashchange",route);
tabs();scoreTable();
if(cloudOn()){Cloud.onAuthChange(function(s){checkSession(s)});Cloud.getSession().then(checkSession).catch(function(){}).then(function(){setTimeout(route,0)})}else setTimeout(route,0);   // deferred so progression-ui.js (loaded after this file) can take the route
window.SocialUI={openPlayer:openPlayer,onShowLeaderboard:function(){tabs();loadLb()}};
})();
