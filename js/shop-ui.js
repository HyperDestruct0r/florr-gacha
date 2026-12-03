// Pass 1.8 Shop & Stars UI: header balance, Pack Shop, Rotating Petal Market, free market lock, transaction history, card selling.
// Presentation only: every balance, price, discount, roll and ownership fact comes from the server (Cloud.* RPCs).
(function(){
var K=Kit,el=K.el,fmt=K.fmt,C=CONFIG,E=C.economy,$=function(i){return document.getElementById(i)};
var S={data:null,loading:false,error:null,offset:0,balance:null,qty:{pack:{},petal:{}},rotationReloadFor:null,dirty:false};
var tickTimer=null,STAR='<img src="assets/shop/star.svg" alt="★" width="14" height="14" class="star-ic inline">';
function reduced(){return window.Settings&&Settings.reduced()}
function byId(){return UIKit.byId}
function starsText(n){return fmt(n)+" ★"}
function img(src,w,cls){var i=el("img",cls||"");i.src=src;i.alt="";i.width=w;i.height=w;return i}
function plural(n,w){return n+" "+w+(n===1?"":"s")}

// ---------------- balance (header chip + Shop page), with a small count-up ----------------
var shown=null,anim=0;
function setBalance(n){
 n=Number(n);if(!Number.isFinite(n))return;
 var chip=$("hdrStars"),big=$("shopBalance"),count=$("hdrStarCount"),prev=shown;
 S.balance=n;
 if(chip)chip.hidden=false;
 if(prev===null||reduced()||prev===n){shown=n;paint(n);return}
 var from=prev,to=n,start=performance.now(),dur=520,id=++anim,up=to>from;
 if(chip){chip.classList.remove("up","down");void chip.offsetWidth;chip.classList.add(up?"up":"down");setTimeout(function(){chip.classList.remove("up","down")},700);floatDelta(chip,to-from)}
 (function step(now){if(id!==anim)return;var t=Math.min(1,(now-start)/dur),e=1-Math.pow(1-t,3),v=Math.round(from+(to-from)*e);paint(v);if(t<1)requestAnimationFrame(step);else shown=to})(start);
 function paint(v){if(count)count.textContent=fmt(v);if(big)big.textContent=fmt(v)}
 paint(prev);
}
function floatDelta(chip,d){var s=el("span","delta "+(d>0?"up":"down"),(d>0?"+":"−")+fmt(Math.abs(d)));chip.appendChild(s);setTimeout(function(){if(s.parentNode)s.parentNode.removeChild(s)},1100)}

// ---------------- loading / state ----------------
function skeletons(n,cls){var f=document.createDocumentFragment();for(var i=0;i<n;i++)f.appendChild(el("div","skel "+(cls||"")));return f}
async function load(opts){
 opts=opts||{};if(!window.Cloud||!Cloud.isConfigured()||!UIKit.isSigned())return null;
 if(S.loading)return S.loading;
 S.loading=(async function(){
  try{
   var d=await Cloud.shopState();if(!d||typeof d.balance==="undefined")throw new Error("The shop is not available yet. Run the Pass 1.8 database migration, then reload.");
   S.data=d;S.error=null;S.offset=Date.parse(d.server_time)-Date.now();S.dirty=false;setBalance(d.balance);
  }catch(e){S.error=e.message||"Could not load the shop.";if(!opts.quiet)K.toast(S.error,"error")}
  finally{S.loading=false}
  render();return S.data})();
 return S.loading;
}
function nowMs(){return Date.now()+S.offset}
function render(){
 var signed=UIKit.isSigned(),page=$("shop");if(!page)return;
 $("shopSignedOut").hidden=signed;$("shopBody").hidden=!signed;
 if(!signed){var b=el("button","primary","Sign in");b.type="button";b.onclick=function(){UIKit.show("profile")};var box=$("shopEmpty");box.innerHTML="";box.appendChild(K.empty("shop","Sign in to use the shop","Stars, packs and the Petal Market belong to your account.",b));return}
 var ld=$("shopLoading");ld.innerHTML="";
 if(S.error&&!S.data){ld.appendChild(K.errorBox("Could not load the shop: "+S.error,function(){load()}));}
 renderPacks();renderMarket();renderCap();
}

// ---------------- Pack Shop ----------------
function ownedPacks(){return UIKit.ownedPackTotal()}
function renderCap(){var c=$("shopCap");if(c)c.textContent="Unopened packs: "+ownedPacks()+" / "+C.packSettings.maximum}
function stepper(get,set,min,max,label){
 var wrap=el("div","stepper"),minus=el("button","icon-btn","−"),plus=el("button","icon-btn","+"),inp=el("input");
 minus.type=plus.type="button";minus.setAttribute("aria-label","Decrease "+label);plus.setAttribute("aria-label","Increase "+label);
 inp.type="number";inp.min=min;inp.inputMode="numeric";inp.setAttribute("aria-label",label+" quantity");
 function clamp(v){v=Math.floor(Number(v));if(!Number.isFinite(v)||v<min)v=min;var m=max();if(v>m)v=Math.max(min,m);return v}
 function sync(){inp.value=get();inp.max=max();minus.disabled=get()<=min;plus.disabled=get()>=max()}
 minus.onclick=function(){set(clamp(get()-1))};plus.onclick=function(){set(clamp(get()+1))};
 inp.onchange=function(){set(clamp(inp.value))};inp.oninput=function(){var v=Math.floor(Number(inp.value));if(Number.isFinite(v)&&v>=min&&v<=max())set(v,true)};
 wrap.appendChild(minus);wrap.appendChild(inp);wrap.appendChild(plus);wrap.sync=sync;sync();return wrap}
function packOddsModal(type){
 var P=E.packs[type],c=el("div","rates"),rows=function(o,max){return Object.keys(o).map(function(k){return'<div class="rate" style="--c:'+(C.colors[k]||"#9BA9BC")+'"><span class="sw"></span><span class="rn">'+k+'</span><span class="rb"><i style="width:'+Math.max(1.5,100*o[k]/max)+'%"></i></span><span class="rv">'+o[k]+'%</span></div>'}).join("")};
 var r={},f={};Object.keys(P.oddsBp).forEach(function(k){r[k]=P.oddsBp[k]/100});Object.keys(E.packFinishBp).forEach(function(k){f[k]=E.packFinishBp[k]/100});
 c.innerHTML='<p class="note">Five cards per pack. Each card rolls a rarity, then a finish (a separate roll). Results are rolled on the server.</p><h3>Rarity (per card)</h3>'+rows(r,Math.max.apply(null,Object.keys(r).map(function(k){return r[k]})))+'<h3>Finish (per card)</h3>'+rows(f,100);
 var ok=el("button","primary","Close");ok.type="button";var m=K.modal({title:P.name+" odds",content:c,actions:[ok]});ok.onclick=function(){m.close()}}
function renderPacks(){
 var box=$("packShop");if(!box)return;box.innerHTML="";
 var bal=S.balance,known=bal!==null;
 ["standard","rare","legendary","ultra"].forEach(function(type){
  var P=E.packs[type],room=Economy.packRoom(ownedPacks(),C.packSettings.maximum),max=Math.min(E.maxPacksPerPurchase,Math.max(room,0));
  var q=Math.min(Math.max(1,S.qty.pack[type]||1),Math.max(1,max));S.qty.pack[type]=q;
  var top=Object.keys(P.oddsBp),lo=top[0],hi=top[top.length-1];
  var d=el("article","pack-offer pt-"+type);d.setAttribute("aria-label",P.name);
  var art=el("div","po-art");art.appendChild(img("assets/pack.svg",72,"pack-img"));d.appendChild(art);
  var info=el("div","po-info");info.appendChild(el("h4","",P.name));
  var pr=el("div","price");pr.innerHTML=STAR+'<b>'+fmt(P.price)+'</b><span class="note"> each</span>';info.appendChild(pr);
  info.appendChild(el("div","note",lo+" → "+hi+" · 5 cards"));
  var odds=el("button","ghost small","Odds");odds.type="button";odds.onclick=function(){packOddsModal(type)};info.appendChild(odds);d.appendChild(info);
  var buy=el("div","po-buy"),total=el("div","po-total"),msg=el("div","note po-msg"),go=el("button","primary","Buy");go.type="button";
  var st=stepper(function(){return S.qty.pack[type]},function(v){S.qty.pack[type]=v;upd()},1,function(){return Math.max(1,Math.min(E.maxPacksPerPurchase,Economy.packRoom(ownedPacks(),C.packSettings.maximum)))},P.name);
  function upd(){
   var qq=S.qty.pack[type],cost=P.price*qq,room2=Economy.packRoom(ownedPacks(),C.packSettings.maximum),short=known?Economy.shortfall(S.balance,cost):0;
   total.innerHTML="Total "+STAR+"<b>"+fmt(cost)+"</b>";st.sync();
   msg.className="note po-msg";
   if(!known){msg.textContent="Loading balance…";go.disabled=true}
   else if(room2<1){msg.textContent="Pack storage is full (10 / 10). Open a pack first.";go.disabled=true}
   else if(qq>room2){msg.textContent="You can hold "+plural(room2,"more pack")+".";go.disabled=true}
   else if(short>0){msg.textContent="Need "+fmt(short)+" more ★";msg.classList.add("bad");go.disabled=true}
   else{msg.textContent="";go.disabled=false}
  }
  go.onclick=function(){buyPack(type)};
  buy.appendChild(st);buy.appendChild(total);buy.appendChild(go);buy.appendChild(msg);d.appendChild(buy);box.appendChild(d);upd();
 });
}

// ---------------- purchase / sale confirmation dialog (existing modal + button conventions) ----------------
// run(): performs the server call and resolves when it succeeded; the dialog stays open with a clear error otherwise.
function confirmDialog(o){
 return new Promise(function(res){
  var body=el("div","confirm-box"),done=false,working=false;
  if(o.head)body.appendChild(o.head);
  var list=el("dl","kv");o.rows.forEach(function(r){var dt=el("dt","",r[0]),dd=el("dd","");if(r[2])dd.className=r[2];if(r[1] instanceof Node)dd.appendChild(r[1]);else dd.innerHTML=r[1];list.appendChild(dt);list.appendChild(dd)});body.appendChild(list);
  var warn=el("p","note confirm-warn");warn.setAttribute("role","alert");body.appendChild(warn);
  var ok=el("button","primary",o.confirmLabel||"Confirm"),no=el("button","ghost","Cancel");ok.type=no.type="button";ok.id="kitConfirmOk";no.id="kitConfirmCancel";
  if(o.blocked){warn.textContent=o.blocked;warn.classList.add("bad");ok.disabled=true}
  var m=K.modal({title:o.title,cls:"modal-sm purchase",content:body,actions:[no,ok],focus:o.blocked?"#kitConfirmCancel":"#kitConfirmOk",persistent:false,onClose:function(v){if(!done){done=true;res(!!v)}}});
  no.onclick=function(){if(!working)m.close(false)};
  ok.onclick=async function(){
   if(working)return;working=true;ok.disabled=no.disabled=true;ok.textContent="Working…";warn.textContent="";warn.classList.remove("bad");
   try{await o.run();done=true;m.close(true);res(true)}
   catch(e){working=false;ok.disabled=no.disabled=false;ok.textContent=o.confirmLabel||"Confirm";var msg=(e&&e.message)||"Something went wrong.";warn.textContent=msg;warn.classList.add("bad");
    if(e&&(e.code==="OFFER_CHANGED"||e.code==="PRICE_CHANGED"||e.code==="INSUFFICIENT_STARS"||e.code==="PACK_LIMIT"))load({quiet:true}).then(function(){if(!m.closed)m.close(false)})}
  };
 });
}
function afterPurchase(r){if(r&&typeof r.balance!=="undefined")setBalance(r.balance);S.dirty=true}
function errToast(e){K.toast((e&&e.message)||"Something went wrong.","error")}

async function buyPack(type){
 var P=E.packs[type],qty=S.qty.pack[type]||1,cost=P.price*qty,bal=S.balance;if(bal===null)return;
 var short=Economy.shortfall(bal,cost);
 var ok=await confirmDialog({title:"Confirm pack purchase",confirmLabel:"Buy "+plural(qty,"pack"),blocked:short>0?"You need "+fmt(short)+" more ★ for this purchase.":null,
  head:(function(){var h=el("div","confirm-head pt-"+type);h.appendChild(img("assets/pack.svg",56,"pack-img"));var t=el("div");t.appendChild(el("b","",P.name));t.appendChild(el("span","note","5 cards per pack"));h.appendChild(t);return h})(),
  rows:[["Pack",P.name],["Quantity","×"+qty],["Total cost",STAR+" <b>"+fmt(cost)+"</b>"],["Current balance",STAR+" "+fmt(bal)],["Balance after",STAR+" "+fmt(Math.max(0,bal-cost)),short>0?"bad":"strong"]],
  run:async function(){var r=await Cloud.buyPacks(type,qty);afterPurchase(r);UIKit.applyPacks(r);K.toast("Bought "+plural(qty,P.name)+" for "+starsText(cost)+".","success");Sfx.play("done");load({quiet:true})}});
 if(ok)renderCap();
}

// ---------------- Petal Market ----------------
function offers(){return S.data&&S.data.market?S.data.market.offers:[]}
function renderMarket(){
 var grid=$("marketGrid"),bar=$("marketLockBar");if(!grid)return;grid.innerHTML="";bar.innerHTML="";
 if(!S.data){if(!S.error){grid.appendChild(skeletons(6,"market-skel"))}return}
 var d=S.data,locked=d.locked;
 var chip=el("span","lock-state "+(locked?"on":""));chip.appendChild(img("assets/shop/shop-lock.svg",20));
 chip.appendChild(el("b","",locked?"Market locked":"Live market"));bar.appendChild(chip);
 var txt=el("span","note");
 txt.textContent=locked?"Saved "+new Date(d.locked_at).toLocaleString()+". Prices and offers stay exactly as they were, even after the global market rotates.":"Everyone sees this market until the next rotation. Locking it is free.";
 bar.appendChild(txt);
 var btn=el("button",locked?"ghost":"primary",locked?"Unlock market":"Lock this market");btn.type="button";btn.id="lockBtn";btn.insertBefore(img("assets/shop/shop-lock.svg",18),btn.firstChild);
 btn.onclick=locked?unlockMarket:lockMarket;bar.appendChild(btn);
 tickClock();
 d.market.offers.forEach(function(o){grid.appendChild(offerCard(o))});
}
function offerCard(o){
 var q0=S.qty.petal[o.slot]||1,col=C.colors[o.rarity]||"#999",p=byId()[o.petal_id];
 var d=el("article","offer"+(o.discount_pct>0?" disc":""));d.style.setProperty("--c",col);d.dataset.slot=o.slot;d.setAttribute("aria-label",o.name+", "+o.rarity+", "+fmt(o.final_price)+" Stars");
 var top=el("div","of-top"),art=el("div","of-art"),im=el("img");im.src="icons/"+o.petal_id+".png";im.alt="";im.width=52;im.height=52;im.loading="lazy";im.decoding="async";im.onerror=function(){im.style.visibility="hidden"};art.appendChild(im);top.appendChild(art);
 var nm=el("div","of-name");nm.appendChild(el("b","",o.name));nm.appendChild(el("span","pill",o.rarity));top.appendChild(nm);
 if(o.discount_pct>0){var bd=el("span","disc-badge");bd.appendChild(img("assets/shop/discount.svg",16));bd.appendChild(document.createTextNode("−"+o.discount_pct+"%"));bd.setAttribute("aria-label",o.discount_pct+" percent off");top.appendChild(bd)}
 d.appendChild(top);
 var pr=el("div","price");if(o.discount_pct>0)pr.innerHTML='<s class="was">'+fmt(o.base_price)+'</s>';pr.innerHTML+=STAR+'<b>'+fmt(o.final_price)+'</b>';d.appendChild(pr);
 var buy=el("div","of-buy"),total=el("div","po-total"),msg=el("div","note po-msg"),go=el("button","primary","Buy");go.type="button";
 var st=stepper(function(){return S.qty.petal[o.slot]||1},function(v){S.qty.petal[o.slot]=v;upd()},1,function(){return E.market.maxQuantity},o.name);
 function upd(){var q=S.qty.petal[o.slot]||1,cost=o.final_price*q,short=Economy.shortfall(S.balance||0,cost);total.innerHTML="Total "+STAR+"<b>"+fmt(cost)+"</b>";st.sync();msg.className="note po-msg";
  if(S.balance===null){msg.textContent="";go.disabled=true}else if(short>0){msg.textContent="Need "+fmt(short)+" more ★";msg.classList.add("bad");go.disabled=true}else{msg.textContent="";go.disabled=false}}
 go.onclick=function(){buyPetal(o)};buy.appendChild(st);buy.appendChild(total);buy.appendChild(go);buy.appendChild(msg);d.appendChild(buy);upd();
 return d}
async function buyPetal(o){
 var qty=S.qty.petal[o.slot]||1,cost=o.final_price*qty,bal=S.balance,rot=S.data.market.rotation_id;if(bal===null)return;
 var short=Economy.shortfall(bal,cost),col=C.colors[o.rarity]||"#999";
 var head=el("div","confirm-head");head.style.setProperty("--c",col);var im=el("img");im.src="icons/"+o.petal_id+".png";im.alt="";im.width=56;im.height=56;head.appendChild(im);
 var t=el("div");t.appendChild(el("b","",o.name));t.appendChild(el("span","pill",o.rarity));head.appendChild(t);
 var disc=o.discount_pct>0?"−"+o.discount_pct+"% (was "+fmt(o.base_price)+" ★)":"No discount";
 var ok=await confirmDialog({title:"Confirm petal purchase",confirmLabel:"Buy ×"+fmt(qty),blocked:short>0?"You need "+fmt(short)+" more ★ for this purchase.":null,head:head,
  rows:[["Petal",o.name],["Rarity",o.rarity],["Quantity","×"+fmt(qty)],["Discount",disc,o.discount_pct>0?"good":""],["Unit price",STAR+" "+fmt(o.final_price)],["Total cost",STAR+" <b>"+fmt(cost)+"</b>"],["Current balance",STAR+" "+fmt(bal)],["Balance after",STAR+" "+fmt(Math.max(0,bal-cost)),short>0?"bad":"strong"]],
  run:async function(){var r=await Cloud.buyPetal(rot,o.slot,qty,o.final_price);afterPurchase(r);K.toast("Bought "+fmt(qty)+" × "+o.name+" ("+o.rarity+") for "+starsText(cost)+".","success");Sfx.play("done");UIKit.bgRefresh();load({quiet:true})}});
 if(ok)renderMarket();
}
// ---- free lock / unlock ----
async function lockMarket(){
 var b=$("lockBtn");if(b)b.disabled=true;
 try{var d=await Cloud.lockMarket(S.data.global.rotation_id);S.data=d;S.offset=Date.parse(d.server_time)-Date.now();K.toast("Market locked. It will stay exactly like this until you unlock it.","success")}
 catch(e){errToast(e);if(e&&e.code==="OFFER_CHANGED")await load({quiet:true})}
 render()}
async function unlockMarket(){
 var ok=await K.confirm("Unlocking permanently discards your saved market. You will see today's live market instead and cannot get this one back. You can lock the new market afterwards.",{title:"Unlock market?",confirmLabel:"Unlock and discard",danger:true});
 if(!ok)return;
 var b=$("lockBtn");if(b)b.disabled=true;
 try{var d=await Cloud.unlockMarket();S.data=d;S.offset=Date.parse(d.server_time)-Date.now();K.toast("Saved market discarded. Showing the live market.","info")}catch(e){errToast(e)}
 render()}
function tickClock(){
 var c=$("marketClock");if(!c||!S.data)return;var ms=Date.parse(S.data.global.next_rotation_at)-nowMs();
 c.innerHTML="";c.appendChild(document.createTextNode("Rotates in "));c.appendChild(el("b","",Economy.clock(ms)));
 if(ms<=0&&S.rotationReloadFor!==S.data.global.next_rotation_at){S.rotationReloadFor=S.data.global.next_rotation_at;setTimeout(function(){load({quiet:true})},1200)}}

// ---------------- transaction history ----------------
function txDetail(t){
 var r=t.reference||{},b=UIKit.byId;
 if(t.type==="card_sale"){var items=r.items||[];if(!items.length)return plural(r.count||0,"card");var first=items[0],nm=(b[first.petal_id]&&b[first.petal_id].name)||first.petal_id;
  return items.length===1?first.qty+" × "+nm+" ("+first.rarity+(first.finish!=="Normal"?", "+first.finish:"")+")":plural(r.count,"card")+" sold ("+plural(items.length,"kind")+")"}
 if(t.type==="pack_purchase")return(r.quantity||1)+" × "+(r.pack_name||r.pack_type);
 if(t.type==="petal_purchase")return(r.quantity||1)+" × "+(r.name||r.petal_id)+" ("+r.rarity+")"+(r.discount_pct>0?" · −"+r.discount_pct+"%":"");
 return""}
function renderTx(box){
 if(!box)return;box.innerHTML="";
 if(!S.data){box.appendChild(skeletons(3,"tx-skel"));return}
 var list=S.data.transactions||[];
 if(!list.length){box.appendChild(K.empty("history","No transactions yet","Sell a card or buy a pack and it will show up here."));return}
 list.forEach(function(t){
  var inn=t.amount>0,row=el("div","tx "+(inn?"in":"out"));
  var ic=el("span","tx-dir",inn?"▲":"▼");ic.setAttribute("aria-label",inn?"Stars received":"Stars spent");row.appendChild(ic);
  var mid=el("div","tx-mid");mid.appendChild(el("b","",t.label));mid.appendChild(el("span","note",txDetail(t)));row.appendChild(mid);
  var amt=el("div","tx-amt");amt.innerHTML='<b>'+(inn?"+":"−")+fmt(Math.abs(t.amount))+' ★</b><span class="note">Balance '+fmt(t.balance_after)+' ★</span>';row.appendChild(amt);
  row.appendChild(el("time","note tx-when",new Date(t.created_at).toLocaleString()));
  box.appendChild(row)})}


function showHistory(){
 if(!S.data){K.toast("Transaction history is still loading.","info");load({quiet:true}).then(function(){if(S.data)showHistory()});return}
 var content=el("div","history-modal-content"),note=el("p","note","Your latest 15 transactions. Incoming Stars are shown in green; spending is shown in red.");
 var list=el("div","tx-list");content.appendChild(note);content.appendChild(list);renderTx(list);
 K.modal({title:"Transaction History",cls:"modal-history",content:content});
}

// ---------------- card selling (opened from the Collection's sell mode) ----------------
function sellIds(entry){
 var st=UIKit.getState(),isRes=(window.TradeUI&&TradeUI.isReserved)?TradeUI.isReserved:function(){return false};
 return(st.cards||[]).filter(function(c){return c.petalId===entry.petalId&&c.rarity===entry.rarity&&c.finish===entry.finish&&!isRes(c.id)}).map(function(c){return c.id})}
async function sell(entry){
 if(!UIKit.isSigned())return;
 var unit=Economy.sellValue(entry.rarity,entry.finish);if(unit===null){K.toast("Unique cards cannot be sold.","info");return}
 var ids=sellIds(entry),owned=entry.qty,p=byId()[entry.petalId];
 if(!ids.length){K.toast("These cards are part of an active trade offer. Cancel the trade first.","error");return}
 if(S.balance===null)await load({quiet:true});
 var max=Math.min(ids.length,E.maxSellPerRequest),qty=1,col=C.colors[entry.rarity]||"#999";
 var body=el("div","confirm-box"),head=el("div","confirm-head");head.style.setProperty("--c",col);
 var im=el("img");im.src="icons/"+entry.petalId+".png";im.alt="";im.width=56;im.height=56;head.appendChild(im);
 var t=el("div");t.appendChild(el("b","",p?p.name:entry.petalId));var pills=el("div","row");pills.appendChild(el("span","pill",entry.rarity));if(entry.finish!=="Normal")pills.appendChild(el("span","pill "+(entry.finish==="Golden"?"gold":"holo"),entry.finish));t.appendChild(pills);head.appendChild(t);body.appendChild(head);
 var qrow=el("div","qty-row");qrow.appendChild(el("span","note","Quantity (you own "+fmt(owned)+(ids.length<owned?", "+fmt(ids.length)+" sellable":"")+")"));
 var st=stepper(function(){return qty},function(v){qty=v;upd()},1,function(){return max},"sell");qrow.appendChild(st);
 var all=el("button","ghost small","Max");all.type="button";all.onclick=function(){qty=max;upd()};qrow.appendChild(all);body.appendChild(qrow);
 var kv=el("dl","kv"),cells={};[["Value each","unit"],["Total value","total"],["Current balance","bal"],["Balance after","after"]].forEach(function(r){kv.appendChild(el("dt","",r[0]));var dd=el("dd","");cells[r[1]]=dd;kv.appendChild(dd)});body.appendChild(kv);
 var warn=el("p","note confirm-warn");warn.setAttribute("role","alert");body.appendChild(warn);
 var ok=el("button","primary","Sell"),no=el("button","ghost","Cancel");ok.type=no.type="button";ok.id="kitConfirmOk";no.id="kitConfirmCancel";
 var working=false,done=false,m;
 function upd(){var total=unit*qty;st.sync();cells.unit.innerHTML=STAR+" "+fmt(unit);cells.total.innerHTML=STAR+" <b>"+fmt(total)+"</b>";cells.bal.innerHTML=S.balance===null?"–":STAR+" "+fmt(S.balance);cells.after.innerHTML=S.balance===null?"–":STAR+" "+fmt(S.balance+total);cells.after.className="strong";ok.textContent="Sell "+fmt(qty)+" for "+fmt(total)+" ★"}
 upd();
 m=K.modal({title:"Sell cards",cls:"modal-sm purchase",content:body,actions:[no,ok],focus:"#kitConfirmOk",onClose:function(){done=true}});
 no.onclick=function(){if(!working)m.close(false)};
 ok.onclick=async function(){
  if(working)return;working=true;ok.disabled=no.disabled=true;ok.textContent="Working…";warn.textContent="";warn.classList.remove("bad");
  var pick=ids.slice(0,qty);
  try{var r=await Cloud.sellCards(pick);setBalance(r.balance);UIKit.removeCards(r.card_ids||pick);S.dirty=true;Sfx.play("done");K.toast("Sold "+plural(r.count||pick.length,"card")+" for "+starsText(r.total)+".","success");done=true;m.close(true);UIKit.bgRefresh();if(UIKit.current()==="shop")load({quiet:true})}
  catch(e){working=false;ok.disabled=no.disabled=false;warn.textContent=(e&&e.message)||"The sale failed. Nothing was changed.";warn.classList.add("bad");upd();if(e&&(e.code==="CARD_UNAVAILABLE"||e.code==="CARD_LOCKED"))UIKit.bgRefresh()}
 };
}

// ---------------- page lifecycle ----------------
function startTick(){stopTick();tickTimer=setInterval(function(){if(!document.hidden&&UIKit.current()==="shop"){tickClock();renderCap()}},1000)}
function stopTick(){if(tickTimer){clearInterval(tickTimer);tickTimer=null}}
function onShow(){render();if(!UIKit.isSigned()){stopTick();return}startTick();if(!S.data||S.dirty||S.error)load({quiet:!!S.data});else load({quiet:true})}
function onState(){load({quiet:true})}
function onSignOut(){S.data=null;S.error=null;S.balance=null;shown=null;S.qty={pack:{},petal:{}};stopTick();var chip=$("hdrStars");if(chip)chip.hidden=true;var c=$("hdrStarCount");if(c)c.textContent="0";render()}
document.addEventListener("click",function(e){
 var h=e.target.closest&&e.target.closest("[data-shop-history]");if(h){showHistory();return}
 var j=e.target.closest&&e.target.closest("[data-jump]");if(j){var t=$(j.dataset.jump);if(t)t.scrollIntoView({behavior:reduced()?"auto":"smooth",block:"start"})}
 if(e.target.closest&&e.target.closest("#shopSellGo")){UIKit.show("inventory");UIKit.setSellMode(true)}});
document.addEventListener("visibilitychange",function(){if(!document.hidden&&UIKit.isSigned()&&S.data&&UIKit.current()==="shop")load({quiet:true})});
// ui.js may finish its first cloud refresh before this script loads: load the balance now if the player is already signed in.
if(window.UIKit&&UIKit.isSigned())onState();
window.ShopUI={onShow:onShow,onState:onState,onSignOut:onSignOut,sell:sell,setBalance:setBalance,reload:load,getState:function(){return S.data}};
})();
