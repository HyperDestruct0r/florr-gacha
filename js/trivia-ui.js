// Pass 1.9A Trivia UI: landing/cooldown, question, result + reward choice, statistics, history, reporting.
// Presentation only: every question, grade, cooldown, daily count, reward and statistic comes from the server (Cloud.trivia* RPCs).
// All server text is inserted as plain text nodes.
(function(){
var K=Kit,el=K.el,fmt=K.fmt,C=CONFIG,TC=C.trivia,T=Trivia,$=function(i){return document.getElementById(i)};
// stage: idle | question | result | claimed   (result/claimed are the screens right after answering / claiming)
var S={data:null,loading:null,error:null,offset:0,tab:"play",stage:"idle",selected:null,busy:false,result:null,claim:null,
  history:{items:[],cursor:null,loaded:false,loading:false},tick:null,reloadAt:0};
function nowMs(){return Date.now()+S.offset}
function reduced(){return window.Settings&&Settings.reduced()}

// ---------------- loading ----------------
async function load(opts){
 opts=opts||{};if(!window.Cloud||!Cloud.isConfigured()||!UIKit.isSigned())return null;
 if(S.loading)return S.loading;
 S.loading=(async function(){
  try{
   var d=await Cloud.triviaState();if(!d||typeof d.server_time==="undefined")throw new Error("Trivia is not available yet. Run the Pass 1.9A database migration, then reload.");
   S.data=d;S.error=null;S.offset=Date.parse(d.server_time)-Date.now();
   if(S.stage!=="result"&&S.stage!=="claimed"){
    if(d.active_question){S.stage="question"}
    else if(d.pending_reward){S.stage="result";S.result={attempt:d.pending_reward.attempt,reward_offer:d.pending_reward.reward_offer,replayed:true}}
    else S.stage="idle"}
   if(d.economy&&window.ShopUI&&typeof d.economy.balance==="number")ShopUI.setBalance(d.economy.balance);
  }catch(e){S.error=e.message||"Could not load Trivia.";if(!opts.quiet)K.toast(S.error,"error")}
  finally{S.loading=null}
  render();return S.data})();
 return S.loading;
}

// ---------------- rendering ----------------
function chip(text,cls){return el("span","triv-chip "+(cls||""),text)}
function clear(n){while(n.firstChild)n.removeChild(n.firstChild);return n}
function stat(label,value,sub){var d=el("div","triv-stat");d.appendChild(el("span","note",label));d.appendChild(el("b","",value));if(sub)d.appendChild(el("span","note",sub));return d}

function render(){
 var page=$("trivia");if(!page)return;
 var signed=UIKit.isSigned();$("trivSignedOut").hidden=signed;$("trivBody").hidden=!signed;
 if(!signed){var b=el("button","primary","Sign in");b.type="button";b.onclick=function(){UIKit.show("profile")};var box=clear($("trivEmpty"));box.appendChild(K.empty("trivia","Sign in to play Trivia","Questions, rewards and statistics belong to your account.",b));return}
 renderTabs();
 var ld=clear($("trivLoading"));
 if(S.error&&!S.data)ld.appendChild(K.errorBox("Could not load Trivia: "+S.error,function(){load()}));
 else if(!S.data)ld.appendChild(K.spinner("Loading Trivia…"));
 $("trivPlay").hidden=S.tab!=="play";$("trivStats").hidden=S.tab!=="stats";$("trivHistory").hidden=S.tab!=="history";
 if(!S.data)return;
 if(S.tab==="play")renderPlay();else if(S.tab==="stats")renderStats();else renderHistory();
}
function renderTabs(){
 var box=$("trivTabs");if(!box.firstChild){
  [["play","Play"],["stats","Statistics"],["history","History"]].forEach(function(t){var b=el("button","",t[1]);b.type="button";b.dataset.tv=t[0];b.setAttribute("role","tab");box.appendChild(b)})}
 Array.prototype.forEach.call(box.children,function(b){var on=b.dataset.tv===S.tab;b.classList.toggle("on",on);b.setAttribute("aria-selected",on?"true":"false")});
}

// ---- Play tab ----
function renderPlay(){
 var root=clear($("trivPlay"));
 root.appendChild(dashboard());
 if(S.stage==="question"&&S.data.active_question)root.appendChild(questionPanel(S.data.active_question));
 else if(S.stage==="result"&&S.result)root.appendChild(resultPanel());
 else if(S.stage==="claimed"&&S.claim)root.appendChild(claimedPanel());
}
function dashboard(){
 var d=S.data,a=d.availability||{},st=d.stats||{},blk=T.describeBlock(d,nowMs()),p=el("div","panel triv-dash");
 var head=el("div","triv-status "+blk.kind);
 head.appendChild(K.icon(blk.kind==="ready"||blk.kind==="active"||blk.kind==="claim"?"trivia":(blk.kind==="cooldown"||blk.kind==="daily"?"clock":"info")));
 var txt=el("div","triv-status-text"),h=el("b","",blk.title);h.id="trivStatusTitle";txt.appendChild(h);var sub=el("span","note",blk.text);sub.id="trivStatusText";txt.appendChild(sub);head.appendChild(txt);
 var act=el("div","triv-status-act");
 if(S.stage==="idle"){
  var go=el("button","primary",d.can_request?"Start question":"Start question");go.type="button";go.id="trivStart";go.disabled=!d.can_request||S.busy;go.onclick=startQuestion;act.appendChild(go)}
 head.appendChild(act);p.appendChild(head);
 var daily=a.daily_answered||0,lim=a.daily_limit||0,pct=lim?Math.min(100,Math.round(100*daily/lim)):0;
 var bar=el("div","triv-daily");
 var row=el("div","triv-daily-row");row.appendChild(el("span","",daily+" / "+lim+" answered today"));row.appendChild(el("span","note",(a.daily_remaining||0)+" remaining · resets 00:00 UTC"));bar.appendChild(row);
 var meter=el("div","meter");meter.setAttribute("role","progressbar");meter.setAttribute("aria-valuemin","0");meter.setAttribute("aria-valuemax",String(lim));meter.setAttribute("aria-valuenow",String(daily));meter.setAttribute("aria-label","Questions answered today");
 var fill=el("i");fill.style.width=pct+"%";meter.appendChild(fill);bar.appendChild(meter);p.appendChild(bar);
 var grid=el("div","triv-stats-mini");
 grid.appendChild(stat("Streak",String(st.current_streak||0),"best "+(st.longest_streak||0)));
 grid.appendChild(stat("Accuracy",st.total_answered?T.percent(st.accuracy):"–",st.total_answered?st.total_correct+" of "+st.total_answered+" correct":"no answers yet"));
 grid.appendChild(stat("Stars earned",fmt(st.stars_earned||0)+" ★"));
 grid.appendChild(stat("Packs earned",fmt(st.packs_earned||0)));
 p.appendChild(grid);
 p.appendChild(el("p","note triv-rules","One attempt per question. Pick a reward when you answer correctly — Stars or an unopened pack."));
 return p;
}

function questionPanel(q){
 var p=el("div","panel triv-q");p.id="trivQuestion";
 var meta=el("div","triv-meta");meta.appendChild(chip(T.difficultyLabel(q.difficulty),"diff-"+q.difficulty));meta.appendChild(chip(q.category,"cat"));if(q.is_test)meta.appendChild(chip("TEST QUESTION","test"));
 p.appendChild(meta);
 var h=el("h2","triv-text",q.question);h.id="trivQText";p.appendChild(h);
 var list=el("div","triv-options");list.setAttribute("role","radiogroup");list.setAttribute("aria-labelledby","trivQText");
 q.options.forEach(function(o,i){
  var b=el("button","triv-opt"+(S.selected===o.id?" on":""));b.type="button";b.setAttribute("role","radio");b.setAttribute("aria-checked",S.selected===o.id?"true":"false");b.dataset.opt=o.id;b.disabled=S.busy;
  b.appendChild(el("span","triv-letter",T.letter(i)));b.appendChild(el("span","triv-opt-text",o.text));
  b.onclick=function(){if(S.busy)return;S.selected=o.id;Array.prototype.forEach.call(list.children,function(x){var on=x.dataset.opt===o.id;x.classList.toggle("on",on);x.setAttribute("aria-checked",on?"true":"false")});sub.disabled=false};
  list.appendChild(b)});
 p.appendChild(list);
 var foot=el("div","triv-foot"),sub=el("button","primary","Submit answer");sub.type="button";sub.id="trivSubmit";sub.disabled=!S.selected||S.busy;sub.onclick=function(){submit(q)};
 foot.appendChild(sub);foot.appendChild(el("span","note","You get one attempt. The answer is checked by the server."));
 foot.appendChild(reportButton(q.question_id,q.attempt_id));
 p.appendChild(foot);return p;
}

function answerList(attempt){
 var list=el("div","triv-options result");
 attempt.options.forEach(function(o,i){
  var isC=o.id===attempt.correct_option_id,isS=o.id===attempt.submitted_option_id;
  var b=el("div","triv-opt"+(isC?" correct":"")+(isS&&!isC?" wrong":""));
  b.appendChild(el("span","triv-letter",T.letter(i)));b.appendChild(el("span","triv-opt-text",o.text));
  var tag=isC?(isS?"Your answer · correct":"Correct answer"):(isS?"Your answer":"");if(tag)b.appendChild(el("span","triv-tag",tag));
  list.appendChild(b)});
 return list;
}

function resultPanel(){
 var r=S.result,a=r.attempt,p=el("div","panel triv-result "+(a.is_correct?"good":"bad"));p.id="trivResult";
 var banner=el("div","triv-banner");banner.setAttribute("role","status");banner.appendChild(K.icon(a.is_correct?"check":"alert"));
 banner.appendChild(el("b","",a.is_correct?"Correct!":"Not quite"));p.appendChild(banner);
 var meta=el("div","triv-meta");meta.appendChild(chip(T.difficultyLabel(a.difficulty),"diff-"+a.difficulty));meta.appendChild(chip(a.category,"cat"));if(a.is_test)meta.appendChild(chip("TEST QUESTION","test"));p.appendChild(meta);
 p.appendChild(el("h2","triv-text",a.question));
 p.appendChild(answerList(a));
 var ex=el("div","triv-explain");ex.appendChild(el("b","","Explanation"));ex.appendChild(el("p","",a.explanation));p.appendChild(ex);
 if(a.is_correct&&a.reward.status==="pending"&&r.reward_offer)p.appendChild(rewardChoice(a,r.reward_offer));
 else if(!a.is_correct)p.appendChild(el("p","note","No reward this time. Your next question will be ready after the cooldown."));
 var foot=el("div","triv-foot");
 if(!(a.is_correct&&a.reward.status==="pending")){var next=el("button","primary","Continue");next.type="button";next.id="trivContinue";next.onclick=done;foot.appendChild(next)}
 foot.appendChild(reportButton(a.question_id,a.attempt_id));p.appendChild(foot);return p;
}

function rewardChoice(a,offer){
 var box=el("div","triv-rewards");box.id="trivRewards";
 box.appendChild(el("h3","","Choose your reward"));box.appendChild(el("p","note","Pick one. Your choice is final once you confirm."));
 var row=el("div","triv-reward-row");
 // Stars
 var st=el("button","triv-reward stars");st.type="button";st.id="trivClaimStars";st.disabled=S.busy;
 var si=el("img");si.src="assets/shop/star.svg";si.alt="";si.width=34;si.height=34;st.appendChild(si);
 st.appendChild(el("b","",fmt(offer.stars)+" ★"));st.appendChild(el("span","note","Stars"));
 st.onclick=function(){claim(a,"stars",fmt(offer.stars)+" Stars")};row.appendChild(st);
 // Pack
 var pk=el("button","triv-reward pack");pk.type="button";pk.id="trivClaimPack";pk.disabled=S.busy||!offer.pack_available;
 var pi=el("img");pi.src="assets/shop/pack-shop.svg";pi.alt="";pi.width=34;pi.height=34;pk.appendChild(pi);
 var label=offer.pack_converts_to_stars?fmt(offer.pack_overflow_stars)+" ★":T.packLabel(offer.pack_type,offer.pack_count);
 pk.appendChild(el("b","",label));
 pk.appendChild(el("span","note",offer.pack_converts_to_stars?"Pack — converted to Stars (your pack inventory is full)":(offer.pack_available?"Unopened pack":"Pack unavailable")));
 pk.onclick=function(){claim(a,"pack",offer.pack_converts_to_stars?fmt(offer.pack_overflow_stars)+" Stars (pack converted because your pack inventory is full)":T.packLabel(offer.pack_type,offer.pack_count))};
 row.appendChild(pk);box.appendChild(row);
 if(!offer.pack_available)box.appendChild(el("p","note warn","You already hold the maximum number of unopened packs, so the pack reward is unavailable right now. Choose Stars, or open some packs first."));
 return box;
}

function claimedPanel(){
 var c=S.claim,a=c.attempt,p=el("div","panel triv-result good");p.id="trivClaimed";
 var banner=el("div","triv-banner");banner.setAttribute("role","status");banner.appendChild(K.icon("check"));
 var msg=c.choice==="stars"?"You received "+fmt(c.stars)+" ★":(c.converted?"Your pack was converted: you received "+fmt(c.stars)+" ★":"You received "+T.packLabel(c.pack_type,c.packs));
 banner.appendChild(el("b","",msg));p.appendChild(banner);
 p.appendChild(el("p","note","Your reward is final. "+(c.choice==="pack"&&!c.converted?"The pack is waiting in your Gacha page.":"Your Star balance has been updated.")));
 var foot=el("div","triv-foot"),next=el("button","primary","Continue");next.type="button";next.id="trivContinue";next.onclick=done;foot.appendChild(next);
 foot.appendChild(reportButton(a.question_id,a.attempt_id));p.appendChild(foot);return p;
}

// ---- Stats tab ----
function renderStats(){
 var root=clear($("trivStats")),st=S.data.stats||{},p=el("div","panel");
 p.appendChild(el("div","panel-head")).appendChild(el("h3","","Your Trivia statistics"));
 var g=el("div","triv-stats-grid");
 g.appendChild(stat("Questions answered",fmt(st.total_answered||0)));g.appendChild(stat("Correct",fmt(st.total_correct||0)));g.appendChild(stat("Incorrect",fmt(st.total_incorrect||0)));
 g.appendChild(stat("Accuracy",st.total_answered?T.percent(st.accuracy):"–"));g.appendChild(stat("Current streak",String(st.current_streak||0)));g.appendChild(stat("Longest streak",String(st.longest_streak||0)));
 g.appendChild(stat("Stars earned",fmt(st.stars_earned||0)+" ★"));g.appendChild(stat("Packs earned",fmt(st.packs_earned||0)));
 p.appendChild(g);root.appendChild(p);
 var q=el("div","panel");q.appendChild(el("div","panel-head")).appendChild(el("h3","","By difficulty"));
 var tb=el("table","triv-table");var hr=el("tr");["Difficulty","Answered","Correct","Accuracy"].forEach(function(x){hr.appendChild(el("th","",x))});tb.appendChild(hr);
 Object.keys(TC.difficulties).forEach(function(k){var d=(st.by_difficulty||{})[k]||{answered:0,correct:0,accuracy:0},tr=el("tr");
  tr.appendChild(el("td","",TC.difficulties[k]));tr.appendChild(el("td","",fmt(d.answered)));tr.appendChild(el("td","",fmt(d.correct)));tr.appendChild(el("td","",d.answered?T.percent(d.accuracy):"–"));tb.appendChild(tr)});
 var wrap=el("div","table-wrap");wrap.appendChild(tb);q.appendChild(wrap);root.appendChild(q);
}

// ---- History tab ----
async function loadHistory(more){
 var H=S.history;if(H.loading)return;H.loading=true;if(!more){H.items=[];H.cursor=null}
 renderHistory();
 try{var r=await Cloud.triviaHistory(TC.historyPageSize,more?H.cursor:null);H.items=H.items.concat(r.items||[]);H.cursor=r.next_cursor||null;H.loaded=true;H.error=null}
 catch(e){H.error=e.message||"Could not load history."}
 finally{H.loading=false}
 renderHistory();
}
function renderHistory(){
 var root=clear($("trivHistory")),H=S.history,p=el("div","panel");p.appendChild(el("div","panel-head")).appendChild(el("h3","","Previous questions"));
 if(!H.loaded&&!H.loading&&!H.error){loadHistory(false);return}
 if(H.error)p.appendChild(K.errorBox(H.error,function(){loadHistory(false)}));
 else if(H.loading&&!H.items.length)p.appendChild(K.spinner("Loading history…"));
 else if(!H.items.length)p.appendChild(K.empty("trivia","No questions answered yet","Your answered questions will appear here."));
 else{
  var list=el("div","triv-history");
  H.items.forEach(function(a){
   var it=el("div","triv-hist "+(a.is_correct?"good":"bad")),top=el("div","triv-hist-top");
   top.appendChild(chip(a.is_correct?"Correct":"Incorrect",a.is_correct?"ok":"bad"));top.appendChild(chip(T.difficultyLabel(a.difficulty),"diff-"+a.difficulty));top.appendChild(chip(a.category,"cat"));
   top.appendChild(el("span","note triv-when",new Date(a.answered_at).toLocaleString()));it.appendChild(top);
   it.appendChild(el("p","triv-hist-q",a.question));
   var yours=T.optionText(a.options,a.submitted_option_id),right=T.optionText(a.options,a.correct_option_id);
   it.appendChild(el("p","note","Your answer: "+yours+(a.is_correct?"":" · Correct answer: "+right)));
   it.appendChild(el("p","note","Reward: "+T.rewardText(a.reward)));
   list.appendChild(it)});
  p.appendChild(list);
  if(H.cursor){var m=el("button","ghost",H.loading?"Loading…":"Load more");m.type="button";m.disabled=H.loading;m.onclick=function(){loadHistory(true)};p.appendChild(m)}
 }
 root.appendChild(p);
}

// ---------------- actions ----------------
function setBusy(v){S.busy=v;if(S.tab==="play")renderPlay()}
async function startQuestion(){
 if(S.busy)return;setBusy(true);
 try{var r=await Cloud.triviaRequest();S.data.active_question=r.question;S.data.availability=r.availability;S.data.blocked_reason="ACTIVE_QUESTION";S.data.can_request=false;S.stage="question";S.selected=null;S.busy=false;render()}
 catch(e){S.busy=false;K.toast(e.message||"Could not start a question.","error");await load({quiet:true})}
}
async function submit(q){
 if(S.busy||!S.selected)return;setBusy(true);
 try{
  var r=await Cloud.triviaAnswer(q.attempt_id,S.selected);
  S.result=r;S.stage="result";S.selected=null;S.data.active_question=null;S.data.availability=r.availability;S.data.stats=r.stats;
  S.data.pending_reward=r.reward_offer?{attempt:r.attempt,reward_offer:r.reward_offer}:null;S.data.blocked_reason=r.reward_offer?"CLAIM_PENDING":"COOLDOWN";S.data.can_request=false;
  S.busy=false;render();
 }catch(e){
  S.busy=false;K.toast(e.message||"Could not submit your answer.","error");
  if(e.code==="ALREADY_ANSWERED"||e.code==="ATTEMPT_NOT_FOUND"||e.code==="DAILY_LIMIT_REACHED"){S.stage="idle";await load({quiet:true})}else render();
 }
}
async function claim(a,choice,label){
 if(S.busy)return;
 var ok=await K.confirm("Claim "+label+"? This choice is final — you cannot switch to the other reward afterwards.",{title:"Confirm reward",confirmLabel:"Claim reward"});
 if(!ok)return;
 setBusy(true);
 try{
  var r=await Cloud.triviaClaim(a.attempt_id,choice);
  S.claim=r;S.stage="claimed";S.data.pending_reward=null;S.data.stats=r.stats;S.data.blocked_reason="COOLDOWN";
  if(window.ShopUI&&typeof r.balance==="number")ShopUI.setBalance(r.balance);
  if(window.UIKit&&UIKit.applyPacks)UIKit.applyPacks({packs:r.packs_free,pack_updated_at:r.pack_updated_at,shop_packs:r.shop_packs});
  S.busy=false;render();K.toast("Reward claimed.","success");
 }catch(e){
  S.busy=false;K.toast(e.message||"Could not claim the reward.","error");
  if(e.code==="PACK_CAP_REACHED"||e.code==="REWARD_ALREADY_CLAIMED"){await load({quiet:true});if(S.data&&S.data.pending_reward)S.result={attempt:S.data.pending_reward.attempt,reward_offer:S.data.pending_reward.reward_offer};render()}else render();
 }
}
function done(){S.stage="idle";S.result=null;S.claim=null;S.history.loaded=false;load({quiet:true})}

function reportButton(questionId,attemptId){
 var b=el("button","ghost small","Report a problem");b.type="button";b.id="trivReport";b.onclick=function(){openReport(questionId,attemptId)};return b;
}
function openReport(questionId,attemptId){
 var box=el("div","triv-report"),sel=el("select","");sel.id="trivReportReason";sel.setAttribute("aria-label","Reason");
 Object.keys(TC.reportReasons).forEach(function(k){var o=el("option","",TC.reportReasons[k]);o.value=k;sel.appendChild(o)});
 var ta=el("textarea","");ta.id="trivReportText";ta.rows=4;ta.maxLength=1000;ta.placeholder="Optional details (required for “Something else”)";ta.setAttribute("aria-label","Details");
 var warn=el("p","note","");box.appendChild(el("p","note","Tell us what is wrong with this question. Reports are reviewed by the game owner."));box.appendChild(sel);box.appendChild(ta);box.appendChild(warn);
 var send=el("button","primary","Send report"),cancel=el("button","ghost","Cancel");send.type=cancel.type="button";
 var m=K.modal({title:"Report this question",cls:"modal-sm",content:box,actions:[cancel,send]});
 cancel.onclick=function(){m.close(false)};
 send.onclick=async function(){
  send.disabled=true;warn.textContent="";
  try{await Cloud.triviaReport(questionId,sel.value,ta.value,attemptId);m.close(true);K.toast("Thanks — your report was sent.","success")}
  catch(e){send.disabled=false;warn.textContent=e.message||"Could not send the report.";warn.classList.add("bad")}
 };
}

// ---------------- live countdowns (no extra requests while a timer is running) ----------------
function tickOnce(){
 var d=S.data;if(!d||document.hidden||UIKit.current()!=="trivia"||S.tab!=="play")return;
 var blk=T.describeBlock(d,nowMs()),t=$("trivStatusTitle"),x=$("trivStatusText");
 if(t&&(blk.kind==="cooldown"||blk.kind==="daily")){t.textContent=blk.title;if(x)x.textContent=blk.text}
 if((blk.kind==="cooldown"||blk.kind==="daily")&&blk.seconds<=0&&Date.now()-S.reloadAt>2500){S.reloadAt=Date.now();load({quiet:true})}
}
function startTick(){stopTick();S.tick=setInterval(tickOnce,1000)}
function stopTick(){if(S.tick){clearInterval(S.tick);S.tick=null}}

// ---------------- page lifecycle ----------------
function onShow(){render();if(!UIKit.isSigned()){stopTick();return}startTick();load({quiet:!!S.data})}
function onState(){if(UIKit.current()==="trivia")load({quiet:true})}
function onSignOut(){S.data=null;S.error=null;S.stage="idle";S.selected=null;S.result=null;S.claim=null;S.history={items:[],cursor:null,loaded:false,loading:false};stopTick();render()}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#trivTabs [data-tv]");if(b){S.tab=b.dataset.tv;render()}});
document.addEventListener("visibilitychange",function(){if(!document.hidden&&UIKit.isSigned()&&S.data&&UIKit.current()==="trivia")load({quiet:true})});
window.TriviaUI={onShow:onShow,onState:onState,onSignOut:onSignOut,reload:load,getState:function(){return S.data}};
})();
