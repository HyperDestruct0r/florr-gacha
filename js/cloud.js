(function(r){
 var cfg=r.CONFIG&&r.CONFIG.supabase,client=null,authCallbacks=[];
 function configured(){return !!(cfg&&cfg.url&&cfg.anonKey&&cfg.url.indexOf("YOUR_")!==0&&cfg.anonKey.indexOf("YOUR_")!==0&&r.supabase&&r.supabase.createClient)}
 function init(){if(!client&&configured()){client=r.supabase.createClient(cfg.url,cfg.anonKey);client.auth.onAuthStateChange(function(_event,session){authCallbacks.forEach(function(fn){fn(session)})})}}
 function need(){init();if(!client)throw new Error("Supabase is not configured. Add your Project URL and public anon/publishable key in js/config.js.")}
 async function signUp(email,password){need();if(!email||!password)throw new Error("Enter an email and password.");if(password.length<6)throw new Error("Password must be at least 6 characters.");var x=await client.auth.signUp({email:email,password:password});if(x.error)throw x.error;return{needsEmail:!x.data.session}}
 async function signIn(email,password){need();var x=await client.auth.signInWithPassword({email:email,password:password});if(x.error)throw x.error;return x.data}
 async function signOut(){need();var x=await client.auth.signOut();if(x.error)throw x.error}
 async function getSession(){need();var x=await client.auth.getSession();if(x.error)throw x.error;return x.data.session}
 async function load(){need();var session=await getSession();if(!session)return null;var uid=session.user.id;
  // Load every card in stable pages. Supabase/PostgREST caps each response
  // (commonly at 1,000 rows), so a single select silently truncates large inventories.
  var rows=[],pageSize=1000,from=0;
  while(true){
   var cards=await client.from("player_cards").select("id,petal_id,rarity,finish,acquired_at").eq("user_id",uid).order("acquired_at",{ascending:true}).order("id",{ascending:true}).range(from,from+pageSize-1);
   if(cards.error)throw new Error("Could not load your cards (rows "+from+"–"+(from+pageSize-1)+"): "+cards.error.message);
   var batch=cards.data||[];rows=rows.concat(batch);
   if(batch.length<pageSize)break;
   from+=pageSize;
  }
  var profileResult=await client.from("player_profiles").select("packs,pack_updated_at,total_pulls,openings").eq("user_id",uid).maybeSingle();
  var historyResult=await client.from("pull_history").select("id,opening_id,petal_id,rarity,finish,created_at").eq("user_id",uid).order("created_at",{ascending:false}).limit(50);
  var warnings=[];if(profileResult.error)warnings.push("profile: "+profileResult.error.message);if(historyResult.error)warnings.push("history: "+historyResult.error.message);
  var profile=profileResult.data||{},history=historyResult.error?[]:(historyResult.data||[]),state={inventory:{},stats:{totalPulls:profile.total_pulls||0,openings:profile.openings||0},order:0,packs:profile.packs,packUpdatedAt:profile.pack_updated_at,pullHistory:history,cards:rows.map(function(row){return{id:row.id,petalId:row.petal_id,rarity:row.rarity,finish:row.finish}}),loadedCardCount:rows.length,loadWarnings:warnings};
  rows.forEach(function(row){var k=row.petal_id+"|"+row.rarity+"|"+row.finish,e=state.inventory[k];if(e)e.qty++;else state.inventory[k]={petalId:row.petal_id,rarity:row.rarity,finish:row.finish,qty:1,first:++state.order}});return state;
 }
 async function openPack(){need();var x=await client.functions.invoke("open-pack",{body:{}});if(x.error)throw x.error;return x.data}
 function onAuthChange(fn){authCallbacks.push(fn)}
 async function craft(requestId,cardIds,target){need();var body={requestId:requestId,cardIds:cardIds};if(target)body.target=target;var x=await client.functions.invoke("craft",{body:body});if(x.error)throw x.error;return x.data}
 async function loadCraftingHistory(){need();var session=await getSession();if(!session)return[];var x=await client.from("crafting_history").select("id,kind,created_at,petal_id,input_rarity,target_rarity,success,result_card_id,result_rarity,result_finish,destroyed_card_ids,returned_card_ids,escrowed_card_ids,finish_inheritance,unique_event").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(50);if(x.error)throw new Error("Could not load crafting history: "+x.error.message);return x.data||[]}
 async function loadOwnedUniques(){need();var session=await getSession();if(!session)return[];var x=await client.from("unique_ownership").select("petal_id").eq("owner_id",session.user.id);if(x.error)throw new Error("Could not load your Uniques: "+x.error.message);return(x.data||[]).map(function(r){return r.petal_id})}
 r.Cloud={isConfigured:configured,onAuthChange:onAuthChange,signUp:signUp,signIn:signIn,signOut:signOut,getSession:getSession,load:load,openPack:openPack,craft:craft,loadCraftingHistory:loadCraftingHistory,loadOwnedUniques:loadOwnedUniques};
})(window);
