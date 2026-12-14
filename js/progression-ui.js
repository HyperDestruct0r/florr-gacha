// Pass 2.4 UI: XP notifications, Players directory, public player pages, profile card, customization, achievements.
// Presentation only. XP, levels, unlocks, ownership and search results all come from the database (Cloud.*); nothing here is trusted.
(function(){
"use strict";
var K=Kit,el=K.el,P=Progression,C=CONFIG,$=function(i){return document.getElementById(i)},cat={},catLoaded=null,from="leaderboard",mine=null,DIFF={easy:"Easy",medium:"Medium",hard:"Hard",legendary:"Legendary"};
var CATS=[["all","All"],["gacha","Gacha"],["collection","Collection"],["crafting","Crafting"],["trivia","Trivia"],["progression","Progression"]];
function cloudOn(){return window.Cloud&&Cloud.isConfigured()}
function fmt(n){return Number(n).toLocaleString("en-US")}
function petalName(id){var p=(window.PETAL_DB&&PETAL_DB.petals||[]).filter(function(x){return x.id===id})[0];return p?p.name:id}
function totalPairs(){try{return Gacha.pullableCombos(PETAL_DB,C).length}catch(_){return 0}}
function pct(pairs){var t=totalPairs();return t?Math.min(100,Math.round(pairs*1000/t)/10):null}
function loadCatalog(){if(catLoaded)return catLoaded;catLoaded=Cloud.cosmeticCatalog().then(function(l){cat=P.catalogMap(l);return cat}).catch(function(){catLoaded=null;return cat});return catLoaded}
function signedIn(){return window.UIKit&&UIKit.isSigned()}
function gate(box,what){box.innerHTML="";var b=el("button","primary","Sign in or create account");b.type="button";b.setAttribute("data-p","profile");box.appendChild(K.empty("lock","Sign in to "+what,"Your progression is stored in your account.",b))}
function errMsg(e){return e&&e.code==="RATE_LIMITED"?e.message:(e&&e.message)||"Something went wrong."}
function tile(r){var d=el("span","pc-mini");d.title=petalName(r.petal_id)+" · "+r.rarity+(r.finish!=="Normal"?" "+r.finish:"");var i=el("img");i.src="icons/"+(P.safePetalId(r.petal_id)||"basic")+".png";i.alt=d.title;i.width=36;i.height=36;i.decoding="async";d.appendChild(i);d.appendChild(el("small","",r.rarity+(r.finish!=="Normal"?" · "+r.finish:"")));d.style.setProperty("--c",C.colors[r.rarity]||"#999");return d}

// ---------------- XP notifications (summarised: one batch of toasts per burst, however many packs/crafts it covered) ----------------
var pend=null,timer=null;
function onXp(x){
 if(!x||typeof x!=="object"||!x.gained_tenths)return;
 if(!pend)pend={g:0,lb:x.level_before,la:x.level_after,n:0,ach:{},cos:{}};
 pend.g+=x.gained_tenths;pend.n++;pend.la=Math.max(pend.la,x.level_after);pend.lb=Math.min(pend.lb,x.level_before);
 (x.achievements||[]).forEach(function(a){pend.ach[a.id]=a});(x.cosmetics||[]).forEach(function(c){pend.cos[c.id]=c});
 mine=null;clearTimeout(timer);timer=setTimeout(flush,700)}
function flush(){
 var p=pend;pend=null;if(!p)return;
 K.toast(P.fmtGain(p.g)+(p.n>1?" from "+p.n+" actions":""),"info",2600);
 if(p.la>p.lb)K.toast(p.la-p.lb===1?"Level up! You reached level "+p.la+".":"Level up! Level "+p.lb+" \u2192 "+p.la+".","success",5000);
 var ach=Object.keys(p.ach).map(function(k){return p.ach[k]});
 ach.slice(0,2).forEach(function(a){K.toast("Achievement unlocked: "+a.name+" ("+P.fmtGain(a.xp_tenths)+")","success",5000)});
 if(ach.length>2)K.toast("+"+(ach.length-2)+" more achievements unlocked.","success",5000);
 var cos=Object.keys(p.cos).map(function(k){return p.cos[k].name});
 if(cos.length)K.toast("Unlocked: "+cos.slice(0,3).join(", ")+(cos.length>3?" and "+(cos.length-3)+" more":""),"success",5000);
 if(window.UIKit&&UIKit.current()==="profile")pages.profile()}

// ---------------- own profile card on the Profile page ----------------
async function getMine(){if(!mine)mine=await Cloud.getMyProgression();return mine}
var pages={};
pages.profile=async function(){
 var host=$("profCardHost");if(!host)return;host.innerHTML="";if(!cloudOn()||!signedIn())return;
 try{await loadCatalog();var m=await getMine(),name=$("accountUsername").textContent||"Player";
  var pc=el("div","panel");pc.appendChild(el("h3","","Your profile card"));
  pc.appendChild(ProfileCard.render({username:name,progress:{level:m.level,into_level_tenths:m.into_level_tenths,needed_tenths:m.needed_tenths},equipped:m.equipped,stats:{score:m.score,packs_opened:m.packs_opened},public_id:m.public_id,has_avatar:true},cat,{completionPct:pct(m.distinct_pairs),petalName:petalName}));
  var b=el("div","bar");[["Customize","customize"],["Achievements","achievements"]].forEach(function(x){var q=el("button","",x[0]);q.type="button";q.setAttribute("data-p",x[1]);b.appendChild(q)});
  host.appendChild(pc);pc.appendChild(b)
 }catch(e){host.appendChild(K.errorBox("Could not load your profile card: "+errMsg(e),pages.profile))}};

// ---------------- Players directory ----------------
var dir={q:"",offset:0,size:24,seq:0,timer:null};
function personRow(p){
 var d=el("div","pl-row");d.tabIndex=0;d.setAttribute("role","link");
 var fr=cat[p.frame_id],bd=cat[p.badge_id],tt=cat[p.title_id],deco=cat[p.avatar_deco_id],bg=cat[p.background_id];
 d.appendChild(ProfileCard.avatar(p.username,fr,{deco:deco,avatarUrl:p.has_avatar&&p.public_id&&C.supabase&&C.supabase.url?C.supabase.url+"/functions/v1/serve-avatar?public_id="+encodeURIComponent(p.public_id):null}));
 if(bg&&bg.asset_path&&/^assets\/[a-z0-9/_-]+\.(webp|png|jpg)$/i.test(bg.asset_path)){d.style.backgroundImage="linear-gradient(90deg,var(--p),rgba(0,0,0,.18)),url(\""+bg.asset_path+"\")";d.style.backgroundSize="cover";d.style.backgroundPosition="center";}
 var w=el("div","pl-who"),n=el("div","pl-name");n.appendChild(el("b","",p.username));
 if(bd){var g=el("span","pc-badge",(bd.style&&bd.style.glyph)||"\u2605");g.style.color=P.safeColor(bd.style&&bd.style.color);g.title=bd.name;n.appendChild(g)}
 w.appendChild(n);if(tt){var t=el("small","",tt.name);t.style.color=P.safeColor(tt.style&&tt.style.color,"#e6b85c");w.appendChild(t)}
 d.appendChild(w);d.appendChild(el("div","pl-lv","Lv "+p.level));d.appendChild(el("div","pl-sc",fmt(p.score)+" pts"));
 function open(){if(window.SocialUI)SocialUI.openPlayer(p.username,p.public_id)}
 d.onclick=open;d.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}};return d}
async function loadDir(){
 var my=++dir.seq,box=$("plList");box.innerHTML="";box.appendChild(K.spinner("Loading players\u2026"));$("plPrev").disabled=$("plNext").disabled=true;
 if(!cloudOn()){box.innerHTML="";box.appendChild(K.errorBox("Supabase is not configured."));return}
 try{await loadCatalog();var r=await Cloud.playersDirectory(dir.q,dir.size,dir.offset);if(my!==dir.seq)return;box.innerHTML="";
  if(!r.players.length)box.appendChild(K.empty("search",dir.q?"No players found":"No players yet",dir.q?"Try a shorter or different name. Search matches any part of a username.":"Players appear here as soon as they choose a username."));
  r.players.forEach(function(p){box.appendChild(personRow(p))});
  var pages_=Math.max(1,Math.ceil(r.total/dir.size));$("plPage").textContent="Page "+(Math.floor(dir.offset/dir.size)+1)+" of "+pages_+" \u00b7 "+fmt(r.total)+" player"+(r.total===1?"":"s");
  $("plPrev").disabled=dir.offset<=0;$("plNext").disabled=dir.offset+dir.size>=r.total;
 }catch(e){if(my!==dir.seq)return;box.innerHTML="";box.appendChild(K.errorBox(errMsg(e),loadDir));$("plPage").textContent=""}}
var wired=false;
pages.players=function(){
 if(!wired){wired=true;
  $("plSearch").oninput=function(){clearTimeout(dir.timer);dir.timer=setTimeout(function(){var v=$("plSearch").value.trim().toLowerCase();if(v!==dir.q){dir.q=v;dir.offset=0;loadDir()}},350)};
  $("plSearch").onkeydown=function(e){if(e.key==="Enter"){clearTimeout(dir.timer);dir.q=$("plSearch").value.trim().toLowerCase();dir.offset=0;loadDir()}};
  $("plPrev").onclick=function(){dir.offset=Math.max(0,dir.offset-dir.size);loadDir()};$("plNext").onclick=function(){dir.offset+=dir.size;loadDir()}}
 loadDir()};

// ---------------- Public player page ----------------
function stat(g,l,v){var d=el("div","");d.appendChild(document.createTextNode(l));d.appendChild(el("b","",v));g.appendChild(d)}
async function showPlayer(v,fallback){
 var cur=UIKit.current();if(cur!=="player")from=cur==="players"?"players":"leaderboard";
 UIKit.show("player");var body=$("playerBody");body.innerHTML="";body.appendChild(K.spinner("Loading profile\u2026"));
 try{
  await loadCatalog();var isId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
  var p=isId?await Cloud.getPublicPlayer(v):await Cloud.getPublicPlayerByName(v);body.innerHTML="";
  if(!p){body.appendChild(K.empty("search","Player not found","This profile link is not valid."));return}
  if(!isId&&location.hash.indexOf("#player/")===0)history.replaceState(null,"","#player/"+p.public_id);   // stable link from now on
  var st=p.stats||{},cp=pct(st.distinct_pairs);
  var head=el("div","panel");head.appendChild(ProfileCard.render(p,cat,{completionPct:cp,petalName:petalName}));
  var bar=el("div","bar");var cp2=el("button","ghost","Copy profile link");cp2.type="button";
  cp2.onclick=function(){var u=C.referral.baseUrl+"player/"+p.public_id;(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){K.toast("Profile link copied.","success")},function(){K.toast(u,"info",8000)})};bar.appendChild(cp2);
  head.appendChild(el("p","note","Member since "+new Date(p.member_since+"T00:00:00Z").toLocaleDateString(undefined,{timeZone:"UTC",year:"numeric",month:"long",day:"numeric"})+" \u00b7 Level rank #"+fmt(p.level_rank)));head.appendChild(bar);body.appendChild(head);
  var sp=el("div","panel"),g=el("div","stats");sp.appendChild(el("h3","","Statistics"));
  stat(g,"Collection score",fmt(st.score));stat(g,"Petals owned",fmt(st.petals_owned));stat(g,"Packs opened",fmt(st.packs_opened));stat(g,"Successful crafts",fmt(st.successful_crafts));stat(g,"Highest rarity",st.highest_rarity||"None yet");stat(g,"Completion",cp==null?"\u2014":cp+"%");
  sp.appendChild(g);body.appendChild(sp);
  var ap=el("div","panel");ap.appendChild(el("h3","","Achievements"));var cs=p.achievement_categories||{},tot=0,un=0;
  var g2=el("div","stats");CATS.slice(1).forEach(function(c){var x=cs[c[0]]||{unlocked:0,total:0};tot+=x.total;un+=x.unlocked;stat(g2,c[1],x.unlocked+" / "+x.total)});
  ap.appendChild(el("p","note",un+" of "+tot+" unlocked"));ap.appendChild(g2);
  var ul=el("div","ach-chips");(p.achievements||[]).slice(0,40).forEach(function(a){var c=el("span","ach-chip d-"+a.difficulty,a.name);c.title=(DIFF[a.difficulty]||"")+" \u00b7 "+a.category;ul.appendChild(c)});
  if(!(p.achievements||[]).length)ul.appendChild(el("p","note","No achievements unlocked yet."));ap.appendChild(ul);body.appendChild(ap);
  var sh=el("div","panel");sh.appendChild(el("h3","","Collection showcase"));var fv=(p.showcase||{}).favorites||[],sd=(p.showcase||{}).special||[];
  sh.appendChild(el("h4","","Favorite petals"));var r1=el("div","pc-minis");fv.forEach(function(x){r1.appendChild(tile(x))});if(!fv.length)r1.appendChild(el("p","note","No favorite petals selected."));sh.appendChild(r1);
  sh.appendChild(el("h4","","Special discoveries"));var r2=el("div","pc-minis");sd.forEach(function(x){r2.appendChild(tile(x))});if(!sd.length)r2.appendChild(el("p","note","No Holographic, Golden, Unique or Eternal petals yet."));sh.appendChild(r2);body.appendChild(sh);
 }catch(e){body.innerHTML="";if(fallback&&/function|schema cache|does not exist|could not find/i.test(e.message||"")){fallback();return}body.appendChild(K.errorBox("Could not load profile: "+errMsg(e),function(){showPlayer(v,fallback)}))}}

// ---------------- Achievements ----------------
var achCat="all";
pages.achievements=async function(){
 var host=$("achBody");host.innerHTML="";if(!cloudOn()||!signedIn()){gate(host,"see your achievements");return}
 host.appendChild(K.spinner("Loading achievements\u2026"));
 try{var l=await Cloud.getMyAchievements(),m=await Cloud.getMyProgression();host.innerHTML="";
  var un=l.filter(function(a){return a.unlocked}).length,top=el("div","panel");
  top.appendChild(el("h3","","Level "+m.level));var bar=el("div","pc-bar"),f=el("i");f.style.width=P.progress(m.xp_tenths).pct+"%";bar.appendChild(f);top.appendChild(bar);
  top.appendChild(el("p","note",P.fmtXp(m.into_level_tenths)+" / "+P.fmtXp(m.needed_tenths)+" XP to level "+(m.level+1)+" \u00b7 "+un+" of "+l.length+" achievements unlocked"));host.appendChild(top);
  var tabs=el("div","seg");tabs.setAttribute("role","tablist");CATS.forEach(function(c){var b=el("button",c[0]===achCat?"on":"",c[1]);b.type="button";b.onclick=function(){achCat=c[0];pages.achievements()};tabs.appendChild(b)});host.appendChild(tabs);
  var list=el("div","ach-list");l.filter(function(a){return achCat==="all"||a.category===achCat}).forEach(function(a){
   var c=el("div","ach d-"+a.difficulty+(a.unlocked?" done":""));var h=el("div","ach-h");h.appendChild(el("b","",a.name));h.appendChild(el("span","ach-d",(DIFF[a.difficulty]||"")+" \u00b7 "+P.fmtGain(a.xp_tenths)));c.appendChild(h);c.appendChild(el("p","note",a.description));
   if(a.threshold){var pb=el("div","pc-bar"),fi=el("i");fi.style.width=Math.min(100,Math.floor(a.progress*100/a.threshold))+"%";pb.appendChild(fi);c.appendChild(pb);c.appendChild(el("small","note",a.unlocked?"Unlocked":fmt(a.progress)+" / "+fmt(a.threshold)))}
   else c.appendChild(el("small","note","Hidden until unlocked"));
   if(a.rewards&&a.rewards.length)c.appendChild(el("small","note","Rewards: "+a.rewards.join(", ")));list.appendChild(c)});
  host.appendChild(list);
 }catch(e){host.innerHTML="";host.appendChild(K.errorBox("Could not load achievements: "+errMsg(e),pages.achievements))}};

// ---------------- Customization ----------------
var draft=null,own=null,KINDS=[["frame","Profile frame"],["background","Card decoration"],["avatar_deco","Avatar decoration"],["badge","Badge"],["title","Title"]];
function ownedPetals(){var s=UIKit.getState(),out=[];Object.keys(s.inventory||{}).forEach(function(k){var e=s.inventory[k];out.push({petal_id:e.petalId,rarity:e.rarity,finish:e.finish})});
 var ri=function(r){return C.rarities.indexOf(r)};return out.sort(function(a,b){return ri(b.rarity)-ri(a.rarity)||petalName(a.petal_id).localeCompare(petalName(b.petal_id))})}
function petalKey(x){return x.petal_id+"|"+x.rarity+"|"+x.finish}
pages.customize=async function(){
 var host=$("custBody");host.innerHTML="";if(!cloudOn()||!signedIn()){gate(host,"customize your profile");return}
 host.appendChild(K.spinner("Loading your cosmetics\u2026"));
 try{await loadCatalog();var d=await Cloud.getMyCosmetics(),m=await Cloud.getMyProgression();own=d;mine=m;host.innerHTML="";
  var e=d.equipped||{};draft={frame:e.frame_id,background:e.background_id,avatar_deco:e.avatar_deco_id,badge:e.badge_id,title:e.title_id,featured:e.featured||null,showcase:(d.showcase||[]).map(function(x){return{petal_id:x.petal_id,rarity:x.rarity,finish:x.finish}})};
  var name=$("accountUsername").textContent||"Player",prev=el("div","panel cust-prev");prev.appendChild(el("h3","","Preview"));var slot=el("div");prev.appendChild(slot);host.appendChild(prev);
  function repaint(){slot.innerHTML="";slot.appendChild(ProfileCard.render({username:name,progress:{level:m.level,into_level_tenths:m.into_level_tenths,needed_tenths:m.needed_tenths},equipped:{frame_id:draft.frame,background_id:draft.background,avatar_deco_id:draft.avatar_deco,badge_id:draft.badge,title_id:draft.title,featured:draft.featured},stats:{score:m.score,packs_opened:m.packs_opened},public_id:m.public_id,has_avatar:true},cat,{completionPct:pct(m.distinct_pairs),petalName:petalName}))}
  KINDS.forEach(function(k){
   var pn=el("div","panel");pn.appendChild(el("h3","",k[1]));var grid=el("div","cos-grid");
   var optional=k[0]==="badge"||k[0]==="title";
   function cell(c){var b=el("button","cos"+(c&&draft[k[0]]===c.id||!c&&!draft[k[0]]?" on":"")+(c&&!c.owned?" locked":""));b.type="button";
    b.appendChild(el("b","",c?c.name:"None"));
    if(c){var sw=el("span","cos-sw");if(k[0]==="frame")sw.style.cssText=P.frameCss(c.style);else if(k[0]==="background")sw.style.cssText=P.bgCss(c.style);else if(k[0]==="badge"){sw.textContent=(c.style&&c.style.glyph)||"\u2605";sw.style.color=P.safeColor(c.style&&c.style.color)}else{sw.textContent="Aa";sw.style.color=P.safeColor(c.style&&c.style.color,"#e6b85c")}b.insertBefore(sw,b.firstChild)}
    b.appendChild(el("small","note",c?(c.owned?(c.is_default?"Default":"Unlocked"):"Locked \u2014 "+c.unlock):"Unequip"));
    if(c&&!c.owned){b.setAttribute("aria-disabled","true");b.title=c.unlock}
    b.onclick=function(){if(c&&!c.owned){K.toast(c.unlock,"info");return}draft[k[0]]=c?c.id:null;grid.querySelectorAll(".cos").forEach(function(x){x.classList.remove("on")});b.classList.add("on");repaint()};return b}
   if(optional)grid.appendChild(cell(null));
   d.cosmetics.filter(function(c){return c.kind===k[0]}).forEach(function(c){grid.appendChild(cell(c))});pn.appendChild(grid);host.appendChild(pn)});
  // featured petal + favourites (only petals you currently own)
  var pp=el("div","panel");pp.appendChild(el("h3","","Featured petal & favorites"));pp.appendChild(el("p","note","Only petals you own can be chosen. Favorites appear on your public profile (up to 6)."));
  var owned=ownedPetals(),sel=el("select");sel.setAttribute("aria-label","Featured petal");sel.appendChild(new Option("None",""));
  owned.slice(0,400).forEach(function(x){var o=new Option(petalName(x.petal_id)+" \u00b7 "+x.rarity+(x.finish!=="Normal"?" "+x.finish:""),petalKey(x));if(draft.featured&&petalKey(draft.featured)===petalKey(x))o.selected=true;sel.appendChild(o)});
  sel.onchange=function(){draft.featured=sel.value?(function(k){var a=k.split("|");return{petal_id:a[0],rarity:a[1],finish:a[2]}})(sel.value):null;repaint()};
  pp.appendChild(sel);if(!owned.length)pp.appendChild(el("p","note","Open some packs to own petals you can feature."));
  var fav=el("div","pc-minis"),add=el("select");add.setAttribute("aria-label","Add a favorite petal");
  function repFav(){fav.innerHTML="";draft.showcase.forEach(function(x,i){var t=tile(x),rm=el("button","ghost","Remove");rm.type="button";rm.onclick=function(){draft.showcase.splice(i,1);repFav()};var w=el("div","pc-fav");w.appendChild(t);w.appendChild(rm);fav.appendChild(w)});
   add.innerHTML="";add.appendChild(new Option("Add a favorite\u2026",""));owned.slice(0,400).forEach(function(x){if(!draft.showcase.some(function(y){return petalKey(y)===petalKey(x)}))add.appendChild(new Option(petalName(x.petal_id)+" \u00b7 "+x.rarity+(x.finish!=="Normal"?" "+x.finish:""),petalKey(x)))});add.disabled=draft.showcase.length>=6}
  add.onchange=function(){if(!add.value||draft.showcase.length>=6)return;var a=add.value.split("|");draft.showcase.push({petal_id:a[0],rarity:a[1],finish:a[2]});repFav()};
  pp.appendChild(add);pp.appendChild(fav);repFav();host.appendChild(pp);

  // Avatar upload panel
  var ap=el("div","panel");ap.appendChild(el("h3","","Custom avatar"));
  ap.appendChild(el("p","note","PNG, JPEG or WebP. Max 2 MB, 1024×1024. Displayed in a circle. Animated images are not supported."));
  var file=el("input");file.type="file";file.accept="image/png,image/jpeg,image/webp";
  var upBtn=el("button","primary","Upload");upBtn.type="button";
  var rst=el("button","","Restore default");rst.type="button";
  upBtn.onclick=async function(){
   if(!file.files||!file.files[0]){K.toast("Choose an image first.","error");return}
   upBtn.disabled=true;
   try{
    var fd=new FormData();fd.append("file",file.files[0]);
    var session=await Cloud.getSession();
    var r=await fetch(C.supabase.url+"/functions/v1/upload-avatar",{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":C.supabase.publishableKey},body:fd});
    var j=await r.json();
    if(!r.ok)throw new Error(j.error||"Upload failed");
    K.toast("Avatar uploaded.","success");repaint();
   }catch(err){K.toast(err.message||"Upload failed","error")}
   upBtn.disabled=false;
  };
  rst.onclick=async function(){
   try{
    var session=await Cloud.getSession();
    var r=await fetch(C.supabase.url+"/functions/v1/upload-avatar",{method:"POST",headers:{"Authorization":"Bearer "+session.access_token,"apikey":C.supabase.publishableKey,"Content-Type":"application/json"},body:JSON.stringify({restore:true})});
    var j=await r.json();
    if(!r.ok)throw new Error(j.error||"Failed");
    K.toast("Default avatar restored.","success");repaint();
   }catch(err){K.toast(err.message||"Failed","error")}
  };
  ap.appendChild(file);ap.appendChild(upBtn);ap.appendChild(rst);host.appendChild(ap);

  var sv=el("div","panel bar"),btn=el("button","primary","Save changes"),msg=el("span","note");btn.type="button";msg.setAttribute("aria-live","polite");
  btn.onclick=async function(){btn.disabled=true;msg.textContent="Saving\u2026";try{await Cloud.setCustomization(draft);await Cloud.setAvatarDeco(draft.avatar_deco);mine=null;msg.textContent="Saved.";K.toast("Profile saved.","success")}catch(err){msg.textContent=errMsg(err);K.toast(errMsg(err),"error")}btn.disabled=false};
  sv.appendChild(btn);sv.appendChild(msg);host.appendChild(sv);repaint();
 }catch(e){host.innerHTML="";host.appendChild(K.errorBox("Could not load customization: "+errMsg(e),pages.customize))}};

if(cloudOn())Cloud.onAuthChange(function(){mine=null;catLoaded=null});
window.ProgressionUI={onXp:onXp,pages:pages,showPlayer:showPlayer,backTo:function(){return from},_flush:flush};
})();
