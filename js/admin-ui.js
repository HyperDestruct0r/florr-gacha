// Pass 2.1 Admin Tools UI: permission-gated navigation entry, role panel and the browser Trivia Importer.
// SECURITY MODEL: this file only DECIDES WHAT TO SHOW. Whether someone may use Admin Tools is decided by the server: the permission RPC
// (get_my_permissions) answers for the signed-in caller only, and the trivia-import Edge Function re-checks administrator membership on every
// call. Hiding the menu entry or editing this script in DevTools grants nothing. All file-derived text is inserted as plain text nodes.
(function(){
var K=Kit,el=K.el,$=function(i){return document.getElementById(i)},AI=AdminImport;
var S={perms:{is_admin:false,is_owner:false},checked:false,loading:false,qFile:null,qText:null,busy:false,analysis:null,strict:false,result:null,showAll:false,built:false};
var SHOW_LIMIT=40;
var O={query:"",players:[],catalog:[],busy:false,error:"",loaded:false};

function allowed(){return !!S.perms.is_admin}

// ---------------- permissions + navigation ----------------
function removeNav(){["adminNavBtn","adminMoreBtn"].forEach(function(id){var b=$(id);if(b&&b.parentNode)b.parentNode.removeChild(b)})}
function addNav(){
 if(!$("adminNavBtn")&&$("nav")){var b=el("button","");b.type="button";b.id="adminNavBtn";b.dataset.p="admin";b.dataset.g="admin";b.dataset.tip="Admin Tools";b.appendChild(K.icon("lock"));b.appendChild(el("span","","Admin"));$("nav").appendChild(b)}
 if(!$("adminMoreBtn")&&$("moreMenu")){var m=el("button","");m.type="button";m.id="adminMoreBtn";m.setAttribute("role","menuitem");m.dataset.p="admin";m.appendChild(K.icon("lock"));m.appendChild(document.createTextNode("Admin Tools"));$("moreMenu").appendChild(m)}
}
function applyPermissions(){
 var page=$("admin");
 if(!S.perms.is_owner&&window.ThemeKit&&ThemeKit.previewing())ThemeKit.endPreview();
 if(allowed()){addNav()}
 else{removeNav();S.built=false;S.analysis=null;S.result=null;S.qText=S.qFile=null;if(page){page.textContent=""}if(window.UIKit&&UIKit.current()==="admin")UIKit.show("gacha")}
}
async function refresh(){
 if(!window.Cloud||!Cloud.isConfigured())return;
 S.loading=true;
 try{var session=await Cloud.getSession();S.perms=session?await Cloud.getMyPermissions():{is_admin:false,is_owner:false}}
 catch(_){S.perms={is_admin:false,is_owner:false}}
 S.loading=false;S.checked=true;applyPermissions();if(allowed()&&window.UIKit&&UIKit.current()==="admin")render();
}
function onSignOut(){S.perms={is_admin:false,is_owner:false};S.checked=true;O.players=[];O.catalog=[];O.query="";applyPermissions()}

// ---------------- page ----------------
function onShow(){if(!allowed()){if(window.UIKit)UIKit.show("gacha");return}render()}

function render(){
 var page=$("admin");if(!page)return;
 if(!allowed()){page.textContent="";return}
 page.textContent="";S.built=true;
 var head=el("div","page-head"),hd=el("div");hd.appendChild(el("h1","","Admin Tools"));hd.lastChild.id="adminTitle";hd.appendChild(el("p","sub","Administrator-only tools. Every action is re-checked by the server."));head.appendChild(hd);page.appendChild(head);
 page.setAttribute("aria-labelledby","adminTitle");

 var role=el("div","panel"),rh=el("div","panel-head");rh.appendChild(el("h3","","Your access"));role.appendChild(rh);
 var chips=el("div","adm-chips");
 chips.appendChild(el("span","adm-chip on","Administrator"));
 chips.appendChild(el("span","adm-chip"+(S.perms.is_owner?" on owner":""),S.perms.is_owner?"Owner":"Not an owner"));
 role.appendChild(chips);
 role.appendChild(el("p","note",S.perms.is_owner?"You are the owner: you have every administrator tool plus the owner-only Theme Manager. Administrators do not receive owner permissions.":"You are an administrator. Owner-only controls are not available to administrators."));
 page.appendChild(role);

 if(S.perms.is_owner&&window.ThemeManagerUI&&window.ThemeKit)page.appendChild(ThemeManagerUI.panel());
 if(S.perms.is_owner)page.appendChild(ownerCosmeticsPanel());
 if(window.SecurityUI)page.appendChild(SecurityUI.adminPanel(S.perms));
 page.appendChild(importerPanel());
}


function ownerCosmeticsPanel(){
 var p=el("div","panel");p.id="ownerCosmeticsPanel";var h=el("div","panel-head");h.appendChild(el("h3","","Owner Cosmetic Management"));p.appendChild(h);
 p.appendChild(el("p","note","Owner-only tools. Search by username to inspect owned cosmetics, grant an item, or disable a public avatar. The server independently verifies owner permission for every action."));
 var row=el("div","bar"),inp=document.createElement("input");inp.type="search";inp.placeholder="Search username (at least 2 characters)";inp.value=O.query;inp.maxLength=16;inp.autocomplete="off";inp.oninput=function(){O.query=inp.value;b.disabled=O.busy||O.query.trim().length<2};row.appendChild(inp);
 var b=el("button","primary","Search players");b.type="button";b.disabled=O.busy||O.query.trim().length<2;b.onclick=ownerSearch;row.appendChild(b);p.appendChild(row);
 if(O.error)p.appendChild(el("p","note",O.error));
 if(O.busy)p.appendChild(el("p","note","Working…"));
 O.players.forEach(function(pl){
  var box=el("div","adm-preview"),head=el("div","bar");head.appendChild(el("b","",pl.username));head.appendChild(el("span","note",pl.has_avatar?"Custom avatar active":(pl.avatar_disabled?"Avatar disabled":"Default avatar")));box.appendChild(head);
  var owned=(pl.owned_cosmetics||[]).map(function(x){return x.name+" ("+x.kind+")"}).join(", ");box.appendChild(el("p","note",owned?"Owned: "+owned:"No cosmetics owned."));
  var controls=el("div","bar"),sel=document.createElement("select");sel.setAttribute("aria-label","Cosmetic to grant to "+pl.username);
  O.catalog.forEach(function(c){var op=document.createElement("option");op.value=c.id;op.textContent=c.name+" · "+c.kind;sel.appendChild(op)});
  var grant=el("button","ghost","Grant cosmetic");grant.type="button";grant.disabled=O.busy||!O.catalog.length;grant.onclick=function(){ownerGrant(pl,sel.value)};controls.appendChild(sel);controls.appendChild(grant);
  if(pl.has_avatar){var dis=el("button","danger","Disable avatar");dis.type="button";dis.disabled=O.busy;dis.onclick=function(){ownerDisable(pl)};controls.appendChild(dis)}
  box.appendChild(controls);p.appendChild(box);
 });
 return p;
}
async function ownerSearch(){
 if(!S.perms.is_owner||O.busy)return;O.busy=true;O.error="";render();
 try{if(!O.catalog.length)O.catalog=(await Cloud.cosmeticCatalog()).filter(function(c){return c.active!==false});var r=await Cloud.ownerSearchPlayers(O.query);O.players=(r&&r.players)||[];if(!O.players.length)O.error="No matching players found.";O.loaded=true}
 catch(e){O.error=(e&&e.message)||"Owner search failed.";O.players=[]}O.busy=false;render();
}
async function ownerGrant(player,cosmeticId){
 if(!S.perms.is_owner||O.busy||!cosmeticId)return;var yes=await K.confirm("Grant this cosmetic to "+player.username+"? This cannot be undone from this panel.",{title:"Grant Cosmetic",confirmLabel:"Grant"});if(!yes)return;
 O.busy=true;O.error="";render();try{await Cloud.ownerGrantCosmetic(player.user_id,cosmeticId,"owner_panel");K.toast("Cosmetic granted.","success");var r=await Cloud.ownerSearchPlayers(O.query);O.players=(r&&r.players)||[]}catch(e){O.error=(e&&e.message)||"Grant failed.";K.toast(O.error,"error")}O.busy=false;render();
}
async function ownerDisable(player){
 if(!S.perms.is_owner||O.busy)return;var yes=await K.confirm("Disable the uploaded avatar for "+player.username+"? Their profile will use the default avatar.",{title:"Disable Avatar",confirmLabel:"Disable"});if(!yes)return;
 O.busy=true;O.error="";render();try{await Cloud.ownerDisableAvatar(player.user_id);K.toast("Avatar disabled.","success");var r=await Cloud.ownerSearchPlayers(O.query);O.players=(r&&r.players)||[]}catch(e){O.error=(e&&e.message)||"Avatar moderation failed.";K.toast(O.error,"error")}O.busy=false;render();
}

function fileRow(id,label,hint,which){
 var row=el("div","adm-file"),lab=el("label","",label);lab.setAttribute("for",id);
 var inp=document.createElement("input");inp.type="file";inp.id=id;inp.accept=".json,application/json";inp.disabled=S.busy;
 var held=S.qFile;if(held){try{var dt=new DataTransfer();dt.items.add(held);inp.files=dt.files}catch(_){}}
 inp.onchange=function(){S.qFile=inp.files&&inp.files[0]||null;S.qText=null;S.analysis=null;S.result=null;render();};
 row.appendChild(lab);row.appendChild(inp);row.appendChild(el("span","note",hint));
 return row;
}

function importerPanel(){
 var p=el("div","panel adm-import");p.id="adminImporter";
 var ph=el("div","panel-head");ph.appendChild(el("h3","","Trivia Importer"));p.appendChild(ph);
 p.appendChild(el("p","note","Upload one complete trivia question-bank JSON file. Use the same envelope as trivia_questions_all.json: version, batch_id, description, question_count, and questions. Separate source files are not required; source references are optional and are linked only when their records already exist. Existing questions are never overwritten."));
 p.appendChild(fileRow("admQFile","Question bank JSON","The complete question bank (one JSON file).","q"));
 var bar=el("div","bar"),chk=el("button","primary","Check question bank");chk.type="button";chk.id="admCheck";chk.disabled=S.busy||!S.qFile;chk.onclick=check;bar.appendChild(chk);
 if(S.busy)bar.appendChild(K.spinner?K.spinner("Working…"):el("span","note","Working…"));
 p.appendChild(bar);
 var a=S.analysis;
 if(a)p.appendChild(previewBox(a));
 if(S.result)p.appendChild(resultBox(S.result));
 return p;
}

function tile(label,value,cls){var t=el("div","adm-tile"+(cls?" "+cls:""));t.appendChild(el("b","",String(value)));t.appendChild(el("span","",label));return t}

function previewBox(a){
 var box=el("div","adm-preview");box.id="admPreview";
 if(a.fatal){var e=el("div","errbox");e.setAttribute("role","alert");e.appendChild(K.icon("alert"));e.appendChild(el("span","",a.fatal));box.appendChild(e);return box}
 if(a.bankMetadata){box.appendChild(el("p","note","Bank: "+a.bankMetadata.batch_id+" · "+a.bankMetadata.question_count+" questions"+(a.bankMetadata.description?" · "+a.bankMetadata.description:"")));}
 var c=a.counts,grid=el("div","adm-tiles");
 grid.appendChild(tile("Questions detected",c.questionsDetected));
 grid.appendChild(tile("Valid questions",c.questionsValid,"good"));
 grid.appendChild(tile("Invalid questions",c.questionsInvalid,c.questionsInvalid?"bad":""));
 grid.appendChild(tile("Already in database (skipped)",c.questionsExisting));
 grid.appendChild(tile("New questions to import",c.questionsNew,"good"));
 box.appendChild(grid);
 if(a.existing.questions.length){var d=el("details","adm-det");d.appendChild(el("summary","","Questions that already exist and will be skipped ("+a.existing.questions.length+")"));d.appendChild(el("p","note",a.existing.questions.slice(0,200).join(", ")+(a.existing.questions.length>200?" …":"")));box.appendChild(d)}
 if(a.rejected.length){
  var rh=el("h4","","Rejected records ("+a.rejected.length+") — these will NOT be imported");box.appendChild(rh);
  var list=el("ul","adm-errs");list.id="admErrors";
  a.rejected.slice(0,S.showAll?a.rejected.length:SHOW_LIMIT).forEach(function(r){
   var li=el("li");li.appendChild(el("b","",r.label));li.appendChild(el("span","note"," — "+r.origin));
   var ul=el("ul");r.errors.forEach(function(er){ul.appendChild(el("li","",er.message+(er.path?"  ["+er.path+"]":"")))});li.appendChild(ul);list.appendChild(li)});
  box.appendChild(list);
  if(a.rejected.length>SHOW_LIMIT&&!S.showAll){var more=el("button","ghost","Show all "+a.rejected.length);more.type="button";more.onclick=function(){S.showAll=true;render()};box.appendChild(more)}
 }
 if(a.warnings.length){var w=el("details","adm-det");w.appendChild(el("summary","","Warnings ("+a.warnings.length+")"));var wl=el("ul","adm-errs");a.warnings.slice(0,100).forEach(function(x){wl.appendChild(el("li","",x.message))});w.appendChild(wl);box.appendChild(w)}
 // import controls
 var strict=el("label","adm-strict"),cb=document.createElement("input");cb.type="checkbox";cb.id="admStrict";cb.checked=S.strict;cb.disabled=S.busy;cb.onchange=function(){S.strict=cb.checked;render()};
 strict.appendChild(cb);strict.appendChild(el("span","","Strict: import nothing unless every record in the files is valid"));box.appendChild(strict);
 var plan=AI.importPlan(a,S.strict),bar=el("div","bar"),go=el("button","primary","Import "+(plan.allowed?plan.questions+" question"+(plan.questions===1?"":"s"):"…"));
 go.type="button";go.id="admImport";go.disabled=S.busy||!plan.allowed;go.onclick=doImport;bar.appendChild(go);box.appendChild(bar);
 if(!plan.allowed)box.appendChild(el("p","note",plan.reason));
 else if(plan.rejected)box.appendChild(el("p","note",plan.rejected+" invalid record(s) will be left out and listed above. Valid records are saved together in one all-or-nothing step."));
 return box;
}

function resultBox(r){
 var box=el("div",r.ok?"adm-result ok":"adm-result bad");box.id="admResult";box.setAttribute("role",r.ok?"status":"alert");
 box.appendChild(K.icon(r.ok?"check":"alert"));
 var b=el("div");
 if(r.ok){
  b.appendChild(el("b","","Import finished"));
  b.appendChild(el("p","","Imported: "+r.imported.questions+" question(s)."));
  b.appendChild(el("p","","Skipped (already in the database): "+r.skippedExisting.questions+" question(s)."));
  b.appendChild(el("p","","Rejected (not imported, listed in the preview): "+r.rejected+" record(s)."));
 }else{b.appendChild(el("b","","Import not completed"));b.appendChild(el("p","",r.message))}
 box.appendChild(b);return box;
}

// ---------------- actions ----------------
async function readText(file){return await file.text()}
async function check(){
 if(S.busy||!allowed())return;
 S.busy=true;S.analysis=null;S.result=null;S.showAll=false;render();
 try{
  S.qText=S.qFile?await readText(S.qFile):"";
  var q=AI.parseQuestionBank(S.qText,"question-bank.json");
  if(!q.ok){S.analysis={fatal:q.error.message,rejected:[],warnings:[],detected:{},existing:{questions:[],sources:[]}}}
  else {S.analysis=await AI.analyze({sources:[],questions:q.questions,questionBank:true},Cloud.triviaImport);S.analysis.bankMetadata=q.metadata;}
 }catch(e){S.analysis={fatal:(e&&e.message)||"The files could not be checked.",rejected:[],warnings:[],detected:{},existing:{questions:[],sources:[]}}}
 S.busy=false;render();
}
async function doImport(){
 if(S.busy||!allowed()||!S.analysis)return;
 var plan=AI.importPlan(S.analysis,S.strict);if(!plan.allowed)return;
 var msg="Import "+plan.questions+" new question(s)? "+(plan.rejected?plan.rejected+" invalid record(s) will be left out. ":"")+"Existing records are not changed. This cannot be undone from this page.";
 var yes=await K.confirm(msg,{title:"Import Trivia",confirmLabel:"Import"});if(!yes)return;
 S.busy=true;render();
 var r=await AI.runImport(S.analysis,Cloud.triviaImport);
 S.busy=false;S.result=r;
 if(r.ok){K.toast("Imported "+r.imported.questions+" question(s).","success");S.analysis=null;S.qFile=null;S.qText=null}
 else K.toast("Import not completed. Nothing was changed.","error");
 render();
}

// ---------------- wiring ----------------
if(window.Cloud&&Cloud.isConfigured()){
 Cloud.onAuthChange(function(session){if(session)refresh();else onSignOut()});
 refresh();
}
window.AdminUI={allowed:allowed,onShow:onShow,refresh:refresh,onSignOut:onSignOut,getState:function(){return{is_admin:S.perms.is_admin,is_owner:S.perms.is_owner}}};
})();
