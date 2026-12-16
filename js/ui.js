// Core UI: navigation, header, Gacha page + pack opening, Collection, Collection Book, Profile, Shop, Settings.
// Presentation only: every pack result, balance and ownership fact comes from the server (Cloud.*).
(function(){
var DB=PETAL_DB,C=CONFIG,G=Gacha,S=Store,store=window.localStorage,K=Kit,el=K.el,fmt=K.fmt,$=function(i){return document.getElementById(i)};
// Pass 1.2 is an intentional clean start: remove only the previous app progress key.
if(C.legacyStorageKey)store.removeItem(C.legacyStorageKey);
var state=S.load(C,store)||G.newState(),byId={};DB.petals.forEach(function(p){byId[p.id]=p});
var ri=function(r){return C.rarities.indexOf(r)};
var PS=C.packSettings,REGEN_MS=PS.regenerationMinutes*60000;
var busy=false,isSigned=false,identity={name:null,email:null},invLimit=96,PAGE_STEP=96;
function save(){S.save(C,store,state)}
function withoutCards(s){var c=Object.assign({},s);delete c.cards;return c}
function reduced(){return Settings.reduced()}
function wait(ms){return new Promise(function(r){setTimeout(r,reduced()?Math.min(ms,60):ms)})}

// ---------------- card renderer (shared by every page) ----------------
function finLabel(f){return f}
function card(e,flip,qty){var p=byId[e.petalId],d=document.createElement("div");if(!p)return d;
 var tier=Math.max(0,ri(e.rarity));
 d.className="card t"+tier+" r-"+e.rarity+" "+e.finish+(flip?"":" static");d.style.setProperty("--c",C.colors[e.rarity]||"#999");
 var tag=e.finish==="Holographic"?'<span class="tag holo">Holo</span>':e.finish==="Golden"?'<span class="tag gold">Gold</span>':e.rarity==="Unique"?'<span class="tag uniq">Unique</span>':"";
 d.innerHTML='<div class="in"><div class="b"></div><div class="f">'+tag+(qty?'<span class="q">×'+qty+'</span>':'')+'<div class="art"><img src="icons/'+p.id+'.png" alt="" width="56" height="56" decoding="async"></div><div class="n">'+p.name+'</div><div class="r">'+e.rarity+'</div><div class="fin">'+finLabel(e.finish)+'</div></div></div>';
 d.setAttribute("aria-label",p.name+", "+e.rarity+(e.finish!=="Normal"?", "+e.finish:"")+(qty?", quantity "+qty:""));
 return d}

// ---------------- navigation ----------------
var GROUP={gacha:"gacha",inventory:"collection",book:"collection",trade:"collection",history:"collection",craft:"craft",leaderboard:"leaderboard",player:"leaderboard",profile:"profile",shop:"shop",trivia:"trivia",settings:"settings",admin:"admin",players:"players",friends:"friends",customize:"profile",achievements:"profile"};
var TABS=[["inventory","Cards","cards"],["book","Collection Book","book"],["trade","Trading","trade"],["history","Pull History","history"]];
var current="gacha";
var TABS_BY={profile:[["profile","Profile","profile"],["customize","Customize","flower"],["achievements","Achievements","check"]]};
function buildTabs(){document.querySelectorAll(".subtabs").forEach(function(box){box.innerHTML="";box.setAttribute("role","tablist");(TABS_BY[box.dataset.group]||TABS).forEach(function(t){var b=el("button",t[0]===current?"on":"");b.type="button";b.setAttribute("role","tab");b.setAttribute("aria-selected",t[0]===current?"true":"false");b.dataset.p=t[0];b.appendChild(K.icon(t[2]));b.appendChild(el("span","",t[1]));box.appendChild(b)})})}
function show(p){
 if(!$(p))return;
 // Pass 2.1: Admin Tools is permission-gated. This only avoids showing an empty page; the server enforces every admin action regardless.
 if(p==="admin"&&!(window.AdminUI&&AdminUI.allowed()))return;
 current=p;
 document.querySelectorAll(".page").forEach(function(x){x.classList.toggle("on",x.id===p)});
 var g=GROUP[p];
 document.querySelectorAll("#nav button,#bottomNav button[data-g]").forEach(function(b){var on=b.dataset.g===g||(b.id==="moreBtn"&&(g==="profile"||g==="players"||g==="friends"||g==="shop"||g==="trivia"||g==="settings"||g==="admin"));b.classList.toggle("on",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
 closeMore();buildTabs();
 if(p!=="inventory"&&sellMode){sellMode=false;var st=$("sellToggle");if(st){st.setAttribute("aria-pressed","false");st.classList.remove("on")}$("sellBar").hidden=true}if(p==="inventory"){invLimit=PAGE_STEP;inv()}if(p==="book")book();if(p==="profile"){prof();if(window.ReferralUI)ReferralUI.onShow()}if(p==="history")renderHistory();if(p==="shop")renderShop();if(p==="trivia"&&window.TriviaUI)TriviaUI.onShow();if(p==="admin"&&window.AdminUI)AdminUI.onShow();
 if(p==="settings"&&window.SecurityUI)SecurityUI.onShow();if(p==="friends"&&window.FriendsUI)FriendsUI.onShow();if(p==="craft"&&window.CraftUI)CraftUI.onShow();if(p==="trade"&&window.TradeUI)TradeUI.onShow();if(p==="leaderboard"&&window.SocialUI)SocialUI.onShowLeaderboard();if(window.ProgressionUI&&ProgressionUI.pages[p])ProgressionUI.pages[p]();
 window.scrollTo(0,0);
}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-p]");if(b&&b.dataset.p)show(b.dataset.p)});
function closeMore(){var m=$("moreMenu");if(m&&!m.hidden){m.hidden=true;$("moreBtn").setAttribute("aria-expanded","false")}}
$("moreBtn").onclick=function(e){e.stopPropagation();var m=$("moreMenu"),open=m.hidden;m.hidden=!open;this.setAttribute("aria-expanded",open?"true":"false");if(open){var f=m.querySelector("button");if(f)f.focus()}};
document.addEventListener("click",function(e){if(!e.target.closest("#moreMenu")&&e.target.id!=="moreBtn"&&!e.target.closest("#moreBtn"))closeMore()});
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeMore()});
$("verLabel").textContent="v"+C.version;

// ---------------- identity / header ----------------
function setIdentity(name,email){
 if(name!==undefined)identity.name=name||null;if(email!==undefined)identity.email=email||null;
 var label=identity.name||(isSigned&&identity.email?identity.email.split("@")[0]:null),letter=label?label.charAt(0).toUpperCase():"?";
 $("hdrName").textContent=label||"Sign in";$("hdrAvatar").textContent=letter;$("profAvatar").textContent=letter;
 $("profName").textContent=isSigned?(identity.name||"Player"):"Not signed in";$("profEmail").textContent=isSigned?(identity.email||""):"";
 $("viewMyProfile").hidden=!identity.name;
}

// ---------------- pack supply (display of the server's rules; the server remains authoritative) ----------------
// Pass 2.0: three INDEPENDENT inventories.
//  - Regenerating FREE packs: n / PS.maximum (10), +1 per full interval since pack_updated_at; the timer pauses at the cap.
//  - BONUS packs (free, standard): unlimited, never regenerate, never count toward the 10.
//  - PURCHASED packs (standard, rare, legendary, ultra): unlimited, never count toward the 10.
// Opening a pack type uses that type's bonus balance first, then its ordinary balance (the server decides; this is display only).
var PACK_KEYS=["free","standard","rare","legendary","ultra"],PACK_LABEL={free:"Free",standard:"Standard",rare:"Rare",legendary:"Legendary",ultra:"Ultra"},selPack="free",packSig="",invSig="";
function shopTotal(){var sp=state.shopPacks||{};return(sp.standard||0)+(sp.rare||0)+(sp.legendary||0)+(sp.ultra||0)}
function bonusOf(type){var b=state.bonusPacks||{};return b[type]||0}
function bonusTotal(){return Economy.bonusTotal(state.bonusPacks)}
function supply(){var p=state.packs;if(p===undefined||p===null)return null;return Economy.regenSupply(p,state.packUpdatedAt?new Date(state.packUpdatedAt).getTime():null,Date.now(),PS.maximum,REGEN_MS)}
// ordinary balance of a type: regenerating (free) or purchased
function ordinaryCount(type){var s=supply();if(type==="free")return s?s.packs:0;return(state.shopPacks&&state.shopPacks[type])||0}
// packs that can be opened as this type = its bonus balance + its ordinary balance
function packCount(type){return ordinaryCount(type)+bonusOf(type)}
function otherPacks(){return bonusTotal()+shopTotal()}
function totalUnopened(){var s=supply();return(s?s.packs:0)+otherPacks()}   // everything that can be opened (NOT a capacity figure)
function mmss(ms){var s=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(s/60);return(m<10?"0":"")+m+":"+("0"+(s%60)).slice(-2)}
function timerText(s){if(!s)return"";return s.full?"Free packs are full ("+s.packs+"/"+s.max+"). The timer is paused until you open a free pack.":"Next free pack in "+mmss(s.nextMs)}
var meterBuilt=false,syncing=0,lastSync=0;
function renderPackStatus(){
 var s=supply(),b=$("packStatus");isSigned=isSigned||s!==null;
 var free=s?s.packs:0,extra=s?otherPacks():0,idle=busy;
 if(s&&packCount(selPack)<1){for(var q=0;q<PACK_KEYS.length;q++)if(packCount(PACK_KEYS[q])>0){selPack=PACK_KEYS[q];break}}
 var selN=s?packCount(selPack):0;
 if(b)b.textContent=s?("Free packs: "+free+" / "+PS.maximum):"Sign in to view packs.";
 $("packTimer").textContent=timerText(s);$("shopTimer").textContent=timerText(s);$("shopPacks").textContent=s?free:"–";
 var meter=$("packMeter");meter.hidden=!s;
 if(!meterBuilt){for(var i=0;i<PS.maximum;i++)meter.appendChild(el("i"));meterBuilt=true}
 meter.setAttribute("aria-label",s?free+" of "+PS.maximum+" regenerating free packs":"Free packs");
 for(var j=0;j<meter.children.length;j++)meter.children[j].className=j<free?"on":"";
 $("openBtn").disabled=!(selN>0)||idle;$("openFive").disabled=!(selN>=5)||idle;$("openFive").hidden=selN<5&&!!s;
 var all=$("openAll");all.textContent=selN>1?"Open all ("+selN+")":"Open all";all.disabled=!(selN>=2)||idle;all.hidden=!!s&&selN<2;
 renderPackTypes(s);renderPackInventory(s);
 $("signInCta").hidden=!!s;
 // Header chip: regenerating free packs n/10, plus a separate "+x" for bonus and purchased packs (never folded into the n/10).
 var hp=$("hdrPacks");hp.hidden=!s;if(s){$("hdrPackCount").textContent=free+"/"+PS.maximum+(extra>0?" +"+extra:"");hp.setAttribute("aria-label","Free packs "+free+" of "+PS.maximum+", bonus "+bonusTotal()+", purchased "+shopTotal())}
 // When the projected count passes the last server-reported value, re-read the real value from the server.
 if(s&&s.packs>s.stored&&!syncing&&Date.now()-lastSync>15000)syncPacks();
}
// Pack-type picker: shown once the player holds any bonus or purchased pack. Each button shows what can be opened as that type
// (bonus + ordinary) with the bonus share spelled out. Rebuilt only when counts or the selection change (it re-renders every second).
function renderPackTypes(s){
 var box=$("packTypes");if(!box)return;
 var show=!!s&&otherPacks()>0,sig=show?PACK_KEYS.map(function(k){return k+ordinaryCount(k)+"/"+bonusOf(k)}).join()+selPack:"";
 box.hidden=!show;$("packTitle").textContent=show&&selPack!=="free"?PACK_LABEL[selPack]+" Pack":"Petal Pack";
 var art=$("packArt");if(art){art.className=show?"pt-"+selPack:""}
 if(sig===packSig)return;packSig=sig;box.innerHTML="";if(!show)return;
 PACK_KEYS.forEach(function(k){var c=packCount(k);if(!c&&k!==selPack)return;var bo=bonusOf(k),b=el("button","pt pt-"+k+(k===selPack?" on":""));b.type="button";b.setAttribute("role","radio");b.setAttribute("aria-checked",k===selPack?"true":"false");b.dataset.pack=k;
  b.setAttribute("aria-label",PACK_LABEL[k]+" pack: "+c+" available"+(bo?" ("+bo+" bonus)":""));
  b.appendChild(el("span","pt-n",PACK_LABEL[k]));b.appendChild(el("b","",String(c)));if(bo)b.appendChild(el("span","pt-sub",bo+" bonus"));box.appendChild(b)});
}
// Inventory breakdown under the timer: Bonus packs and Purchased packs listed separately from the regenerating n/10.
function renderPackInventory(s){
 var box=$("packInventory");if(!box)return;
 var show=!!s&&otherPacks()>0,sig=show?["free","standard"].map(bonusOf).join()+"|"+["standard","rare","legendary","ultra"].map(function(k){return ordinaryCount(k)}).join():"";
 box.hidden=!show;if(sig===invSig)return;invSig=sig;box.innerHTML="";if(!show)return;
 function group(title,items){var live=items.filter(function(x){return x[1]>0});if(!live.length)return;var g=el("div","pinv-group");g.appendChild(el("span","pinv-title",title));live.forEach(function(x){var c=el("span","pinv-chip pt-"+x[0]);c.appendChild(el("span","",PACK_LABEL[x[0]]));c.appendChild(el("b","",String(x[1])));g.appendChild(c)});box.appendChild(g)}
 group("Bonus packs",[["free",bonusOf("free")],["standard",bonusOf("standard")]]);
 group("Purchased packs",["standard","rare","legendary","ultra"].map(function(k){return[k,ordinaryCount(k)]}));
}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#packTypes [data-pack]");if(!b||busy)return;selPack=b.dataset.pack;packSig="";renderPackStatus()});
async function syncPacks(){
 if(!window.Cloud||!Cloud.isConfigured()||!isSigned)return;
 syncing=1;lastSync=Date.now();
 try{var r=await Cloud.loadPackStatus();if(r){state.packs=r.packs;state.packUpdatedAt=r.packUpdatedAt;if(r.shopPacks)state.shopPacks=r.shopPacks;if(r.bonusPacks)state.bonusPacks=r.bonusPacks}}catch(_){}
 syncing=0;renderPackStatus();
}
document.addEventListener("visibilitychange",function(){if(!document.hidden&&state.packs!==undefined)syncPacks()});

async function refreshCloud(){var remote=await Cloud.load();if(remote){state=remote;S.save(C,store,withoutCards(state));renderPackStatus();if(current==="inventory")inv();if(current==="book")book();prof();renderHistory();if(window.CraftUI)CraftUI.onState();if(window.ShopUI)ShopUI.onState();if(window.TriviaUI)TriviaUI.onState();if(window.ReferralUI)ReferralUI.onState();var msg="Cloud inventory loaded: "+remote.loadedCardCount+" card(s).";if(remote.loadWarnings&&remote.loadWarnings.length)msg+=" Some account data could not load ("+remote.loadWarnings.join("; ")+").";authStatus(msg);}}

// ---------------- opening packs ----------------
async function errText(e){var msg=(e&&e.message)||"Unable to open pack.";try{if(e&&e.context&&typeof e.context.json==="function"){var body=await e.context.json();if(body&&body.error)msg=body.error}}catch(_){}return msg.replace(/^FunctionsHttpError: /,"")}
// One server-authoritative pack. The displayed counters are updated from the server's own response.
async function openOne(type){
 var result=await Cloud.openPack(type);
 if(typeof result.packs==="number"){state.packs=result.packs;state.packUpdatedAt=result.packUpdatedAt}
 if(result.shopPacks)state.shopPacks=result.shopPacks;
 if(result.bonusPacks)state.bonusPacks=result.bonusPacks;
 // Referral milestone reached by THIS opening (server-reported; the friend's reward is already in the Standard Bonus balance).
 if(result.referral&&result.referral.qualified_now&&result.replayed!==true){var fr=result.referral.friend_reward||{};K.toast("Referral milestone reached! You received "+(fr.count||1)+" Standard Bonus Pack"+((fr.count||1)===1?"":"s")+".","success")}
 return{replayed:result.replayed===true,pulls:result.pulls.map(function(x){return{petalId:x.petalId,rarity:x.rarity,finish:x.finish,cardId:x.cardId}})}
}
function bgRefresh(){refreshCloud().catch(function(){})}
function best(pulls){return pulls.slice().sort(function(a,b){return ri(b.rarity)-ri(a.rarity)||(b.finish!=="Normal")-(a.finish!=="Normal")})[0]}
function cardName(e){return byId[e.petalId].name+" ("+e.rarity+(e.finish!=="Normal"?", "+e.finish:"")+")"}

async function openPacks(count){
 if(busy)return;var type=selPack;
 if(!window.Cloud||!Cloud.isConfigured()){authStatus("Connect Supabase and sign in to open server-authoritative packs.");K.toast("Sign in to open packs.","error");return}
 busy=true;renderPackStatus();$("summary").textContent="";
 var body=el("div","stage-body"),flow={cancelled:false,skip:null},m=K.modal({title:count>1?"Opening "+count+" packs":"Opening pack",cls:"modal-stage",content:body,persistent:true,onClose:function(){flow.cancelled=true;if(flow.skip)flow.skip()}});
 Sfx.play("open");
 try{if(count===1)await singleOpen(body,m,flow,type);else await bulkOpen(count,body,m,flow,type)}
 catch(e){var t=await errText(e);Sfx.play("error");K.toast(t,"error");$("summary").textContent=t;if(!m.closed)m.close();try{await refreshCloud()}catch(_){}}
 finally{busy=false;renderPackStatus()}
}

async function singleOpen(body,m,flow,type){
 var quick=Settings.get("packAnimation")==="quick"||reduced();
 var art=el("div","pack-tear"+(quick?"":" go")),img=el("img");img.src="assets/pack.svg";img.alt="";img.width=240;img.height=330;art.appendChild(img);
 var skip=el("button","ghost","Skip");skip.type="button";skip.hidden=quick;
 body.appendChild(art);body.appendChild(skip);
 var skipP=new Promise(function(r){flow.skip=r;skip.onclick=r});
 var req=openOne(type);req.catch(function(){});
 await Promise.all([req,quick?Promise.resolve():Promise.race([wait(1100),skipP])]);
 var res=await req;
 if(flow.cancelled){bgRefresh();return}
 if(res.replayed)K.toast("Recovered an interrupted opening — showing its saved result.","info");
 renderReveal(body,m,res.pulls);bgRefresh();
}

function renderReveal(body,m,pulls){
 body.innerHTML="";m.el.querySelector("h2").textContent="Your pack";
 var row=el("div","reveal-row");row.id="reveal";var flipped=0,cards=[],top=best(pulls);
 var bar=el("div","reveal-bar"),all=el("button","primary","Reveal all"),sum=el("div","reveal-summary");all.type="button";all.id="revealAll";
 function done(){
  all.hidden=true;hint.hidden=true;sum.textContent="";sum.appendChild(el("div","best","Best pull: "+cardName(top)));
  var acts=el("div","bar center-bar"),more=el("button","primary","Open another"),back=el("button","ghost","Back to Gacha");more.type=back.type="button";more.id="openAnother";back.id="revealDone";
  more.disabled=!(totalUnopened()>0);
  more.onclick=function(){m.close();openPacks(1)};back.onclick=function(){m.close()};
  acts.appendChild(back);acts.appendChild(more);sum.appendChild(acts);Sfx.play("done");back.focus();
 }
 function flip(i,quiet){
  var c=cards[i];if(c.classList.contains("flip"))return;c.classList.add("flip");c.removeAttribute("tabindex");flipped++;
  var e=pulls[i],t=ri(e.rarity);
  if(!quiet)Sfx.reveal(t,e.finish);
  if(t>=4||e.finish!=="Normal"){c.classList.add("hit");row.classList.add("fx-t"+Math.min(t,8))}
  if(flipped===pulls.length)setTimeout(done,reduced()?0:350);
 }
 pulls.forEach(function(e,i){
  var c=card(e,true);c.tabIndex=0;c.setAttribute("role","button");c.setAttribute("aria-label","Face-down card "+(i+1)+". Press to reveal.");
  if(ri(e.rarity)>=5)c.classList.add("aura");
  c.style.setProperty("--i",i);c.onclick=function(){flip(i)};c.onkeydown=function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();flip(i)}};
  cards.push(c);row.appendChild(c);
 });
 all.onclick=function(){
  all.disabled=true;var bi=-1;pulls.forEach(function(e,i){if(!cards[i].classList.contains("flip")&&(bi<0||ri(e.rarity)>ri(pulls[bi].rarity)))bi=i});
  var delay=reduced()?0:150,n=0;
  pulls.forEach(function(e,i){if(cards[i].classList.contains("flip"))return;setTimeout(function(){flip(i,i!==bi)},delay*n++)});
 };
 bar.appendChild(all);body.appendChild(row);body.appendChild(bar);body.appendChild(sum);
 var hint=el("p","note center","Click a card to reveal it, or use Reveal all.");body.appendChild(hint);
 setTimeout(function(){var f=row.querySelector(".card");if(f)f.focus()},0);
}

async function bulkOpen(count,body,m,flow,type){
 count=Math.min(count,packCount(type));if(count<1){m.close();return}
 var prog=el("div","bulk-prog"),label=el("div","bulk-label","Opening pack 1 of "+count),track=el("div","bar2"),fill=el("i"),stop=el("button","ghost","Stop after this pack");stop.type="button";
 track.appendChild(fill);prog.appendChild(label);prog.appendChild(track);prog.appendChild(stop);body.appendChild(prog);
 var stopped=false;stop.onclick=function(){stopped=true;stop.disabled=true;stop.textContent="Stopping…"};
 var all=[],failure=null,packs=0;
 for(var i=0;i<count;i++){
  if(flow.cancelled)break;if(stopped)break;
  label.textContent="Opening pack "+(i+1)+" of "+count;
  try{var r=await openOne(type);all=all.concat(r.pulls);packs++;fill.style.width=Math.round(100*packs/count)+"%";renderPackStatus()}
  catch(e){failure=await errText(e);break}
 }
 if(flow.cancelled){bgRefresh();return}
 bgRefresh();
 if(!packs){m.close();throw new Error(failure||"Unable to open packs.")}
 renderBulk(body,m,all,packs,failure,count);
}

function renderBulk(body,m,pulls,packs,failure,asked){
 body.innerHTML="";m.el.querySelector("h2").textContent=packs+" pack"+(packs>1?"s":"")+" opened";
 var groups={};pulls.forEach(function(e){var k=G.key(e),g=groups[k];if(g)g.qty++;else groups[k]={e:e,qty:1}});
 var list=Object.keys(groups).map(function(k){return groups[k]}).sort(function(a,b){return ri(b.e.rarity)-ri(a.e.rarity)||(b.e.finish!=="Normal")-(a.e.finish!=="Normal")||byId[a.e.petalId].name.localeCompare(byId[b.e.petalId].name)});
 var top=best(pulls),counts={},holo=0,gold=0;pulls.forEach(function(e){counts[e.rarity]=(counts[e.rarity]||0)+1;if(e.finish==="Holographic")holo++;if(e.finish==="Golden")gold++});
 if(failure){var fb=K.errorBox("Stopped after "+packs+" of "+asked+" packs: "+failure);body.appendChild(fb)}
 var head=el("div","bulk-head");head.appendChild(el("div","best","Best pull: "+cardName(top)));
 var chips=el("div","chips");chips.appendChild(el("span","chip-s",pulls.length+" cards"));
 C.rarities.slice().reverse().forEach(function(r){if(counts[r]){var c=el("span","chip-s rar",r+" ×"+counts[r]);c.style.setProperty("--c",C.colors[r]||"#999");chips.appendChild(c)}});
 if(holo)chips.appendChild(el("span","chip-s holo","Holographic ×"+holo));if(gold)chips.appendChild(el("span","chip-s gold","Golden ×"+gold));
 head.appendChild(chips);body.appendChild(head);
 var grid=el("div","grid grid-sm bulk-grid");grid.id="bulkGrid";list.forEach(function(g){var c=card(g.e,false,g.qty>1?g.qty:0);c.classList.add("pop");grid.appendChild(c)});body.appendChild(grid);
 var acts=el("div","bar center-bar"),more=el("button","primary","Open more"),back=el("button","ghost","Back to Gacha");more.type=back.type="button";back.id="bulkDone";
 more.disabled=!(totalUnopened()>0);more.onclick=function(){m.close();openPacks(1)};back.onclick=function(){m.close()};acts.appendChild(back);acts.appendChild(more);body.appendChild(acts);
 Sfx.play(ri(top.rarity)>=4?"tier4":"done");back.focus();
}
$("openBtn").onclick=function(){openPacks(1)};
$("openFive").onclick=function(){openPacks(5)};
$("openAll").onclick=function(){var n=packCount(selPack);if(n>1)openPacks(n)};
$("ctaSignIn").onclick=function(){show("profile");setTimeout(function(){var e=$("authEmail");if(e)e.focus()},0)};

// ---------------- history ----------------
function pullRow(x){var p=byId[x.petal_id];if(!p)return null;var row=el("div","pull-row");row.style.setProperty("--c",C.colors[x.rarity]||"#999");var im=el("img");im.src="icons/"+p.id+".png";im.alt="";im.width=32;im.height=32;im.loading="lazy";row.appendChild(im);row.appendChild(el("b","",p.name));row.appendChild(el("span","pill",x.rarity));if(x.finish!=="Normal")row.appendChild(el("span","pill "+(x.finish==="Golden"?"gold":"holo"),x.finish));row.appendChild(el("span","when",new Date(x.created_at).toLocaleString()));return row}
function renderHistory(){
 var h=state.pullHistory||[];
 [["pullHistory",h.length],["recentPulls",6]].forEach(function(t){var box=$(t[0]);if(!box)return;box.innerHTML="";
  if(!h.length){box.appendChild(K.empty("history","No pulls yet",isSigned?"Open a pack and your latest cards will appear here.":"Sign in to see your pull history."));return}
  h.slice(0,t[0]==="recentPulls"?6:50).forEach(function(x){var r=pullRow(x);if(r)box.appendChild(r)})});
}

// ---------------- drop rates ----------------
function rateRows(o,max){return Object.keys(o).map(function(k){return'<div class="rate" style="--c:'+(C.colors[k]||"#9BA9BC")+'"><span class="sw"></span><span class="rn">'+k+'</span><span class="rb"><i style="width:'+Math.max(1.5,100*o[k]/max)+'%"></i></span><span class="rv">'+o[k]+'%</span></div>'}).join("")}
function shopRates(t){var P=C.economy.packs[t],o={},f={};Object.keys(P.oddsBp).forEach(function(k){o[k]=P.oddsBp[k]/100});Object.keys(C.economy.packFinishBp).forEach(function(k){f[k]=C.economy.packFinishBp[k]/100});
 var max=Math.max.apply(null,Object.keys(o).map(function(k){return o[k]}));
 return'<p class="note">'+P.name+' — '+fmt(P.price)+' ★. Each card rolls a rarity first, then a finish (a separate roll, the same for every shop pack).</p><h3>Rarity (per card)</h3>'+rateRows(o,max)+'<h3>Finish (per card, independent of rarity)</h3>'+rateRows(f,100)+'<p class="note">After the rarity is rolled, the petal is chosen with equal chance from every petal that exists at that rarity. Results are rolled on the server.</p>'}
function dropRates(){
 var c=el("div","rates"),holder=el("div"),pick=null;
 if(C.economy){pick=el("select");pick.setAttribute("aria-label","Pack type");PACK_KEYS.forEach(function(k){var o=el("option","",k==="free"?"Free pack (regenerating)":C.economy.packs[k].name);o.value=k;pick.appendChild(o)});pick.value=selPack;c.appendChild(pick)}
 c.appendChild(holder);
 function draw(){var t=pick?pick.value:"free";if(t!=="free"){holder.innerHTML=shopRates(t);return}
 holder.innerHTML='<p class="note">Each card in a pack rolls a rarity first, then a finish. These are separate rolls.</p><h3>Rarity (per card)</h3>'+rateRows(C.rarityOdds,50)+'<h3>Finish (per card, independent of rarity)</h3>'+rateRows(C.finishOdds,100)+'<p class="note">After the rarity is rolled, the petal is chosen with equal chance from every petal that exists at that rarity. Results are rolled on the server; animations never change them.</p>'}
 draw();if(pick)pick.onchange=draw;
 var ok=el("button","primary","Close");ok.type="button";var m=K.modal({title:"Drop rates",content:c,actions:[ok]});ok.onclick=function(){m.close()};
}
$("ratesBtn").onclick=dropRates;$("ratesBtn2").onclick=dropRates;
function oddsOrBetter(from){var t=0;C.rarities.forEach(function(r){if(ri(r)>=ri(from)&&C.rarityOdds[r])t+=C.rarityOdds[r]});return Math.round(t*10)/10}
$("miniOdds").innerHTML=[["Epic","Epic or better"],["Legendary","Legendary or better"],["Mythic","Mythic or better"]].map(function(x){return'<div class="rate mini" style="--c:'+C.colors[x[0]]+'"><span class="sw"></span><span class="rn">'+x[1]+'</span><span class="rv">'+oddsOrBetter(x[0])+'%</span></div>'}).join("")+'<div class="rate mini holo"><span class="sw"></span><span class="rn">Holographic</span><span class="rv">'+C.finishOdds.Holographic+'%</span></div><div class="rate mini gold"><span class="sw"></span><span class="rn">Golden</span><span class="rv">'+C.finishOdds.Golden+'%</span></div>';
var rules=["<b>"+C.pullsPerOpening+" cards</b> in every pack","Free packs hold up to <b>"+PS.maximum+"</b> at a time","<b>1 free pack</b> every "+PS.regenerationMinutes+" minutes","New accounts start with <b>"+PS.starting+"</b> packs","The timer pauses while your free packs are full","Bonus and purchased packs are stored separately and never reduce this"];
$("packRules").innerHTML=rules.map(function(r){return"<li>"+r+"</li>"}).join("");$("shopRules").innerHTML=rules.map(function(r){return"<li>"+r+"</li>"}).join("");

// ---------------- collection ----------------
$("fR").innerHTML='<option value="">All rarities</option>'+C.rarities.map(function(r){return"<option>"+r+"</option>"}).join("");
$("fF").innerHTML='<option value="">All finishes</option>'+C.finishes.map(function(r){return"<option>"+r+"</option>"}).join("");
function ownedEntries(){return Object.keys(state.inventory).map(function(k){return state.inventory[k]}).filter(function(e){return byId[e.petalId]&&G.isVerified(byId[e.petalId])})}
function invStats(){
 var p=G.profile(DB,C,state),score="–";try{score=Scoring.totalScore(ownedEntries().map(function(e){return{rarity:e.rarity,finish:e.finish,petalId:e.petalId,qty:e.qty}})).toLocaleString("en-US")}catch(_){}
 var items=[["Cards",fmt(p.cards)],["Petals discovered",p.uniquePetals+" / "+G.visiblePetals(DB).length],["Completion",p.completion.pct.toFixed(1)+"%"],["Holographic",fmt(p.holo)],["Golden",fmt(p.gold)],["Collection score",score]];
 $("invStats").innerHTML=items.map(function(x){return'<div><span>'+x[0]+'</span><b>'+x[1]+'</b></div>'}).join("");
}
// ---- Pass 1.8 sell mode: cards become pick targets; the server decides what is actually sellable ----
var sellMode=false;
function decorateSell(c,e){
 var v=window.Economy?Economy.sellValue(e.rarity,e.finish,e.petalId):null;c.classList.add("sellable");
 if(v===null){c.classList.add("nosell");c.appendChild(el("span","sell-tag off","Can't sell"));return}
 c.appendChild(el("span","sell-tag","Sell · "+fmt(v)+" ★"));c.tabIndex=0;c.setAttribute("role","button");
 var go=function(){if(window.ShopUI)ShopUI.sell(e)};c.onclick=go;c.onkeydown=function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();go()}};
}
function setSellMode(on){sellMode=!!on&&isSigned;var t=$("sellToggle");if(t){t.setAttribute("aria-pressed",sellMode?"true":"false");t.classList.toggle("on",sellMode)}$("sellBar").hidden=!sellMode;if(current==="inventory")inv()}
function removeCards(ids){var gone={};ids.forEach(function(i){gone[i]=1});var keep=[];(state.cards||[]).forEach(function(c){if(gone[c.id]){var k=c.petalId+"|"+c.rarity+"|"+c.finish,e=state.inventory[k];if(e){e.qty--;if(e.qty<=0)delete state.inventory[k]}}else keep.push(c)});state.cards=keep;state.loadedCardCount=keep.length;if(current==="inventory")inv();if(current==="book")book();prof();if(window.CraftUI)CraftUI.onState()}
function inv(){
 var fr=$("fR").value,ff=$("fF").value,s=$("sort").value,q=$("invSearch").value.trim().toLowerCase(),l=ownedEntries().filter(function(e){return(!fr||e.rarity===fr)&&(!ff||e.finish===ff)&&(!q||byId[e.petalId].name.toLowerCase().indexOf(q)>=0)});
 l.sort(function(a,b){return s==="rar-a"?ri(a.rarity)-ri(b.rarity):s==="name"?byId[a.petalId].name.localeCompare(byId[b.petalId].name):s==="qty"?b.qty-a.qty:s==="new"?b.first-a.first:ri(b.rarity)-ri(a.rarity)});
 invStats();
 var g=$("invGrid");g.innerHTML="";
 if(!l.length){
  var any=ownedEntries().length>0,act=null;
  if(!any){act=el("button","primary",isSigned?"Open a pack":"Sign in");act.type="button";act.onclick=function(){show(isSigned?"gacha":"profile")}}
  g.appendChild(K.empty(any?"search":"flower",any?"No petals match these filters":(isSigned?"Your collection is empty":"Sign in to see your collection"),any?"Try a different search or clear a filter.":(isSigned?"Open some packs to start collecting.":"Your petals are stored in your account."),act));
  $("invMore").hidden=true;return}
 var frag=document.createDocumentFragment();l.slice(0,invLimit).forEach(function(e){var c=card(e,false,e.qty);if(sellMode)decorateSell(c,e);frag.appendChild(c)});g.appendChild(frag);
 var more=$("invMore");more.hidden=l.length<=invLimit;more.textContent="Show more ("+Math.max(0,l.length-invLimit)+" remaining)";
}
$("invMore").onclick=function(){invLimit+=PAGE_STEP;inv()};
["fR","fF","sort"].forEach(function(i){$(i).onchange=function(){invLimit=PAGE_STEP;inv()}});
$("invSearch").oninput=function(){invLimit=PAGE_STEP;inv()};

function book(){var c=G.completion(DB,C,state);$("bookPct").innerHTML="<b>"+c.pct.toFixed(1)+"%</b> complete ("+c.found+" / "+c.total+" petal-rarity pairs)";$("bookBar").style.width=c.pct+"%";
 var q=$("bookSearch").value.trim().toLowerCase(),h="";G.visiblePetals(DB).forEach(function(p){if(q&&p.name.toLowerCase().indexOf(q)<0)return;var any=false,chips=p.availableRarities.map(function(r){
  var fs=C.finishes.map(function(f){var e=state.inventory[p.id+"|"+r+"|"+f];return e?1:0}),got=fs.some(Boolean);any=any||got;
  if(!(r in C.rarityOdds)&&!got)return'<div class="chip na" style="--c:'+(C.colors[r]||"#999")+'" title="Not obtainable from normal pulls">'+r+'<br>n/a</div>';
  return'<div class="chip'+(got?" got":"")+'" style="--c:'+(C.colors[r]||"#999")+'" title="'+(r in C.rarityOdds?"Available from normal pulls":"Owned through a non-pull source")+'">'+r+'<div class="dots">'+["N","H","G"].map(function(l,i){return'<span class="'+l+(fs[i]?" on":"")+'">'+l+'</span>'}).join("")+'</div></div>'}).join("");
  h+='<div class="pet'+(any?"":" lock")+'"><img src="icons/'+p.id+'.png" alt="" width="48" height="48" loading="lazy" decoding="async"><div><b>'+(any?p.name:p.name+" 🔒")+'</b>'+(p.needsVerification?' <span class="warn">⚠ needs verification</span>':'')+(p.specialCase?' <span class="warn">'+p.specialCase+'</span>':'')+'<div class="row">'+chips+'</div></div></div>'});
 $("bookList").innerHTML=h||'<div class="empty"><h3>No petals match that search</h3></div>'}
$("bookSearch").oninput=book;

// ---------------- profile / auth ----------------
function prof(){var p=G.profile(DB,C,state);$("stats").innerHTML=[["Game version","v"+C.version],["Total pulls",p.totalPulls],["Openings",p.openings],["Cards collected",p.cards],["Unique petals discovered",p.uniquePetals+" / "+G.visiblePetals(DB).length],["Holographic cards discovered",p.holo],["Golden cards discovered",p.gold],["Collection completion",p.completion.pct.toFixed(1)+"%"]].map(function(x){return"<div>"+x[0]+"<b>"+x[1]+"</b></div>"}).join("");
 var counts={};ownedEntries().forEach(function(e){counts[e.rarity]=(counts[e.rarity]||0)+e.qty});
 $("profRarities").innerHTML=C.scoring.rarityOrder.slice().reverse().map(function(r){return'<div style="--c:'+(C.colors[r]||"#999")+'">'+r+'<b>'+fmt(counts[r]||0)+'</b></div>'}).join("")}
function authStatus(msg){$("authStatus").textContent=msg}
function renderAuth(session){var signed=!!(session&&session.user);isSigned=signed;$("authSignedOut").hidden=signed;$("authSignedIn").hidden=!signed;identity.email=signed?(session.user.email||"Signed-in user"):null;if(!signed){identity.name=null;state.packs=undefined;state.shopPacks=undefined;state.bonusPacks=undefined;if(window.ReferralUI)ReferralUI.onAuth(false);if(window.ShopUI)ShopUI.onSignOut();if(window.TriviaUI)TriviaUI.onSignOut()}if(signed&&window.ReferralUI)ReferralUI.onAuth(true);if(signed)authStatus("Signed in. Loading your cloud inventory…");else authStatus("Not signed in. Sign in to open server-authoritative packs.");setIdentity();renderPackStatus();}
if(window.Cloud&&Cloud.isConfigured()){// Pass 2.6: a password-only (aal1) session on an account with an authenticator is NOT treated as signed in until the code is verified.
function mfaGate(session){return new Promise(function(res){function go(){res(window.Security?Security.gate(session):false)}if(window.Security)go();else window.addEventListener("load",go)})}
Cloud.onAuthChange(function(session){setTimeout(function(){mfaGate(session).then(function(ok){if(!ok){renderAuth(null);authStatus("Could not verify the account security level. Please sign in again and retry.");return}renderAuth(session);if(session)refreshCloud().catch(function(e){authStatus("Cloud load failed: "+e.message)})})},0)});Cloud.getSession().then(async function(session){if(session&&!(await mfaGate(session))){renderAuth(null);authStatus("Could not verify the account security level. Please sign in again and retry.");return}renderAuth(session);if(session){await refreshCloud();}}).catch(function(e){authStatus("Connection error: "+e.message)});
 $("signUpBtn").onclick=async function(){try{authStatus("Creating account…");var r=await Cloud.signUp($("authEmail").value.trim(),$("authPassword").value);if(r.needsEmail)authStatus("Check your email to confirm your account, then log in.");else authStatus("Account created.")}catch(e){authStatus(e.message);K.toast(e.message,"error")}};
 $("signInBtn").onclick=async function(){try{authStatus("Logging in…");await Cloud.signIn($("authEmail").value.trim(),$("authPassword").value);var gsess=await Cloud.getSession();if(!(await mfaGate(gsess))){renderAuth(null);authStatus("Authenticator check not completed. You are signed out.");return}renderAuth(gsess);await refreshCloud();$("summary").textContent="";authStatus("Cloud inventory loaded: "+(state.loadedCardCount||0)+" card(s).");K.toast("Signed in.","success")}catch(e){authStatus(e.message);K.toast(e.message,"error")}};
 $("signOutBtn").onclick=async function(){try{await Cloud.signOut();state=G.newState();S.reset(C,store);$("summary").textContent="";inv();book();prof();renderHistory();renderAuth(null);if(window.CraftUI)CraftUI.onState()}catch(e){authStatus(e.message)}};
}else{["signUpBtn","signInBtn"].forEach(function(id){$(id).disabled=true});authStatus("Supabase is not configured yet. Add the project URL and publishable key in js/config.js.")}

// ---------------- shop (Pass 1.8): rendered by js/shop-ui.js ----------------
function renderShop(){if(window.ShopUI)ShopUI.onShow()}

// ---------------- settings ----------------
function syncSettings(){
 var mute=Settings.get("muted"),vol=Settings.get("sfxVolume");
 $("setMute").checked=mute;$("setVolume").value=vol;$("setVolume").disabled=mute;$("setVolLabel").textContent=mute?"Muted":vol+"%";
 $("setMotion").value=Settings.get("motion");$("setPackAnim").value=Settings.get("packAnimation");$("setFx").checked=Settings.get("rarityEffects");
 var q=$("quickMute");q.replaceChildren(K.icon(mute?"mute":"volume"));q.setAttribute("aria-pressed",mute?"true":"false");q.setAttribute("aria-label",mute?"Unmute sound effects":"Mute sound effects");
}
$("setMute").onchange=function(){Settings.set("muted",this.checked)};
$("setVolume").oninput=function(){Settings.set("sfxVolume",Number(this.value))};
$("setVolume").onchange=function(){Sfx.play("tier1")};
$("setTest").onclick=function(){Sfx.play("tier3")};
$("setMotion").onchange=function(){Settings.set("motion",this.value)};
$("setPackAnim").onchange=function(){Settings.set("packAnimation",this.value)};
$("setFx").onchange=function(){Settings.set("rarityEffects",this.checked)};
$("setReset").onclick=function(){Settings.reset()};
$("quickMute").onclick=function(){Settings.set("muted",!Settings.get("muted"))};
Settings.onChange(syncSettings);syncSettings();

window.UIKit={show:show,card:card,byId:byId,refreshCloud:refreshCloud,getState:function(){return state},setIdentity:setIdentity,current:function(){return current},isSigned:function(){return isSigned},removeCards:removeCards,setSellMode:setSellMode,bgRefresh:bgRefresh,renderPackStatus:renderPackStatus,applyPacks:function(r){if(r&&typeof r.packs==="number"){state.packs=r.packs;state.packUpdatedAt=r.pack_updated_at||state.packUpdatedAt}if(r&&r.shop_packs)state.shopPacks=r.shop_packs;if(r&&r.bonus_packs)state.bonusPacks=r.bonus_packs;packSig="";invSig="";renderPackStatus()},ownedPackTotal:totalUnopened,purchasedPackTotal:shopTotal,bonusPackTotal:bonusTotal};
if($("sellToggle"))$("sellToggle").onclick=function(){setSellMode(!sellMode)};if($("sellDone"))$("sellDone").onclick=function(){setSellMode(false)};
buildTabs();renderPackStatus();renderHistory();invStats();
setInterval(function(){if(!document.hidden)renderPackStatus()},1000);
})();
