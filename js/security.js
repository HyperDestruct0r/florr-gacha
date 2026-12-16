// Pass 2.6 Account Security — data layer (no DOM). Classic script; exposes window.Security.
// SECURITY MODEL: nothing here grants anything. Every sensitive step is decided by Supabase Auth (TOTP, sessions), the account-security /
// admin-account-security Edge Functions and the database. This file only calls them and reports what the server answered.
// It never stores, logs or returns passwords, TOTP secrets, recovery codes or security answers (a new recovery code is handed straight to the UI once).
(function(r){
"use strict";
var pendingGate=null,recoverySeen=false,recoveryHash=/[#&?]type=recovery\b/.test(String(r.location&&r.location.hash||"")+String(r.location&&r.location.search||""));

function client(){if(!r.Cloud||!r.Cloud.rawClient)throw new Error("Supabase is not configured.");return r.Cloud.rawClient()}
function cleanError(e,fallback){var m=e&&e.message?String(e.message):"";var x=/^([A-Z_]+):\s*([\s\S]*)$/.exec(m);if(x)m=x[2];if(!m||/jwt|token|secret|stack|at \w+\.|\/functions\/|sql|relation|pgrst/i.test(m))m=fallback||"Something went wrong. Please try again.";var err=new Error(m);err.code=(e&&e.code)||(x&&x[1])||null;return err}
async function invoke(fn,body){
 var x=await client().functions.invoke(fn,{body:body});
 if(!x.error)return x.data;
 var ctx=x.error.context,b=null;if(ctx&&typeof ctx.json==="function"){try{b=await ctx.json()}catch(_){b=null}}
 var err=new Error(b&&b.error?b.error:"Could not reach the server. Check your connection and try again.");err.code=(b&&b.code)||"NETWORK";throw err}

// ---- read models (all derived by the database from the verified JWT) ----
function status(){return r.Cloud.securityStatus()}
function sessions(){return r.Cloud.securitySessions()}
function notifications(n){return r.Cloud.securityNotifications(n)}
function markRead(){return r.Cloud.securityMarkRead()}
function ackReview(){return r.Cloud.securityAckReview()}

// ---- TOTP (Supabase native MFA; no custom algorithm, no secrets in our tables) ----
async function aal(){var x=await client().auth.mfa.getAuthenticatorAssuranceLevel();if(x.error)throw cleanError(x.error,"Could not check your sign-in level.");return x.data}
async function factors(){var x=await client().auth.mfa.listFactors();if(x.error)throw cleanError(x.error,"Could not load your authenticators.");return{verified:(x.data.totp||[]),all:(x.data.all||[])}}
// Starts enrolment. Unfinished (unverified) factors from an abandoned attempt are removed first so the enrolment cannot collide with them.
async function enrollTotp(){
 var f=await client().auth.mfa.listFactors();
 if(!f.error){var stale=(f.data.all||[]).filter(function(x){return x.factor_type==="totp"&&x.status==="unverified"});for(var i=0;i<stale.length;i++){try{await client().auth.mfa.unenroll({factorId:stale[i].id})}catch(_){}}}
 var x=await client().auth.mfa.enroll({factorType:"totp",friendlyName:"Authenticator "+new Date().toISOString().slice(0,10),issuer:"Florr Gacha"});
 if(x.error)throw cleanError(x.error,"Could not start authenticator setup.");
 return{factorId:x.data.id,qr:x.data.totp&&x.data.totp.qr_code,uri:x.data.totp&&x.data.totp.uri,secret:x.data.totp&&x.data.totp.secret}}
async function cancelEnroll(factorId){try{await client().auth.mfa.unenroll({factorId:factorId})}catch(_){}}
function validCode(code){return typeof code==="string"&&/^\d{6}$/.test(code.replace(/\s+/g,""))}
// challenge -> verify. The same pair completes enrolment and the sign-in challenge.
async function verifyCode(factorId,code){
 var c=String(code||"").replace(/\s+/g,"");if(!validCode(c)){var e=new Error("Enter the 6-digit code from your authenticator app.");e.code="BAD_CODE";throw e}
 var ch=await client().auth.mfa.challenge({factorId:factorId});
 if(ch.error){var e1=new Error(/expired/i.test(ch.error.message||"")?"That challenge expired. Try again.":"Could not start verification. Check your connection and try again.");e1.code="CHALLENGE_FAILED";throw e1}
 var v=await client().auth.mfa.verify({factorId:factorId,challengeId:ch.data.id,code:c});
 if(v.error){var m=/expired/i.test(v.error.message||"")?"That challenge expired. Request a new code and try again.":/invalid|incorrect/i.test(v.error.message||"")?"That code was not correct. Check the time on your device and try again.":"Verification failed. Please try again.";var e2=new Error(m);e2.code="VERIFY_FAILED";throw e2}
 return true}

// ---- sign-in gate: a password-only (aal1) session on an MFA account is NOT treated as signed in until the code is verified ----
function gate(session){
 if(!session)return Promise.resolve(true);
 if(pendingGate)return pendingGate;
 pendingGate=(async function(){
  try{
   var a=await aal();
   if(a.nextLevel==="aal2"&&a.currentLevel!=="aal2"){
    var ok=r.SecurityUI&&r.SecurityUI.promptMfa?await r.SecurityUI.promptMfa():false;
    if(!ok){try{await client().auth.signOut({scope:"local"})}catch(_){}return false}
   }
   return true;
  }catch(_){try{await client().auth.signOut({scope:"local"})}catch(__){}return false}   // fail closed if assurance level cannot be verified
  finally{pendingGate=null}
 })();
 return pendingGate}

// ---- password reset / change (Supabase Auth). The reset answer is always the same, whether or not the address has an account. ----
async function requestReset(email){
 if(!email||email.indexOf("@")<1)throw new Error("Enter your account email first.");
 await client().auth.resetPasswordForEmail(email.trim(),{redirectTo:r.location.origin+r.location.pathname});
 return true}
async function setPassword(newPassword,nonce){
 if(typeof newPassword!=="string"||newPassword.length<8)throw new Error("Use at least 8 characters.");
 var args={password:newPassword};if(nonce)args.nonce=nonce;
 var x=await client().auth.updateUser(args);
 if(x.error){var m=x.error.message||"";var e=new Error(/reauth/i.test(m)?"Confirm with the code we emailed you.":/same/i.test(m)?"Choose a password you have not used on this account.":/weak|short|length/i.test(m)?"That password is too weak.":/aal2|mfa/i.test(m)?"Verify your authenticator first.":"The password could not be changed.");e.code=/reauth/i.test(m)?"REAUTH":"FAILED";throw e}
 return true}
async function sendReauthCode(){var x=await client().auth.reauthenticate();if(x.error)throw cleanError(x.error,"Could not send the confirmation code.");return true}
function onRecovery(fn){
 function once(){if(recoverySeen)return;recoverySeen=true;fn()}
 try{client().auth.onAuthStateChange(function(ev){if(ev==="PASSWORD_RECOVERY")setTimeout(once,0)})}catch(_){}
 if(recoveryHash)client().auth.getSession().then(function(){setTimeout(function(){if(!recoverySeen)once()},1500)})}

// ---- Edge Function actions (each re-verifies identity, MFA level, password and rate limits on the server) ----
function generateRecoveryCode(password){return invoke("account-security",{action:"generate_recovery_code",password:password})}
function setSecurityQuestion(question,answer,password){return invoke("account-security",{action:"set_security_question",question:question,answer:answer,password:password})}
function disableSecurityQuestion(password){return invoke("account-security",{action:"disable_security_question",password:password})}
function disableMfa(factorId,password){return invoke("account-security",{action:"disable_mfa",factorId:factorId,password:password})}
function revokeSessions(scope){return invoke("account-security",{action:"revoke_sessions",scope:scope})}
function adminCall(body){return invoke("admin-account-security",body)}

// ---- display helpers ----
// Honest device label: parsed from the user-agent string Supabase recorded; null when there is none (the UI then says "Unknown device").
function describeAgent(ua){
 if(!ua||typeof ua!=="string")return null;
 var b=/Edg\//.test(ua)?"Edge":/OPR\/|Opera/.test(ua)?"Opera":/Firefox\//.test(ua)?"Firefox":/Chrome\//.test(ua)?"Chrome":/Safari\//.test(ua)?"Safari":null;
 var o=/CrOS/.test(ua)?"ChromeOS":/Windows/.test(ua)?"Windows":/Android/.test(ua)?"Android":/iPhone|iPad|iOS/.test(ua)?"iOS":/Mac OS X|Macintosh/.test(ua)?"macOS":/Linux/.test(ua)?"Linux":null;
 if(!b&&!o)return null;return(b||"Browser")+(o?" on "+o:"")}
var CAN_SEND=true;
r.Security={status:status,sessions:sessions,notifications:notifications,markRead:markRead,ackReview:ackReview,aal:aal,factors:factors,enrollTotp:enrollTotp,cancelEnroll:cancelEnroll,verifyCode:verifyCode,validCode:validCode,gate:gate,
 requestReset:requestReset,setPassword:setPassword,sendReauthCode:sendReauthCode,onRecovery:onRecovery,generateRecoveryCode:generateRecoveryCode,setSecurityQuestion:setSecurityQuestion,
 disableSecurityQuestion:disableSecurityQuestion,disableMfa:disableMfa,revokeSessions:revokeSessions,adminCall:adminCall,describeAgent:describeAgent,cleanError:cleanError};
if(typeof module!=="undefined")module.exports=r.Security;
})(typeof window!=="undefined"?window:globalThis);
