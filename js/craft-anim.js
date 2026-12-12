// Pass 2.3 five-petal crafting animation. PRESENTATION ONLY: it replays a result the server has already decided and committed.
// It never talks to the network, never decides an outcome, and skipping it never cancels or reverses a finished craft.
// Original code and artwork (CSS transforms + Web Animations; no canvas, no blur/filter, at most ~12 particles).
(function(r){
"use strict";
var X=r.CraftLogic,KEY="florr.craftAnim.v1",MODES=X.ANIM_MODES,LIM=X.ANIM_LIMITS;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined&&text!==null)e.textContent=text;return e}
function getMode(){try{var v=localStorage.getItem(KEY);if(MODES.indexOf(v)>=0)return v}catch(_){}return"normal"}
function setMode(m){if(MODES.indexOf(m)<0)return;try{localStorage.setItem(KEY,m)}catch(_){}}
function reduced(){return!!(r.Settings&&Settings.reduced&&Settings.reduced())}
function canAnimate(){return typeof Element!=="undefined"&&typeof Element.prototype.animate==="function"}
function color(rarity){var C=r.CONFIG;return(C&&C.colors&&C.colors[rarity])||"#999"}

// One petal icon (the REAL input petal: its own icon, rarity colour, finish marker).
function petal(f,cls){
 var d=el("div","ca-p"+(cls?" "+cls:""));d.setAttribute("data-card",f.cardId||"");d.setAttribute("data-petal",f.petalId);
 d.style.setProperty("--c",color(f.rarity));if(f.finish&&f.finish!=="Normal")d.setAttribute("data-finish",f.finish);
 var i=el("div","ca-pi"),img=document.createElement("img");img.src="icons/"+f.petalId+".png";img.alt="";img.width=48;img.height=48;img.decoding="async";
 i.appendChild(img);d.appendChild(i);return d}

function create(host,opts){
 opts=opts||{};var mode=opts.mode||getMode(),skipped=false,running=false,destroyed=false,running_anims=[],skipWaiters=[],log=[];
 var root=el("div","ca-stage"),hud=el("div","ca-hud"),title=el("div","ca-title","Attempt 0 / 0"),bar=el("div","ca-bar"),fill=el("i"),stats=el("div","ca-stats");
 bar.appendChild(fill);bar.setAttribute("role","progressbar");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax","100");
 hud.appendChild(title);hud.appendChild(bar);hud.appendChild(stats);
 var arena=el("div","ca-arena"),glow=el("div","ca-glow"),ring=el("div","ca-ring"),flash=el("div","ca-flash"),out=el("div","ca-out"),pfx=el("div","ca-fx");
 arena.appendChild(glow);arena.appendChild(ring);arena.appendChild(pfx);arena.appendChild(flash);arena.appendChild(out);
 var pool=el("div","ca-pool"),poolCount=el("span","ca-pool-n"),poolSurv=el("span","ca-pool-s");pool.appendChild(el("span","ca-pool-l","Pool"));pool.appendChild(poolCount);pool.appendChild(poolSurv);
 var msg=el("div","ca-msg");msg.setAttribute("aria-live","polite");
 root.appendChild(hud);root.appendChild(arena);root.appendChild(pool);root.appendChild(msg);host.innerHTML="";host.appendChild(root);

 function track(a){running_anims.push(a);return a}
 function anim(node,frames,o){
  if(!canAnimate()||skipped)return Promise.resolve();
  var a=track(node.animate(frames,Object.assign({fill:"forwards"},o)));
  return a.finished.then(function(){},function(){})}
 function wait(ms){if(skipped||ms<=0)return Promise.resolve();return new Promise(function(res){var t=setTimeout(function(){done()},ms);function done(){clearTimeout(t);var i=skipWaiters.indexOf(done);if(i>=0)skipWaiters.splice(i,1);res()}skipWaiters.push(done)})}
 function clearArena(){running_anims.forEach(function(a){try{a.cancel()}catch(_){}});running_anims=[];ring.innerHTML="";pfx.innerHTML="";out.innerHTML="";glow.style.opacity="0";flash.style.opacity="0";out.style.opacity="0"}

 var S={n:0,total:0,succ:0,fail:0,dead:0,origLeft:0,survivors:[]};
 function setHud(){
  title.textContent="Attempt "+S.n+" / "+S.total;var pct=S.total?Math.round(S.n*100/S.total):0;fill.style.width=pct+"%";bar.setAttribute("aria-valuenow",String(pct));
  stats.textContent="";[["✔ "+S.succ,"ok"],["✖ "+S.fail,"bad"],["Destroyed "+S.dead,""],["Left over "+(S.origLeft+S.survivors.length),""]].forEach(function(p){stats.appendChild(el("span",p[1],p[0]))});
  poolCount.textContent=S.origLeft+" unused";poolSurv.innerHTML="";
  S.survivors.slice(-8).forEach(function(f){var c=el("span","ca-chip");c.style.setProperty("--c",color(f.rarity));var i=document.createElement("img");i.src="icons/"+f.petalId+".png";i.alt="";i.width=22;i.height=22;c.appendChild(i);poolSurv.appendChild(c)});
  if(S.survivors.length>8)poolSurv.appendChild(el("span","ca-more","+"+(S.survivors.length-8)));
  if(S.survivors.length)poolSurv.title=S.survivors.length+" survivor(s) waiting to be reused";
 }
 function absorb(a){ // update the running totals from one (already server-decided) attempt
  var survIn=(a.survivorInputIds||[]),used=a.inputs.length-survIn.length;S.origLeft-=used;
  S.survivors=S.survivors.filter(function(f){return survIn.indexOf(f.cardId)<0});
  if(a.success)S.succ++;else{S.fail++;S.dead+=a.destroyed.length;S.survivors=S.survivors.concat(a.returned)}
  S.n=a.n}

 function layout(){var R=arena.clientWidth*0.36;return R}
 function placePetals(group,survIds,multipliers){
  var pos=X.ringPositions(5,36),nodes=[];
  group.forEach(function(f,i){var p=petal(f,survIds.indexOf(f.cardId)>=0?"surv":"");p.style.left=(50+pos[i].x)+"%";p.style.top=(50+pos[i].y)+"%";p.setAttribute("data-angle",String(pos[i].angle));
   if(multipliers){var badge=el("span","ca-multiplier","×"+multipliers[i]);badge.setAttribute("aria-label",multipliers[i]+" petals represented");p.appendChild(badge)}
   ring.appendChild(p);nodes.push(p)});
  return nodes}
 function spin(tl){
  var nodes=Array.prototype.slice.call(ring.querySelectorAll(".ca-pi")),T=tl.spinTurns*360,phases=[["spin-slow",tl.spinSlow,90,"linear"],["spin-accel",tl.spinAccel,T*0.25,"ease-in"],["spin-fast",tl.spinFast,T*0.5-90,"linear"],["spin-decel",tl.spinDecel,T*0.25,"ease-out"]],acc=0;
  var chain=Promise.resolve();
  phases.forEach(function(ph){chain=chain.then(function(){
   if(skipped)return;log.push(ph[0]);var from=acc,to=acc+ph[2];acc=to;
   var a=anim(ring,[{transform:"rotate("+from+"deg)"},{transform:"rotate("+to+"deg)"}],{duration:ph[1],easing:ph[3]});
   nodes.forEach(function(n){anim(n,[{transform:"rotate("+(-from)+"deg)"},{transform:"rotate("+(-to)+"deg)"}],{duration:ph[1],easing:ph[3]})});
   return a})});
  return chain}

 function particles(node,n){ // tiny, capped: transform+opacity only
  var rect=node.getBoundingClientRect(),ar=arena.getBoundingClientRect(),cx=rect.left-ar.left+rect.width/2,cy=rect.top-ar.top+rect.height/2;
  for(var i=0;i<n&&pfx.children.length<LIM.maxParticles;i++){
   var s=el("i","ca-spark");s.style.left=cx+"px";s.style.top=cy+"px";pfx.appendChild(s);
   var ang=Math.random()*6.283,dist=18+Math.random()*26;
   anim(s,[{transform:"translate(0,0) scale(1)",opacity:.95},{transform:"translate("+Math.cos(ang)*dist+"px,"+Math.sin(ang)*dist+"px) scale(.2)",opacity:0}],{duration:520,easing:"ease-out"})}}

 function playAttempt(a,m,total,index){
  var tl=X.animTimeline(m,reduced());S.n=a.n;
  var survIds=a.survivorInputIds||[];
  if(m==="instant"){absorb(a);setHud();return Promise.resolve()}
  clearArena();setHud();
  var nodes=placePetals(a.inputs,survIds);
  if(r.Sfx)Sfx.play("click");
  var p=Promise.resolve();
  if(tl.reduced){ // reduced motion: short fade, no spinning
   log.push("reduced-fade");
   nodes.forEach(function(n){anim(n,[{opacity:0},{opacity:1}],{duration:tl.reveal})});
   return p.then(function(){return wait(tl.reveal+tl.gap)}).then(function(){return reveal(a,nodes,tl)});
  }
  return p.then(function(){log.push("enter");
    nodes.forEach(function(n,i){var surv=survIds.indexOf(a.inputs[i].cardId)>=0;anim(n,[{transform:"translate(-50%,-50%) translate(0,"+(surv?150:210)+"%) scale(.35)",opacity:0},{transform:"translate(-50%,-50%) translate(0,0) scale(1)",opacity:1}],{duration:tl.enter,delay:i*Math.round(tl.enter/12),easing:"cubic-bezier(.2,.8,.3,1)"})});
    return wait(tl.enter+Math.round(tl.enter/3))})
  .then(function(){if(skipped)return;log.push("glow");return anim(glow,[{opacity:0,transform:"translate(-50%,-50%) scale(.4)"},{opacity:1,transform:"translate(-50%,-50%) scale(1)"}],{duration:tl.glow})})
  .then(function(){return spin(tl)})
  .then(function(){if(skipped)return;log.push("pause");return wait(tl.pause)})
  .then(function(){return reveal(a,nodes,tl)});
 }
 function reveal(a,nodes,tl){
  if(skipped)return Promise.resolve();
  var R=layout(),pos=X.ringPositions(5,1),pr=[];
  if(a.success){
   log.push("reveal-success");
   nodes.forEach(function(n,i){pr.push(anim(n,[{transform:"translate(-50%,-50%) translate(0,0) scale(1)",opacity:1},{transform:"translate(-50%,-50%) translate("+(-pos[i].x*R)+"px,"+(-pos[i].y*R)+"px) scale(.2)",opacity:0}],{duration:Math.round(tl.reveal*0.55),easing:"ease-in"}))});
   return Promise.all(pr).then(function(){
    if(skipped)return;
    anim(flash,[{opacity:0,transform:"translate(-50%,-50%) scale(.3)"},{opacity:.95,transform:"translate(-50%,-50%) scale(1.1)",offset:.35},{opacity:0,transform:"translate(-50%,-50%) scale(1.6)"}],{duration:Math.round(tl.reveal*0.6)});
    out.innerHTML="";var c=r.UIKit?UIKit.card(a.resultCard,false):el("div");c.classList.add("ca-result");out.appendChild(c);
    if(r.Sfx)Sfx.play("craftOk");
    msg.textContent="Success! You received 1 "+a.resultCard.rarity+" "+(r.UIKit&&UIKit.byId[a.resultCard.petalId]?UIKit.byId[a.resultCard.petalId].name:a.resultCard.petalId)+(a.resultCard.finish!=="Normal"?" ("+a.resultCard.finish+")":"")+".";
    return anim(out,[{opacity:0,transform:"translate(-50%,-50%) scale(.6)"},{opacity:1,transform:"translate(-50%,-50%) scale(1)"}],{duration:Math.round(tl.reveal*0.6),easing:"cubic-bezier(.2,.9,.3,1.2)"}).then(function(){return wait(tl.gap)})
   })
  }
  log.push("reveal-failure");
  var dset={};a.destroyed.forEach(function(f){dset[f.cardId]=1});
  var per=Math.max(1,Math.floor(LIM.maxParticles/Math.max(1,a.destroyed.length)));
  nodes.forEach(function(n,i){
   var id=a.inputs[i].cardId;
   if(dset[id]){pr.push(anim(n,[{transform:"translate(-50%,-50%) translate(0,0) scale(1)",opacity:1},{transform:"translate(-50%,-50%) translate(4px,0) scale(1.05)",opacity:1,offset:.25},{transform:"translate(-50%,-50%) translate(-4px,0) scale(1)",opacity:1,offset:.5},{transform:"translate(-50%,-50%) translate(0,0) scale(.3)",opacity:0}],{duration:tl.reveal}));particles(n,per)}
   else pr.push(anim(n,[{transform:"translate(-50%,-50%) translate(0,0) scale(1)",opacity:1},{transform:"translate(-50%,-50%) translate(0,"+(R*1.6)+"px) scale(.5)",opacity:0}],{duration:Math.round(tl.reveal*1.1),delay:Math.round(tl.reveal*0.3),easing:"ease-in"}))});
  if(r.Sfx)Sfx.play("craftFail");
  var d=a.destroyed.length,s=a.returned.length;
  msg.textContent="Failed — "+d+" petal"+(d===1?"":"s")+" destroyed, "+s+" survived and return"+(s===1?"s":"")+" to the pool.";
  return Promise.all(pr).then(function(){return wait(tl.gap)});
 }

 function play(result,o){
  o=o||{};if(running)return Promise.resolve();running=true;skipped=false;log.length=0;
  var attempts=result.attempts||[],sm=result.summary||{},total=Number(sm.requested)||0,first=attempts[0];
  S={n:Number(sm.attempts)||attempts.length,total:Number(sm.attempts)||attempts.length,succ:Number(sm.successes)||0,fail:Number(sm.failures)||0,dead:Number(sm.destroyed)||0,origLeft:Number(sm.leftovers)||0,survivors:[]};
  title.textContent="Crafting "+total.toLocaleString()+" petals";
  fill.style.width="100%";bar.setAttribute("aria-valuenow","100");
  stats.textContent="";[["✔ "+S.succ,"ok"],["✖ "+S.fail,"bad"],["Destroyed "+S.dead,""],["Left over "+S.origLeft,""]].forEach(function(v){stats.appendChild(el("span",v[1],v[0]))});
  poolCount.textContent=S.origLeft+" unused";poolSurv.innerHTML="";msg.textContent="";
  if(!first||!first.inputs||first.inputs.length!==5||mode==="instant"||!canAnimate()){
   clearArena();msg.textContent="Done: "+sm.successes+" succeeded, "+sm.failures+" failed, "+sm.destroyed+" destroyed, "+sm.leftovers+" left over.";
   running=false;if(o.onDone)o.onDone();return Promise.resolve()
  }
  var multipliers=X.quantityMultipliers(total);
  var tl=X.animTimeline(mode,reduced()),nodes;
  clearArena();nodes=placePetals(first.inputs,[],multipliers);
  if(r.Sfx)Sfx.play("click");
  var chain=Promise.resolve();
  if(tl.reduced){
   log.push("reduced-fade");nodes.forEach(function(n){anim(n,[{opacity:0},{opacity:1}],{duration:tl.reveal})});
   chain=wait(tl.reveal+tl.gap);
  }else{
   chain=Promise.resolve().then(function(){log.push("enter");nodes.forEach(function(n,i){anim(n,[{transform:"translate(-50%,-50%) translate(0,210%) scale(.35)",opacity:0},{transform:"translate(-50%,-50%) translate(0,0) scale(1)",opacity:1}],{duration:tl.enter,delay:i*Math.round(tl.enter/12),easing:"cubic-bezier(.2,.8,.3,1)"})});return wait(tl.enter+Math.round(tl.enter/3))})
    .then(function(){if(skipped)return;log.push("glow");return anim(glow,[{opacity:0,transform:"translate(-50%,-50%) scale(.4)"},{opacity:1,transform:"translate(-50%,-50%) scale(1)"}],{duration:tl.glow})})
    .then(function(){if(skipped)return;return spin(tl)})
    .then(function(){if(skipped)return;log.push("pause");return wait(tl.pause)})
    .then(function(){if(skipped)return;log.push("aggregate-reveal");var R=layout(),pos=X.ringPositions(5,1),jobs=[];nodes.forEach(function(n,i){jobs.push(anim(n,[{transform:"translate(-50%,-50%) scale(1)",opacity:1},{transform:"translate(-50%,-50%) translate("+(-pos[i].x*R)+"px,"+(-pos[i].y*R)+"px) scale(.2)",opacity:0}],{duration:Math.round(tl.reveal*.65),easing:"ease-in"}))});return Promise.all(jobs).then(function(){if(skipped)return;return anim(flash,[{opacity:0,transform:"translate(-50%,-50%) scale(.3)"},{opacity:.9,transform:"translate(-50%,-50%) scale(1.1)",offset:.35},{opacity:0,transform:"translate(-50%,-50%) scale(1.6)"}],{duration:Math.round(tl.reveal*.6)})})})
    .then(function(){return wait(tl.gap)});
  }
  return chain.then(function(){
   clearArena();title.textContent="Crafting complete";
   msg.textContent=(skipped?"Skipped — ":"")+"Done: "+sm.successes+" succeeded, "+sm.failures+" failed, "+sm.destroyed+" destroyed, "+sm.leftovers+" left over.";
   running=false;if(o.onDone)o.onDone()
  }).catch(function(){running=false;throw new Error("Craft animation failed")})
 }
 function skip(){if(!running)return;skipped=true;running_anims.forEach(function(a){try{a.finish()}catch(_){}});skipWaiters.slice().forEach(function(f){f()})}
 return{el:root,play:play,skip:skip,setMode:function(m){if(MODES.indexOf(m)>=0)mode=m},getMode:function(){return mode},isRunning:function(){return running},log:log,destroy:function(){destroyed=true;skipped=true;skip();if(root.parentNode)root.parentNode.removeChild(root)}}
}
r.CraftAnim={create:create,getMode:getMode,setMode:setMode,petal:petal,MODES:MODES};
})(window);
