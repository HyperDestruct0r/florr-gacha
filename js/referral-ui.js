// Pass 2.0 Referral panel (Profile page). Presentation only: code, progress and reward status are read from referral_get_state().
(function(){
var K=Kit,el=K.el,C=CONFIG,R=C.referral,$=function(i){return document.getElementById(i)};
var S={data:null,loading:false,error:null};
function signed(){return window.UIKit&&UIKit.isSigned()}
function pendingNote(){
 var n=$("refPending");if(!n)return;var c=window.Referral&&Referral.pending();
 n.hidden=!(c&&!signed());n.textContent=(c&&!signed())?"You were invited with code "+c+". It is applied automatically if you create a new account here. Existing accounts cannot be attributed.":"";
}
function copy(text,btn){
 function ok(){K.toast("Referral link copied.","success");if(btn){var t=btn.textContent;btn.textContent="Copied";setTimeout(function(){btn.textContent=t},1400)}}
 function fallback(){var i=$("refLink");if(!i)return;i.focus();i.select();try{document.execCommand("copy")?ok():K.toast("Press Ctrl+C to copy the link.","info")}catch(_){K.toast("Press Ctrl+C to copy the link.","info")}}
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,fallback);else fallback();
}
function prog(n,req){var w=Math.min(100,Math.round(100*(n||0)/(req||R.requiredOpenings))),b=el("div","bar2 ref-bar"),f=el("i");f.style.width=w+"%";b.appendChild(f);b.setAttribute("role","progressbar");b.setAttribute("aria-valuemin","0");b.setAttribute("aria-valuemax",String(req));b.setAttribute("aria-valuenow",String(n||0));return b}
function chip(text,cls){return el("span","ref-chip "+(cls||""),text)}
function rewardText(r){return r.count+" Standard Bonus Pack"+(r.count===1?"":"s")}
function render(){
 var box=$("refBody"),panel=$("referralPanel");if(!box||!panel)return;
 panel.hidden=!signed();pendingNote();if(!signed())return;
 box.innerHTML="";
 if(S.loading&&!S.data){box.appendChild(el("p","note","Loading your referral link…"));return}
 if(S.error&&!S.data){box.appendChild(K.errorBox("Could not load referrals: "+S.error,function(){load()}));return}
 var d=S.data;if(!d)return;
 var link=Referral.link(R.baseUrl,d.code);
 var row=el("div","ref-linkrow"),inp=el("input");inp.type="text";inp.readOnly=true;inp.id="refLink";inp.value=link;inp.setAttribute("aria-label","Your referral link");
 var cp=el("button","primary","Copy link");cp.type="button";cp.id="refCopy";cp.onclick=function(){copy(link,cp)};
 row.appendChild(inp);row.appendChild(cp);box.appendChild(row);
 box.appendChild(el("p","note","Your code: "+d.code));
 box.appendChild(el("p","note","When a friend joins with your link and completes "+d.required_openings+" successful pack openings (regenerating Free or purchased packs; bonus packs don't count), you get "+rewardText(d.inviter_reward)+" and they get "+rewardText(d.friend_reward)+". Rewards are added to your Bonus Packs automatically."));
 if(d.invited_by){
  var m=d.invited_by,card=el("div","ref-mine");
  card.appendChild(el("h4","","You were invited"+(m.inviter_username?" by "+m.inviter_username:"")));
  card.appendChild(prog(m.qualifying_openings,m.required));
  card.appendChild(el("p","note",m.rewarded?"Milestone reached: you received "+rewardText(m.reward)+".":m.qualifying_openings+" / "+m.required+" qualifying openings. Reach "+m.required+" to receive "+rewardText(m.reward)+"."));
  box.appendChild(card);
 }
 box.appendChild(el("h4","ref-h","Friends you invited ("+d.invited_count+" · "+d.qualified_count+" qualified)"));
 if(!d.referrals.length){box.appendChild(el("p","note","No one has joined with your link yet."));return}
 var list=el("div","ref-list");
 d.referrals.forEach(function(x){
  var r=el("div","ref-row"),top=el("div","ref-top");
  top.appendChild(el("b","",x.username||"New player"));
  top.appendChild(chip(x.qualified?"Qualified":"In progress",x.qualified?"ok":""));
  top.appendChild(chip(x.rewarded?"Reward issued":"Reward pending",x.rewarded?"gold":""));
  r.appendChild(top);r.appendChild(prog(x.qualifying_openings,x.required));
  r.appendChild(el("span","note",x.qualifying_openings+" / "+x.required+" qualifying openings"+(x.rewarded?" · you received "+rewardText(x.reward):"")));
  list.appendChild(r);
 });
 box.appendChild(list);
}
async function load(opts){
 if(!window.Cloud||!Cloud.isConfigured()||!signed())return;
 if(S.loading)return;S.loading=true;if(!opts||!opts.quiet)render();
 try{S.data=await Cloud.referralState();S.error=null}catch(e){S.error=e.message||"Could not load referrals."}
 S.loading=false;render();
}
function onShow(){render();load({quiet:!!S.data})}
function onState(){if(UIKit.current()==="profile")load({quiet:true})}
function onAuth(){if(!signed()){S.data=null;S.error=null}render()}
window.ReferralUI={onShow:onShow,onState:onState,onAuth:onAuth,reload:load,getState:function(){return S.data}};
document.addEventListener("DOMContentLoaded",pendingNote);
})();
