// Pass 1.6.3 fixed-proposal trading UI.
// The sender chooses requested cards first, then offered cards. Submitted proposals
// are immutable; the recipient accepts or declines, and the sender may cancel.
(function(){
"use strict";
var C=CONFIG,T=Trading,$=function(i){return document.getElementById(i)};
var cfg=C.trading,list={active:[],reserved_card_ids:[],unread:0},view=null,busy=false,tick=0,myName=null,histOffset=0,confirming=false;
function K(){return window.UIKit}
function signed(){return K().getState().packs!==undefined}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}
function btn(label,fn,cls){var b=el("button",cls||"",label);b.type="button";b.onclick=fn;if(busy)b.disabled=true;return b}
function name(id){var p=K().byId[id];return p?p.name:id}
function fmt(n){return Number(n).toLocaleString("en-US")}
function say(m,bad){$("trStatus").textContent=m||"";$("trStatus").className="note"+(bad?" lb-err":"")}
function onTradePage(){return $("trade").classList.contains("on")}
function fmtDate(d){return new Date(d).toLocaleString()}
function faceText(c){return name(c.petal_id)+" ("+c.rarity+(c.finish!=="Normal"?", "+c.finish:"")+")"}
function isReserved(id){return list.reserved_card_ids.indexOf(id)>=0}
function cardFace(g){return K().card({petalId:g.petal_id||g.petalId,rarity:g.rarity,finish:g.finish},false)}
function groupKey(c){return c.petalId+"|"+c.rarity+"|"+c.finish}
function sortGroups(a,b){return C.rarities.indexOf(b.rarity)-C.rarities.indexOf(a.rarity)||name(a.petal_id||a.petalId).localeCompare(name(b.petal_id||b.petalId))||a.finish.localeCompare(b.finish)}
function groupOwnCards(){
 var cards=K().getState().cards||[],map={};
 cards.forEach(function(c){
  var k=groupKey(c),g=map[k];
  if(!g)g=map[k]={petal_id:c.petalId,rarity:c.rarity,finish:c.finish,owned_count:0,available_card_ids:[],unavailable_count:0};
  g.owned_count++;
  if(T.isTradable(c)&&!isReserved(c.id))g.available_card_ids.push(c.id);else g.unavailable_count++;
 });
 return Object.keys(map).map(function(k){var g=map[k];g.available_count=g.available_card_ids.length;return g}).sort(sortGroups)
}
function selectedInGroup(group,ids){
 var set={};(ids||[]).forEach(function(id){set[id]=1});
 return(group.available_card_ids||[]).filter(function(id){return !!set[id]}).length
}
function addFromGroup(group,ids){
 if(busy)return;
 if(ids.length>=cfg.cardsPerSide){say("You can select at most "+cfg.cardsPerSide+" cards per side.",true);return}
 var chosen={};ids.forEach(function(id){chosen[id]=1});
 var id=(group.available_card_ids||[]).filter(function(x){return !chosen[x]})[0];
 if(!id){say("No additional copies are available.",true);return}
 ids.push(id);if(view&&ids===view.requestDraft)view.requestMeta[id]={petal_id:group.petal_id||group.petalId,rarity:group.rarity,finish:group.finish};say("");renderDetail()
}
function removeFromGroup(group,ids){
 var chosen={};(group.available_card_ids||[]).forEach(function(id){chosen[id]=1});
 for(var i=ids.length-1;i>=0;i--){if(chosen[ids[i]]){if(view&&ids===view.requestDraft)delete view.requestMeta[ids[i]];ids.splice(i,1);break}}
 say("");renderDetail()
}
function groupedTile(g,ids,add,remove){
 var wrap=el("div","tr-tile tr-group"+(g.available_count===0?" gone":""));
 wrap.appendChild(cardFace(g));
 var selected=selectedInGroup(g,ids||[]);
 wrap.appendChild(el("span","tr-tag","Owned ×"+g.owned_count+" · Available ×"+g.available_count));
 if(g.unavailable_count>0)wrap.appendChild(el("span","tr-tag","Unavailable ×"+g.unavailable_count));
 var controls=el("div","tr-group-controls");
 var minus=btn("−",function(){remove(g)}, "small");minus.disabled=!selected;
 var count=el("b","tr-count",String(selected));
 var plus=btn("+",function(){add(g)},"small");plus.disabled=!g.available_count||selected>=g.available_count;
 controls.appendChild(minus);controls.appendChild(count);controls.appendChild(plus);wrap.appendChild(controls);
 return wrap
}
function groupedSummary(items){
 var m={};
 (items||[]).forEach(function(i){var k=i.petal_id+"|"+i.rarity+"|"+i.finish;if(!m[k])m[k]={petal_id:i.petal_id,rarity:i.rarity,finish:i.finish,count:0};m[k].count++});
 return Object.keys(m).map(function(k){return m[k]}).sort(sortGroups)
}
function renderSummaryList(items,selectedIds){
 var box=el("div","tr-summary-list"),map={};
 (items||[]).forEach(function(i){var k=i.petal_id+"|"+i.rarity+"|"+i.finish;if(!map[k])map[k]={petal_id:i.petal_id,rarity:i.rarity,finish:i.finish,ids:[]};map[k].ids.push(i.card_id)});
 var groups=Object.keys(map).map(function(k){return map[k]}).sort(sortGroups);
 if(!groups.length){box.appendChild(el("p","note","None selected."));return box}
 groups.forEach(function(g){
  var row=el("div","tr-summary-item"),label=el("span","",name(g.petal_id)+" · "+g.rarity+" · "+g.finish+" ×"+g.ids.length);row.appendChild(label);
  if(selectedIds){row.appendChild(btn("Remove",function(){
   var isRequest=selectedIds===view.requestDraft;
   var next=selectedIds.filter(function(id){return g.ids.indexOf(id)<0});
   if(view&&view.mode==="new"){
    if(isRequest){g.ids.forEach(function(id){delete view.requestMeta[id]});view.requestDraft=next}
    else view.draft=next;
   }
   renderDetail()
  },"small"))}
  box.appendChild(row)
 });
 return box
}
function updateBadge(){var n=list.active.filter(T.needsResponse).length+list.unread,b=$("tradeBadge");b.hidden=!n;b.textContent=n>99?"99+":String(n)}
function renderActive(){
 var box=$("trActive");box.innerHTML="";
 if(!signed()){box.appendChild(el("p","note","Sign in (Profile tab) to trade."));return}
 if(!list.active.length){box.appendChild(el("p","note","No active trades. Search for a player above, or open a player's profile and choose “Propose a trade”."));return}
 list.active.forEach(function(t){
  var row=el("div","tr-row"+(T.needsResponse(t)?" need":""));row.tabIndex=0;row.setAttribute("role","link");
  var left=el("div","");left.appendChild(el("span","tr-name",t.other_username));left.appendChild(document.createTextNode(" "));
  left.appendChild(el("span","chip-st "+t.status,T.statusLabel(t.status)));
  row.appendChild(left);row.appendChild(el("span","note",(t.role==="initiator"?"Outgoing":"Incoming")+" · "+t.my_cards+" for "+t.their_cards));
  row.appendChild(el("div","tr-sub",T.statusLine(t)+" · "+T.timeLeft(t.expires_at,Date.now())));
  var open=function(){openTrade(t.id)};row.onclick=open;row.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}};
  box.appendChild(row)
 })
}
async function refreshList(quiet){
 if(!signed())return;
 try{list=await Cloud.tradeList();renderActive();updateBadge()}
 catch(e){if(!quiet)say("Could not load trades: "+e.message,true)}
}
function openProfile(n){var h="#player/"+encodeURIComponent(n);if(location.hash===h)history.replaceState(null,"",location.pathname+location.search);location.hash=h}
async function doSearch(){
 var q=$("trSearch").value.trim(),out=$("trSearchResults");out.innerHTML="";if(!q)return;
 if(!signed()){say("Sign in to search for players.",true);return}
 try{var r=await Cloud.searchPlayers(q);if(!r.length)out.appendChild(el("span","note","No players found."));
  r.forEach(function(x){if(myName&&x.username.toLowerCase()===myName.toLowerCase())return;
   var w=el("span","");w.appendChild(btn(x.username+" — profile",function(){openProfile(x.username)}));w.appendChild(btn("Propose trade",function(){startWith(x.username)}));out.appendChild(w)})
 }catch(e){out.appendChild(el("span","note lb-err",e.message))}
}
function startWith(username){
 if(!signed())return;
 K().show("trade");
 view={mode:"new",username:username,draft:[],requestDraft:[],requestMeta:{},theirRequestSeq:0,
  theirGroups:[],theirOffset:0,theirTotal:0,theirHasMore:false,theirLoading:false,theirError:"",
  reqFilter:{text:"",rarity:"",finish:""},ownFilter:{text:"",rarity:"",finish:""},ownLimit:50};
 say("");renderDetail();loadTheirCollection(true);$("trDetail").scrollIntoView({behavior:"smooth",block:"start"})
}
async function openTrade(id){
 busy=true;say("Loading trade…");
 try{var t=await Cloud.tradeGet(id);view={mode:"trade",id:id,trade:t};busy=false;say("");renderDetail();$("trDetail").scrollIntoView({behavior:"smooth",block:"start"})}
 catch(e){busy=false;say(e.message,true);view=null;renderDetail();refreshList(true)}
}
function closeDetail(){view=null;renderDetail();refreshList(true)}
async function loadTheirCollection(reset){
 if(!view||view.mode!=="new")return;
 var f=view.reqFilter;
 if(reset){view.theirGroups=[];view.theirOffset=0;view.theirHasMore=true;view.theirError="";view.theirRequestSeq=(view.theirRequestSeq||0)+1}
 if(view.theirLoading&&!reset)return;if(!view.theirHasMore)return;
 var seq=view.theirRequestSeq||0,offset=view.theirOffset;view.theirLoading=true;
 try{
  var r=await Cloud.tradeLookupCollection(view.username,offset,50,f.rarity||null,f.finish||null,f.text||null);
  if(!view||view.mode!=="new"||seq!==(view.theirRequestSeq||0))return;
  view.theirGroups=view.theirGroups.concat(r.groups||[]);
  view.theirOffset=r.next_offset===null?view.theirOffset:(r.next_offset||view.theirOffset);
  view.theirTotal=r.total||0;view.theirHasMore=!!r.has_more;view.theirLoading=false;view.theirError="";
  renderDetail()
 }catch(e){if(view){view.theirLoading=false;view.theirError=e.message;renderDetail()}}
}
function filterBar(filter,changed,includeSearch){
 var bar=el("div","bar"),ti=el("input","");ti.type="search";ti.placeholder="Filter by petal name…";ti.value=filter.text;ti.maxLength=40;
 var sr=el("select","");sr.innerHTML='<option value="">All rarities</option>'+C.rarities.map(function(r){return"<option>"+r+"</option>"}).join("");sr.value=filter.rarity;
 var sf=el("select","");sf.innerHTML='<option value="">All finishes</option>'+C.finishes.map(function(r){return"<option>"+r+"</option>"}).join("");sf.value=filter.finish;
 function apply(){filter.text=ti.value.trim();filter.rarity=sr.value;filter.finish=sf.value;changed()}
 sr.onchange=sf.onchange=apply;
 if(includeSearch){bar.appendChild(ti);bar.appendChild(btn("Search",apply))}
 else{ti.onkeydown=function(e){if(e.key==="Enter")apply()};bar.appendChild(ti)}
 bar.appendChild(sr);bar.appendChild(sf);return bar
}
function renderRequestPicker(box){
 var wrap=el("div","tr-col");wrap.appendChild(el("h4","","1. Cards you want to receive from "+view.username));
 wrap.appendChild(el("p","note","Browse the full collection. Duplicate copies are grouped together. Requested cards are not reserved; they are checked again when the recipient accepts."));
 wrap.appendChild(filterBar(view.reqFilter,function(){loadTheirCollection(true)},true));
 var grid=el("div","tr-grid");
 if(view.theirLoading&&!view.theirGroups.length)grid.appendChild(el("p","note","Loading collection…"));
 else if(view.theirError)grid.appendChild(el("p","note lb-err",view.theirError));
 else if(!view.theirGroups.length)grid.appendChild(el("p","note","No matching cards."));
 view.theirGroups.forEach(function(g){grid.appendChild(groupedTile(g,view.requestDraft,function(){addFromGroup(g,view.requestDraft)},function(){removeFromGroup(g,view.requestDraft)}))});
 wrap.appendChild(grid);
 var info=el("p","note",view.requestDraft.length+" card(s) selected · "+view.theirTotal+" distinct card groups");
 wrap.appendChild(info);
 if(view.theirHasMore&&!view.theirLoading)wrap.appendChild(btn("Load next 50 groups",function(){loadTheirCollection(false)}));
 box.appendChild(wrap)
}
function renderOwnPicker(box){
 var wrap=el("div","tr-col");wrap.appendChild(el("h4","","2. Cards you will give"));
 wrap.appendChild(el("p","note","Your offered cards are reserved as soon as the proposal is sent. Reserved cards cannot be used in any other trade."));
 var f=view.ownFilter,bar=filterBar(f,function(){view.ownLimit=50;renderDetail()},false);wrap.appendChild(bar);
 var groups=groupOwnCards().filter(function(g){
  return(!f.rarity||g.rarity===f.rarity)&&(!f.finish||g.finish===f.finish)&&(!f.text||name(g.petal_id).toLowerCase().indexOf(f.text.toLowerCase())>=0)
 });
 var grid=el("div","tr-grid");
 if(!groups.length)grid.appendChild(el("p","note","No matching cards."));
 groups.slice(0,view.ownLimit).forEach(function(g){grid.appendChild(groupedTile(g,view.draft,function(){addFromGroup(g,view.draft)},function(){removeFromGroup(g,view.draft)}))});
 wrap.appendChild(grid);
 if(groups.length>view.ownLimit)wrap.appendChild(btn("Show next 50 groups",function(){view.ownLimit+=50;renderDetail()}));
 wrap.appendChild(el("p","note",view.draft.length+" card(s) selected"));
 box.appendChild(wrap)
}
function renderDetail(){
 var box=$("trDetail");box.innerHTML="";if(!view){box.hidden=true;return}box.hidden=false;
 var head=el("div","bar");head.appendChild(el("h3","",view.mode==="new"?"New trade with "+view.username:"Trade with "+view.trade.other_username));
 if(view.mode==="trade")head.appendChild(el("span","chip-st "+view.trade.status,T.statusLabel(view.trade.status)));
 head.appendChild(btn("Close",closeDetail));box.appendChild(head);
 if(view.mode==="new"){
  var req=view.requestDraft.map(function(id){return id}),give=view.draft.map(function(id){return id});
  var summary=el("div","tr-cols"),a=el("div","tr-col"),b=el("div","tr-col");
  a.appendChild(el("h4","","You will receive ("+req.length+")"));a.appendChild(renderSummaryList(itemsFromGroups(view.theirGroups,req),view.requestDraft));
  b.appendChild(el("h4","","You will give ("+give.length+")"));b.appendChild(renderSummaryList(itemsFromOwn(give),view.draft));
  summary.appendChild(a);summary.appendChild(b);box.appendChild(summary);
  renderRequestPicker(box);renderOwnPicker(box);
  var send=btn("Review and send locked proposal",sendOffer,"big");
  send.disabled=busy||!req.length||!give.length;box.appendChild(el("p","note","Both sides are fixed when sent. You can cancel before the recipient accepts; neither player can edit the proposal."));
  box.appendChild(send);return
 }
 var t=view.trade,me=t.my_items||[],them=t.their_items||[];
 var cols=el("div","tr-cols"),mine=el("div","tr-col"),theirs=el("div","tr-col");
 mine.appendChild(el("h4","","You give ("+me.length+")"));mine.appendChild(renderSummaryList(me));
 theirs.appendChild(el("h4","","You receive ("+them.length+")"));theirs.appendChild(renderSummaryList(them));
 cols.appendChild(mine);cols.appendChild(theirs);box.appendChild(cols);
 box.appendChild(el("p","note",T.statusLine(t)+" · "+T.timeLeft(t.expires_at,Date.now())));
 if(T.isActive(t.status)){
  if(t.role==="recipient"){
   box.appendChild(btn("Accept trade and exchange cards",function(){acceptNow(t)},"big"));
   box.appendChild(btn("Decline trade",decline,"danger"));
  }else{
   box.appendChild(el("p","note","Your offered cards are reserved. You may cancel this proposal at any time before it is accepted."));
   box.appendChild(btn("Cancel trade and release cards",cancel,"danger"));
  }
 }else if(t.status==="cancelled"&&t.cancel_reason==="requested_cards_unavailable"){
  box.appendChild(el("p","note lb-err","This trade was automatically cancelled because one or more requested cards became unavailable."));
 }
}
function itemsFromGroups(groups,ids){
 var lookup={};(groups||[]).forEach(function(g){(g.available_card_ids||[]).forEach(function(id){lookup[id]=g})});
 return ids.map(function(id){var g=lookup[id]||view.requestMeta[id];return g?{card_id:id,petal_id:g.petal_id,rarity:g.rarity,finish:g.finish}:{card_id:id,petal_id:"?",rarity:"Common",finish:"Normal"}})
}
function itemsFromOwn(ids){
 var lookup={};(K().getState().cards||[]).forEach(function(c){lookup[c.id]=c});
 return ids.map(function(id){var c=lookup[id];return c?{card_id:id,petal_id:c.petalId,rarity:c.rarity,finish:c.finish}:{card_id:id,petal_id:"?",rarity:"Common",finish:"Normal"}})
}
function summaryText(items){return groupedSummary(items).map(function(g){return name(g.petal_id)+" "+g.rarity+" "+g.finish+" ×"+g.count}).join(", ")}
async function sendOffer(){
 var req=view.requestDraft.slice(),give=view.draft.slice(),who=view.username;
 if(!req.length||!give.length){say("Select at least one card on both sides.",true);return}
 if(!await Kit.confirm("Send this locked proposal to "+who+"?\n\nYou give: "+summaryText(itemsFromOwn(give))+"\n\nYou request: "+summaryText(itemsFromGroups(view.theirGroups,req))+"\n\nYour offered cards will be reserved until the trade is accepted, declined, or cancelled."))return;
 var r=await run("Sending locked proposal…",function(){return Cloud.tradeCreate(who,give,req)});
 if(!r)return;say("Locked proposal sent to "+who+".");await refreshList(true);await openTrade(r.trade_id)
}
async function run(label,fn){
 if(busy)return null;busy=true;say(label);if(view)renderDetail();
 try{var r=await fn();busy=false;return r}
 catch(e){busy=false;say(e.message||"Request failed.",true);if(view&&view.mode==="trade")await reloadTrade();else if(view)renderDetail();await refreshList(true);return null}
}
async function reloadTrade(){if(!view||view.mode!=="trade")return;try{view.trade=await Cloud.tradeGet(view.id);renderDetail()}catch(e){say(e.message,true);view=null;renderDetail()}}
async function acceptNow(t){
 if(!await Kit.confirm("Accept this proposal? Both sides will transfer immediately and the trade cannot be undone."))return;
 var r=await run("Accepting and transferring…",function(){return Cloud.tradeAccept(t.id,t.version,t.items_hash)});
 if(!r)return;
 if(r.status==="completed"){say("Trade completed! Both collections have been updated.");try{await K().refreshCloud()}catch(_){}}
 else if(r.status==="cancelled"){say("Trade automatically cancelled: one or more requested cards are no longer available.",true)}
 await refreshList(true);await reloadTrade();loadNotes();loadHistory(true)
}
async function decline(){
 if(!await Kit.confirm("Decline this proposal? The sender's reserved cards will be released."))return;
 var r=await run("Declining…",function(){return Cloud.tradeDecline(view.trade.id)});if(!r)return;
 say("Trade declined. The sender's cards are available again.");await refreshList(true);await reloadTrade();loadHistory(true)
}
async function cancel(){
 if(!await Kit.confirm("Cancel this proposal? Your reserved cards will be released."))return;
 var r=await run("Cancelling…",function(){return Cloud.tradeCancel(view.trade.id)});if(!r)return;
 say("Trade cancelled. Your reserved cards are available again.");await refreshList(true);await reloadTrade();loadHistory(true)
}
function cardsLine(a){return a.length?a.map(faceText).join(", "):"nothing"}
async function loadHistory(reset){
 if(!signed())return;var box=$("trHistory");if(reset){histOffset=0;box.innerHTML=""}
 try{var rows=await Cloud.tradeHistory(cfg.historyPageSize,histOffset);
  if(reset)box.innerHTML="";
  if(!rows.length&&histOffset===0)box.appendChild(el("p","note","No finished trades yet."));
  rows.forEach(function(h){var d=el("div","tr-hist"),done=h.status==="completed";
   var top=el("div","");top.appendChild(el("b","",h.other_username));top.appendChild(document.createTextNode(" "));
   top.appendChild(el("span","chip-st "+h.status,T.statusLabel(h.status)));top.appendChild(el("span","note"," "+fmtDate(h.closed_at||h.created_at)));d.appendChild(top);
   d.appendChild(el("div","cards",(done?"You gave: ":"You offered: ")+cardsLine(h.given)));
   d.appendChild(el("div","cards",(done?"You received: ":"They offered: ")+cardsLine(h.received)));box.appendChild(d)});
  histOffset+=rows.length;$("trHistMore").hidden=rows.length<cfg.historyPageSize
 }catch(e){if(reset)box.innerHTML="";box.appendChild(el("p","note lb-err","Could not load history: "+e.message))}
}
async function loadNotes(){
 if(!signed())return;var box=$("trNotes");
 try{var rows=await Cloud.tradeNotifications(30);box.innerHTML="";if(!rows.length)box.appendChild(el("p","note","No notifications."));
  rows.forEach(function(n){var d=el("div","tr-note"+(n.read?"":" unread"),noteText(n)+" · "+fmtDate(n.created_at));d.onclick=function(){openTrade(n.trade_id);if(!n.read){Cloud.tradeMarkRead([n.id]).then(function(){refreshList(true);loadNotes()}).catch(function(){})}};box.appendChild(d)})
 }catch(e){box.innerHTML="";box.appendChild(el("p","note lb-err","Could not load notifications: "+e.message))}
}
function noteText(n){return T.noteText(n)}
async function onShow(){
 if(!signed()){renderActive();return}
 if(myName===null){try{myName=await Cloud.getMyUsername()}catch(_){}}
 await refreshList();loadNotes();loadHistory(true)
}
async function poll(){
 if(document.hidden||!signed())return;tick++;
 if(!onTradePage()&&tick%3!==0)return;
 await refreshList(true);
 if(onTradePage()&&!busy)loadNotes()
}
$("trSearchBtn").onclick=doSearch;
$("trSearch").onkeydown=function(e){if(e.key==="Enter")doSearch()};
$("trMarkRead").onclick=async function(){try{await Cloud.tradeMarkRead(null);await refreshList(true);loadNotes()}catch(e){say(e.message,true)}};
$("trHistMore").onclick=function(){loadHistory(false)};
if(window.Cloud&&Cloud.isConfigured()){
 Cloud.onAuthChange(function(s){if(!s){list={active:[],reserved_card_ids:[],unread:0};view=null;myName=null;renderActive();renderDetail();updateBadge()}else setTimeout(function(){refreshList(true)},1500)});
 setInterval(poll,cfg.pollSeconds*1000);setTimeout(function(){refreshList(true)},2500)
}
renderActive();
window.TradeUI={onShow:onShow,startWith:startWith,isReserved:isReserved,openTrade:openTrade};
})();
