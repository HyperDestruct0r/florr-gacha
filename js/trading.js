// Pass 1.6 helpers shared by the browser and the tests. DISPLAY / EARLY-VALIDATION ONLY:
// the database (trade_* functions) decides ownership, eligibility, acceptance and transfers.
(function(r){
var C=(typeof module!=="undefined"&&typeof require==="function")?require("./config"):r.CONFIG;
var S=(typeof module!=="undefined"&&typeof require==="function")?require("./scoring"):r.Scoring;
var ACTIVE=["pending","modified","accepted"],TERMINAL=["completed","declined","cancelled","expired"];
var LABEL={pending:"Pending",modified:"Modified",accepted:"Accepted",completed:"Completed",declined:"Declined",cancelled:"Cancelled",expired:"Expired"};
function isActive(status){return ACTIVE.indexOf(status)>=0}
function statusLabel(status){return LABEL[status]||String(status)}
// Early check only. Unique can never be traded (the server refuses it again).
function isTradable(card){return !!card&&C.rarities.indexOf(card.rarity)>=0&&card.rarity!=="Unique"}
// Cards the player may still put in this trade: tradable, not locked by ANOTHER active trade, not already chosen.
// reservedIds = ids from trade_list; mine = ids already in THIS trade's draft (they stay selectable via the draft list).
function pickable(cards,reservedIds,draftIds,thisTradeIds){
 var res={},dr={},mine={};(reservedIds||[]).forEach(function(i){res[i]=1});(draftIds||[]).forEach(function(i){dr[i]=1});(thisTradeIds||[]).forEach(function(i){mine[i]=1});
 return cards.filter(function(c){return isTradable(c)&&!dr[c.id]&&(!res[c.id]||mine[c.id])})}
function diff(oldIds,newIds){var o={},n={};oldIds.forEach(function(i){o[i]=1});newIds.forEach(function(i){n[i]=1});
 return{added:newIds.filter(function(i){return!o[i]}),removed:oldIds.filter(function(i){return!n[i]}),changed:oldIds.length!==newIds.length||newIds.some(function(i){return!o[i]})}}
// Exact integer total (BigInt) of {rarity,finish,petalId|petal_id} items using the display copy of the scoring table.
function total(items){return S.totalScore(items.map(function(i){return{rarity:i.rarity,finish:i.finish,petalId:i.petalId||i.petal_id}}))}
function netScore(giveItems,getItems){return total(getItems)-total(giveItems)}
function fmtSigned(n){var v=BigInt(n);return(v>0n?"+":v<0n?"−":"")+(v<0n?-v:v).toLocaleString("en-US")}
// Why the accept button is (not) available. Returns null when accepting is allowed.
// trade = trade_get result; dirty = unsaved local edits.
function acceptBlocker(trade,dirty,nowMs){
 if(!trade)return"No trade selected.";
 if(!isActive(trade.status))return"This trade is "+statusLabel(trade.status).toLowerCase()+".";
 if(nowMs&&new Date(trade.expires_at).getTime()<=nowMs)return"This trade has expired.";
 if(dirty)return"Save your changes first.";
 if(trade.my_accepted)return"You already accepted this version.";
 if(!trade.my_items.length&&!trade.their_items.length)return"The trade is empty.";
 if(trade.my_items.concat(trade.their_items).some(function(i){return i.available===false}))return"A card in this trade is no longer available. Edit the offer first.";
 return null}
// Plain-language status line for the active-trades list.
function statusLine(t){
 if(t.status==="accepted"&&t.my_accepted)return"You accepted — waiting for "+t.other_username;
 if(t.status==="accepted"&&t.their_accepted)return t.other_username+" accepted — your turn";
 if(t.awaiting_me)return"Needs your response";
 return"Waiting for "+t.other_username}
function needsResponse(t){return isActive(t.status)&&t.awaiting_me&&!t.my_accepted}
function timeLeft(expiresAt,nowMs){var ms=new Date(expiresAt).getTime()-nowMs;if(!(ms>0))return"expired";var m=Math.floor(ms/60000),h=Math.floor(m/60),d=Math.floor(h/24);
 return d>=1?d+"d "+(h%24)+"h left":h>=1?h+"h "+(m%60)+"m left":Math.max(1,m)+"m left"}
var NOTE={offer_received:"sent you a trade proposal",offer_modified:"changed the offer",offer_accepted:"accepted the offer",trade_completed:"Trade completed with",offer_declined:"declined your proposal",offer_cancelled:"cancelled the proposal",trade_expired:"Trade expired with",trade_cancelled_unavailable:"Your trade was automatically cancelled because requested cards became unavailable",trade_migrated_cancelled:"An existing trade was cancelled during a trading system update. Please send a new proposal"};
function noteText(n){var who=n.other_username||"a player";
 if(n.kind==="trade_completed"||n.kind==="trade_expired")return NOTE[n.kind]+" "+who;if(n.kind==="trade_cancelled_unavailable")return NOTE[n.kind]+".";if(n.kind==="trade_migrated_cancelled")return NOTE[n.kind]+".";return who+" "+(NOTE[n.kind]||"updated the trade")}
var API={isActive:isActive,statusLabel:statusLabel,isTradable:isTradable,pickable:pickable,diff:diff,total:total,netScore:netScore,fmtSigned:fmtSigned,acceptBlocker:acceptBlocker,statusLine:statusLine,needsResponse:needsResponse,timeLeft:timeLeft,noteText:noteText,ACTIVE:ACTIVE,TERMINAL:TERMINAL};
if(typeof module!=="undefined")module.exports=API;else r.Trading=API;})(this);
