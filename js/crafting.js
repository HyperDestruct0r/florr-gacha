// Pure client-side helper for the Craft page: previews and early validation ONLY.
// The server (supabase/functions/craft + commit_craft) re-validates everything and is the sole authority.
(function(r){
function pct(bp){var v=bp/100;return(v%1===0?v.toFixed(0):String(v))+"%"}
function craftableRarities(cfg){return Object.keys(cfg.crafting.transitions)}
function petalOf(db,id){return db.petals.find(function(p){return p.id===id})}
// sel: array of {id,petalId,rarity,finish}. target: "Eternal"|"Unique"|null (only meaningful for Super).
function evaluate(cfg,db,sel,target){
 var c=cfg.crafting,n=c.inputCount,out={count:sel.length,valid:true,ready:false,problems:[],petalId:null,rarity:null,targetRarity:null,kind:null,chanceBp:null,needsTarget:false,special:null};
 if(!sel.length)return out;
 var p0=sel[0];out.petalId=p0.petalId;out.rarity=p0.rarity;
 if(sel.some(function(x){return x.petalId!==p0.petalId}))out.problems.push("All five cards must be the same petal.");
 if(sel.some(function(x){return x.rarity!==p0.rarity}))out.problems.push("All five cards must be the same rarity.");
 var holo=sel.some(function(x){return x.finish==="Holographic"}),gold=sel.some(function(x){return x.finish==="Golden"});
 if(holo&&gold)out.problems.push("Holographic and Golden cards cannot be crafted together.");
 out.special=holo?"Holographic":gold?"Golden":null;
 var ids={};sel.forEach(function(x){ids[x.id]=1});if(Object.keys(ids).length!==sel.length)out.problems.push("The same card cannot be used twice.");
 if(!out.problems.length){
  var petal=petalOf(db,p0.petalId);
  if(p0.rarity===c.unique.from){
   out.needsTarget=true;
   if(target==="Unique"){out.kind="unique";out.targetRarity=c.unique.to;out.chanceBp=c.unique.chanceBp}
   else if(target==="Eternal"){out.kind="normal";out.targetRarity=c.transitions.Super.to;out.chanceBp=c.transitions.Super.chanceBp}
  }else if(c.transitions[p0.rarity]){var t=c.transitions[p0.rarity];out.kind="normal";out.targetRarity=t.to;out.chanceBp=t.chanceBp}
  else out.problems.push(p0.rarity+" cards cannot be crafted.");
  if(out.targetRarity&&petal&&petal.availableRarities.indexOf(out.targetRarity)<0)out.problems.push("This petal has no "+out.targetRarity+" rarity.");
 }
 out.valid=!out.problems.length;
 out.ready=out.valid&&sel.length===n&&!!out.targetRarity;
 return out;
}
var API={pct:pct,craftableRarities:craftableRarities,evaluate:evaluate};
if(typeof module!=="undefined")module.exports=API;else r.Crafting=API;})(this);
