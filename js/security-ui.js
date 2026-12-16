// Pass 2.6 Account Security UI: Settings > Account Security, the sign-in authenticator challenge, password reset, and the administrator recovery panel.
// Presentation only. Every sensitive decision is made by the server; text from the server is inserted as plain text nodes (never as markup).
(function(r){
"use strict";
var K=r.Kit,el=K.el,S=r.Security;
var st={status:null,sessions:null,notes:null,factors:[],aal:null,loading:false,error:"",signed:false,busy:false};
function $(i){return document.getElementById(i)}
function when(s){if(!s)return"–";var d=new Date(s);return isNaN(d.getTime())?"–":d.toLocaleString()}
function chip(text,on){return el("span","adm-chip"+(on?" on":""),text)}
function btn(label,cls,fn){var b=el("button",cls||"",label);b.type="button";if(fn)b.onclick=fn;return b}
function field(label,type,opts){opts=opts||{};var w=el("label","sec-field"),s=el("span","",label),i=document.createElement("input");i.type=type;i.autocomplete=opts.ac||"off";if(opts.max)i.maxLength=opts.max;if(opts.mode)i.inputMode=opts.mode;if(opts.ph)i.placeholder=opts.ph;i.spellcheck=false;w.appendChild(s);w.appendChild(i);return{wrap:w,input:i}}
function errLine(){var p=el("p","sec-err","");p.setAttribute("role","alert");p.hidden=true;return{node:p,set:function(m){p.textContent=m||"";p.hidden=!m}}}
function sectionPanel(id,title,intro){var p=el("section","panel sec-panel");p.id=id;var h=el("div","panel-head");h.appendChild(el("h3","",title));p.appendChild(h);if(intro)p.appendChild(el("p","note",intro));return p}
function row(title,desc,control){var d=el("div","set-row"),l=el("div");l.appendChild(el("b","",title));if(desc)l.appendChild(el("span","note sec-desc",desc));d.appendChild(l);if(control)d.appendChild(control);return d}
function go(id){var n=$(id);if(n)n.scrollIntoView({block:"start"})}

// ---------------- reusable dialogs ----------------
// Asks for the current password (re-authentication). Resolves the typed password or null. The server verifies it; it is never stored here.
function askPassword(title,text,confirmLabel,danger){
 return new Promise(function(res){
  var box=el("div");box.appendChild(el("p","",text));var f=field("Current password","password",{ac:"current-password",max:256}),e=errLine();box.appendChild(f.wrap);box.appendChild(e.node);
  var ok=btn(confirmLabel||"Continue",danger?"danger":"primary"),no=btn("Cancel","ghost"),done=false;
  var m=K.modal({title:title,cls:"modal-sm",content:box,actions:[no,ok],focus:"input",onClose:function(){if(!done){done=true;res(null)}}});
  function submit(){if(!f.input.value){e.set("Enter your password.");return}done=true;var v=f.input.value;f.input.value="";m.close(true);res(v)}
  ok.onclick=submit;no.onclick=function(){m.close(false)};f.input.onkeydown=function(ev){if(ev.key==="Enter")submit()}})}

// Runs a server action, showing a spinner state on the button and a plain message on failure.
async function run(button,work,onOk){
 if(st.busy)return;st.busy=true;var label=button&&button.textContent;if(button){button.disabled=true;button.textContent="Working…"}
 try{var out=await work();if(onOk)await onOk(out);return out}
 catch(e){K.toast(e&&e.message?e.message:"Something went wrong.","error")}
 finally{st.busy=false;if(button){button.disabled=false;button.textContent=label}}}

// ---------------- sign-in authenticator challenge ----------------
function promptMfa(){
 return new Promise(async function(res){
  var fac;try{fac=(await S.factors()).verified[0]}catch(_){fac=null}
  if(!fac){res(false);return}
  var box=el("div");box.appendChild(el("p","","Open your authenticator app and enter the 6-digit code for Florr Gacha. Your collection stays locked until you do."));
  var f=field("Authenticator code","text",{ac:"one-time-code",max:7,mode:"numeric",ph:"123456"}),e=errLine();box.appendChild(f.wrap);box.appendChild(e.node);
  var ok=btn("Verify","primary"),no=btn("Cancel and sign out","ghost"),done=false;
  var m=K.modal({title:"Authenticator required",cls:"modal-sm",content:box,actions:[no,ok],focus:"input",persistent:true,onClose:function(){if(!done){done=true;res(false)}}});
  async function submit(){e.set("");ok.disabled=true;try{await S.verifyCode(fac.id,f.input.value);done=true;m.close(true);res(true)}catch(x){e.set(x.message);f.input.value="";f.input.focus()}finally{ok.disabled=false}}
  ok.onclick=submit;no.onclick=function(){m.close(false)};f.input.onkeydown=function(ev){if(ev.key==="Enter")submit()}})}

// ---------------- password reset ----------------
function promptNewPassword(){
 var box=el("div");box.appendChild(el("p","","Choose a new password for your account."));
 var a=field("New password","password",{ac:"new-password",max:256}),b=field("Repeat new password","password",{ac:"new-password",max:256}),n=field("Code from your email","text",{ac:"one-time-code",max:12}),e=errLine();
 n.wrap.hidden=true;box.appendChild(a.wrap);box.appendChild(b.wrap);box.appendChild(n.wrap);box.appendChild(e.node);
 var ok=btn("Save password","primary"),no=btn("Not now","ghost");
 var m=K.modal({title:"Set a new password",cls:"modal-sm",content:box,actions:[no,ok],focus:"input",persistent:true});
 no.onclick=function(){m.close(false)};
 ok.onclick=async function(){
  e.set("");if(a.input.value!==b.input.value){e.set("The two passwords do not match.");return}
  ok.disabled=true;
  try{await S.setPassword(a.input.value,n.wrap.hidden?null:n.input.value);a.input.value=b.input.value="";m.close(true);K.toast("Password changed. Now create a new recovery code and review your security settings.","success",7000);if(r.UIKit)r.UIKit.show("settings");loadAll()}
  catch(x){if(x.code==="REAUTH"){try{await S.sendReauthCode();n.wrap.hidden=false;e.set("We emailed you a confirmation code. Enter it above and save again.")}catch(y){e.set(y.message)}}else e.set(x.message)}
  finally{ok.disabled=false}}}

// ---------------- Authentication ----------------
function enableTotp(button){
 run(button,function(){return S.enrollTotp()},function(enr){
  var box=el("div"),done=false;
  box.appendChild(el("p","","1. Scan this QR code with an authenticator app (for example Google Authenticator, Microsoft Authenticator or Authy)."));
  var wrap=el("div","sec-qr"),img=document.createElement("img");img.alt="QR code for your authenticator app";img.width=192;img.height=192;img.src=enr.qr||"";wrap.appendChild(img);box.appendChild(wrap);
  var keyBox=el("p","note"),show=btn("Can’t scan? Show setup key","ghost",function(){keyBox.textContent="";var c=el("code","sec-key",enr.secret||"");keyBox.appendChild(c);show.hidden=true});box.appendChild(show);box.appendChild(keyBox);
  box.appendChild(el("p","","2. Enter the 6-digit code your app shows to finish."));
  var f=field("Authenticator code","text",{ac:"one-time-code",max:7,mode:"numeric",ph:"123456"}),e=errLine();box.appendChild(f.wrap);box.appendChild(e.node);
  var ok=btn("Verify and enable","primary"),no=btn("Cancel","ghost");
  var m=K.modal({title:"Enable authenticator",content:box,actions:[no,ok],focus:"input",persistent:true,onClose:function(){enr.secret=null;if(!done)S.cancelEnroll(enr.factorId)}});
  no.onclick=function(){m.close(false)};
  async function submit(){e.set("");ok.disabled=true;try{await S.verifyCode(enr.factorId,f.input.value);done=true;m.close(true);K.toast("Authenticator enabled. You will need it every time you sign in.","success",6000);loadAll()}catch(x){e.set(x.message);f.input.value="";f.input.focus()}finally{ok.disabled=false}}
  ok.onclick=submit;f.input.onkeydown=function(ev){if(ev.key==="Enter")submit()}})}

async function disableTotp(f,button){
 var yes=await K.confirm("Removing your authenticator makes sign-in depend on your password alone. You will be asked for your password.",{title:"Disable authenticator?",danger:true,confirmLabel:"Continue"});if(!yes)return;
 var pw=await askPassword("Confirm your password","Enter your password to remove this authenticator.","Disable authenticator",true);if(!pw)return;
 run(button,function(){return S.disableMfa(f.id,pw)},function(){K.toast("Authenticator disabled.","success");loadAll()})}

function changePassword(button){
 var box=el("div");box.appendChild(el("p","","Choose a new password. Use at least 8 characters."));
 var a=field("New password","password",{ac:"new-password",max:256}),b=field("Repeat new password","password",{ac:"new-password",max:256}),n=field("Code from your email","text",{ac:"one-time-code",max:12}),e=errLine();
 n.wrap.hidden=true;box.appendChild(a.wrap);box.appendChild(b.wrap);box.appendChild(n.wrap);box.appendChild(e.node);
 var ok=btn("Change password","primary"),no=btn("Cancel","ghost"),m=K.modal({title:"Change password",cls:"modal-sm",content:box,actions:[no,ok],focus:"input"});
 no.onclick=function(){m.close(false)};
 ok.onclick=async function(){e.set("");if(a.input.value!==b.input.value){e.set("The two passwords do not match.");return}ok.disabled=true;
  try{await S.setPassword(a.input.value,n.wrap.hidden?null:n.input.value);a.input.value=b.input.value="";m.close(true);K.toast("Password changed.","success");loadAll()}
  catch(x){if(x.code==="REAUTH"){try{await S.sendReauthCode();n.wrap.hidden=false;e.set("We emailed you a confirmation code. Enter it above and save again.")}catch(y){e.set(y.message)}}else e.set(x.message)}
  finally{ok.disabled=false}}}

// ---------------- Account Recovery ----------------
function copyText(text){
 if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(text);
 return new Promise(function(res,rej){var t=document.createElement("textarea");t.value=text;t.setAttribute("readonly","");t.style.position="fixed";t.style.opacity="0";document.body.appendChild(t);t.select();try{document.execCommand("copy")?res():rej(new Error("copy"))}catch(x){rej(x)}document.body.removeChild(t)})}
function showCode(code){
 var box=el("div");box.appendChild(el("p","sec-warn","This is the only time your recovery code is shown. We cannot show it again, and support cannot look it up. Save it somewhere safe (a password manager or a printed copy)."));
 var codeEl=el("div","sec-code",code);codeEl.setAttribute("aria-label","Your recovery code");box.appendChild(codeEl);
 var copy=btn("Copy code","ghost",function(){copyText(code).then(function(){K.toast("Copied. Paste it somewhere safe.","success")},function(){K.toast("Could not copy. Select the code and copy it by hand.","error")})});
 var bar=el("div","bar");bar.appendChild(copy);box.appendChild(bar);
 var lab=el("label","sec-ack"),cb=document.createElement("input");cb.type="checkbox";lab.appendChild(cb);lab.appendChild(el("span","","I have saved this recovery code somewhere safe."));box.appendChild(lab);
 var done=btn("Done","primary");done.disabled=true;cb.onchange=function(){done.disabled=!cb.checked};
 var m=K.modal({title:"Your recovery code",content:box,actions:[done],persistent:true,onClose:function(){code=null;codeEl.textContent=""}});
 var x=m.el.querySelector(".close");if(x)x.hidden=true;   // cannot be dismissed before the acknowledgement
 done.onclick=function(){m.close(true);loadAll()}}
async function generateCode(button){
 var has=st.status&&st.status.recovery_code&&st.status.recovery_code.exists;
 var yes=await K.confirm(has?"Your current recovery code will stop working immediately. Only the new code will be valid.":"You will get one code. It is shown once. Keep it safe: support asks for it if you ever lose access.",{title:has?"Replace your recovery code?":"Generate a recovery code?",danger:!!has,confirmLabel:has?"Replace code":"Generate"});if(!yes)return;
 var pw=await askPassword("Confirm your password","Enter your password to generate a recovery code.","Generate code");if(!pw)return;
 run(button,function(){return S.generateRecoveryCode(pw)},function(out){if(out&&out.code)showCode(out.code);else K.toast("No code was returned. Please try again.","error")})}

function questionDialog(button){
 var cur=st.status&&st.status.security_question&&st.status.security_question.enabled;
 var box=el("div");
 box.appendChild(el("p","sec-warn","A security question is weaker than an authenticator app: answers can be guessed or found out. It adds an extra check when support verifies you and never replaces your authenticator."));
 var q=field("Your question (10–120 characters)","text",{max:120,ph:"A question only you can answer"}),a=field("Answer","password",{max:100,ac:"off"}),p=field("Current password","password",{ac:"current-password",max:256}),e=errLine();
 box.appendChild(q.wrap);box.appendChild(a.wrap);box.appendChild(p.wrap);box.appendChild(el("p","note","Answers are not case-sensitive and extra spaces are ignored. Do not use a password as the answer."));box.appendChild(e.node);
 var ok=btn(cur?"Save changes":"Enable","primary"),no=btn("Cancel","ghost"),m=K.modal({title:cur?"Change security question":"Enable security question",content:box,actions:[no,ok],focus:"input"});
 no.onclick=function(){m.close(false)};
 ok.onclick=async function(){e.set("");ok.disabled=true;try{await S.setSecurityQuestion(q.input.value,a.input.value,p.input.value);a.input.value=p.input.value="";m.close(true);K.toast("Security question saved.","success");loadAll()}catch(x){e.set(x.message)}finally{ok.disabled=false}}}
async function disableQuestion(button){
 var yes=await K.confirm("The question and your stored answer will be deleted.",{title:"Disable security question?",danger:true,confirmLabel:"Continue"});if(!yes)return;
 var pw=await askPassword("Confirm your password","Enter your password to disable the security question.","Disable",true);if(!pw)return;
 run(button,function(){return S.disableSecurityQuestion(pw)},function(){K.toast("Security question disabled.","success");loadAll()})}

// ---------------- Sessions ----------------
async function revoke(scope,button){
 var global=scope==="global";
 var yes=await K.confirm(global?"Every device, including this one, will be signed out.":"Every other device will be signed out. This device stays signed in.",{title:global?"Sign out everywhere?":"Sign out other sessions?",danger:true,confirmLabel:global?"Sign out everywhere":"Sign out others"});if(!yes)return;
 run(button,function(){return S.revokeSessions(scope)},function(out){
  if(out&&out.ok){K.toast(global?"Signed out everywhere.":"Other sessions signed out. "+out.remaining+" session remaining (this one).","success",5000);
   if(global){try{r.Cloud.rawClient().auth.signOut({scope:"local"}).catch(function(){})}catch(_){}setTimeout(function(){r.location.reload()},900)}else loadAll()}
  else{K.toast("Some sessions could not be confirmed as signed out ("+(out&&out.remaining)+" remain). Check the list.","error",7000);loadAll()}})}

// ---------------- render ----------------
function statusCard(){
 var s=st.status,p=sectionPanel("secStatus","Account Protection Status","This lists which options are turned on. It does not mean your account is completely secure.");
 var rc=s.recovery_code||{},rcText=!rc.exists?"Not generated":rc.status==="active"?"Generated":rc.status==="used"?"Used — create a new one":"Replaced";
 var hasMfa=st.factors.length>0,rows=[
  ["Verified email",s.email_verified?"Verified":"Not verified",s.email_verified,"secAuth"],
  ["Authenticator",hasMfa?"Enabled":"Not enabled",hasMfa,"secAuth"],
  ["Recovery code",rcText,rc.exists&&rc.status==="active","secRecovery"],
  ["Security question",s.security_question&&s.security_question.enabled?"Enabled":"Not enabled",s.security_question&&s.security_question.enabled,"secRecovery"],
  ["Active sessions",typeof s.session_count==="number"?String(s.session_count):"Unavailable",false,"secSessions"]];
 var t=el("div","sec-status");rows.forEach(function(x){var d=el("div","sec-status-row");d.appendChild(el("span","sec-status-name",x[0]));d.appendChild(chip(x[1],x[2]));d.appendChild(btn("Open","ghost",function(){go(x[3])}));t.appendChild(d)});p.appendChild(t);return p}

function banners(){
 var s=st.status,out=[];
 if(s.pending_recovery){var b=el("div","sec-banner");b.appendChild(el("b","","Account recovery in progress. "));b.appendChild(document.createTextNode(s.pending_recovery.status==="pending_owner_approval"?"Support verified your recovery code and is waiting for owner approval.":"Support started recovery. Check your email for a reset link. If you did not ask for this, contact support."));out.push(b)}
 if(s.restriction&&s.restriction.restricted){var r2=el("div","sec-banner");r2.appendChild(el("b","","Security cooldown. "));r2.appendChild(document.createTextNode("After account recovery, removing your authenticator and changing your security question are paused until "+when(s.restriction.until)+". Playing and your collection are not affected."));out.push(r2)}
 if(s.needs_review){var n=el("div","sec-banner");n.appendChild(el("b","","Your account was recovered. "));n.appendChild(document.createTextNode("Create a new recovery code and review your security settings. "));n.appendChild(btn("Dismiss","ghost",function(){S.ackReview().then(loadAll,function(){})}));out.push(n)}
 return out}

function authSection(){
 var s=st.status,p=sectionPanel("secAuth","Authentication","Optional. An authenticator app adds a second step when you sign in.");
 var pwb=btn("Change password","ghost",function(){changePassword(pwb)});p.appendChild(row("Password","Use a password you do not use anywhere else.",pwb));
 if(!st.factors.length){var eb=btn("Enable authenticator","primary",function(){enableTotp(eb)});p.appendChild(row("Authenticator app","Time-based 6-digit codes (TOTP). No SMS is used.",eb))}
 else{st.factors.forEach(function(f){var d=btn("Disable","danger",function(){disableTotp(f,d)});p.appendChild(row(f.friendly_name||"Authenticator","Enabled "+when(f.created_at),d))});
  p.appendChild(el("p","note","This sign-in is at assurance level "+(st.aal&&st.aal.currentLevel==="aal2"?"aal2 (authenticator verified)":"aal1 (password only)")+"."))}
 var all=(s.factors||[]).filter(function(f){return f.status!=="verified"});if(all.length)p.appendChild(el("p","note","An unfinished authenticator setup was found. Start Enable authenticator again to replace it."));
 return p}

function recoverySection(){
 var s=st.status,rc=s.recovery_code||{},p=sectionPanel("secRecovery","Account Recovery","Optional. These help support verify that you own the account if you lose access. Neither one lets anyone sign in by itself.");
 var desc=!rc.exists?"No recovery code yet.":rc.status==="active"?"Generated "+when(rc.generated_at)+". It has not been used.":rc.status==="used"?"The code was used on "+when(rc.used_at)+" and no longer works. Generate a new one.":"This code was replaced "+when(rc.invalidated_at)+".";
 var gb=btn(rc.exists?"Regenerate recovery code":"Generate recovery code",rc.exists?"ghost":"primary",function(){generateCode(gb)});
 p.appendChild(row("Account Recovery Code",desc,gb));
 p.appendChild(el("p","note","A 16-character code shown once, like K8QF-7M2X-P9WD-A3ZT. Only a one-way hash is stored. Generating a new code cancels the old one. Give the code to support only when you have lost access, and never share it otherwise."));
 var q=s.security_question||{},qb=btn(q.enabled?"Change":"Enable","ghost",function(){questionDialog(qb)});
 var ctl=el("div","bar");ctl.appendChild(qb);if(q.enabled){var qd=btn("Disable","danger",function(){disableQuestion(qd)});ctl.appendChild(qd)}
 p.appendChild(row("Security question",q.enabled?"Question: "+q.question+" (answer hidden).":"Not enabled. Weaker than an authenticator app; it is only an extra check during support recovery.",ctl));
 return p}

function sessionsSection(){
 var p=sectionPanel("secSessions","Active Sessions","Devices currently signed in to your account, as recorded by Supabase.");
 var list=el("div","sec-list");
 (st.sessions||[]).forEach(function(x){
  var d=el("div","sec-sess"+(x.is_current?" cur":"")),h=el("div","bar");h.appendChild(el("b","",S.describeAgent(x.user_agent)||"Unknown device"));if(x.is_current)h.appendChild(chip("This session",true));d.appendChild(h);
  d.appendChild(el("p","note","Signed in "+when(x.created_at)+(x.refreshed_at||x.updated_at?" · last active "+when(x.refreshed_at||x.updated_at):"")));list.appendChild(d)});
 if(!(st.sessions||[]).length)list.appendChild(el("p","note","No session details are available."));
 p.appendChild(list);
 var bar=el("div","bar"),o=btn("Sign out other sessions","ghost",function(){revoke("others",o)}),g=btn("Sign out everywhere","danger",function(){revoke("global",g)});bar.appendChild(o);bar.appendChild(g);p.appendChild(bar);
 p.appendChild(el("p","note","Signed-out devices lose access within moments. A device cannot be signed out one at a time with the tools Supabase provides, so choose “others” or “everywhere”."));return p}

function notesSection(){
 var p=sectionPanel("secNotes","Security Notifications","Important changes to your account. Password, email and authenticator changes can also be emailed by Supabase when the project owner turns that on; recovery-code, security-question and recovery events appear here only.");
 var list=el("div","sec-list");(st.notes||[]).forEach(function(n){var d=el("div","sec-note"+(n.read_at?"":" unread"));d.appendChild(el("b","",n.title));d.appendChild(el("p","note",n.body+" · "+when(n.created_at)));list.appendChild(d)});
 if(!(st.notes||[]).length)list.appendChild(el("p","note","No security events yet."));p.appendChild(list);
 if((st.notes||[]).some(function(n){return!n.read_at})){var b=btn("Mark all as read","ghost",function(){S.markRead().then(loadAll,function(){})});p.appendChild(b)}
 return p}

function render(){
 var root=$("accountSecurity");if(!root)return;root.textContent="";
 var head=el("div","sec-head");head.appendChild(el("h2","","Account Security"));head.appendChild(el("p","note","Everything here is optional. Playing never requires it."));root.appendChild(head);
 if(!st.signed){root.appendChild(el("div","panel",null)).appendChild(el("p","note","Sign in to manage your account security."));return}
 if(st.loading&&!st.status){root.appendChild(K.spinner("Loading security settings…"));return}
 if(st.error&&!st.status){root.appendChild(K.errorBox(st.error,loadAll));return}
 if(!st.status)return;
 banners().forEach(function(b){root.appendChild(b)});
 root.appendChild(statusCard());root.appendChild(authSection());root.appendChild(recoverySection());root.appendChild(sessionsSection());root.appendChild(notesSection())}

async function loadAll(){
 if(!r.Cloud||!r.Cloud.isConfigured())return;
 st.loading=true;st.error="";
 try{
  var session=await r.Cloud.getSession();st.signed=!!session;
  if(!session){st.status=null;render();return}
  render();
  var res=await Promise.all([S.status(),S.sessions(),S.notifications(20),S.factors(),S.aal()].map(function(p){return p.then(function(v){return{v:v}},function(e){return{e:e}})}));
  if(res[0].e){st.error=res[0].e.code==="PT403"||/MFA_REQUIRED/.test(res[0].e.message||"")?"Verify your authenticator code to view security settings.":"Security settings could not be loaded. If you have not applied the Pass 2.6 database migration yet, do that first.";st.status=null}
  else st.status=res[0].v;
  st.sessions=res[1].e?null:res[1].v;st.notes=res[2].e?null:res[2].v;st.factors=res[3].e?[]:res[3].v.verified;st.aal=res[4].e?null:res[4].v;
 }catch(e){st.error="Security settings could not be loaded."}
 finally{st.loading=false;render()}}

// ---------------- sign-in screen additions ----------------
function injectAuthButtons(){
 var out=$("authSignedOut");if(out&&!$("forgotBtn")){var bar=out.querySelector(".bar");if(bar){var f=btn("Forgot password?","ghost",async function(){
   var em=($("authEmail")&&$("authEmail").value||"").trim();if(!em){K.toast("Type your account email in the Email box first.","error");return}
   f.disabled=true;try{await S.requestReset(em);K.toast("If an account exists for that address, a reset email is on its way.","success",6000)}catch(e){K.toast(e.message,"error")}finally{f.disabled=false}});f.id="forgotBtn";bar.appendChild(f)}}
 var inn=$("authSignedIn");if(inn&&!$("secOpenBtn")){var b2=inn.querySelector(".bar");if(b2){var s=btn("Account security","ghost",function(){if(r.UIKit)r.UIKit.show("settings");setTimeout(function(){go("accountSecurity")},60)});s.id="secOpenBtn";b2.insertBefore(s,b2.firstChild)}}}

// ---------------- administrator panel ----------------
function adminPanel(perms){
 var A={overview:null,audit:null,busy:false,username:""};
 var p=el("div","panel");p.id="adminSecurityPanel";var h=el("div","panel-head");h.appendChild(el("h3","","Account Security — Recovery"));p.appendChild(h);
 p.appendChild(el("p","note","Look up a player’s security status and run the support recovery workflow. You never see a password, recovery code, authenticator secret or security answer. Accounts with an authenticator need the owner’s approval. Every step is audited."));
 var body=el("div");p.appendChild(body);var msg=el("p","note","");msg.setAttribute("aria-live","polite");p.appendChild(msg);
 function say(t,bad){msg.textContent=t||"";msg.className=bad?"sec-err":"note"}
 function draw(){
  body.textContent="";
  var bar=el("div","bar"),inp=document.createElement("input");inp.type="search";inp.placeholder="Exact username";inp.maxLength=16;inp.autocomplete="off";inp.value=A.username;inp.setAttribute("aria-label","Username to look up");
  var go2=btn("Look up","primary",function(){A.username=inp.value.trim();lookup()});inp.onkeydown=function(e){if(e.key==="Enter"){A.username=inp.value.trim();lookup()}};bar.appendChild(inp);bar.appendChild(go2);body.appendChild(bar);
  var o=A.overview;if(!o)return;
  var head=el("div","bar");head.appendChild(el("b","",o.username||A.username));if(o.target_is_owner)head.appendChild(chip("Owner",true));else if(o.target_is_admin)head.appendChild(chip("Administrator",true));body.appendChild(head);
  var chips=el("div","adm-chips");chips.appendChild(chip(o.email_verified?"Email verified":"Email not verified",o.email_verified));chips.appendChild(chip(o.authenticator_enabled?"Authenticator enabled":"No authenticator",o.authenticator_enabled));
  var rc=o.recovery_code||{};chips.appendChild(chip(!rc.exists?"No recovery code":rc.status==="active"?"Recovery code active"+(rc.locked?" (locked)":""):rc.status==="used"?"Recovery code used":"Recovery code replaced",rc.exists&&rc.status==="active"));
  chips.appendChild(chip(o.security_question&&o.security_question.enabled?"Security question set":"No security question",o.security_question&&o.security_question.enabled));
  if(o.restriction&&o.restriction.restricted)chips.appendChild(chip("Cooldown until "+when(o.restriction.until),false));body.appendChild(chips);
  // pending / recent requests
  (o.requests||[]).forEach(function(q){
   var open=q.status==="pending_owner_approval"||q.status==="approved"||q.status==="email_sent";
   var d=el("div","adm-preview"),t=el("div","bar");t.appendChild(el("b","",(q.kind==="mfa_reset"?"Authenticator reset":"Password reset")+" · "+q.status.replace(/_/g," ")));d.appendChild(t);
   d.appendChild(el("p","note","Opened "+when(q.created_at)+(q.completed_at?" · completed "+when(q.completed_at):"")+(open?" · expires "+when(q.expires_at):"")));
   if(open){var c=el("div","bar");
    if(q.status==="pending_owner_approval"){if(perms&&perms.is_owner){var ap=btn("Approve (owner)","primary",function(){act("approve_recovery",q.id,ap)});c.appendChild(ap)}else c.appendChild(el("span","note","Waiting for the owner to approve."))}
    if(q.status==="approved"||q.status==="email_sent"){var rs=btn("Resend reset email","ghost",function(){act("resend_recovery",q.id,rs)});c.appendChild(rs)}
    var cn=btn("Cancel request","danger",function(){act("cancel_recovery",q.id,cn)});c.appendChild(cn);d.appendChild(c)}
   body.appendChild(d)});
  // initiate form
  if(!o.target_is_owner){
   var form=el("div","adm-preview");form.appendChild(el("b","","Start recovery"));
   form.appendChild(el("p","note","The player gives you their recovery code"+(o.security_question&&o.security_question.enabled?" and the answer to their security question":"")+". The server checks them; you never see the stored values. The code can be used once. Nothing is signed in by this: the player receives a password-reset email at the address on the account, and all existing sessions are signed out."));
   var cf=field("Recovery code from the player","password",{max:40,ac:"off",ph:"XXXX-XXXX-XXXX-XXXX"}),af=null;form.appendChild(cf.wrap);
   if(o.security_question&&o.security_question.enabled){form.appendChild(el("p","","Ask the player: "+o.security_question.question));af=field("Their answer","password",{max:100,ac:"off"});form.appendChild(af.wrap)}
   var go3=btn("Verify and start recovery","primary",async function(){
    if(!cf.input.value){say("Enter the recovery code the player gave you.",true);return}
    var yes=await K.confirm("This signs the player out everywhere and sends a password-reset email to the address on the account"+(o.authenticator_enabled?". Because they have an authenticator, the owner must approve before anything changes.":"."),{title:"Start account recovery?",danger:true,confirmLabel:"Start recovery"});if(!yes)return;
    var code=cf.input.value,ans=af?af.input.value:"";cf.input.value="";if(af)af.input.value="";
    say("Verifying…");go3.disabled=true;
    try{var out=await S.adminCall({action:"initiate_recovery",username:A.username,recoveryCode:code,securityAnswer:ans});
     say(out.state==="pending_owner_approval"?out.message:"Recovery started. Reset email sent to "+(out.email_hint||"the account address")+"; "+out.sessions_revoked+" session(s) signed out.");await lookup(true)}
    catch(e){say(e.message,true)}finally{go3.disabled=false;code=ans=null}});
   form.appendChild(go3);body.appendChild(form)}
  // audit
  var ah=el("div","bar");ah.appendChild(el("b","","Recovery and security audit"));ah.appendChild(btn("Refresh","ghost",function(){loadAudit()}));body.appendChild(ah);
  var list=el("div","sec-list");(A.audit||[]).forEach(function(a){var d=el("div","sec-note");d.appendChild(el("b","",a.event_type.replace(/_/g," ")+" — "+a.outcome));d.appendChild(el("p","note",when(a.created_at)+(a.admin_id?" · by an administrator":"")));list.appendChild(d)});
  if(!(A.audit||[]).length)list.appendChild(el("p","note","No audit records yet."));body.appendChild(list)}
 async function lookup(keep){
  if(!/^[A-Za-z0-9_]{3,16}$/.test(A.username)){say("Enter a valid username.",true);return}
  say("Looking up…");
  try{var out=await S.adminCall({action:"lookup",username:A.username});A.overview=out.overview;say(keep?msg.textContent:"");await loadAudit(true)}
  catch(e){A.overview=null;A.audit=null;say(e.message,true);draw()}}
 async function loadAudit(quiet){try{var out=await S.adminCall({action:"audit",username:A.username});A.audit=out.audit}catch(e){if(!quiet)say(e.message,true)}draw()}
 async function act(action,id,button){
  var ok=await K.confirm(action==="approve_recovery"?"Approve this recovery? The authenticator will be removed and a password-reset email sent to the player.":action==="cancel_recovery"?"Cancel this recovery request?":"Send the reset email again?",{title:"Please confirm",danger:action!=="resend_recovery",confirmLabel:"Confirm"});if(!ok)return;
  button.disabled=true;say("Working…");
  try{var out=await S.adminCall({action:action,requestId:id});say(action==="cancel_recovery"?"Request cancelled.":"Done. Reset email sent to "+(out.email_hint||"the account address")+".");await lookup(true)}
  catch(e){say(e.message,true);button.disabled=false}}
 draw();return p}

function onAuth(session){st.signed=!!session;if(!session){st.status=st.sessions=st.notes=null;st.factors=[];render();return}injectAuthButtons();if(r.UIKit&&r.UIKit.current&&r.UIKit.current()==="settings")loadAll()}
function onShow(){injectAuthButtons();loadAll()}

function start(){
 injectAuthButtons();render();
 if(r.Cloud&&r.Cloud.isConfigured()){
  r.Cloud.onAuthChange(function(session){setTimeout(function(){onAuth(session)},0)});
  try{S.onRecovery(promptNewPassword)}catch(_){}
 }}
r.SecurityUI={onShow:onShow,promptMfa:promptMfa,adminPanel:adminPanel,reload:loadAll};
start();
})(window);
