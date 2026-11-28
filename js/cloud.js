(function(r){
 var cfg=r.CONFIG&&r.CONFIG.supabase,client=null,readyCallbacks=[],authCallbacks=[];
 function configured(){return cfg&&cfg.url&&cfg.anonKey&&cfg.url.indexOf("YOUR_")!==0&&cfg.anonKey.indexOf("YOUR_")!==0&&r.supabase&&r.supabase.createClient}
 function init(){if(client||!configured())return;client=r.supabase.createClient(cfg.url,cfg.anonKey);client.auth.onAuthStateChange(function(_event,session){authCallbacks.forEach(function(fn){fn(session)})});readyCallbacks.splice(0).forEach(function(fn){fn()})}
 function onReady(fn){if(configured()){init();fn() } }
 function need(){init();if(!client)throw new Error("Supabase is not configured yet. Add your Project URL and anon/publishable key in js/config.js.")}
 async function signUp(email,password){need();if(!email||!password)throw new Error("Enter an email and password.");if(password.length<6)throw new Error("Password must be at least 6 characters.");var x=await client.auth.signUp({email:email,password:password});if(x.error)throw x.error;return{needsEmail:!x.data.session}}
 async function signIn(email,password){need();var x=await client.auth.signInWithPassword({email:email,password:password});if(x.error)throw x.error;return x.data}
 async function signOut(){need();var x=await client.auth.signOut();if(x.error)throw x.error}
 async function getSession(){need();var x=await client.auth.getSession();if(x.error)throw x.error;return x.data.session}
 async function load(){need();var s=await getSession();if(!s) return null;var x=await client.from("player_saves").select("save_data").eq("user_id",s.user.id).maybeSingle();if(x.error)throw x.error;return x.data&&x.data.save_data?x.data.save_data:null}
 async function save(state){try{need();var s=await getSession();if(!s)return false;var x=await client.from("player_saves").upsert({user_id:s.user.id,save_data:state,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(x.error)throw x.error;return true}catch(e){console.warn("Cloud save failed:",e);return false}}
 function onAuthChange(fn){authCallbacks.push(fn)}
 r.Cloud={isConfigured:configured,onReady:onReady,onAuthChange:onAuthChange,signUp:signUp,signIn:signIn,signOut:signOut,getSession:getSession,load:load,save:save};
})(window);
