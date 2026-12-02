// Craft page. Presentation + early validation only: the server decides every outcome.
(function(){
var DB=PETAL_DB,C=CONFIG,X=Crafting,$=function(i){return document.getElementById(i)};
var sel=[],target=null,uniquesOwned=[],busy=false,attempt=null,lastResult=null;
var ri=function(r){return C.rarities.indexOf(r)};
function K(){return window.UIKit}
function name(id){var p=K().byId[id];return p?p.name:id}
function cards(){return K().getState().cards||[]}
function signedIn(){return K().getState().packs!==undefined}
function status(m){$("craftStatus").textContent=m||""}
function uuid(){if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();var b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=b[6]&15|64;b[8]=b[8]&63|128;var h=Array.prototype.map.call(b,function(x){return("0"+x.toString(16)).slice(-2)}).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20)}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function pct(bp){return X.pct(bp)}
function selIds(){var m={};sel.forEach(function(c){m[c.id]=1});return m}

function fillFilters(owned){
 var fp=$("cfP"),cur=fp.value,ids=Object.keys(owned).sort(function(a,b){return name(a).localeCompare(name(b))});
 fp.innerHTML='<option value="">All petals</option>'+ids.map(function(id){return'<option value="'+id+'">'+name(id)+'</option>'}).join("");fp.value=ids.indexOf(cur)>=0?cur:"";
 if(!$("cfR").options.length)$("cfR").innerHTML='<option value="">All rarities</option>'+X.craftableRarities(C).map(function(r){return"<option>"+r+"</option>"}).join("");
 if(!$("cfF").options.length)$("cfF").innerHTML='<option value="">All finishes</option>'+C.finishes.map(function(f){return"<option>"+f+"</option>"}).join("");
}
function renderGrid(){
 var chosen=selIds(),craftable=X.craftableRarities(C),owned={},groups={};
 cards().forEach(function(c){
  if(craftable.indexOf(c.rarity)<0||!K().byId[c.petalId]||(window.TradeUI&&TradeUI.isReserved(c.id)))return;owned[c.petalId]=1;
  if(chosen[c.id])return;
  var k=c.petalId+"|"+c.rarity+"|"+c.finish,g=groups[k];if(g)g.ids.push(c.id);else groups[k]={rep:c,ids:[c.id]};
 });
 fillFilters(owned);
 var fp=$("cfP").value,fr=$("cfR").value,ff=$("cfF").value;
 var list=Object.keys(groups).map(function(k){return groups[k]}).filter(function(g){return(!fp||g.rep.petalId===fp)&&(!fr||g.rep.rarity===fr)&&(!ff||g.rep.finish===ff)});
 list.sort(function(a,b){return ri(b.rep.rarity)-ri(a.rep.rarity)||name(a.rep.petalId).localeCompare(name(b.rep.petalId))||a.rep.finish.localeCompare(b.rep.finish)});
 var g=$("craftGrid");g.innerHTML="";
 if(!list.length){g.appendChild(Kit.empty("cards",signedIn()?"No craftable cards match":"Sign in to craft",signedIn()?"Change the filters, or open more packs.":"Open the Profile page to sign in."));return}
 list.forEach(function(grp){var d=K().card({petalId:grp.rep.petalId,rarity:grp.rep.rarity,finish:grp.rep.finish},false,grp.ids.length);d.classList.add("pick");d.onclick=function(){add(grp)};g.appendChild(d)});
}
function add(grp){
 if(busy)return;
 if(sel.length>=C.crafting.inputCount){status("You already selected five cards. Remove one to pick a different card.");return}
 var chosen=selIds(),id=grp.ids.filter(function(x){return!chosen[x]})[0];if(!id)return;
 var cand=sel.concat([{id:id,petalId:grp.rep.petalId,rarity:grp.rep.rarity,finish:grp.rep.finish}]);
 var ev=X.evaluate(C,DB,cand,target);
 if(!ev.valid){status(ev.problems[0]);return}
 sel=cand;status("");render();
}
function remove(i){if(busy)return;sel.splice(i,1);if(!sel.length||sel[0].rarity!==C.crafting.unique.from)target=null;status("");render()}
function renderSlots(){
 var s=$("craftSlots");s.innerHTML="";
 for(var i=0;i<C.crafting.inputCount;i++){
  var c=sel[i];
  if(c){var d=K().card({petalId:c.petalId,rarity:c.rarity,finish:c.finish},false);d.classList.add("pick");d.title="Click to remove";(function(ix){d.onclick=function(){remove(ix)}})(i);s.appendChild(d)}
  else s.appendChild(el("div","slot-empty",String(i+1)));
 }
 $("craftCount").textContent=sel.length;
}
function renderTarget(ev){
 var t=$("craftTarget");t.innerHTML="";
 if(!ev.needsTarget)return;
 var owns=ev.petalId&&uniquesOwned.indexOf(ev.petalId)>=0;
 t.appendChild(el("p","note","Five Super cards can be crafted two different ways. Choose one:"));
 [["Eternal","Craft Eternal — "+pct(C.crafting.transitions.Super.chanceBp)+" chance. Can fail."],["Unique","Forge Unique — "+pct(C.crafting.unique.chanceBp)+" chance. Always succeeds; ownership is global."]].forEach(function(o){
  var lab=el("label","radio"),inp=document.createElement("input");inp.type="radio";inp.name="craftTarget";inp.value=o[0];inp.checked=target===o[0];
  if(o[0]==="Unique"&&owns)inp.disabled=true;
  inp.onchange=function(){target=o[0];render()};lab.appendChild(inp);lab.appendChild(el("span","",o[1]+(o[0]==="Unique"&&owns?" (you already own this Unique)":"")));t.appendChild(lab);
 });
}
function box(cls,html){var d=el("div",cls);d.innerHTML=html;return d}
function renderInfo(ev){
 var info=$("craftInfo"),warn=$("craftWarn");info.innerHTML="";warn.innerHTML="";
 if(ev.problems.length){info.appendChild(box("warnbox","⛔ "+ev.problems.join(" ")));return}
 if(!sel.length){info.appendChild(el("p","note","Pick five cards of the same petal and rarity to begin."));return}
 if(!ev.targetRarity){info.appendChild(el("p","note",ev.needsTarget?"Choose Eternal or Unique above.":""));return}
 var nm=name(ev.petalId);
 info.appendChild(box("chance",nm+": <b>"+ev.rarity+" → "+ev.targetRarity+"</b> · Success chance: <b>"+pct(ev.chanceBp)+"</b>"));
 if(ev.kind==="unique"){
  warn.appendChild(box("warnbox","<b>⚠ Unique ownership is global.</b> Only one player can own each Unique. If another player currently owns the "+nm+" Unique, it will be <b>taken from them and transferred to you</b>. They receive four of the five Super cards they originally used (the exact same cards) and one of those five is chosen at random and permanently destroyed.<br>Your five Super cards are held to back the Unique. If another player forges it later, you get four of them back. You cannot forge a Unique you already own. Unique cards are always Normal finish."));
 }else{
  var fin="";
  if(ev.special){var n=sel.filter(function(c){return c.finish===ev.special}).length;fin='<br>✨ Finish: each of your '+n+' '+ev.special+' card'+(n>1?"s":"")+' has an independent '+pct(C.crafting.inheritanceChanceBp)+' chance to pass '+ev.special+' to the new card. If none do, it is Normal.'}
  warn.appendChild(box("warnbox","<b>⚠ If the craft fails</b>, between 1 and 4 of your 5 cards are <b>permanently destroyed</b> (1, 2, 3 or 4 are each equally likely). The cards that survive return to your inventory. If it succeeds, all 5 are used up and you receive one "+ev.targetRarity+" "+nm+" card."+fin));
 }
}
function render(){
 renderGrid();renderSlots();
 var ev=X.evaluate(C,DB,sel,target);renderTarget(ev);renderInfo(ev);
 var owns=ev.kind==="unique"&&uniquesOwned.indexOf(ev.petalId)>=0;
 var ok=ev.ready&&signedIn()&&!busy&&!owns;
 $("craftBtn").disabled=!ok;
 $("craftBtn").textContent=busy?"Crafting…":ev.kind==="unique"?"Forge Unique":"Craft";
 $("craftClear").disabled=busy||!sel.length;
}
function face(f,cls){var d=K().card({petalId:f.petalId,rarity:f.rarity,finish:f.finish},false);if(cls)d.classList.add(cls);return d}
function section(title,list,cls){var w=el("div","res-sec");w.appendChild(el("h4","",title));var g=el("div","grid5");list.forEach(function(f){g.appendChild(face(f,cls))});w.appendChild(g);return w}
function showResult(res){
 lastResult=res;var p=$("craftResult");p.hidden=false;p.innerHTML="";
 p.className="panel result-panel "+(res.success?"win":"lose");
 var head=el("h3","result-head "+(res.success?"ok":"bad"),res.success?(res.kind==="unique"?"Unique forged!":"Craft succeeded!"):"Craft failed");p.appendChild(head);
 Sfx.play(res.success?"craftOk":"craftFail");Kit.toast(res.success?"Craft succeeded.":"Craft failed — some cards were lost.",res.success?"success":"error");
 p.appendChild(el("p","note",name(res.petalId)+": "+res.inputRarity+" → "+res.targetRarity+" ("+pct(res.chanceBp)+" chance)"+(res.replayed?" · This request had already completed; showing the saved result.":"")));
 if(res.resultCard)p.appendChild(section(res.kind==="unique"?"Your Unique":"New card",[res.resultCard],"glow"));
 if(res.success&&res.inheritance){var i=res.inheritance;
  if(i.specialFinish)p.appendChild(el("p","",i.specialFinish+" inheritance: "+i.checks.length+" check"+(i.checks.length>1?"s":"")+" at "+pct(i.chanceBp)+" each — "+(i.inherited?i.checks.filter(Boolean).length+" passed, so the new card is "+i.specialFinish+".":"none passed, so the new card is Normal.")));
  else p.appendChild(el("p","note","No Holographic or Golden inputs, so the new card is Normal."))}
 if(res.unique){p.appendChild(el("p","",res.unique.transferred?"This Unique was owned by another player. Ownership has transferred to you; they received four of their original Super cards back and one was destroyed.":"This Unique had no owner, so it is now yours."));
  p.appendChild(section("Super cards now backing your Unique",res.escrowed,null))}
 if(res.destroyed&&res.destroyed.length)p.appendChild(section(res.success?"Cards used up":"Destroyed ("+res.destroyed.length+")",res.destroyed,"dim"));
 if(res.returned&&res.returned.length)p.appendChild(section("Returned to your inventory ("+res.returned.length+")",res.returned,null));
 p.scrollIntoView({behavior:"smooth",block:"nearest"});
}
async function errorMessage(e){var msg=e&&e.message||"Crafting failed.",definitive=false;
 try{if(e&&e.context&&typeof e.context.json==="function"){var b=await e.context.json();definitive=true;if(b&&b.error)msg=b.error+(b.detail?" ["+b.detail+"]":"")}}catch(_){}
 return{msg:msg.replace(/^FunctionsHttpError: /,""),definitive:definitive}}
async function doCraft(){
 var ev=X.evaluate(C,DB,sel,target);if(!ev.ready||busy)return;
 if(!window.Cloud||!Cloud.isConfigured()||!signedIn()){status("Sign in to craft.");return}
 var nm=name(ev.petalId),msg=ev.kind==="unique"
  ?"Forge the "+nm+" Unique?\n\nIf another player owns it, it will be transferred to you and they receive four of their original Super cards back (one is destroyed). Your five Super cards will be held to back the Unique."
  :"Craft 5 "+ev.rarity+" "+nm+" into 1 "+ev.targetRarity+"?\n\nSuccess chance: "+pct(ev.chanceBp)+".\nIf it fails, 1 to 4 of your cards are permanently destroyed.";
 if(!await Kit.confirm(msg,{title:ev.kind==="unique"?"Forge Unique":"Confirm craft",confirmLabel:ev.kind==="unique"?"Forge":"Craft",danger:ev.kind!=="unique"}))return;
 var ids=sel.map(function(c){return c.id}),key=ids.slice().sort().join(",")+"|"+(ev.needsTarget?target:"");
 if(!attempt||attempt.key!==key)attempt={key:key,id:uuid()};
 busy=true;status("Crafting…");render();
 try{
  var res=await Cloud.craft(attempt.id,ids,ev.needsTarget?target:null);
  attempt=null;sel=[];target=null;status("");
  try{await K().refreshCloud()}catch(_){}
  showResult(res);loadHistory();loadUniques();
 }catch(e){
  var m=await errorMessage(e);Sfx.play("error");
  if(m.definitive)attempt=null;
  status(m.definitive?m.msg:"Connection problem. Your craft may or may not have completed. Press Craft again to safely retry (duplicate protection is on), or check your history.");
  try{await K().refreshCloud()}catch(_){}
 }finally{busy=false;render()}
}
function histText(r){
 var nm=name(r.petal_id),d=new Date(r.created_at).toLocaleString();
 if(r.kind==="unique_claimed_by_other"){var ev=r.unique_event||{};return d+" · Another player forged the "+nm+" Unique. You lost it and received "+(ev.returned_super_card_ids||r.returned_card_ids||[]).length+" of your original Super cards back; 1 was destroyed."}
 var base=d+" · "+nm+" "+r.input_rarity+" → "+r.target_rarity+" · ";
 if(r.target_rarity==="Unique")return base+"Unique forged ("+(r.unique_event&&r.unique_event.transferred?"taken from another player":"newly claimed")+") · "+(r.escrowed_card_ids||[]).length+" Super cards held";
 if(r.success){var fi=r.finish_inheritance,f=fi&&fi.specialFinish?" · "+fi.specialFinish+" inheritance "+(fi.inherited?"passed":"not passed"):"";return base+"✅ success → "+r.result_finish+" "+r.result_rarity+" · "+(r.destroyed_card_ids||[]).length+" cards used"+f}
 return base+"❌ failed · "+(r.destroyed_card_ids||[]).length+" destroyed, "+(r.returned_card_ids||[]).length+" returned";
}
async function loadHistory(){
 var box=$("craftHistory");if(!window.Cloud||!Cloud.isConfigured()||!signedIn()){box.innerHTML='<p class="note">Sign in to see your crafting history.</p>';return}
 try{var rows=await Cloud.loadCraftingHistory();box.innerHTML="";if(!rows.length)box.innerHTML='<p class="note">No crafts yet.</p>';rows.forEach(function(r){if(!K().byId[r.petal_id])return;box.appendChild(el("div","history-row",histText(r)))})}
 catch(e){box.innerHTML="";box.appendChild(el("p","note",e.message))}
}
async function loadUniques(){if(!window.Cloud||!Cloud.isConfigured()||!signedIn()){uniquesOwned=[];return}try{uniquesOwned=await Cloud.loadOwnedUniques()}catch(_){}render()}
// Called by ui.js after cloud inventory loads / sign-out.
function onState(){var have={};cards().forEach(function(c){have[c.id]=1});sel=sel.filter(function(c){return have[c.id]});if(!sel.length||sel[0].rarity!==C.crafting.unique.from)target=null;render()}
function ladder(){var box=$("craftOdds");if(!box||box.childNodes.length)return;var T=C.crafting.transitions;
 Object.keys(T).forEach(function(r){var row=el("div","step");row.style.setProperty("--c",C.colors[r]||"#999");row.appendChild(el("span","from",r));row.appendChild(el("span","arrow","→"));var to=el("span","to",T[r].to);to.style.setProperty("--c",C.colors[T[r].to]||"#999");row.appendChild(to);row.appendChild(el("b","",pct(T[r].chanceBp)));box.appendChild(row)});
 var u=el("div","step");u.appendChild(el("span","from","Super"));u.appendChild(el("span","arrow","→"));u.appendChild(el("span","to","Unique"));u.appendChild(el("b","",pct(C.crafting.unique.chanceBp)));box.appendChild(u)}
function onShow(){ladder();render();loadHistory();loadUniques()}
["cfP","cfR","cfF"].forEach(function(i){$(i).onchange=renderGrid});
$("craftBtn").onclick=doCraft;
$("craftClear").onclick=function(){if(busy)return;sel=[];target=null;status("");render()};
window.CraftUI={onState:onState,onShow:onShow,render:render};
})();
