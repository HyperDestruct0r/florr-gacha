(function(r){
 var cfg=r.CONFIG&&r.CONFIG.supabase,client=null,authCallbacks=[],pendingPackRequestIds={};
 function configured(){return !!(cfg&&cfg.url&&cfg.publishableKey&&cfg.url.indexOf("YOUR_")!==0&&cfg.publishableKey.indexOf("YOUR_")!==0&&r.supabase&&r.supabase.createClient)}
 function init(){if(!client&&configured()){client=r.supabase.createClient(cfg.url,cfg.publishableKey);client.auth.onAuthStateChange(function(_event,session){authCallbacks.forEach(function(fn){fn(session)})})}}
 function need(){init();if(!client)throw new Error("Supabase is not configured. Add your Project URL and publishable key in js/config.js.")}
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
 // Read-only: this player's own pack count, used only to re-sync the displayed timer with the server.
 async function loadPackStatus(){need();var session=await getSession();if(!session)return null;var x=await client.from("player_profiles").select("packs,pack_updated_at").eq("user_id",session.user.id).maybeSingle();if(x.error)throw new Error("Could not refresh pack status: "+x.error.message);return x.data?{packs:x.data.packs,packUpdatedAt:x.data.pack_updated_at}:null}
 async function openPack(){
  need();var session=await getSession();if(!session)throw new Error("Sign in to open packs.");
  var pendingKey="florr.pendingPackOpeningRequestId:"+session.user.id,requestId=null;
  try{requestId=localStorage.getItem(pendingKey)}catch(_){requestId=pendingPackRequestIds[session.user.id]}
  if(!requestId)requestId=pendingPackRequestIds[session.user.id];
  if(!requestId||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)){
   requestId=crypto.randomUUID();
  }
  pendingPackRequestIds[session.user.id]=requestId;
  try{localStorage.setItem(pendingKey,requestId)}catch(_){}
  var x=await client.functions.invoke("open-pack",{body:{requestId:requestId}});
  if(x.error)throw x.error;
  delete pendingPackRequestIds[session.user.id];try{localStorage.removeItem(pendingKey)}catch(_){}
  return x.data;
 }

 function friendly(e){var m=(e&&e.message)||"Request failed.",x=/^([A-Z_]+):\s*([\s\S]*)$/.exec(m);var err=new Error(x?x[2]:m);err.code=x?x[1]:null;return err}
 async function rpc(name,args){need();var x=await client.rpc(name,args||{});if(x.error)throw friendly(x.error);return x.data}
 async function getMyUsername(){need();var session=await getSession();if(!session)return null;var x=await client.from("player_usernames").select("username").eq("user_id",session.user.id).maybeSingle();if(x.error)throw new Error("Could not check your username: "+x.error.message);return x.data&&x.data.username?x.data.username:null}
 async function claimUsername(name){var d=await rpc("claim_username",{p_username:name});return d&&d.username}
 async function loadLeaderboard(category,limit,offset){return await rpc("get_leaderboard",{p_category:category,p_limit:limit,p_offset:offset})||[]}
 async function loadMyLeaderboardEntry(category){var session=await getSession();if(!session)return null;var d=await rpc("get_my_leaderboard_entry",{p_category:category});return d&&d[0]||null}
 async function loadPlayerProfile(username){var d=await rpc("get_player_profile",{p_username:username});return d&&d[0]||null}
 async function searchPlayers(prefix){return await rpc("search_players",{p_prefix:prefix,p_limit:10})||[]}
 function onAuthChange(fn){authCallbacks.push(fn)}
 async function craft(requestId,cardIds,target){need();var body={requestId:requestId,cardIds:cardIds};if(target)body.target=target;var x=await client.functions.invoke("craft",{body:body});if(x.error)throw x.error;return x.data}
 async function loadCraftingHistory(){need();var session=await getSession();if(!session)return[];var x=await client.from("crafting_history").select("id,kind,created_at,petal_id,input_rarity,target_rarity,success,result_card_id,result_rarity,result_finish,destroyed_card_ids,returned_card_ids,escrowed_card_ids,finish_inheritance,unique_event").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(50);if(x.error)throw new Error("Could not load crafting history: "+x.error.message);return x.data||[]}
 async function loadOwnedUniques(){need();var session=await getSession();if(!session)return[];var x=await client.from("unique_ownership").select("petal_id").eq("owner_id",session.user.id);if(x.error)throw new Error("Could not load your Uniques: "+x.error.message);return(x.data||[]).map(function(r){return r.petal_id})}
 async function tradeList(){return await rpc("trade_list")}
 async function tradeGet(id){return await rpc("trade_get",{p_trade_id:id})}
 async function tradeCreate(username,cardIds,requestedIds){if(requestedIds&&requestedIds.length)return await rpc("trade_create",{p_username:username,p_card_ids:cardIds,p_requested_ids:requestedIds});return await rpc("trade_create",{p_username:username,p_card_ids:cardIds})}
 async function tradeLookupCollection(username,offset,limit,rarity,finish,search){return await rpc("trade_lookup_collection",{p_username:username,p_offset:offset||0,p_limit:limit||50,p_rarity:rarity||null,p_finish:finish||null,p_search:search||null})}
 async function tradeAccept(id,version,itemsHash){return await rpc("trade_accept",{p_trade_id:id,p_version:version,p_items_hash:itemsHash})}
 async function tradeDecline(id){return await rpc("trade_decline",{p_trade_id:id})}
 async function tradeCancel(id){return await rpc("trade_cancel",{p_trade_id:id})}
 async function tradeHistory(limit,offset){return await rpc("trade_history",{p_limit:limit,p_offset:offset})||[]}
 async function tradeNotifications(limit){return await rpc("trade_notifications_list",{p_limit:limit})||[]}
 async function tradeMarkRead(ids){return await rpc("trade_mark_notifications_read",{p_ids:ids||null})}
 r.Cloud={isConfigured:configured,onAuthChange:onAuthChange,signUp:signUp,signIn:signIn,signOut:signOut,getSession:getSession,load:load,loadPackStatus:loadPackStatus,openPack:openPack,craft:craft,loadCraftingHistory:loadCraftingHistory,loadOwnedUniques:loadOwnedUniques,getMyUsername:getMyUsername,claimUsername:claimUsername,loadLeaderboard:loadLeaderboard,loadMyLeaderboardEntry:loadMyLeaderboardEntry,loadPlayerProfile:loadPlayerProfile,searchPlayers:searchPlayers,tradeList:tradeList,tradeGet:tradeGet,tradeCreate:tradeCreate,tradeLookupCollection:tradeLookupCollection,tradeAccept:tradeAccept,tradeDecline:tradeDecline,tradeCancel:tradeCancel,tradeHistory:tradeHistory,tradeNotifications:tradeNotifications,tradeMarkRead:tradeMarkRead};
})(window);
