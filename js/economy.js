// Pass 1.8 economy helpers shared by the browser and the tests. DISPLAY / VALIDATION ONLY:
// the database is authoritative for balances, prices, discounts, rolls and ownership.
(function(r){
var C=(typeof module!=="undefined"&&typeof require==="function")?require("./config"):r.CONFIG,E=C.economy;
function stars(n){return Number(n).toLocaleString("en-US")}
// Value of one card when sold; null = cannot be sold (Unique, or unknown rarity/finish).
// petalId is optional: special petals sell for E.specialSellMultiplier[petal] x the ordinary price (same rarity + finish).
function sellValue(rarity,finish,petalId){var p=E.sellPrices[rarity],m=E.sellFinishMultipliers[finish],x=(petalId&&Object.prototype.hasOwnProperty.call(E.specialSellMultiplier,petalId))?E.specialSellMultiplier[petalId]:1;return(Number.isSafeInteger(p)&&Number.isSafeInteger(m))?p*m*x:null}
function isSellable(card){return !!card&&card.rarity!=="Unique"&&sellValue(card.rarity,card.finish,card.petalId)!==null}
// ceil(base * (100 - pct) / 100) in integer arithmetic: whole Stars, rounded up, identical to the SQL.
function discountedPrice(base,pct){return Math.floor((base*(100-pct)+99)/100)}
function bpTotal(table){return Object.keys(table).reduce(function(a,k){return a+table[k]},0)}
// Reference rollers over an integer n in [0, 10000): used by tests to exercise the published tables.
function rollBp(table,n){for(var k in table){if(n<table[k])return k;n-=table[k]}throw new Error("table does not total 10000")}
function rollDiscount(n){var acc=0;for(var i=0;i<E.discountTiersBp.length;i++){acc+=E.discountTiersBp[i].bp;if(n<acc)return E.discountTiersBp[i].pct}throw new Error("discount tiers do not total 10000")}
// Stars still needed for a purchase (0 when affordable).
function shortfall(balance,total){return Math.max(0,total-balance)}
// Pass 2.0: regenerating FREE packs only. Capacity is always `cap` (10); bonus and purchased packs never enter this calculation.
// Server rule: at the cap no timer runs; below it, +1 pack per full interval since pack_updated_at. Mirrors _shop_materialize_packs.
function regenSupply(stored,updatedAtMs,nowMs,cap,intervalMs){
 cap=cap===undefined?10:cap;intervalMs=intervalMs||600000;var p=Math.max(0,Math.floor(Number(stored)||0));
 if(p>=cap||updatedAtMs===null||updatedAtMs===undefined||!Number.isFinite(updatedAtMs))return{packs:p,full:p>=cap,nextMs:0,stored:p,max:cap};
 var elapsed=Math.max(0,nowMs-updatedAtMs),n=Math.floor(elapsed/intervalMs),np=Math.min(cap,p+n);
 if(np>=cap)return{packs:cap,full:true,nextMs:0,stored:p,max:cap};
 return{packs:np,full:false,nextMs:intervalMs-(elapsed%intervalMs),stored:p,max:cap}}
// Pack-shop quantity: a whole number in [1, max] (max = E.maxPacksPerPurchase per transaction; NOT an inventory limit).
function clampQuantity(v,max){v=Math.floor(Number(v));max=max||1000;if(!Number.isFinite(v)||v<1)return 1;return Math.min(v,max)}
function bonusTotal(b){b=b||{};return(b.free||0)+(b.standard||0)}
function maxAffordable(balance,unit){return unit>0?Math.floor(balance/unit):0}
// Seconds-resolution countdown to the next 00:00 UTC.
function nextRotationMs(nowMs){var d=new Date(nowMs);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+1)-nowMs}
function clock(ms){var s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h<10?"0":"")+h+":"+(m<10?"0":"")+m+":"+(x<10?"0":"")+x}
// Reference selection used by tests: 2 random petals per rarity from a catalog [{id,rarities,active}], discount per offer. rng():[0,1).
function buildRotation(catalog,rng){
 var out=[],slot=0;
 E.marketRarities.forEach(function(rar){
  var pool=catalog.filter(function(p){return p.active&&p.rarities.indexOf(rar)>=0}).slice();
  for(var i=0;i<E.market.offersPerRarity;i++){
   if(!pool.length)throw new Error("fewer than two active petals at "+rar);
   var pick=pool.splice(Math.floor(rng()*pool.length),1)[0],pct=rollDiscount(Math.floor(rng()*10000)),base=E.marketBasePrices[rar];
   out.push({slot:++slot,petal_id:pick.id,rarity:rar,base_price:base,discount_pct:pct,final_price:discountedPrice(base,pct)})}});
 return out}
var API={stars:stars,sellValue:sellValue,isSellable:isSellable,discountedPrice:discountedPrice,bpTotal:bpTotal,rollBp:rollBp,rollDiscount:rollDiscount,shortfall:shortfall,regenSupply:regenSupply,clampQuantity:clampQuantity,bonusTotal:bonusTotal,maxAffordable:maxAffordable,nextRotationMs:nextRotationMs,clock:clock,buildRotation:buildRotation};
if(typeof module!=="undefined")module.exports=API;else r.Economy=API;})(this);
