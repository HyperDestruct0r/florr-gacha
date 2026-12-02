// Presentation preferences (sound + motion). Stored only in this browser's localStorage; never sent to the server.
(function(r){
"use strict";
var KEY="florr.settings.v1",DEF={sfxVolume:70,muted:false,motion:"system",packAnimation:"full",rarityEffects:true},cur=Object.assign({},DEF),subs=[];
try{var raw=localStorage.getItem(KEY);if(raw){var s=JSON.parse(raw);if(s&&typeof s==="object")Object.keys(DEF).forEach(function(k){if(typeof s[k]===typeof DEF[k])cur[k]=s[k]})}}catch(_){}
cur.sfxVolume=Math.max(0,Math.min(100,Math.round(cur.sfxVolume)));
if(["system","reduced","full"].indexOf(cur.motion)<0)cur.motion=DEF.motion;
if(["full","quick"].indexOf(cur.packAnimation)<0)cur.packAnimation=DEF.packAnimation;
var mq=r.matchMedia?r.matchMedia("(prefers-reduced-motion: reduce)"):null;
function reduced(){return cur.motion==="reduced"||(cur.motion==="system"&&!!(mq&&mq.matches))}
function apply(){document.documentElement.setAttribute("data-motion",reduced()?"reduced":"full");document.documentElement.setAttribute("data-fx",cur.rarityEffects?"on":"off")}
function save(){try{localStorage.setItem(KEY,JSON.stringify(cur))}catch(_){}}
function set(k,v){if(!(k in DEF))return;cur[k]=v;save();apply();subs.forEach(function(f){f(k,v)})}
if(mq){var h=function(){apply()};if(mq.addEventListener)mq.addEventListener("change",h);else if(mq.addListener)mq.addListener(h)}
apply();
r.Settings={get:function(k){return cur[k]},set:set,reduced:reduced,defaults:DEF,onChange:function(f){subs.push(f)},reset:function(){Object.keys(DEF).forEach(function(k){cur[k]=DEF[k]});save();apply();subs.forEach(function(f){f("*")})}};
})(window);
