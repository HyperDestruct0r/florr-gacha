// Pass 1.5 helpers shared by the browser and the tests. DISPLAY / VALIDATION ONLY:
// the database is authoritative for scores, usernames and rankings.
(function(r){
var C=(typeof module!=="undefined"&&typeof require==="function")?require("./config"):r.CONFIG;
function cardScore(rarity,finish){var p=C.scoring.rarityPoints[rarity],m=C.scoring.finishMultipliers[finish];if(!Number.isSafeInteger(p)||!Number.isSafeInteger(m))throw new Error("Unknown rarity/finish: "+rarity+"/"+finish);return p*m}
// Exact integer total for an array of {rarity,finish[,qty]}; BigInt so very large collections stay exact.
function totalScore(cards){var t=0n;cards.forEach(function(c){t+=BigInt(cardScore(c.rarity,c.finish))*BigInt(c.qty===undefined?1:c.qty)});return t}
function normalizeUsername(n){return String(n).toLowerCase()}
function usernameProblem(n){
 var U=C.username;if(typeof n!=="string"||!n)return"Enter a username.";
 if(n.length<U.minLength||n.length>U.maxLength)return"Usernames must be "+U.minLength+" to "+U.maxLength+" characters long.";
 if(!new RegExp(U.pattern).test(n))return"Usernames may only contain letters, numbers and underscores.";
 if(U.reserved.indexOf(n.toLowerCase().replace(/_/g,""))>=0)return"That username is reserved.";
 return null}
// Reference implementation of the leaderboard ordering (spec section 3). The SQL must agree; tests compare them.
// players: [{id,score,total,distinct,counts:{Rarity:n}}]
function compare(category,a,b){
 var prim={value:["score"],cards:["total","score"],unique:["u","score"],completion:["distinct","score"]}[category];
 function v(p,k){return k==="u"?(p.counts.Unique||0):k==="score"||k==="total"||k==="distinct"?p[k]:0}
 for(var i=0;i<prim.length;i++){var x=BigInt(v(a,prim[i])),y=BigInt(v(b,prim[i]));if(x!==y)return x>y?-1:1}
 for(var j=0;j<C.scoring.tieBreakOrder.length;j++){var r2=C.scoring.tieBreakOrder[j],p=BigInt(a.counts[r2]||0),q=BigInt(b.counts[r2]||0);if(p!==q)return p>q?-1:1}
 return a.id<b.id?-1:a.id>b.id?1:0}
function rank(category,players){return players.slice().sort(function(a,b){return compare(category,a,b)})}
var API={cardScore:cardScore,totalScore:totalScore,normalizeUsername:normalizeUsername,usernameProblem:usernameProblem,compare:compare,rank:rank};
if(typeof module!=="undefined")module.exports=API;else r.Scoring=API;})(this);
