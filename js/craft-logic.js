// Pass 2.3 — pure helpers for the crafting grid, queue, shortcuts, quantity validation and animation timing.
// Presentation/early validation ONLY. The server (craft-bulk + commit_craft_bulk) decides every outcome.
// Kept separate from js/crafting.js, which is unchanged since Pass 1.4. Works as a classic script (window.CraftLogic) and in Node.
(function(root){
"use strict";
// ---------------------------------------------------------------------------------------------
// Pass 2.3 — pure helpers for the grid, queue, shortcuts, quantity validation and animation timing.
// Presentation/early validation ONLY. The server (craft-bulk + commit_craft_bulk) decides every outcome.
// ---------------------------------------------------------------------------------------------
var GRID_RARITIES=["Common","Unusual","Rare","Epic","Legendary","Mythic","Ultra","Super","Eternal"];
// Grid rows come from the petal catalog (sorted alphabetically); columns from the configured rarity order.
// cards: [{id,petalId,rarity,finish}], reserved: array/set of card ids locked by active trades.
// cell.state: "none" (petal has no such rarity) | "empty" (0 owned) | "low" (1-4 owned) | "ready" (>=5, craftable) | "max" (owned, cannot be crafted further)
function gridRarities(cfg){var order=(cfg&&cfg.rarities)||GRID_RARITIES;return order.filter(function(x){return GRID_RARITIES.indexOf(x)>=0})}
function buildGrid(cfg,db,cards,reserved){
 var res={};(reserved||[]).forEach(function(i){res[i]=1});
 var cols=gridRarities(cfg),owned={},have={};
 (cards||[]).forEach(function(c){var k=c.petalId+"|"+c.rarity;(owned[k]=owned[k]||{total:0,reserved:0,ids:[]});owned[k].total++;if(res[c.id])owned[k].reserved++;else owned[k].ids.push(c.id);have[c.petalId]=1});
 var T=cfg.crafting.transitions,n=cfg.crafting.inputCount;
 var petals=db.petals.slice().sort(function(a,b){return a.name.localeCompare(b.name)});
 var rows=petals.map(function(p){
  return{petalId:p.id,name:p.name,owned:!!have[p.id],cells:cols.map(function(r){
   var inCat=p.availableRarities.indexOf(r)>=0,o=owned[p.id+"|"+r]||{total:0,reserved:0,ids:[]},avail=o.ids.length,craftable=!!T[r]&&p.availableRarities.indexOf(T[r].to)>=0&&!p.needsVerification&&p.catalogStatus!=="pending";
   var state=!inCat?"none":!o.total?"empty":!craftable?"max":avail>=n?"ready":"low";
   return{petalId:p.id,rarity:r,inCatalog:inCat,total:o.total,reserved:o.reserved,available:avail,craftable:craftable,toRarity:craftable?T[r].to:null,state:state}})}});
 return{rarities:cols,rows:rows}}
// Quantity input -> {ok,value,error}. Whole numbers only; never rounds; min = inputCount; max = what is available.
function validateQuantity(raw,max,min){
 min=min||5;var s=String(raw===undefined||raw===null?"":raw).trim();
 if(!s)return{ok:false,value:null,error:"Enter how many petals to craft."};
 if(!/^\d+$/.test(s))return{ok:false,value:null,error:"Enter a whole number (digits only)."};
 var v=parseInt(s,10);if(!isFinite(v)||s.length>9)return{ok:false,value:null,error:"That number is too large."};
 if(v<min)return{ok:false,value:v,error:"You need at least "+min+" petals."};
 if(v>max)return{ok:false,value:v,error:max<min?"You do not have "+min+" available petals of this kind.":"You only have "+max+" available."};
 return{ok:true,value:v,error:null}}
// Mouse/keyboard modifiers -> action. Ctrl OR Command (Mac) means "craft now"; Shift means "all".
function shortcut(ev){var now=!!(ev&&(ev.ctrlKey||ev.metaKey)),all=!!(ev&&ev.shiftKey);return{mode:now?"craft":"queue",all:all}}
// ---- queue (pure reducers; the queue only reserves inventory LOGICALLY, the server re-validates everything) ----
// queue: [{petalId,rarity,qty}] (one entry per petal+rarity, merged). avail: function(petalId,rarity)->owned & unreserved-by-trade count.
function queueKey(petalId,rarity){return petalId+"|"+rarity}
function queueReserved(queue,petalId,rarity){var e=queue.filter(function(x){return x.petalId===petalId&&x.rarity===rarity})[0];return e?e.qty:0}
function queueTotal(queue){return queue.reduce(function(a,e){return a+e.qty},0)}
function queueAdd(queue,petalId,rarity,qty,avail,minQ){
 minQ=minQ||5;var have=avail(petalId,rarity),cur=queueReserved(queue,petalId,rarity),room=have-cur;
 if(qty<minQ)return{queue:queue,added:0,error:"A crafting attempt needs at least "+minQ+" petals."};
 if(room<minQ)return{queue:queue,added:0,error:cur?"Everything available is already queued.":"You need at least "+minQ+" available petals."};
 var add=Math.min(qty,room);var q=queue.map(function(e){return Object.assign({},e)}),e=q.filter(function(x){return x.petalId===petalId&&x.rarity===rarity})[0];
 if(e)e.qty+=add;else q.push({petalId:petalId,rarity:rarity,qty:add});
 return{queue:q,added:add,error:null}}
// Remove ONE attempt (5 petals). A remainder smaller than one attempt cannot be crafted, so it is released too.
function queueRemoveOne(queue,petalId,rarity,minQ){
 minQ=minQ||5;var q=[];queue.forEach(function(e){if(e.petalId===petalId&&e.rarity===rarity){var left=e.qty-minQ;if(left>=minQ)q.push({petalId:e.petalId,rarity:e.rarity,qty:left})}else q.push(Object.assign({},e))});return q}
function queueRemoveEntry(queue,petalId,rarity){return queue.filter(function(e){return!(e.petalId===petalId&&e.rarity===rarity)})}
// After the authoritative inventory changes (e.g. an immediate craft spent queued petals): clamp every entry to what is still
// available. An entry that can no longer hold one attempt is dropped. It is NEVER moved to another petal or rarity.
function queueReconcile(queue,avail,minQ){
 minQ=minQ||5;var out=[],notes=[];
 queue.forEach(function(e){var have=avail(e.petalId,e.rarity),q=Math.min(e.qty,have);
  if(q<minQ){if(e.qty>0)notes.push({petalId:e.petalId,rarity:e.rarity,from:e.qty,to:0});return}
  if(q!==e.qty)notes.push({petalId:e.petalId,rarity:e.rarity,from:e.qty,to:q});out.push({petalId:e.petalId,rarity:e.rarity,qty:q})});
 return{queue:out,notes:notes}}
// ---- animation timing (milliseconds). "instant" => 0 for everything. Reduced motion => one short fade. ----
var ANIM_MODES=["normal","fast","instant"];
var ANIM_BASE={enter:450,glow:250,spinSlow:500,spinAccel:600,spinFast:900,spinDecel:600,pause:250,reveal:700,gap:350};
function animTimeline(mode,reduced){
 if(ANIM_MODES.indexOf(mode)<0)mode="normal";
 if(mode==="instant")return{mode:mode,reduced:!!reduced,enter:0,glow:0,spinSlow:0,spinAccel:0,spinFast:0,spinDecel:0,pause:0,reveal:0,gap:0,total:0,spinTurns:0};
 if(reduced)return{mode:mode,reduced:true,enter:0,glow:0,spinSlow:0,spinAccel:0,spinFast:0,spinDecel:0,pause:0,reveal:mode==="fast"?120:220,gap:mode==="fast"?80:200,total:mode==="fast"?200:420,spinTurns:0};
 var f=mode==="fast"?0.4:1,t={mode:mode,reduced:false,spinTurns:mode==="fast"?3:6};
 Object.keys(ANIM_BASE).forEach(function(k){t[k]=Math.round(ANIM_BASE[k]*f)});
 t.total=t.enter+t.glow+t.spinSlow+t.spinAccel+t.spinFast+t.spinDecel+t.pause+t.reveal;return t}
// Long operations: only the first attempts get the full presentation; the rest are fast-forwarded so a 200-attempt craft is not a 10-minute animation.
var ANIM_LIMITS={fullAttempts:8,fastAttempts:25,maxParticles:12,maxStageNodes:40};
function modeForAttempt(mode,index,total){if(mode==="instant")return"instant";if(total<=ANIM_LIMITS.fullAttempts+2)return mode;if(index<ANIM_LIMITS.fullAttempts)return mode;if(index<ANIM_LIMITS.fastAttempts)return"fast";return"instant"}
// Distribute a submitted input quantity across the five animated positions, left-to-right.
function quantityMultipliers(quantity){quantity=Math.max(0,Math.floor(Number(quantity)||0));var base=Math.floor(quantity/5),remainder=quantity%5;return[0,1,2,3,4].map(function(i){return base+(i<remainder?1:0)})}
// Five petals evenly spaced on a circle (angles in degrees, first at the top, clockwise) -> [{angle,x,y}] (unit circle * radius).
function ringPositions(n,radius){n=n||5;radius=radius===undefined?1:radius;var out=[];for(var i=0;i<n;i++){var a=i*360/n,r=(a-90)*Math.PI/180;out.push({angle:a,x:+(Math.cos(r)*radius).toFixed(4),y:+(Math.sin(r)*radius).toFixed(4)})}return out}
// Defensive client check of a server result's accounting (never changes the result; only flags a malformed response).
function checkResult(res){
 var s=res&&res.summary;if(!s||!Array.isArray(res.attempts))return"Malformed crafting result.";
 var succ=res.attempts.filter(function(a){return a.success}).length,dead=res.attempts.reduce(function(a,x){return a+x.destroyed.length},0);
 if(s.attempts!==res.attempts.length||s.successes!==succ||s.failures!==res.attempts.length-succ||s.destroyed!==dead||s.leftovers!==res.leftovers.length)return"Crafting result does not add up.";
 if(s.requested!==s.destroyed+5*s.successes+s.leftovers)return"Crafting result does not add up.";return null}

var API={GRID_RARITIES:GRID_RARITIES,gridRarities:gridRarities,buildGrid:buildGrid,validateQuantity:validateQuantity,shortcut:shortcut,
 queueKey:queueKey,queueReserved:queueReserved,queueTotal:queueTotal,queueAdd:queueAdd,queueRemoveOne:queueRemoveOne,queueRemoveEntry:queueRemoveEntry,queueReconcile:queueReconcile,
 ANIM_MODES:ANIM_MODES,animTimeline:animTimeline,ANIM_LIMITS:ANIM_LIMITS,modeForAttempt:modeForAttempt,quantityMultipliers:quantityMultipliers,ringPositions:ringPositions,checkResult:checkResult};
if(typeof module!=="undefined"&&module.exports)module.exports=API;else root.CraftLogic=API;
})(typeof window!=="undefined"?window:this);
