// Pass 1.6 Trade page. Presentation + early validation only: the server (trade_* database functions)
// decides ownership, eligibility, acceptance and the transfer itself.
(function(){
var C=CONFIG,T=Trading,$=function(i){return document.getElementById(i)};
var cfg=C.trading,list={active:[],reserved_card_ids:[],unread:0},view=null,busy=false,tick=0,myName=null,histOffset=0,histDone=false,confirming=false,pickLimit=60,reqPickLimit=60;
function K(){return window.UIKit}
function signed(){return K().getState().packs!==undefined}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}
function btn(label,fn,cls){var b=el("button",cls||"",label);b.type="button";b.onclick=fn;if(busy)b.disabled=true;return b}
function name(id){var p=K().byId[id];return p?p.name:id}
function fmt(n){return Number(n).toLocaleString("en-US")}
function say(m,bad){var s=$("trStatus");s.textContent=m||"";s.className="note"+(bad?" lb-err":"")}
function onTradePage(){return $("trade").classList.contains("on")}
function fmtDate(d){return new Date(d).toLocaleString()}
function faceText(c){return name(c.petal_id)+" ("+c.rarity+(c.finish!=="Normal"?", "+c.finish:"")+")"}
function isReserved(id){return list.reserved_card_ids.indexOf(id)>=0}

// ---- card tiles: one tile per individual card instance (short id tag tells identical cards apart) ----
function tile(item,onClick,title){
 var wrap=el("div","tr-tile"+(onClick?" pick":"")+(item.available===false?" gone":""));
 var c=K().card({petalId:item.petal_id||item.petalId,rarity:item.rarity,finish:item.finish},false);
 wrap.appendChild(c);var id=item.card_id||item.id;wrap.appendChild(el("span","tr-tag","#"+String(id).slice(-6)+(item.available===false?" · unavailable":"")));
 if(onClick){wrap.tabIndex=0;wrap.title=title||"";wrap.onclick=onClick;wrap.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();onClick()}}}
 return wrap}

// ---- badge + active list ----
function updateBadge(){var n=list.active.filter(T.needsResponse).length+list.unread,b=$("tradeBadge");b.hidden=!n;b.textContent=n>99?"99+":String(n)}
function renderActive(){
 var box=$("trActive");box.innerHTML="";
 if(!signed()){box.appendChild(el("p","note","Sign in (Profile tab) to trade."));return}
 if(!list.active.length){box.appendChild(el("p","note","No active trades. Search for a player above, or open a player's profile and choose “Propose a trade”."));return}
 list.active.forEach(function(t){
  var row=el("div","tr-row"+(T.needsResponse(t)?" need":""));row.tabIndex=0;row.setAttribute("role","link");
  var left=el("div","");left.appendChild(el("span","tr-name",t.other_username));left.appendChild(document.createTextNode(" "));
  var st=el("span","chip-st "+t.status,T.statusLabel(t.status));left.appendChild(st);
  row.appendChild(left);row.appendChild(el("span","note",(t.role==="initiator"?"Outgoing":"Incoming")+" · v"+t.version));
  row.appendChild(el("div","tr-sub",T.statusLine(t)+" · you give "+t.my_cards+" · you get "+t.their_cards+" · "+T.timeLeft(t.expires_at,Date.now())));
  var open=function(){openTrade(t.id)};row.onclick=open;row.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}};
  box.appendChild(row)})}
async function refreshList(quiet){
 if(!signed())return;
 try{list=await Cloud.tradeList();renderActive();updateBadge()}catch(e){if(!quiet)say("Could not load trades: "+e.message,true)}}

// ---- search ----
// Re-selecting the same hash fires no hashchange, so clear it first (the profile route listens for changes).
function openProfile(n){var h="#player/"+encodeURIComponent(n);if(location.hash===h)history.replaceState(null,"",location.pathname+location.search);location.hash=h}
async function doSearch(){
 var q=$("trSearch").value.trim(),out=$("trSearchResults");out.innerHTML="";if(!q)return;
 if(!signed()){say("Sign in to search for players.",true);return}
 try{var r=await Cloud.searchPlayers(q);if(!r.length)out.appendChild(el("span","note","No players found."));
  r.forEach(function(x){if(myName&&x.username.toLowerCase()===myName.toLowerCase())return;
   var w=el("span","");w.appendChild(btn(x.username+" — profile",function(){openProfile(x.username)}));w.appendChild(btn("Trade",function(){startWith(x.username)}));out.appendChild(w)})}
 catch(e){out.appendChild(el("span","note lb-err",e.message))}}

// ---- detail view (new offer or existing trade) ----
function startWith(username){
 if(!signed()){return}
 K().show("trade");view={mode:"new",username:username,draft:[],requestDraft:[],filter:{text:"",rarity:"",finish:""},reqFilter:{text:"",rarity:"",finish:""},theirCards:[],theirOffset:0,theirHasMore:false,theirLoading:false};confirming=false;pickLimit=60;reqPickLimit=60;say("");renderDetail();loadTheirCollection(true);$("trDetail").scrollIntoView({behavior:"smooth",block:"start"})}
async function openTrade(id){
 busy=true;say("Loading trade…");
 try{var t=await Cloud.tradeGet(id);var d=initDrafts(t);view={mode:"trade",id:id,trade:t,draft:d.draft,requestDraft:d.requestDraft,filter:{text:"",rarity:"",finish:""},reqFilter:{text:"",rarity:"",finish:""},theirCards:[],theirOffset:0,theirHasMore:false,theirLoading:false};confirming=false;pickLimit=60;reqPickLimit=60;say("");busy=false;renderDetail();if(t.role==="initiator")loadTheirCollection(true);$("trDetail").scrollIntoView({behavior:"smooth",block:"start"})}
 catch(e){busy=false;say(e.message,true);view=null;renderDetail();refreshList(true)}}
function closeDetail(){view=null;confirming=false;renderDetail();refreshList(true)}
function initDrafts(t){
 var draft=t.my_items.map(function(i){return i.card_id}),req=(t.requested_items||[]).map(function(i){return i.card_id});
 if(t.role==="recipient"&&draft.length===0&&t.requested_items&&t.requested_items.length){
  draft=t.requested_items.filter(function(i){return i.available!==false}).map(function(i){return i.card_id})}
 return{draft:draft,requestDraft:req}}
function offersDirty(){if(!view)return false;if(view.mode!=="trade")return view.draft.length>0;return T.diff(view.trade.my_items.map(function(i){return i.card_id}),view.draft).changed}
function requestsDirty(){if(!view||view.mode!=="trade"||view.trade.role!=="initiator")return view&&view.mode==="new"&&view.requestDraft&&view.requestDraft.length>0;return T.diff((view.trade.requested_items||[]).map(function(i){return i.card_id}),view.requestDraft||[]).changed}
function draftDirty(){return offersDirty()||requestsDirty()}
function myCardsById(){var m={};(K().getState().cards||[]).forEach(function(c){m[c.id]=c});return m}
function draftItems(){var m=myCardsById();return view.draft.map(function(id){var c=m[id];return c?{card_id:id,petal_id:c.petalId,rarity:c.rarity,finish:c.finish,available:true}:{card_id:id,petal_id:"?",rarity:"Common",finish:"Normal",available:false}})}
function requestItems(){
 if(view.mode==="new"){var m={};(view.theirCards||[]).forEach(function(c){m[c.card_id]=c});return (view.requestDraft||[]).map(function(id){var c=m[id];return c||{card_id:id,petal_id:"?",rarity:"Common",finish:"Normal",available:false}})}
 var byId={};(view.trade.requested_items||[]).forEach(function(i){byId[i.card_id]=i});
 return (view.requestDraft||[]).map(function(id){return byId[id]||{card_id:id,petal_id:"?",rarity:"Common",finish:"Normal",available:false}})}
function editable(){return view&&(view.mode==="new"||(T.isActive(view.trade.status)&&new Date(view.trade.expires_at).getTime()>Date.now()))}
async function loadTheirCollection(reset){
 if(!view||view.theirLoading)return;var u=view.mode==="new"?view.username:view.trade.other_username;if(!u)return;
 if(reset){view.theirCards=[];view.theirOffset=0;view.theirHasMore=true}
 if(!view.theirHasMore&&!reset)return;view.theirLoading=true;
 try{var r=await Cloud.tradeLookupCollection(u,view.theirOffset,200);if(!view)return;
  view.theirCards=view.theirCards.concat(r.cards||[]);view.theirOffset=r.next_offset||view.theirOffset;view.theirHasMore=!!r.has_more;view.theirLoading=false;if(view.mode==="new"||view.mode==="trade")renderDetail()}
 catch(e){if(view){view.theirLoading=false;view.theirError=e.message;renderDetail()}}}

function renderPicker(box){
 var f=view.filter,owned=K().getState().cards||[],thisIds=view.mode==="trade"?view.trade.my_items.map(function(i){return i.card_id}):[];
 var pool=T.pickable(owned,list.reserved_card_ids,view.draft,thisIds).filter(function(c){return K().byId[c.petalId]});
 var wrap=el("div","tr-col");wrap.appendChild(el("h4","","Your cards (click to add)"));
 var bar=el("div","bar"),ti=el("input","");ti.type="search";ti.placeholder="Filter by petal name…";ti.value=f.text;ti.maxLength=30;
 ti.oninput=function(){f.text=ti.value;pickLimit=60;drawGrid()};
 var sr=el("select","");sr.innerHTML='<option value="">All rarities</option>'+C.rarities.filter(function(r){return r!=="Unique"}).map(function(r){return"<option>"+r+"</option>"}).join("");sr.value=f.rarity;sr.onchange=function(){f.rarity=sr.value;pickLimit=60;drawGrid()};
 var sf=el("select","");sf.innerHTML='<option value="">All finishes</option>'+C.finishes.map(function(r){return"<option>"+r+"</option>"}).join("");sf.value=f.finish;sf.onchange=function(){f.finish=sf.value;pickLimit=60;drawGrid()};
 bar.appendChild(ti);bar.appendChild(sr);bar.appendChild(sf);wrap.appendChild(bar);
 wrap.appendChild(el("p","note","Unique cards and cards locked in another active trade are not shown."));
 var grid=el("div","tr-grid"),more=el("div","bar");wrap.appendChild(grid);wrap.appendChild(more);
 function drawGrid(){
  var q=f.text.trim().toLowerCase(),rows=pool.filter(function(c){return(!q||name(c.petalId).toLowerCase().indexOf(q)>=0)&&(!f.rarity||c.rarity===f.rarity)&&(!f.finish||c.finish===f.finish)});
  rows.sort(function(a,b){return C.rarities.indexOf(b.rarity)-C.rarities.indexOf(a.rarity)||name(a.petalId).localeCompare(name(b.petalId))||a.finish.localeCompare(b.finish)||a.id.localeCompare(b.id)});
  grid.innerHTML="";more.innerHTML="";
  if(!rows.length)grid.appendChild(el("p","note",owned.length?"No matching cards.":"You have no cards yet."));
  rows.slice(0,pickLimit).forEach(function(c){grid.appendChild(tile({card_id:c.id,petal_id:c.petalId,rarity:c.rarity,finish:c.finish},function(){addCard(c.id)},"Add to your side of the trade"))});
  if(rows.length>pickLimit)more.appendChild(btn("Show more ("+(rows.length-pickLimit)+" left)",function(){pickLimit+=60;drawGrid()}))}
 drawGrid();box.appendChild(wrap)}
function addCard(id){if(busy||!editable())return;if(view.draft.length>=cfg.cardsPerSide){say("You can offer at most "+cfg.cardsPerSide+" cards per trade.",true);return}if(view.draft.indexOf(id)<0)view.draft.push(id);confirming=false;say("");renderDetail()}
function removeCard(id){if(busy||!editable())return;view.draft=view.draft.filter(function(x){return x!==id});confirming=false;say("");renderDetail()}
function addRequest(id){if(busy||!editable())return;if(!view.requestDraft)view.requestDraft=[];if(view.requestDraft.length>=cfg.cardsPerSide){say("You can request at most "+cfg.cardsPerSide+" cards per trade.",true);return}if(view.requestDraft.indexOf(id)<0)view.requestDraft.push(id);confirming=false;say("");renderDetail()}
function removeRequest(id){if(busy||!editable())return;view.requestDraft=(view.requestDraft||[]).filter(function(x){return x!==id});confirming=false;say("");renderDetail()}

function renderRequestPicker(box){
 if(!view||(view.mode==="trade"&&view.trade.role!=="initiator"))return;
 var f=view.reqFilter||(view.reqFilter={text:"",rarity:"",finish:""}),pool=view.theirCards||[];
 var wrap=el("div","tr-col");wrap.appendChild(el("h4","","Cards you would like (click to request)"));
 wrap.appendChild(el("p","note","Requested — not reserved. These are requests only; the other player must add them to their offer."));
 var bar=el("div","bar"),ti=el("input","");ti.type="search";ti.placeholder="Filter by petal name…";ti.value=f.text;ti.maxLength=30;
 ti.oninput=function(){f.text=ti.value;reqPickLimit=60;drawGrid()};
 var sr=el("select","");sr.innerHTML='<option value="">All rarities</option>'+C.rarities.map(function(r){return"<option>"+r+"</option>"}).join("");sr.value=f.rarity;sr.onchange=function(){f.rarity=sr.value;reqPickLimit=60;drawGrid()};
 var sf=el("select","");sf.innerHTML='<option value="">All finishes</option>'+C.finishes.map(function(r){return"<option>"+r+"</option>"}).join("");sf.value=f.finish;sf.onchange=function(){f.finish=sf.value;reqPickLimit=60;drawGrid()};
 bar.appendChild(ti);bar.appendChild(sr);bar.appendChild(sf);wrap.appendChild(bar);
 var grid=el("div","tr-grid"),more=el("div","bar");wrap.appendChild(grid);wrap.appendChild(more);
 function drawGrid(){
  var q=f.text.trim().toLowerCase(),rows=pool.filter(function(c){return(!q||name(c.petal_id).toLowerCase().indexOf(q)>=0)&&(!f.rarity||c.rarity===f.rarity)&&(!f.finish||c.finish===f.finish)});
  rows.sort(function(a,b){return C.rarities.indexOf(b.rarity)-C.rarities.indexOf(a.rarity)||name(a.petal_id).localeCompare(name(b.petal_id))||a.finish.localeCompare(b.finish)||String(a.card_id).localeCompare(String(b.card_id))});
  grid.innerHTML="";more.innerHTML="";
  if(view.theirLoading&&!rows.length)grid.appendChild(el("p","note","Loading collection…"));
  else if(view.theirError&&!rows.length)grid.appendChild(el("p","note lb-err",view.theirError));
  else if(!rows.length)grid.appendChild(el("p","note","No matching cards."));
  rows.slice(0,reqPickLimit).forEach(function(c){
   var already=view.requestDraft&&view.requestDraft.indexOf(c.card_id)>=0;
   var clickable=c.available!==false&&!already;
   grid.appendChild(tile({card_id:c.card_id,petal_id:c.petal_id,rarity:c.rarity,finish:c.finish,available:c.available},clickable?function(){addRequest(c.card_id)}:null,c.available===false?"Unavailable":"Request this card"))});
  if(rows.length>reqPickLimit)more.appendChild(btn("Show more ("+(rows.length-reqPickLimit)+" left)",function(){reqPickLimit+=60;drawGrid()}));
  if(view.theirHasMore&&!view.theirLoading)more.appendChild(btn("Load more cards",function(){loadTheirCollection(false)}))}
 drawGrid();box.appendChild(wrap)}

function sumBox(give,get){var net=T.netScore(give,get),b=el("div","tr-sum");
 b.textContent="You give "+give.length+" card(s) worth "+fmt(T.total(give))+" points · you receive "+get.length+" card(s) worth "+fmt(T.total(get))+" points · your collection score would change by "+T.fmtSigned(net);return b}

function renderDetail(){
 var box=$("trDetail");box.innerHTML="";if(!view){box.hidden=true;return}box.hidden=false;
 var isNew=view.mode==="new",t=view.trade,give=isNew?draftItems():(editable()?draftItems():t.my_items),get=isNew?[]:t.their_items;
 var req=isNew?requestItems():(view.trade.role==="initiator"&&editable()?requestItems():(t.requested_items||[]));
 var head=el("div","bar");head.appendChild(el("h3","",isNew?"New trade with "+view.username:"Trade with "+t.other_username));
 if(!isNew){head.appendChild(el("span","chip-st "+t.status,T.statusLabel(t.status)));head.appendChild(el("span","note","version "+t.version))}
 head.appendChild(btn("Close",closeDetail));box.appendChild(head);
 if(!isNew){
  var info=T.isActive(t.status)?T.statusLine(Object.assign({},t,{other_username:t.other_username}))+" · "+T.timeLeft(t.expires_at,Date.now()):(T.statusLabel(t.status)+(t.closed_at?" on "+fmtDate(t.closed_at):""));
  box.appendChild(el("p","note",info+(t.my_accepted?" · you accepted this version":"")+(t.their_accepted?" · "+t.other_username+" accepted this version":"")))}
 var cols=el("div","tr-cols"),a=el("div","tr-col"),b=el("div","tr-col");
 a.appendChild(el("h4","","You give ("+give.length+"/"+cfg.cardsPerSide+")"));
 var ga=el("div","tr-grid");give.forEach(function(i){ga.appendChild(tile(i,editable()?function(){removeCard(i.card_id)}:null,"Click to remove"))});
 if(!give.length)a.appendChild(el("p","note","Nothing yet."));a.appendChild(ga);
 b.appendChild(el("h4","",isNew?(view.username+" will add cards after you send the offer"):(t.role==="recipient"?"They offer ("+get.length+")":"You receive ("+get.length+")")));
 var gb=el("div","tr-grid");get.forEach(function(i){gb.appendChild(tile(i,null))});if(!get.length&&!isNew)b.appendChild(el("p","note","Nothing yet — "+t.other_username+" has not added cards."));b.appendChild(gb);
 cols.appendChild(a);cols.appendChild(b);box.appendChild(cols);
 if(req.length||isNew||(t&&t.role==="initiator")){
  var rc=el("div","tr-col");rc.appendChild(el("h4","",(isNew||(t&&t.role==="initiator")?"You request":"They request")+" ("+req.length+")"));
  rc.appendChild(el("p","note","Requested — not reserved. These cards are not locked."));
  var rg=el("div","tr-grid");req.forEach(function(i){rg.appendChild(tile(i,(isNew||(t&&t.role==="initiator"&&editable()))?function(){removeRequest(i.card_id)}:null,"Click to remove from requests"))});
  if(!req.length)rc.appendChild(el("p","note","No cards requested."));rc.appendChild(rg);box.appendChild(rc)}
 box.appendChild(sumBox(give,get));

 if(isNew){
  var bar=el("div","tr-bar");var send=btn("Send offer",sendOffer,"big");send.disabled=busy||!view.draft.length;bar.appendChild(send);box.appendChild(bar);
  renderRequestPicker(box);renderPicker(box);return}
 if(editable()){
  var dirty=draftDirty(),bar2=el("div","tr-bar");
  var save=btn(dirty?"Save changes (everyone must accept again)":"No changes to save",saveChanges);save.disabled=busy||!dirty;bar2.appendChild(save);
  if(dirty)bar2.appendChild(btn("Discard changes",function(){var d=initDrafts(t);view.draft=d.draft;view.requestDraft=d.requestDraft;confirming=false;renderDetail()}));
  var block=T.acceptBlocker(t,dirty,Date.now()),acc=btn("Review & accept",function(){confirming=true;renderDetail()},"big");acc.disabled=busy||!!block;if(block)acc.title=block;bar2.appendChild(acc);
  if(t.awaiting_me&&!t.my_accepted)bar2.appendChild(btn("Decline",decline,"danger"));
  bar2.appendChild(btn("Cancel trade",cancel,"danger"));box.appendChild(bar2);
  if(block&&!dirty&&!t.my_accepted)box.appendChild(el("p","note",block));
  if(confirming&&!block)box.appendChild(confirmBox(t,give,get));
  if(t.role==="initiator")renderRequestPicker(box);
  renderPicker(box)}}

function confirmBox(t,give,get){
 var c=el("div","tr-confirm");c.appendChild(el("h3","","Final confirmation — version "+t.version));
 c.appendChild(el("p","","You will give:"));var gl=el("ul","");give.forEach(function(i){gl.appendChild(el("li","",faceText(i)+" #"+i.card_id.slice(-6)))});if(!give.length)gl.appendChild(el("li","","nothing"));c.appendChild(gl);
 c.appendChild(el("p","","You will receive from "+t.other_username+":"));var rl=el("ul","");get.forEach(function(i){rl.appendChild(el("li","",faceText(i)+" #"+i.card_id.slice(-6)))});if(!get.length)rl.appendChild(el("li","","nothing"));c.appendChild(rl);
 c.appendChild(sumBox(give,get));
 if(!give.length||!get.length)c.appendChild(el("div","warnbox",!give.length?"You are giving nothing: this is a gift TO you.":"You are receiving nothing: this is a GIFT to "+t.other_username+"."));
 c.appendChild(el("p","note","When "+t.other_username+" has accepted this exact version too, the server swaps the cards immediately. This cannot be undone. If either player changes anything, all acceptances are cancelled."));
 var bar=el("div","tr-bar");var ok=btn("Confirm and accept version "+t.version,function(){acceptNow(t)},"big");bar.appendChild(ok);bar.appendChild(btn("Go back",function(){confirming=false;renderDetail()}));c.appendChild(bar);return c}

// ---- actions (every request is re-validated by the server; busy blocks double clicks) ----
async function run(label,fn){
 if(busy)return;busy=true;say(label);if(view)renderDetail();
 try{var r=await fn();busy=false;return r}catch(e){busy=false;say(e.message||"Request failed.",true);
  if(e.code==="TRADE_CHANGED"||e.code==="NOT_FOUND"||e.code==="TRADE_CLOSED"||e.code==="TRADE_EXPIRED"||e.code==="CARD_UNAVAILABLE"){confirming=false;if(view&&view.mode==="trade")await reload(true);else if(view)renderDetail()}
  else if(view)renderDetail();
  refreshList(true);return null}}
async function reload(keepMessage){if(!view||view.mode!=="trade")return;try{var t=await Cloud.tradeGet(view.id);view.trade=t;var d=initDrafts(t);view.draft=d.draft;view.requestDraft=d.requestDraft;renderDetail();if(!keepMessage)say("")}catch(e){say(e.message,true);view=null;renderDetail()}}
async function sendOffer(){
 var r=await run("Sending offer…",function(){return view.requestDraft&&view.requestDraft.length?Cloud.tradeCreate(view.username,view.draft,view.requestDraft):Cloud.tradeCreate(view.username,view.draft)});if(!r)return;
 say("Offer sent to "+view.username+".");await refreshList(true);await openTrade(r.trade_id)}
async function saveChanges(){
 var t=view.trade,offersChanged=offersDirty(),reqChanged=t.role==="initiator"&&requestsDirty();
 var r=await run("Saving changes…",async function(){
  var res={changed:false,version:t.version};
  if(offersChanged){res=await Cloud.tradeSetCards(t.id,t.version,view.draft);if(!res)return null}
  if(reqChanged){var ver=res.version||t.version;res=await Cloud.tradeSetRequested(t.id,ver,view.requestDraft||[])||res}
  return res});if(!r)return;
 confirming=false;await refreshList(true);await reload(true);say(r.changed?"Offer updated (version "+r.version+"). Both players must accept again.":"No changes to save.")}
async function acceptNow(t){
 var r=await run("Accepting…",function(){return Cloud.tradeAccept(t.id,t.version,t.items_hash)});if(!r)return;
 confirming=false;
 if(r.status==="completed"){say(r.already?"This trade was already completed.":"Trade completed! The cards were exchanged.");try{await K().refreshCloud()}catch(_){}}
 else say("You accepted version "+t.version+". Waiting for "+t.other_username+".");
 await refreshList(true);await reload(true);loadNotes();loadHistory(true)}
async function decline(){
 if(!window.confirm("Decline this offer? No cards will move."))return;
 var r=await run("Declining…",function(){return Cloud.tradeDecline(view.trade.id)});if(!r)return;
 say("Offer declined.");closeDetail();await refreshList(true);loadHistory(true)}
async function cancel(){
 if(!window.confirm("Cancel this trade? No cards will move."))return;
 var r=await run("Cancelling…",function(){return Cloud.tradeCancel(view.trade.id)});if(!r)return;
 say("Trade cancelled.");closeDetail();await refreshList(true);loadHistory(true)}

// ---- history ----
function cardsLine(a){return a.length?a.map(faceText).join(", "):"nothing"}
async function loadHistory(reset){
 if(!signed())return;var box=$("trHistory");if(reset){histOffset=0;histDone=false;box.innerHTML=""}
 try{var rows=await Cloud.tradeHistory(cfg.historyPageSize,histOffset);
  if(reset)box.innerHTML="";
  if(!rows.length&&histOffset===0)box.appendChild(el("p","note","No finished trades yet."));
  rows.forEach(function(h){var d=el("div","tr-hist"),done=h.status==="completed";
   var top=el("div","");top.appendChild(el("b","",h.other_username));top.appendChild(document.createTextNode(" "));top.appendChild(el("span","chip-st "+h.status,T.statusLabel(h.status)));top.appendChild(el("span","note"," "+fmtDate(h.closed_at||h.created_at)));d.appendChild(top);
   d.appendChild(el("div","cards",(done?"You gave: ":"You offered: ")+cardsLine(h.given)));d.appendChild(el("div","cards",(done?"You received: ":"They offered: ")+cardsLine(h.received)));box.appendChild(d)});
  histOffset+=rows.length;histDone=rows.length<cfg.historyPageSize;$("trHistMore").hidden=histDone}
 catch(e){if(reset)box.innerHTML="";box.appendChild(el("p","note lb-err","Could not load history: "+e.message))}}

// ---- notifications ----
async function loadNotes(){
 if(!signed())return;var box=$("trNotes");
 try{var rows=await Cloud.tradeNotifications(20);box.innerHTML="";if(!rows.length)box.appendChild(el("p","note","No notifications."));
  rows.forEach(function(n){var d=el("div","tr-note"+(n.read?"":" unread"),noteText(n)+" · "+fmtDate(n.created_at));d.onclick=function(){openTrade(n.trade_id);if(!n.read){Cloud.tradeMarkRead([n.id]).then(function(){refreshList(true);loadNotes()}).catch(function(){})}};box.appendChild(d)})}
 catch(e){box.innerHTML="";box.appendChild(el("p","note lb-err","Could not load notifications: "+e.message))}}
function noteText(n){return T.noteText(n)}

// ---- lifecycle ----
async function onShow(){
 if(!signed()){renderActive();return}
 if(myName===null){try{myName=await Cloud.getMyUsername()}catch(_){}}
 await refreshList();loadNotes();loadHistory(true);if(view&&view.mode==="trade"&&!draftDirty()&&!confirming)reload(true)}
async function poll(){
 if(document.hidden||!signed())return;tick++;
 if(!onTradePage()&&tick%3!==0)return;
 await refreshList(true);
 if(onTradePage()&&!busy){loadNotes();
  // Pick up the other player's changes. Never overwrite unsaved edits or a confirmation screen in progress.
  if(view&&view.mode==="trade"&&!draftDirty()&&!confirming){try{var t=await Cloud.tradeGet(view.id);if(t.version!==view.trade.version||t.status!==view.trade.status||t.their_accepted!==view.trade.their_accepted){var changed=t.version!==view.trade.version;view.trade=t;var d=initDrafts(t);view.draft=d.draft;view.requestDraft=d.requestDraft;renderDetail();if(changed)say(t.other_username+" changed the offer. Review the new version.")}}catch(_){}}
  else if(view&&view.mode==="trade"&&confirming){try{var t2=await Cloud.tradeGet(view.id);if(t2.version!==view.trade.version){confirming=false;view.trade=t2;var d2=initDrafts(t2);view.draft=d2.draft;view.requestDraft=d2.requestDraft;renderDetail();say("The offer changed while you were reviewing it. Nothing was accepted. Review the new version.",true)}}catch(_){}}}}

$("trSearchBtn").onclick=doSearch;$("trSearch").onkeydown=function(e){if(e.key==="Enter")doSearch()};
$("trMarkRead").onclick=async function(){try{await Cloud.tradeMarkRead(null);await refreshList(true);loadNotes()}catch(e){say(e.message,true)}};
$("trHistMore").onclick=function(){loadHistory(false)};
if(window.Cloud&&Cloud.isConfigured()){
 Cloud.onAuthChange(function(s){if(!s){list={active:[],reserved_card_ids:[],unread:0};view=null;myName=null;renderActive();renderDetail();updateBadge()}else setTimeout(function(){refreshList(true)},1500)});
 setInterval(poll,cfg.pollSeconds*1000);setTimeout(function(){refreshList(true)},2500)}
renderActive();
window.TradeUI={onShow:onShow,startWith:startWith,isReserved:isReserved,openTrade:openTrade};
})();
