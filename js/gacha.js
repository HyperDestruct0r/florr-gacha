// Pure logic: no DOM access.
(function(r){
var SCALE=1000;
function weighted(odds,rng){var e=Object.keys(odds).map(function(k){return[k,Math.round(odds[k]*SCALE)]});
 var t=e.reduce(function(a,x){return a+x[1]},0),v=Math.floor(rng()*t);
 for(var i=0;i<e.length;i++){if(v<e[i][1])return e[i][0];v-=e[i][1];}return e[e.length-1][0];}
function oddsTotalUnits(odds){return Object.keys(odds).reduce(function(a,k){return a+Math.round(odds[k]*SCALE)},0)}
function isVerified(p){return !p.needsVerification && p.catalogStatus!=="pending"}
function eligible(db,rarity){return db.petals.filter(function(p){return isVerified(p)&&p.availableRarities.indexOf(rarity)>=0})}
function validatePull(db,cfg,pull){
 var p=db.petals.find(function(x){return x.id===pull.petalId});
 if(!p)throw new Error("Unknown petal "+pull.petalId);
 if(!isVerified(p))throw new Error("Petal is pending catalog verification: "+pull.petalId);
 if(p.availableRarities.indexOf(pull.rarity)<0)throw new Error("Invalid combo "+pull.petalId+"/"+pull.rarity);
 if(!(pull.rarity in cfg.rarityOdds))throw new Error("Rarity not pullable "+pull.rarity);
 if(cfg.finishes.indexOf(pull.finish)<0)throw new Error("Bad finish "+pull.finish);return pull;}
function pullOne(db,cfg,rng){
 var rarity=weighted(cfg.rarityOdds,rng),el=eligible(db,rarity);
 if(!el.length)throw new Error("No eligible petals for "+rarity);
 var petal=el[Math.floor(rng()*el.length)],finish=weighted(cfg.finishOdds,rng);
 return validatePull(db,cfg,{petalId:petal.id,rarity:rarity,finish:finish});}
function openPack(db,cfg,rng){var o=[];for(var i=0;i<cfg.pullsPerOpening;i++)o.push(pullOne(db,cfg,rng));return o;}
function key(p){return p.petalId+"|"+p.rarity+"|"+p.finish}
function newState(){return{inventory:{},stats:{totalPulls:0,openings:0},order:0}}
function addPull(s,p){var k=key(p),e=s.inventory[k];
 if(e){e.qty++}else{s.inventory[k]={petalId:p.petalId,rarity:p.rarity,finish:p.finish,qty:1,first:++s.order}}
 s.stats.totalPulls++;return s;}
function applyOpening(s,pulls){pulls.forEach(function(p){addPull(s,p)});s.stats.openings++;return s;}
// combos that can be obtained from pulls (rarity is in the odds table)
function pullableCombos(db,cfg){var o=[];db.petals.forEach(function(p){if(!isVerified(p))return;p.availableRarities.forEach(function(r){if(r in cfg.rarityOdds)o.push(p.id+"|"+r)})});return o}
function discoveredCombos(s){var d={};Object.keys(s.inventory).forEach(function(k){var e=s.inventory[k];d[e.petalId+"|"+e.rarity]=1});return d}
function completion(db,cfg,s){var all=pullableCombos(db,cfg),d=discoveredCombos(s),n=all.filter(function(c){return d[c]}).length;
 return{found:n,total:all.length,pct:all.length?100*n/all.length:0}}
function profile(db,cfg,s){var inv=Object.keys(s.inventory).map(function(k){return s.inventory[k]}).filter(function(e){var petal=db.petals.find(function(p){return p.id===e.petalId});return petal&&isVerified(petal)}),u={};
 var cards=0,h=0,g=0;inv.forEach(function(e){cards+=e.qty;u[e.petalId]=1;if(e.finish==="Holographic")h+=e.qty;if(e.finish==="Golden")g+=e.qty});
 return{totalPulls:s.stats.totalPulls,openings:s.stats.openings,cards:cards,uniquePetals:Object.keys(u).length,holo:h,gold:g,completion:completion(db,cfg,s)}}
function visiblePetals(db){return db.petals.filter(isVerified)}
var API={isVerified:isVerified,visiblePetals:visiblePetals,weighted:weighted,oddsTotalUnits:oddsTotalUnits,SCALE:SCALE,eligible:eligible,validatePull:validatePull,pullOne:pullOne,openPack:openPack,key:key,newState:newState,addPull:addPull,applyOpening:applyOpening,pullableCombos:pullableCombos,completion:completion,profile:profile};
if(typeof module!=="undefined")module.exports=API;else r.Gacha=API;})(this);
