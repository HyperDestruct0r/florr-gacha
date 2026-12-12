// Craft page (Pass 2.3). Presentation + early validation ONLY: the server decides every outcome, which cards are used,
// every roll, what is destroyed and what survives. The queue below only reserves inventory LOGICALLY in this browser;
// the server re-validates ownership and availability for every operation.
(function(){
var DB=PETAL_DB,C=CONFIG,X=CraftLogic,$=function(i){return document.getElementById(i)};
var sel=null,queue=[],busy=false,dirty=false,grid=null,cellMap={},uniquesOwned=[],ctl=null,lastPointer="mouse",last={t:0,kind:""},forgeAttempt=null,shown=0,SHOWN_STEP=100,pendingChecked=false;
var PENDING_KEY="florr.craftPending.v1",CONFIRM_KEY="florr.craftConfirm.v1",OWNED_KEY="florr.craftOwnedOnly.v1";
function K(){return window.UIKit}
function name(id){var p=K().byId[id];return p?p.name:id}
function cards(){return K().getState().cards||[]}
function signedIn(){return K().getState().packs!==undefined}
function status(m,bad){var s=$("craftStatus");s.textContent=m||"";s.className="note"+(bad?" bad":"")}
function uuid(){if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();var b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=b[6]&15|64;b[8]=b[8]&63|128;var h=Array.prototype.map.call(b,function(x){return("0"+x.toString(16)).slice(-2)}).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20)}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function pct(bp){return Crafting.pct(bp)}
function fmt(n){return Number(n).toLocaleString("en-US")}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
function lsGet(k,d){try{var v=localStorage.getItem(k);return v===null?d:v}catch(_){return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(_){}}
function isReserved(id){return!!(window.TradeUI&&TradeUI.isReserved&&TradeUI.isReserved(id))}

// ---------------- grid model (built from the petal catalog + the authoritative inventory; nothing hardcoded) ----------------
function reservedIds(){var out=[];cards().forEach(function(c){if(isReserved(c.id))out.push(c.id)});return out}
function model(){grid=X.buildGrid(C,DB,cards(),reservedIds());cellMap={};grid.rows.forEach(function(r){r.cells.forEach(function(c){cellMap[c.petalId+"|"+c.rarity]=c})})}
function cell(p,r){return cellMap[p+"|"+r]||null}
function avail(p,r){var c=cell(p,r);return c?c.available:0}
function queued(p,r){return X.queueReserved(queue,p,r)}

function renderHead(){
 var h=$("cgHead");if(h.childNodes.length)return;
 h.appendChild(el("div","cg-hn","Petal"));
 X.gridRarities(C).forEach(function(r){var c=el("div","cg-hr");c.style.setProperty("--c",C.colors[r]||"#999");c.title=r;c.appendChild(el("span","cg-full",r));c.appendChild(el("span","cg-short",r.slice(0,3)));h.appendChild(c)})}
function cellButton(c){
 var none=c.state==="none",b=el(none?"div":"button","cg-cell cg-"+c.state);if(!none)b.type="button";
 b.style.setProperty("--c",C.colors[c.rarity]||"#999");b.setAttribute("data-p",c.petalId);b.setAttribute("data-r",c.rarity);
 if(none){b.setAttribute("aria-hidden","true");return b}
 var img=document.createElement("img");img.src="icons/"+c.petalId+".png";img.alt="";img.width=32;img.height=32;img.loading="lazy";img.decoding="async";b.appendChild(img);
 b.appendChild(el("span","cg-q",String(c.total)));
 var q=queued(c.petalId,c.rarity);if(q){b.classList.add("queued");b.appendChild(el("span","cg-qd","Q"+q))}
 if(sel&&sel.petalId===c.petalId&&sel.rarity===c.rarity)b.classList.add("sel");
 var why=c.state==="ready"?"Click: queue 5 · Ctrl+Click: craft 5 now":c.state==="low"?"Need 5 to craft ("+c.available+" available)":c.state==="max"?"Cannot be crafted further":"None owned";
 b.setAttribute("aria-label",name(c.petalId)+", "+c.rarity+", "+c.total+" owned"+(c.reserved?" ("+c.reserved+" held by trades)":"")+(q?", "+q+" queued":"")+". "+why);
 b.title=name(c.petalId)+" · "+c.rarity+" ×"+c.total+" — "+why;
 return b}
function renderGrid(){
 var body=$("cgBody");body.innerHTML="";renderHead();
 if(!signedIn()){body.appendChild(Kit.empty("cards","Sign in to craft","Open the Profile page to sign in."));return}
 var only=$("cgOwned").checked,q=$("cgSearch").value.trim().toLowerCase(),n=0,frag=document.createDocumentFragment();
 grid.rows.forEach(function(r){
  if(only&&!r.owned)return;if(q&&r.name.toLowerCase().indexOf(q)<0)return;
  var row=el("div","cg-row");row.setAttribute("data-p",r.petalId);
  var nm=el("div","cg-name"),im=document.createElement("img");im.src="icons/"+r.petalId+".png";im.alt="";im.width=22;im.height=22;im.loading="lazy";nm.appendChild(im);nm.appendChild(el("span","",r.name));row.appendChild(nm);
  r.cells.forEach(function(c){row.appendChild(cellButton(c))});frag.appendChild(row);n++});
 if(!n)body.appendChild(Kit.empty("cards","No petals match","Turn off “Only petals I own” or clear the search."));else body.appendChild(frag);
 body.classList.toggle("busy",busy)}

// ---------------- selection panel ----------------
function selCell(){return sel?cell(sel.petalId,sel.rarity):null}
function renderSel(){
 var box=$("cgSel");box.innerHTML="";var c=selCell();
 if(!c){box.appendChild(el("p","note","Select a petal cell to see its crafting options. On touch screens, tap a cell, then use the buttons that appear here."));return}
 var nm=name(c.petalId),q=queued(c.petalId,c.rarity),free=Math.max(0,c.available-q);
 var head=el("div","cg-sel-head"),im=document.createElement("img");im.src="icons/"+c.petalId+".png";im.alt="";im.width=40;im.height=40;head.appendChild(im);
 var t=el("div");t.appendChild(el("b","",nm+" · "+c.rarity));t.appendChild(el("div","note",c.craftable?c.rarity+" → "+c.toRarity+" · success "+pct(C.crafting.transitions[c.rarity].chanceBp):"Cannot be crafted further"));head.appendChild(t);box.appendChild(head);
 var st=el("div","cg-sel-stats");[["Owned",c.total],["Available",c.available],["Queued",q],["Unreserved",free]].forEach(function(p){var d=el("div");d.appendChild(el("span","note",p[0]));d.appendChild(el("b","",fmt(p[1])));st.appendChild(d)});box.appendChild(st);
 if(c.reserved)box.appendChild(el("p","note",c.reserved+" cop"+(c.reserved===1?"y is":"ies are")+" held by an active trade and cannot be crafted."));
 if(!c.craftable){box.appendChild(el("p","note",c.rarity==="Eternal"?"Eternal is the highest craftable rarity.":"This petal has no higher rarity."));return}
 if(c.available<5)box.appendChild(el("p","note","You need at least 5 available petals to craft."));
 var inp=el("div","cg-qty"),lab=el("label","","Quantity (5–"+fmt(c.available)+")");lab.setAttribute("for","cgQty");
 var i=document.createElement("input");i.id="cgQty";i.type="text";i.inputMode="numeric";i.autocomplete="off";i.setAttribute("pattern","[0-9]*");i.placeholder="e.g. 23";i.value=sel.qty||"";
 var msg=el("div","note cg-qmsg");msg.id="cgQtyMsg";msg.setAttribute("aria-live","polite");
 i.oninput=function(){sel.qty=i.value;qtyMsg()};
 inp.appendChild(lab);inp.appendChild(i);inp.appendChild(msg);box.appendChild(inp);
 var bar=el("div","cg-btns");
 function btn(label,cls,id,fn,dis){var b=el("button",cls||"",label);b.type="button";b.id=id;b.disabled=!!dis||busy;b.onclick=fn;bar.appendChild(b);return b}
 var can=c.available>=5;
 btn("Queue 5",null,"cgQ5",function(){doQueue(c.petalId,c.rarity,5)},!can);
 btn("Queue all ("+fmt(free)+")",null,"cgQAll",function(){doQueue(c.petalId,c.rarity,free)},free<5);
 btn("Craft 5 now","primary","cgC5",function(){doCraftNow(c.petalId,c.rarity,5)},!can);
 btn("Craft all now ("+fmt(c.available)+")","primary","cgCAll",function(){doCraftNow(c.petalId,c.rarity,c.available)},!can);
 btn("Queue quantity",null,"cgQQty",function(){var v=X.validateQuantity(i.value,free);if(!v.ok){qtyMsg(true);return}doQueue(c.petalId,c.rarity,v.value)},!can);
 btn("Craft quantity","primary","cgCQty",function(){var v=X.validateQuantity(i.value,c.available);if(!v.ok){qtyMsg(true);return}doCraftNow(c.petalId,c.rarity,v.value,true)},!can);
 box.appendChild(bar);
 function qtyMsg(force){
  var raw=i.value;if(!raw&&!force){msg.textContent="";return}
  var v=X.validateQuantity(raw,c.available);msg.className="note cg-qmsg"+(v.ok?" ok":" bad");
  msg.textContent=v.ok?"Exactly "+fmt(v.value)+" petals will be submitted. Nothing is rounded; unused petals stay in your inventory.":v.error}
 qtyMsg();
 if(c.rarity===C.crafting.unique.from){var f=el("button","ghost","Forge Unique… (5 Super cards)");f.type="button";f.id="cgForge";f.disabled=busy;f.onclick=function(){forgeUnique(c.petalId)};box.appendChild(f)}}

// ---------------- queue ----------------
function renderQueue(){
 var box=$("cgQueue");box.innerHTML="";
 var tot=X.queueTotal(queue),all=0;if(grid)grid.rows.forEach(function(r){r.cells.forEach(function(c){if(c.craftable)all+=c.available})});
 $("cgQCount").textContent=queue.length;
 if(!queue.length)box.appendChild(el("p","note","The queue is empty. Click a cell to queue 5 petals, or Shift+Click to queue everything available."));
 queue.forEach(function(e){
  var row=el("div","cg-qrow"),im=document.createElement("img");im.src="icons/"+e.petalId+".png";im.alt="";im.width=28;im.height=28;row.appendChild(im);
  var t=el("div","cg-qtxt");t.appendChild(el("b","",name(e.petalId)+" · "+e.rarity+" ×"+fmt(e.qty)));t.appendChild(el("span","note",e.rarity+" → "+(C.crafting.transitions[e.rarity]||{}).to));row.appendChild(t);
  var rm=el("button","ghost","−5");rm.type="button";rm.title="Remove one attempt (5 petals)";rm.setAttribute("aria-label","Remove one attempt of "+name(e.petalId)+" "+e.rarity);rm.disabled=busy;rm.onclick=function(){queue=X.queueRemoveOne(queue,e.petalId,e.rarity);renderAll()};
  var x=el("button","ghost","✕");x.type="button";x.title="Remove from queue";x.setAttribute("aria-label","Remove "+name(e.petalId)+" "+e.rarity+" from the queue");x.disabled=busy;x.onclick=function(){queue=X.queueRemoveEntry(queue,e.petalId,e.rarity);renderAll()};
  row.appendChild(rm);row.appendChild(x);box.appendChild(row)});
 var s=el("div","cg-qtot");s.innerHTML="Reserved: <b>"+fmt(tot)+"</b> petals · Unreserved craftable inventory: <b>"+fmt(Math.max(0,all-tot))+"</b>";box.appendChild(s);
 $("cgRunQ").disabled=busy||!queue.length;$("cgClearQ").disabled=busy||!queue.length}
function doQueue(p,r,qty){
 if(busy){status("A craft is in progress. Wait for it to finish.");return}
 var res=X.queueAdd(queue,p,r,qty,avail);if(res.error){status(res.error,true);return}
 queue=res.queue;status("Queued "+fmt(res.added)+" "+r+" "+name(p)+" (reserved in this browser; the server re-checks everything when you craft).");renderAll()}
// Called whenever the authoritative inventory changed: clamp each entry to what is still available (never switched to another petal/rarity).
function reconcile(announce){
 var res=X.queueReconcile(queue,avail);queue=res.queue;
 if(announce&&res.notes.length){status("Queue updated after your inventory changed — "+res.notes.map(function(n){return name(n.petalId)+" "+n.rarity+": "+(n.to?"reduced "+n.from+" → "+n.to:"removed ("+n.from+" no longer available)")}).join("; "))}}

// ---------------- operations ----------------
async function errorMessage(e){var msg=e&&e.message||"Crafting failed.",definitive=false;
 try{if(e&&e.context&&typeof e.context.json==="function"){var b=await e.context.json();definitive=true;if(b&&b.error)msg=b.error}}catch(_){}
 return{msg:String(msg).replace(/^FunctionsHttpError: /,""),definitive:definitive}}
function savePending(op){lsSet(PENDING_KEY,JSON.stringify(op))}
function clearPending(){try{localStorage.removeItem(PENDING_KEY)}catch(_){}}
function loadPending(){try{var v=JSON.parse(lsGet(PENDING_KEY,"null"));return v&&v.operationId&&v.petalId&&v.rarity&&v.quantity?v:null}catch(_){return null}}
async function userId(){try{var s=await Cloud.getSession();return s&&s.user&&s.user.id||null}catch(_){return null}}
// Submit with safe retry: the SAME operation id is reused every time, so a lost response can never craft twice.
async function submit(op){
 var tries=0;
 for(;;){
  try{return await Cloud.craftBulk(op.operationId,op.petalId,op.rarity,op.quantity)}
  catch(e){
   var m=await errorMessage(e);if(m.definitive){var err=new Error(m.msg);err.definitive=true;throw err}
   tries++;status("Connection problem — checking whether your craft already completed ("+tries+"/4)…");
   try{var row=await Cloud.getCraftOperation(op.operationId);if(row&&row.result)return Object.assign({},row.result,{replayed:true})}catch(_){}
   if(tries>=4){var e2=new Error("We could not confirm the result yet. Your craft may have completed; it cannot be applied twice. Press “Check again” or reopen this page.");e2.indefinite=true;throw e2}
   await sleep(1200*tries)}}}
function needConfirm(qty,forced){return forced||(qty>5&&lsGet(CONFIRM_KEY,"1")==="1")}
async function doCraftNow(p,r,qty,forceConfirm){
 if(busy){status("A craft is in progress. Wait for it to finish.");return}
 if(!window.Cloud||!Cloud.isConfigured()||!signedIn()){status("Sign in to craft.",true);return}
 var c=cell(p,r);if(!c||!c.craftable){status("That petal cannot be crafted.",true);return}
 var v=X.validateQuantity(qty,c.available);if(!v.ok){status(v.error,true);return}
 if(needConfirm(v.value,forceConfirm)){
  var msg="Craft exactly "+fmt(v.value)+" "+r+" "+name(p)+" petals into "+c.toRarity+"?\n\nSuccess chance per attempt: "+pct(C.crafting.transitions[r].chanceBp)+". Each failed attempt permanently destroys 1 to 4 of its 5 petals; survivors are reused in later attempts. Petals left over (fewer than 5 usable) stay in your inventory.";
  if(!await Kit.confirm(msg,{title:"Confirm craft",confirmLabel:"Craft "+fmt(v.value),danger:true}))return}
 await runOperation({operationId:uuid(),petalId:p,rarity:r,quantity:v.value})}
async function runQueue(){
 if(busy||!queue.length)return;
 var tot=X.queueTotal(queue),lines=queue.map(function(e){return"• "+fmt(e.qty)+" × "+e.rarity+" "+name(e.petalId)}).join("\n");
 if(lsGet(CONFIRM_KEY,"1")==="1"&&!await Kit.confirm("Craft the whole queue ("+fmt(tot)+" petals)?\n\n"+lines+"\n\nEach entry is crafted as its own operation, one after another.",{title:"Craft queue",confirmLabel:"Craft queue",danger:true}))return;
 var work=queue.slice(),done=0;
 for(var i=0;i<work.length;i++){
  var e=work[i],c=cell(e.petalId,e.rarity),q=Math.min(e.qty,c?c.available:0);
  queue=X.queueRemoveEntry(queue,e.petalId,e.rarity);
  if(q<5){status(name(e.petalId)+" "+e.rarity+" was skipped: not enough petals are available any more.",true);continue}
  var ok=await runOperation({operationId:uuid(),petalId:e.petalId,rarity:e.rarity,quantity:q});
  if(!ok){ // stop here; the rest stays queued (never moved to another petal or rarity)
   for(var j=i+1;j<work.length;j++){queue=X.queueAdd(queue,work[j].petalId,work[j].rarity,work[j].qty,avail).queue}
   renderAll();return}
  done++;if(i<work.length-1)await sleep(500)}
 if(work.length>1)Kit.toast("Queue finished: "+done+" operation(s) completed.","success")}
// Returns true when the operation completed and its result was presented.
async function runOperation(op){
 busy=true;dirty=false;renderAll();status("Crafting… the server is deciding every attempt.");
 var res=null;
 try{
  op.userId=await userId();savePending(op);
  res=await submit(op);
  var bad=X.checkResult(res);if(bad)throw Object.assign(new Error(bad+" Your inventory was refreshed from the server."),{definitive:true})
 }catch(e){
  if(e.definitive){clearPending();status(e.message,true);if(window.Sfx)Sfx.play("error")}
  else{status(e.message||"Connection problem.",true);showRecover(op)}
  try{await K().refreshCloud()}catch(_){}
  busy=false;reconcile(false);renderAll();return false}
 clearPending();status("");
 try{await K().refreshCloud()}catch(_){}   // authoritative inventory BEFORE the animation, so a skipped/closed animation loses nothing
 reconcile(true);
 await present(res);
 busy=false;renderAll();loadHistory();return true}

// ---------------- recovery ----------------
function showRecover(op){
 var box=$("craftRecover");box.hidden=false;box.innerHTML="";
 box.appendChild(el("p","","A craft of "+fmt(op.quantity)+" "+op.rarity+" "+name(op.petalId)+" petals was started, but its result has not been confirmed yet. It cannot be applied twice."));
 var bar=el("div","cg-btns");
 function b(label,cls,fn){var x=el("button",cls||"",label);x.type="button";x.onclick=fn;bar.appendChild(x)}
 b("Check again",null,function(){checkPending(true)});
 b("Retry same request","primary",async function(){if(busy)return;box.hidden=true;await runOperation(Object.assign({},op))});
 b("Dismiss","ghost",function(){clearPending();box.hidden=true;status("");K().refreshCloud().catch(function(){})});
 box.appendChild(bar)}
async function checkPending(manual){
 var op=loadPending();if(!op||busy||!window.Cloud||!Cloud.isConfigured()||!signedIn())return;
 var uid=await userId();if(op.userId&&uid&&op.userId!==uid){clearPending();return}
 try{
  var row=await Cloud.getCraftOperation(op.operationId);
  if(row&&row.result){clearPending();$("craftRecover").hidden=true;
   busy=true;renderAll();try{await K().refreshCloud()}catch(_){}
   status("Your last craft had already completed — here is the saved result. Nothing was crafted again.");
   await present(Object.assign({},row.result,{replayed:true}));busy=false;renderAll();loadHistory();return}
  showRecover(op);if(manual)status("No saved result yet. It may still be processing, or it never reached the server. “Retry same request” is safe; so is Dismiss.")
 }catch(e){showRecover(op);status(e.message,true)}}

// ---------------- presentation: animation, then summary ----------------
async function present(res){
 // Presentation can never leave the page locked: whatever happens here, the craft itself is already committed and the inventory refreshed.
 try{
  $("craftResult").hidden=true;
  var mode=CraftAnim.getMode(),panel=$("craftStage");
  if(mode==="instant"||!res.attempts.length){panel.hidden=true;renderSummary(res);return}
  panel.hidden=false;if(ctl)ctl.destroy();ctl=CraftAnim.create($("craftStageHost"),{mode:mode});$("craftSkip").disabled=false;
  panel.scrollIntoView({behavior:Settings.reduced()?"auto":"smooth",block:"nearest"});
  await ctl.play(res);$("craftSkip").disabled=true;
  renderSummary(res)
 }catch(e){
  if(window.console)console.error("craft presentation failed",e);
  $("craftSkip").disabled=true;$("craftStage").hidden=true;
  try{renderSummary(res)}catch(e2){status("Crafting finished. Your inventory is up to date, but the summary could not be displayed.",true)}}}
function tinyCard(f,cls){var s=el("span","cg-mini"+(cls?" "+cls:""));s.style.setProperty("--c",C.colors[f.rarity]||"#999");var i=document.createElement("img");i.src="icons/"+f.petalId+".png";i.alt="";i.width=22;i.height=22;i.loading="lazy";s.appendChild(i);if(f.finish&&f.finish!=="Normal")s.setAttribute("data-finish",f.finish);s.title=name(f.petalId)+" "+f.rarity+(f.finish!=="Normal"?" ("+f.finish+")":"");return s}
function ownedNow(p,r){var n=0;cards().forEach(function(c){if(c.petalId===p&&c.rarity===r)n++});return n}
function renderSummary(res){
 var p=$("craftResult"),s=res.summary,ok=s.successes>0;p.hidden=false;p.innerHTML="";
 p.className="panel result-panel "+(ok?"win":"lose");
 p.appendChild(el("h3","result-head "+(ok?"ok":"bad"),ok?"Crafting complete":"No successful crafts"));
 p.appendChild(el("p","note",name(res.petalId)+": "+res.inputRarity+" → "+res.targetRarity+" ("+pct(res.chanceBp)+" per attempt)"+(res.replayed?" · Saved result — nothing was crafted again.":"")));
 var g=el("div","cg-sum");
 [["Submitted",s.requested],["Attempts",s.attempts],["Successful",s.successes],["Failed",s.failures],["Destroyed",s.destroyed],["Left over",s.leftovers],["New "+res.targetRarity+" created",s.created],["You now own ("+res.targetRarity+")",ownedNow(res.petalId,res.targetRarity)],["You now own ("+res.inputRarity+")",ownedNow(res.petalId,res.inputRarity)]].forEach(function(r){var d=el("div","cg-stat");d.appendChild(el("span","note",r[0]));d.appendChild(el("b","",fmt(r[1])));g.appendChild(d)});
 p.appendChild(g);
 p.appendChild(el("p","note","Check: "+fmt(s.requested)+" submitted = "+fmt(s.destroyed)+" destroyed + "+fmt(s.consumedBySuccess)+" used by successes (5 × "+s.successes+") + "+fmt(s.leftovers)+" left over."));
 if(res.createdCards.length){var w=el("div","res-sec");w.appendChild(el("h4","","New petals"));var by={};res.createdCards.forEach(function(f){by[f.finish]=by[f.finish]||{f:f,n:0};by[f.finish].n++});
  var gr=el("div","grid5");Object.keys(by).forEach(function(k){var d=K().card(by[k].f,false,by[k].n);d.classList.add("glow");gr.appendChild(d)});w.appendChild(gr);p.appendChild(w)}
 if(res.leftovers.length){var w2=el("div","res-sec");w2.appendChild(el("h4","","Left over ("+res.leftovers.length+") — still in your inventory"));var l=el("div","cg-minis");res.leftovers.slice(0,40).forEach(function(f){l.appendChild(tinyCard(f))});if(res.leftovers.length>40)l.appendChild(el("span","note","+"+(res.leftovers.length-40)+" more"));w2.appendChild(l);p.appendChild(w2)}
 var det=document.createElement("details");det.className="cg-details";det.appendChild(el("summary","","Attempt details ("+res.attempts.length+")"));var list=el("div","cg-attempts");det.appendChild(list);shown=0;
 var more=el("button","ghost","Show more");more.type="button";
 function chunk(){res.attempts.slice(shown,shown+SHOWN_STEP).forEach(function(a){
   var row=el("div","cg-att "+(a.success?"ok":"bad"));row.appendChild(el("span","cg-an","#"+a.n));var ins=el("span","cg-ins"),sv=a.survivorInputIds||[];a.inputs.forEach(function(f){ins.appendChild(tinyCard(f,sv.indexOf(f.cardId)>=0?"surv":""))});row.appendChild(ins);
   row.appendChild(el("span","cg-ar",(a.success?"✔ Success → "+(a.resultCard.finish!=="Normal"?a.resultCard.finish+" ":"")+a.resultCard.rarity:"✖ Failed — "+a.destroyed.length+" destroyed, "+a.returned.length+" survived")+(sv.length?" · "+sv.length+" reused survivor"+(sv.length>1?"s":""):"")));list.appendChild(row)});
  shown=Math.min(res.attempts.length,shown+SHOWN_STEP);more.hidden=shown>=res.attempts.length}
 more.onclick=chunk;chunk();det.appendChild(more);p.appendChild(det);
 var bar=el("div","cg-btns"),rp=el("button","","Replay animation");rp.type="button";rp.id="cgReplay";rp.onclick=async function(){if(busy)return;busy=true;renderAll();await present(res);busy=false;renderAll()};bar.appendChild(rp);p.appendChild(bar);
 Kit.toast(ok?"Crafted "+s.created+" new "+res.targetRarity+" petal"+(s.created===1?"":"s")+".":"Crafting finished — no successes this time.",ok?"success":"error");
 p.scrollIntoView({behavior:Settings.reduced()?"auto":"smooth",block:"nearest"})}

// ---------------- Unique forging (unchanged server path: the existing `craft` function) ----------------
async function forgeUnique(p){
 if(busy)return;if(!window.Cloud||!Cloud.isConfigured()||!signedIn()){status("Sign in to craft.",true);return}
 if(uniquesOwned.indexOf(p)>=0){status("You already own this Unique. It can only change hands when another player forges it.",true);return}
 var pool=cards().filter(function(c){return c.petalId===p&&c.rarity==="Super"&&!isReserved(c.id)});
 var normal=pool.filter(function(c){return c.finish==="Normal"}),holo=pool.filter(function(c){return c.finish==="Holographic"}),gold=pool.filter(function(c){return c.finish==="Golden"});
 var special=holo.length>=gold.length?holo:gold;
 if(normal.length+special.length<5){status("You need 5 available Super cards of this petal (Holographic and Golden cannot be mixed).",true);return}
 var pick=normal.concat(special).slice(0,5),nm=name(p);
 if(!await Kit.confirm("Forge the "+nm+" Unique?\n\nIf another player owns it, it will be transferred to you and they receive four of their original Super cards back (one is destroyed). Your five Super cards will be held to back the Unique. This always succeeds.",{title:"Forge Unique",confirmLabel:"Forge"}))return;
 var ids=pick.map(function(c){return c.id}),key=ids.slice().sort().join(",");if(!forgeAttempt||forgeAttempt.key!==key)forgeAttempt={key:key,id:uuid()};
 busy=true;status("Forging…");renderAll();
 try{var res=await Cloud.craft(forgeAttempt.id,ids,"Unique");forgeAttempt=null;status("");try{await K().refreshCloud()}catch(_){}
  Sfx.play("craftOk");Kit.toast(res.unique&&res.unique.transferred?"Unique taken from another player and forged!":"Unique forged!","success");loadHistory();loadUniques()}
 catch(e){var m=await errorMessage(e);if(m.definitive)forgeAttempt=null;status(m.definitive?m.msg:"Connection problem. The forge may or may not have completed; press Forge again to retry safely (duplicate protection is on).",true);try{await K().refreshCloud()}catch(_){}}
 finally{busy=false;renderAll()}}

// ---------------- history (recent operations; own rows only) ----------------
function histRow(r){
 var row=el("div","history-row cg-hrow"),t=el("div","cg-htxt");t.appendChild(el("b","",name(r.petal_id)+" · "+r.input_rarity+" → "+r.target_rarity));
 t.appendChild(el("div","note",new Date(r.created_at).toLocaleString()+" · submitted "+fmt(r.requested_quantity)+" · "+r.attempts+" attempt"+(r.attempts===1?"":"s")+" · ✔ "+r.successes+" · ✖ "+r.failures+" · destroyed "+r.destroyed+" · left over "+r.leftovers+" · created "+r.outputs_created));
 row.appendChild(t);var b=el("button","ghost","Replay");b.type="button";b.onclick=async function(){
  if(busy)return;try{var o=await Cloud.getCraftOperation(r.operation_id);if(!o||!o.result){status("That saved result could not be found.",true);return}busy=true;renderAll();await present(Object.assign({},o.result,{replayed:true}));busy=false;renderAll()}catch(e){busy=false;renderAll();status(e.message,true)}};
 row.appendChild(b);return row}
async function loadHistory(){
 var box=$("craftHistory");if(!window.Cloud||!Cloud.isConfigured()||!signedIn()){box.innerHTML='<p class="note">Sign in to see your crafting results.</p>';return}
 try{
  var ops=await Cloud.loadCraftOperations(10);box.innerHTML="";
  if(!ops.length)box.innerHTML='<p class="note">No bulk crafts yet.</p>';
  ops.forEach(function(r){if(K().byId[r.petal_id])box.appendChild(histRow(r))});
  try{var old=await Cloud.loadCraftingHistory();old.filter(function(r){return r.kind==="unique_claimed_by_other"||r.target_rarity==="Unique"}).slice(0,5).forEach(function(r){
   if(!K().byId[r.petal_id])return;var d=new Date(r.created_at).toLocaleString(),nm=name(r.petal_id);
   box.appendChild(el("div","history-row",r.kind==="unique_claimed_by_other"?d+" · Another player forged the "+nm+" Unique. You lost it and received "+((r.returned_card_ids||[]).length)+" of your original Super cards back; 1 was destroyed.":d+" · "+nm+" Unique forged ("+(r.unique_event&&r.unique_event.transferred?"taken from another player":"newly claimed")+")"))})}catch(_){}
 }catch(e){box.innerHTML="";box.appendChild(el("p","note",e.message))}}
async function loadUniques(){if(!window.Cloud||!Cloud.isConfigured()||!signedIn()){uniquesOwned=[];return}try{uniquesOwned=await Cloud.loadOwnedUniques()}catch(_){}renderSel()}

// ---------------- page wiring ----------------
function renderAll(){
 model();renderGrid();renderSel();renderQueue();
 $("cgCraftBusy").hidden=!busy;
 Array.prototype.forEach.call(document.querySelectorAll("#craft .cg-speed button"),function(b){var on=b.getAttribute("data-m")===CraftAnim.getMode();b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false")})}
function select(p,r){sel={petalId:p,rarity:r,qty:sel&&sel.petalId===p&&sel.rarity===r?sel.qty:""}}
function renderGridSel(){var b=$("cgBody");Array.prototype.forEach.call(b.querySelectorAll(".cg-cell.sel"),function(n){n.classList.remove("sel")});if(!sel)return;var n=b.querySelector('.cg-cell[data-p="'+sel.petalId+'"][data-r="'+sel.rarity+'"]');if(n)n.classList.add("sel")}
// One handler for BOTH `click` and `contextmenu`: on macOS, Ctrl+click arrives as a contextmenu event (no click), so it is handled there.
function onCellEvent(e,fromContext){
 var t=e.target.closest&&e.target.closest(".cg-cell");
 if(fromContext){e.preventDefault();if(!t||!(e.ctrlKey||e.metaKey))return}   // right-click: only suppress the browser menu
 if(!t||!t.getAttribute("data-p"))return;
 var kind=fromContext?"ctx":"click",now=Date.now();
 if(last.kind&&last.kind!==kind&&now-last.t<350)return;   // the same physical action fired both events: handle it once
 last={t:now,kind:kind};
 var p=t.getAttribute("data-p"),r=t.getAttribute("data-r"),c=cell(p,r);if(!c||c.state==="none")return;
 select(p,r);
 var touch=lastPointer==="touch"&&!e.ctrlKey&&!e.shiftKey&&!e.metaKey;
 if(touch||busy){renderSel();renderGridSel();if(touch)$("cgSel").scrollIntoView({behavior:"smooth",block:"nearest"});if(busy)status("A craft is in progress. Wait for it to finish.");return}
 var a=X.shortcut(e);
 if(c.state!=="ready"){renderSel();renderGridSel();status(c.state==="low"?"You need at least 5 available petals ("+c.available+" now).":c.state==="max"?"Eternal petals cannot be crafted further.":"You have none of these.",true);return}
 if(a.mode==="queue")doQueue(p,r,a.all?Math.max(0,c.available-queued(p,r)):5);
 else doCraftNow(p,r,a.all?c.available:5)}
function wire(){
 var body=$("cgBody");
 body.addEventListener("pointerdown",function(e){lastPointer=e.pointerType||"mouse"});
 body.addEventListener("mousedown",function(e){if(e.shiftKey||e.ctrlKey||e.metaKey||e.detail>1)e.preventDefault()});   // no text selection while using modifiers / double-clicking
 body.addEventListener("click",function(e){onCellEvent(e,false)});
 body.addEventListener("contextmenu",function(e){onCellEvent(e,true)});
 body.addEventListener("dragstart",function(e){e.preventDefault()});
 $("cgOwned").checked=lsGet(OWNED_KEY,"1")==="1";$("cgOwned").onchange=function(){lsSet(OWNED_KEY,this.checked?"1":"0");renderGrid()};
 $("cgSearch").oninput=function(){renderGrid()};
 $("cgConfirm").checked=lsGet(CONFIRM_KEY,"1")==="1";$("cgConfirm").onchange=function(){lsSet(CONFIRM_KEY,this.checked?"1":"0")};
 $("cgRunQ").onclick=runQueue;$("cgClearQ").onclick=function(){if(busy)return;queue=[];status("Queue cleared.");renderAll()};
 Array.prototype.forEach.call(document.querySelectorAll("#craft .cg-speed button"),function(b){b.onclick=function(){var m=b.getAttribute("data-m");CraftAnim.setMode(m);if(ctl)ctl.setMode(m);renderAll()}});
 $("craftSkip").onclick=function(){if(ctl)ctl.skip()};$("craftSkip").disabled=true}
// Called by ui.js after the cloud inventory loads / on sign-out.
function onState(){
 model();
 if(!signedIn())queue=[];else reconcile(!busy);
 if(busy){dirty=true;return}   // never redraw the grid under a running craft/animation; it is redrawn when the operation ends
 renderAll();checkPendingOnce()}
function checkPendingOnce(){if(pendingChecked||!signedIn())return;pendingChecked=true;checkPending(false)}
function ladder(){var box=$("craftOdds");if(!box||box.childNodes.length)return;var T=C.crafting.transitions;
 Object.keys(T).forEach(function(r){var row=el("div","step");row.style.setProperty("--c",C.colors[r]||"#999");row.appendChild(el("span","from",r));row.appendChild(el("span","arrow","→"));var to=el("span","to",T[r].to);to.style.setProperty("--c",C.colors[T[r].to]||"#999");row.appendChild(to);row.appendChild(el("b","",pct(T[r].chanceBp)));box.appendChild(row)});
 var u=el("div","step");u.appendChild(el("span","from","Super"));u.appendChild(el("span","arrow","→"));u.appendChild(el("span","to","Unique"));u.appendChild(el("b","",pct(C.crafting.unique.chanceBp)));box.appendChild(u)}
function onShow(){ladder();renderAll();loadHistory();loadUniques();checkPendingOnce()}
wire();
// The cloud inventory may already have loaded before this script ran (fast connections): pick it up now.
window.CraftUI={onState:onState,onShow:onShow,render:renderAll,_test:{queue:function(){return queue.slice()},busy:function(){return busy}}};
try{if(window.UIKit&&signedIn())onState()}catch(_){}

})();
