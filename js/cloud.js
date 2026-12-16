(function(r){
 var cfg=r.CONFIG&&r.CONFIG.supabase,client=null,authCallbacks=[],pendingPackRequestIds={},pendingShopIds={},pendingShopIds={};
 function configured(){return !!(cfg&&cfg.url&&cfg.publishableKey&&cfg.url.indexOf("YOUR_")!==0&&cfg.publishableKey.indexOf("YOUR_")!==0&&r.supabase&&r.supabase.createClient)}
 function init(){if(!client&&configured()){client=r.supabase.createClient(cfg.url,cfg.publishableKey);client.auth.onAuthStateChange(function(_event,session){authCallbacks.forEach(function(fn){fn(session)})})}}
 function need(){init();if(!client)throw new Error("Supabase is not configured. Add your Project URL and publishable key in js/config.js.")}
 async function signUp(email,password){need();if(!email||!password)throw new Error("Enter an email and password.");if(password.length<6)throw new Error("Password must be at least 6 characters.");var opts={email:email,password:password},ref=r.Referral&&r.Referral.pending();
  // The code is only a CLAIM stored in the new user's metadata; the signup trigger validates it server-side and ignores anything invalid.
  if(ref)opts.options={data:{referral_code:ref}};
  var x=await client.auth.signUp(opts);if(x.error)throw x.error;if(r.Referral)r.Referral.clear();return{needsEmail:!x.data.session}}
 async function signIn(email,password){need();var x=await client.auth.signInWithPassword({email:email,password:password});if(x.error)throw x.error;if(r.Referral)r.Referral.clear();return x.data}   // existing accounts are never attributed: a pending code is dropped
 async function signOut(){need();var x=await client.auth.signOut();if(x.error)throw x.error}
 async function getSession(){need();var x=await client.auth.getSession();if(x.error)throw x.error;return x.data.session}
 var PROFILE_COLS="packs,pack_updated_at,total_pulls,openings,packs_standard,packs_rare,packs_legendary,packs_ultra,packs_bonus_free,packs_bonus_standard";
 function bonusPacksOf(p){p=p||{};return{free:p.packs_bonus_free||0,standard:p.packs_bonus_standard||0}}
 function shopPacksOf(p){p=p||{};return{standard:p.packs_standard||0,rare:p.packs_rare||0,legendary:p.packs_legendary||0,ultra:p.packs_ultra||0}}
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
  var profileResult=await client.from("player_profiles").select(PROFILE_COLS).eq("user_id",uid).maybeSingle();
  // Backends that have not run the Pass 1.8 migration yet lack the shop columns: fall back to the original columns.
  // Pass 2.0 columns missing (migration not run yet): fall back to the Pass 1.8 columns, then to the original ones.
  if(profileResult.error)profileResult=await client.from("player_profiles").select("packs,pack_updated_at,total_pulls,openings,packs_standard,packs_rare,packs_legendary,packs_ultra").eq("user_id",uid).maybeSingle();
  if(profileResult.error)profileResult=await client.from("player_profiles").select("packs,pack_updated_at,total_pulls,openings").eq("user_id",uid).maybeSingle();
  var historyResult=await client.from("pull_history").select("id,opening_id,petal_id,rarity,finish,created_at").eq("user_id",uid).order("created_at",{ascending:false}).limit(50);
  var warnings=[];if(profileResult.error)warnings.push("profile: "+profileResult.error.message);if(historyResult.error)warnings.push("history: "+historyResult.error.message);
  var profile=profileResult.data||{},history=historyResult.error?[]:(historyResult.data||[]),state={inventory:{},stats:{totalPulls:profile.total_pulls||0,openings:profile.openings||0},order:0,packs:profile.packs,packUpdatedAt:profile.pack_updated_at,shopPacks:shopPacksOf(profile),bonusPacks:bonusPacksOf(profile),pullHistory:history,cards:rows.map(function(row){return{id:row.id,petalId:row.petal_id,rarity:row.rarity,finish:row.finish}}),loadedCardCount:rows.length,loadWarnings:warnings};
  rows.forEach(function(row){var k=row.petal_id+"|"+row.rarity+"|"+row.finish,e=state.inventory[k];if(e)e.qty++;else state.inventory[k]={petalId:row.petal_id,rarity:row.rarity,finish:row.finish,qty:1,first:++state.order}});return state;
 }
 // Read-only: this player's own pack count, used only to re-sync the displayed timer with the server.
 async function loadPackStatus(){need();var session=await getSession();if(!session)return null;var x=await client.from("player_profiles").select("packs,pack_updated_at,packs_standard,packs_rare,packs_legendary,packs_ultra,packs_bonus_free,packs_bonus_standard").eq("user_id",session.user.id).maybeSingle();if(x.error)x=await client.from("player_profiles").select("packs,pack_updated_at,packs_standard,packs_rare,packs_legendary,packs_ultra").eq("user_id",session.user.id).maybeSingle();if(x.error)x=await client.from("player_profiles").select("packs,pack_updated_at").eq("user_id",session.user.id).maybeSingle();if(x.error)throw new Error("Could not refresh pack status: "+x.error.message);return x.data?{packs:x.data.packs,packUpdatedAt:x.data.pack_updated_at,shopPacks:shopPacksOf(x.data),bonusPacks:bonusPacksOf(x.data)}:null}
 // Pass 2.4: the server returns an `xp` summary with each rewarded action; the UI only DISPLAYS it (summarised, never trusted for anything).
 function xp(d){try{if(d&&d.xp&&r.ProgressionUI)r.ProgressionUI.onXp(d.xp)}catch(_){}return d}
 async function openPack(packType){
  need();var session=await getSession();if(!session)throw new Error("Sign in to open packs.");
  var kind=packType&&packType!=="free"?packType:"free",pendingKey="florr.pendingPackOpeningRequestId:"+session.user.id+(kind==="free"?"":":"+kind),memKey=session.user.id+":"+kind,requestId=null;
  try{requestId=localStorage.getItem(pendingKey)}catch(_){requestId=pendingPackRequestIds[memKey]}
  if(!requestId)requestId=pendingPackRequestIds[memKey];
  if(!requestId||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)){
   requestId=crypto.randomUUID();
  }
  pendingPackRequestIds[memKey]=requestId;
  try{localStorage.setItem(pendingKey,requestId)}catch(_){}
  var body=kind==="free"?{requestId:requestId}:{requestId:requestId,packType:kind};
  var x=await client.functions.invoke("open-pack",{body:body});
  if(x.error)throw x.error;
  delete pendingPackRequestIds[memKey];try{localStorage.removeItem(pendingKey)}catch(_){}
  return xp(x.data);
 }

 // ---- Pass 1.8 shop & Stars. Every call is an RPC that derives the player from the verified JWT. ----
 // Mutations carry a client-generated request ID that is kept (localStorage + memory) until the server answers, so a retry after a
 // lost response or a reload replays the stored result instead of charging twice. The ID is dropped once the server gives a definite answer.
 var UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 function shortHash(str){var h=5381;for(var i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))|0;return(h>>>0).toString(36)}
 async function shopMutate(kind,signature,fn,argsFor){
  need();var session=await getSession();if(!session)throw new Error("Sign in to use the shop.");
  var key="florr.pendingShop:"+session.user.id+":"+kind+":"+shortHash(signature),raw=null,id=null;
  try{raw=localStorage.getItem(key)}catch(_){}
  if(!raw)raw=pendingShopIds[key]||null;
  // A kept ID is only reused for 10 minutes (the "lost response" window); an older one is dropped so a deliberate repeat purchase is a new purchase.
  if(raw){var at=raw.indexOf("@"),rid=at>0?raw.slice(0,at):"",ts=at>0?Number(raw.slice(at+1)):0;if(UUID_RE.test(rid)&&Date.now()-ts<600000)id=rid}
  if(!id)id=crypto.randomUUID();
  raw=id+"@"+Date.now();pendingShopIds[key]=raw;try{localStorage.setItem(key,raw)}catch(_){}
  var x=await client.rpc(fn,argsFor(id));
  // A database/PostgREST error carries a code: the server definitively answered, so the request ID is spent. No code = network failure: keep the ID.
  if(x.error&&!x.error.code)throw friendly(x.error);
  delete pendingShopIds[key];try{localStorage.removeItem(key)}catch(_){}
  if(x.error)throw friendly(x.error);
  return x.data}
 async function shopState(){return await rpc("shop_get_state")}
 async function referralState(){return await rpc("referral_get_state")}
 async function sellCards(cardIds){var ids=cardIds.slice().sort();return await shopMutate("sell",ids.join(","),"shop_sell_cards",function(id){return{p_card_ids:ids,p_request_id:id}})}
 async function buyPacks(packType,quantity){return await shopMutate("packs",packType+"|"+quantity,"shop_buy_packs",function(id){return{p_pack_type:packType,p_quantity:quantity,p_request_id:id}})}
 async function buyPetal(rotationId,slot,quantity,expectedUnitPrice){return await shopMutate("petal",rotationId+"|"+slot+"|"+quantity,"shop_buy_petal",function(id){return{p_rotation_id:rotationId,p_slot:slot,p_quantity:quantity,p_request_id:id,p_expected_unit_price:expectedUnitPrice}})}
 async function lockMarket(rotationId){return await rpc("shop_lock_market",{p_rotation_id:rotationId})}
 async function unlockMarket(){return await rpc("shop_unlock_market")}

 function friendly(e){var m=(e&&e.message)||"Request failed.",x=/^([A-Z_]+):\s*([\s\S]*)$/.exec(m);var err=new Error(x?x[2]:m);err.code=x?x[1]:null;return err}
 async function rpc(name,args){need();var x=await client.rpc(name,args||{});if(x.error)throw friendly(x.error);return x.data}
 async function getMyUsername(){need();var session=await getSession();if(!session)return null;var x=await client.from("player_usernames").select("username").eq("user_id",session.user.id).maybeSingle();if(x.error)throw new Error("Could not check your username: "+x.error.message);return x.data&&x.data.username?x.data.username:null}
 async function claimUsername(name){var d=await rpc("claim_username",{p_username:name});return d&&d.username}
 async function loadLeaderboard(category,limit,offset){return await rpc("get_leaderboard",{p_category:category,p_limit:limit,p_offset:offset})||[]}
 async function loadMyLeaderboardEntry(category){var session=await getSession();if(!session)return null;var d=await rpc("get_my_leaderboard_entry",{p_category:category});return d&&d[0]||null}
 async function loadPlayerProfile(username){var d=await rpc("get_player_profile",{p_username:username});return d&&d[0]||null}
 async function searchPlayers(prefix){return await rpc("search_players",{p_prefix:prefix,p_limit:10})||[]}
 function onAuthChange(fn){authCallbacks.push(fn)}
 async function craft(requestId,cardIds,target){need();var body={requestId:requestId,cardIds:cardIds};if(target)body.target=target;var x=await client.functions.invoke("craft",{body:body});if(x.error)throw x.error;return xp(x.data)}
 // Pass 2.3 bulk crafting. The browser sends ONLY the operation id, petal, rarity and quantity; the server decides everything else.
 async function craftBulk(operationId,petalId,rarity,quantity){need();var x=await client.functions.invoke("craft-bulk",{body:{operationId:operationId,petalId:petalId,rarity:rarity,quantity:quantity}});if(x.error)throw x.error;return xp(x.data)}
 // Read-only lookup of a stored operation (RLS: own rows only). Used for recovery and replay; it never executes anything.
 async function getCraftOperation(operationId){need();var session=await getSession();if(!session)return null;var x=await client.from("crafting_operations").select("operation_id,created_at,result").eq("user_id",session.user.id).eq("operation_id",operationId).maybeSingle();if(x.error)throw new Error("Could not check the crafting operation: "+x.error.message);return x.data||null}
 async function loadCraftOperations(limit){need();var session=await getSession();if(!session)return[];var x=await client.from("crafting_operations").select("operation_id,created_at,petal_id,input_rarity,target_rarity,requested_quantity,attempts,successes,failures,destroyed,leftovers,outputs_created").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(limit||10);if(x.error)throw new Error("Could not load crafting results: "+x.error.message);return x.data||[]}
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
 // ---- Pass 1.9A Trivia. Every call is a signed-in RPC; the server derives the player, grades answers, enforces cooldown/daily limits and pays rewards. ----
 // Attempt IDs make answer and claim idempotent, so a retry after a lost response replays the stored result.
 async function triviaState(){return await rpc("trivia_get_state")}
 async function triviaRequest(){return await rpc("trivia_request_question")}
 async function triviaAnswer(attemptId,optionId){return xp(await rpc("trivia_submit_answer",{p_attempt_id:attemptId,p_option_id:optionId}))}
 async function triviaClaim(attemptId,choice){return await rpc("trivia_claim_reward",{p_attempt_id:attemptId,p_choice:choice})}
 async function triviaHistory(limit,cursor){return await rpc("trivia_get_history",{p_limit:limit,p_before_at:cursor?cursor.answered_at:null,p_before_id:cursor?cursor.id:null})}
 async function triviaReport(questionId,category,details,attemptId){return await rpc("trivia_report_question",{p_question_id:questionId,p_category:category,p_details:details||null,p_attempt_id:attemptId||null})}
 // ---- Pass 2.1 Admin Tools. Permissions are DISPLAY hints only: every admin operation is re-checked on the server (Edge Function / database). ----
 // get_my_permissions describes only the signed-in caller (auth.uid() inside the database). Any failure means "no permissions".
 // ---- Pass 2.2 global theme (read: everyone; write: Owner only, enforced by the set_active_theme database function)
 async function getActiveTheme(){need();var x=await client.rpc("get_active_theme");if(x.error)throw friendly(x.error);return x.data}
 async function setActiveTheme(id){need();var session=await getSession();if(!session)throw new Error("Sign in as the Owner to change the theme.");var x=await client.rpc("set_active_theme",{p_theme:id,p_config_version:(r.ThemeKit&&r.ThemeKit.VERSION)||1});if(x.error)throw friendly(x.error);return x.data}
 // Realtime: returns an unsubscribe function. onGap() is called after a (re)connect so the caller can re-read the current value (missed updates).
 function subscribeTheme(onRow,onGap){need();var ch=client.channel("app-theme").on("postgres_changes",{event:"UPDATE",schema:"public",table:"app_theme_settings"},function(p){if(p&&p.new)onRow(p.new)}).subscribe(function(status){if(status==="SUBSCRIBED"&&onGap)onGap()});return function(){try{client.removeChannel(ch)}catch(_){}}}
 async function getMyPermissions(){need();var none={is_admin:false,is_owner:false},session=await getSession();if(!session)return none;var x=await client.rpc("get_my_permissions");if(x.error||!x.data)return none;return{is_admin:x.data.is_admin===true,is_owner:x.data.is_owner===true}}
 // Calls the existing trivia-import Edge Function with the signed-in user's session (supabase-js attaches the JWT automatically).
 // Resolves {status, body} for every HTTP answer (including 4xx/5xx with a JSON body); rejects only when no answer arrived at all.
 async function triviaImport(payload){need();var session=await getSession();if(!session)throw new Error("Sign in to use Admin Tools.");var x=await client.functions.invoke("trivia-import",{body:payload});
  if(!x.error)return{status:200,body:x.data};
  var ctx=x.error.context;if(ctx&&typeof ctx.json==="function"){var status=ctx.status||0,b=null;try{b=await ctx.json()}catch(_){b=null}return{status:status,body:b||{error:"The server refused the request (HTTP "+status+")."}}}
  throw new Error(x.error.message||"The import service could not be reached.")}

 // ---- Pass 2.4 progression. Read-only RPCs plus ONE write (profile_set_customization, validated against the player's own inventory on the server). XP is never submitted by the browser. ----
 async function getMyProgression(){return await rpc("get_my_progression")}
 async function getMyCosmetics(){return await rpc("get_my_cosmetics")}
 async function getMyAchievements(){return await rpc("get_my_achievements")}
 async function getMyXpHistory(limit){return await rpc("get_my_xp_history",{p_limit:limit||20})}
 async function setCustomization(c){return await rpc("profile_set_customization",{p_frame:c.frame||null,p_background:c.background||null,p_badge:c.badge||null,p_title:c.title||null,p_featured:c.featured||null,p_showcase:c.showcase||[]})}
 async function setAvatarDeco(id){return await rpc("profile_set_avatar_deco",{p_id:id||null})}
 async function buyCosmetic(cosmeticId){return await shopMutate("cosmetic",cosmeticId,"shop_buy_cosmetic",function(id){return{p_cosmetic_id:cosmeticId,p_request_id:id}})}
 async function ownerGrantCosmetic(userId,cosmeticId,reason){return await rpc("owner_grant_cosmetic",{p_target_user:userId,p_cosmetic:cosmeticId,p_reason:reason||null})}
 async function ownerDisableAvatar(userId){return await rpc("owner_disable_avatar",{p_target_user:userId})}
 async function ownerSearchPlayers(query){return await rpc("owner_search_players",{p_query:query||null})}
 async function getPublicPlayer(publicId){return await rpc("get_public_player",{p_public_id:publicId})}
 async function getPublicPlayerByName(name){return await rpc("get_public_player_by_username",{p_username:name})}
 async function playersDirectory(query,limit,offset){return await rpc("players_directory",{p_query:query||null,p_limit:limit||24,p_offset:offset||0})}
 async function friendsState(){return await rpc("friends_state")}
 async function friendsSearch(query){return await rpc("friends_search",{p_query:query})||[]}
 async function friendsSendRequest(username){return await rpc("friends_send_request",{p_username:username})}
 async function friendsAcceptRequest(username){return await rpc("friends_accept_request",{p_username:username})}
 async function friendsDeclineRequest(username){return await rpc("friends_decline_request",{p_username:username})}
 async function friendsCancelRequest(username){return await rpc("friends_cancel_request",{p_username:username})}
 async function friendsRemove(username){return await rpc("friends_remove",{p_username:username})}
 async function friendsBlock(username){return await rpc("friends_block",{p_username:username})}
 async function friendsUnblock(username){return await rpc("friends_unblock",{p_username:username})}
 async function friendsCollection(username,limit,offset){return await rpc("friends_collection",{p_username:username,p_limit:limit||100,p_offset:offset||0})}
 async function levelLeaderboard(limit,offset){return await rpc("get_level_leaderboard",{p_limit:limit||25,p_offset:offset||0})}
 async function cosmeticCatalog(){need();var x=await client.from("cosmetic_definitions").select("id,kind,name,description,unlock_text,style,is_default,sort_order,asset_path,cosmetic_rarity,price_stars,purchasable,active").eq("active",true).order("kind").order("sort_order");if(x.error)throw friendly(x.error);return x.data||[]}
 // ---- Pass 2.6 Account Security: read-only RPCs that describe ONLY the signed-in caller (auth.uid() inside the database) plus two own-row flags ----
 async function securityStatus(){return await rpc("security_get_status")}
 async function securitySessions(){return await rpc("security_list_sessions")}
 async function securityNotifications(n){return await rpc("security_get_notifications",{p_limit:n||20})}
 async function securityMarkRead(){return await rpc("security_mark_notifications_read")}
 async function securityAckReview(){return await rpc("security_ack_review")}
 r.Cloud={rawClient:function(){need();return client},securityStatus:securityStatus,securitySessions:securitySessions,securityNotifications:securityNotifications,securityMarkRead:securityMarkRead,securityAckReview:securityAckReview,getMyProgression:getMyProgression,getMyCosmetics:getMyCosmetics,getMyAchievements:getMyAchievements,getMyXpHistory:getMyXpHistory,setCustomization:setCustomization,setAvatarDeco:setAvatarDeco,buyCosmetic:buyCosmetic,ownerGrantCosmetic:ownerGrantCosmetic,ownerDisableAvatar:ownerDisableAvatar,ownerSearchPlayers:ownerSearchPlayers,getPublicPlayer:getPublicPlayer,getPublicPlayerByName:getPublicPlayerByName,playersDirectory:playersDirectory,friendsState:friendsState,friendsSearch:friendsSearch,friendsSendRequest:friendsSendRequest,friendsAcceptRequest:friendsAcceptRequest,friendsDeclineRequest:friendsDeclineRequest,friendsCancelRequest:friendsCancelRequest,friendsRemove:friendsRemove,friendsBlock:friendsBlock,friendsUnblock:friendsUnblock,friendsCollection:friendsCollection,levelLeaderboard:levelLeaderboard,cosmeticCatalog:cosmeticCatalog,getActiveTheme:getActiveTheme,setActiveTheme:setActiveTheme,subscribeTheme:subscribeTheme,isConfigured:configured,onAuthChange:onAuthChange,signUp:signUp,signIn:signIn,signOut:signOut,getSession:getSession,load:load,loadPackStatus:loadPackStatus,openPack:openPack,shopState:shopState,referralState:referralState,sellCards:sellCards,buyPacks:buyPacks,buyPetal:buyPetal,lockMarket:lockMarket,unlockMarket:unlockMarket,triviaState:triviaState,triviaRequest:triviaRequest,triviaAnswer:triviaAnswer,triviaClaim:triviaClaim,triviaHistory:triviaHistory,triviaReport:triviaReport,craft:craft,craftBulk:craftBulk,getCraftOperation:getCraftOperation,loadCraftOperations:loadCraftOperations,loadCraftingHistory:loadCraftingHistory,loadOwnedUniques:loadOwnedUniques,getMyUsername:getMyUsername,claimUsername:claimUsername,loadLeaderboard:loadLeaderboard,loadMyLeaderboardEntry:loadMyLeaderboardEntry,loadPlayerProfile:loadPlayerProfile,searchPlayers:searchPlayers,tradeList:tradeList,tradeGet:tradeGet,tradeCreate:tradeCreate,tradeLookupCollection:tradeLookupCollection,tradeAccept:tradeAccept,tradeDecline:tradeDecline,tradeCancel:tradeCancel,tradeHistory:tradeHistory,tradeNotifications:tradeNotifications,tradeMarkRead:tradeMarkRead,getMyPermissions:getMyPermissions,triviaImport:triviaImport};
})(window);
