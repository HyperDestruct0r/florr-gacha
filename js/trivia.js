// Pass 1.9A Trivia helpers shared by the browser and the tests. DISPLAY ONLY: the database is authoritative for questions,
// grading, cooldowns, daily limits, rewards and statistics.
(function(r){
var C=(typeof module!=="undefined"&&typeof require==="function")?require("./config"):r.CONFIG,T=C.trivia;
function pad(n){return(n<10?"0":"")+n}
// m:ss, or h:mm:ss from one hour up
function clock(sec){sec=Math.max(0,Math.floor(Number(sec)||0));var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h>0?h+":"+pad(m)+":"+pad(s):m+":"+pad(s)}
// Whole seconds until an ISO timestamp, rounded up, never negative. nowMs is the corrected server time.
function secondsUntil(iso,nowMs){if(!iso)return 0;var t=Date.parse(iso);return Number.isFinite(t)?Math.max(0,Math.ceil((t-nowMs)/1000)):0}
function letter(i){return String.fromCharCode(65+i)}
function optionText(options,id){var o=(options||[]).filter(function(x){return x.id===id})[0];return o?o.text:""}
function percent(n){n=Number(n)||0;return(Math.round(n*10)/10).toString().replace(/\.0$/,"")+"%"}
function plural(n,w){return n+" "+w+(n===1?"":"s")}
function packLabel(type,count){var base=(T.packNames&&T.packNames[type])||"Pack";return count>1?count+" × "+base:"1 "+base}
function difficultyLabel(d){return(T.difficulties&&T.difficulties[d])||d}
// The reward line shown for a stored reward ({status,choice,stars,packs,pack_type,converted}).
function rewardText(rw){
 if(!rw||rw.status==="none")return"No reward";
 if(rw.status==="pending")return"Reward not claimed yet";
 if(rw.choice==="stars"||rw.converted)return"+"+Number(rw.stars).toLocaleString("en-US")+" ★"+(rw.converted?" (pack converted)":"");
 return"+"+packLabel(rw.pack_type,rw.packs)}
// Why the next question is not available, in the words shown to the player. nowMs = corrected server time.
function describeBlock(state,nowMs){
 var a=(state&&state.availability)||{},why=state&&state.blocked_reason;
 if(!state)return{kind:"loading",title:"Loading…",text:""};
 if(!why)return{kind:"ready",title:"A question is ready",text:"Answer correctly to choose a reward."};
 if(why==="ACTIVE_QUESTION")return{kind:"active",title:"You have a question waiting",text:"Your question stays the same until you answer it."};
 if(why==="CLAIM_PENDING")return{kind:"claim",title:"Claim your reward",text:"Choose your reward from your last correct answer first."};
 if(why==="DISABLED")return{kind:"off",title:"Trivia is paused",text:"Trivia is temporarily unavailable. Please check back later."};
 if(why==="NO_QUESTIONS")return{kind:"empty",title:"No questions yet",text:"There are no Trivia questions available right now."};
 if(why==="DAILY_LIMIT"){var s=secondsUntil(a.next_daily_reset_at,nowMs);return{kind:"daily",seconds:s,title:"Daily limit reached",text:"You answered all "+a.daily_limit+" questions for today. New questions open at 00:00 UTC (in "+clock(s)+")."}}
 if(why==="COOLDOWN"){var c=secondsUntil(a.cooldown_ends_at,nowMs);return{kind:"cooldown",seconds:c,title:"Next question in "+clock(c),text:"You can answer one question every "+cooldownWords(a.cooldown_seconds)+". Questions do not build up while you are away."}}
 return{kind:"unknown",title:"Unavailable",text:""}}
function cooldownWords(sec){sec=Number(sec)||0;return sec>=60&&sec%60===0?plural(sec/60,"minute"):plural(sec,"second")}
var API={clock:clock,secondsUntil:secondsUntil,letter:letter,optionText:optionText,percent:percent,plural:plural,packLabel:packLabel,difficultyLabel:difficultyLabel,rewardText:rewardText,describeBlock:describeBlock,cooldownWords:cooldownWords};
if(typeof module!=="undefined")module.exports=API;else r.Trivia=API;})(this);
