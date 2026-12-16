// Pass 2.4 shared progression helpers + the reusable profile-card renderer.
// DISPLAY ONLY: the database is the authority for XP, levels, ownership and unlocks (tests keep this formula identical to the SQL).
// Framework-free and DOM-optional: ProfileCard.toSVG() returns a plain string so a Discord bot (Node) can rasterise the same card.
(function(r){
"use strict";
var F={base:100,linear:25,quadratic:5};          // XP_next(L) = base + linear*(L-1) + quadratic*(L-1)^2   (mirror of progression_config)
function next(L){var n=Math.max(1,Math.floor(L))-1;return F.base+F.linear*n+F.quadratic*n*n}
function cum(L){var n=Math.max(1,Math.floor(L))-1;return F.base*n+F.linear*n*(n-1)/2+F.quadratic*(n-1)*n*(2*n-1)/6}
function cumTenths(L){return cum(L)*10}
function nextTenths(L){return next(L)*10}
function levelForTenths(t){t=Number(t)||0;if(t<=0)return 1;var lo=1,hi=2000000,mid;while(lo<hi){mid=Math.floor((lo+hi+1)/2);if(cumTenths(mid)<=t)lo=mid;else hi=mid-1}return lo}
// progress of a player given total XP in tenths
function progress(t){var L=levelForTenths(t),into=t-cumTenths(L),need=nextTenths(L);return{level:L,into_tenths:into,needed_tenths:need,pct:Math.max(0,Math.min(100,Math.floor(into*1000/need)/10))}}
function fmtXp(tenths){var n=Number(tenths)||0,whole=Math.floor(n/10),dec=n%10;return whole.toLocaleString("en-US")+(dec?"."+dec:"")}
function fmtGain(tenths){return"+"+fmtXp(tenths)+" XP"}
function color(c,d){return/^#[0-9a-fA-F]{6}$/.test(c||"")?c:(d||"#42b9e8")}
function id(x){return/^[a-z0-9-]{1,40}$/.test(x||"")?x:null}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function frameCss(s){s=s||{};var w=Math.max(1,Math.min(6,Number(s.width)||2)),ln=["solid","double","dashed"].indexOf(s.line)>=0?s.line:"solid";if(ln==="double"&&w<3)w=3;return"border:"+w+"px "+ln+" "+color(s.border)+";box-shadow:0 0 10px "+color(s.glow)+"55"}
function bgCss(s){s=s||{};var a=Math.max(0,Math.min(360,Number(s.angle)||135));return"background:linear-gradient("+a+"deg,"+color(s.from,"#171f2e")+","+color(s.to,"#202b3d")+")"}
function catalogMap(list){var m={};(list||[]).forEach(function(c){m[c.id]=c});return m}
function pick(cat,idv,kind){var c=idv&&cat?cat[idv]:null;return c&&c.kind===kind?c:null}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined&&x!==null)e.textContent=x;return e}

// ---- DOM profile card -------------------------------------------------------------------------------------------------
// data: public/own profile object {username, progress, equipped, stats}; cat: id -> cosmetic; o: {completionPct, compact}
function fetchAvatarImage(img,url,fallback){
 if(typeof fetch!=="function"||!window.URL||!URL.createObjectURL){img.src=url;return}
 var key=(window.CONFIG&&CONFIG.supabase&&CONFIG.supabase.publishableKey)||"";
 fetch(url,{headers:key?{apikey:key}:{}}).then(function(res){if(!res.ok)throw new Error("avatar unavailable");return res.blob()}).then(function(blob){
  var objectUrl=URL.createObjectURL(blob);img.onload=function(){URL.revokeObjectURL(objectUrl)};img.onerror=function(){URL.revokeObjectURL(objectUrl);var host=img.parentNode;img.remove();if(host&&!host.textContent)host.textContent=fallback};img.src=objectUrl;
 }).catch(function(){var host=img.parentNode;if(host){img.remove();if(!host.textContent)host.textContent=fallback}});
}
function avatar(name,frame,opts){
 opts=opts||{};
 var wrap=el("span","pc-avatar-wrap");
 wrap.setAttribute("aria-hidden","true");
 var a=el("span","pc-avatar",(name||"?").charAt(0).toUpperCase());
 if(opts.avatarUrl){
  var img=el("img","pc-avatar-img");
  img.alt="";
  img.onerror=function(){img.remove();};
  a.textContent="";
  a.appendChild(img);
  fetchAvatarImage(img,opts.avatarUrl,(name||"?").charAt(0).toUpperCase());
 }
 if(frame){
  if(frame.asset_path){
   var fimg=el("img","pc-frame-img");
   fimg.src=frame.asset_path;
   fimg.alt="";
   wrap.appendChild(fimg);
  }else{
   a.style.cssText=frameCss(frame.style);
  }
 }
 wrap.appendChild(a);
 if(opts.deco&&opts.deco.asset_path){
  var dimg=el("img","pc-deco-img");
  dimg.src=opts.deco.asset_path;
  dimg.alt="";
  wrap.appendChild(dimg);
 }
 return wrap;
}
function render(data,cat,o){
 o=o||{};var eq=data.equipped||{},pr=data.progress||{},st=data.stats||{};
 var frame=pick(cat,eq.frame_id,"frame"),bg=pick(cat,eq.background_id,"background"),badge=pick(cat,eq.badge_id,"badge"),title=pick(cat,eq.title_id,"title");
 var deco=pick(cat,eq.avatar_deco_id,"avatar_deco");
 var card=el("article","pc"+(o.compact?" compact":""));card.setAttribute("aria-label",data.username+", level "+pr.level);
 var bgStyle = "";
 if(bg&&bg.asset_path){
  bgStyle = "background-image:url("+bg.asset_path+");background-size:cover;background-position:center;";
 }else{
  bgStyle = bgCss(bg&&bg.style);
 }
 card.style.cssText=bgStyle+(frame?(frame.asset_path?"border-color:transparent;":frameCss(frame.style)):"");
 // A profile frame belongs to the whole card, not the avatar. Keep it as a
 // transparent overlay so the card content and background remain independent.
 if(frame&&frame.asset_path&&/^assets\/[a-z0-9/_-]+\.(webp|png)$/i.test(frame.asset_path)){
  var frameArt=el("img","pc-frame-art");frameArt.src=frame.asset_path;frameArt.alt="";frameArt.setAttribute("aria-hidden","true");
  frameArt.onerror=function(){frameArt.remove();card.style.borderColor=color(frame.style&&frame.style.border,"#42b9e8");card.style.boxShadow="0 0 10px "+color(frame.style&&frame.style.glow,"#42b9e8")+"55"};
  card.appendChild(frameArt);
 }
 if(bg&&bg.style&&bg.style.pattern&&bg.style.pattern!=="none")card.classList.add("pat-"+(bg.style.pattern==="dots"?"dots":"diag"));
 var avatarUrl = null;
 if(data.has_avatar && data.public_id && window.C && C.supabase && C.supabase.url){
  avatarUrl = C.supabase.url + "/functions/v1/serve-avatar?public_id=" + encodeURIComponent(data.public_id);
 }
 var top=el("div","pc-top");top.appendChild(avatar(data.username,null,{avatarUrl:avatarUrl,deco:deco}));
 var who=el("div","pc-who"),nm=el("div","pc-name");nm.appendChild(el("span","pc-user",data.username));
 if(badge){var b=el("span","pc-badge",(badge.style&&badge.style.glyph)||"\u2605");b.style.color=color(badge.style&&badge.style.color);b.title=badge.name;b.setAttribute("role","img");b.setAttribute("aria-label",badge.name+" badge");nm.appendChild(b)}
 who.appendChild(nm);
 if(title){var t=el("div","pc-title",title.name);t.style.color=color(title.style&&title.style.color,"#e6b85c");who.appendChild(t)}
 top.appendChild(who);var lv=el("div","pc-level");lv.appendChild(el("small","","LEVEL"));lv.appendChild(el("b","",String(pr.level||1)));top.appendChild(lv);
 card.appendChild(top);
 var bar=el("div","pc-bar");bar.setAttribute("role","progressbar");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax","100");
 var p=pr.needed_tenths?Math.max(0,Math.min(100,Math.floor((pr.into_level_tenths||0)*1000/pr.needed_tenths)/10)):0;bar.setAttribute("aria-valuenow",String(p));
 var fill=el("i");fill.style.width=p+"%";bar.appendChild(fill);card.appendChild(bar);
 card.appendChild(el("div","pc-xp",fmtXp(pr.into_level_tenths||0)+" / "+fmtXp(pr.needed_tenths||0)+" XP \u00b7 "+p+"%"));
 var fx=eq.featured&&id(eq.featured.petal_id);
 if(fx){var f=el("div","pc-feat"),img=el("img");img.src="icons/"+fx+".png";img.alt="";img.width=40;img.height=40;img.decoding="async";img.onerror=function(){img.style.visibility="hidden"};f.appendChild(img);
  var ft=el("div","pc-feat-t");ft.appendChild(el("small","","Featured petal"));ft.appendChild(el("span","",(o.petalName?o.petalName(fx):fx)+" \u00b7 "+eq.featured.rarity+(eq.featured.finish!=="Normal"?" "+eq.featured.finish:"")));f.appendChild(ft);card.appendChild(f)}
 var g=el("div","pc-stats");
 [["Collection score",Number(st.score||0).toLocaleString("en-US")],["Completion",o.completionPct==null?"\u2014":o.completionPct+"%"],["Packs opened",Number(st.packs_opened||0).toLocaleString("en-US")]].forEach(function(x){var d=el("div");d.appendChild(el("small","",x[0]));d.appendChild(el("b","",x[1]));g.appendChild(d)});
 card.appendChild(g);return card}

// ---- SVG profile card (string; no DOM) --------------------------------------------------------------------------------
function toSVG(data,cat,o){
 o=o||{};var eq=data.equipped||{},pr=data.progress||{},st=data.stats||{};
 var frame=pick(cat,eq.frame_id,"frame"),bg=pick(cat,eq.background_id,"background"),badge=pick(cat,eq.badge_id,"badge"),title=pick(cat,eq.title_id,"title");
 var fs=(frame&&frame.style)||{},bs=(bg&&bg.style)||{},p=pr.needed_tenths?Math.max(0,Math.min(100,Math.floor((pr.into_level_tenths||0)*1000/pr.needed_tenths)/10)):0;
 var s='<svg xmlns="http://www.w3.org/2000/svg" width="480" height="220" viewBox="0 0 480 220" role="img" aria-label="'+esc(data.username)+' profile card">';
 s+='<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+color(bs.from,"#171f2e")+'"/><stop offset="1" stop-color="'+color(bs.to,"#202b3d")+'"/></linearGradient></defs>';
 s+='<rect x="2" y="2" width="476" height="216" rx="14" fill="url(#g)" stroke="'+color(fs.border)+'" stroke-width="'+Math.max(1,Math.min(6,Number(fs.width)||2))+'"/>';
 s+='<circle cx="52" cy="56" r="28" fill="#0e1420" stroke="'+color(fs.border)+'" stroke-width="3"/><text x="52" y="66" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#e8eefc">'+esc((data.username||"?").charAt(0).toUpperCase())+'</text>';
 s+='<text x="94" y="50" font-family="sans-serif" font-size="22" font-weight="700" fill="#e8eefc">'+esc(data.username)+(badge?' <tspan fill="'+color(badge.style&&badge.style.color)+'">'+esc((badge.style&&badge.style.glyph)||"\u2605")+'</tspan>':"")+'</text>';
 if(title)s+='<text x="94" y="72" font-family="sans-serif" font-size="14" fill="'+color(title.style&&title.style.color,"#e6b85c")+'">'+esc(title.name)+'</text>';
 s+='<text x="450" y="46" text-anchor="end" font-family="sans-serif" font-size="12" fill="#9fb0cc">LEVEL</text><text x="450" y="76" text-anchor="end" font-family="sans-serif" font-size="30" font-weight="700" fill="#e6b85c">'+esc(pr.level||1)+'</text>';
 s+='<rect x="24" y="104" width="432" height="10" rx="5" fill="#0e1420"/><rect x="24" y="104" width="'+(432*p/100).toFixed(1)+'" height="10" rx="5" fill="#42b9e8"/>';
 s+='<text x="24" y="132" font-family="sans-serif" font-size="12" fill="#9fb0cc">'+esc(fmtXp(pr.into_level_tenths||0)+" / "+fmtXp(pr.needed_tenths||0)+" XP \u00b7 "+p+"%")+'</text>';
 [["Collection score",Number(st.score||0).toLocaleString("en-US")],["Completion",o.completionPct==null?"\u2014":o.completionPct+"%"],["Packs opened",Number(st.packs_opened||0).toLocaleString("en-US")]].forEach(function(x,i){
  s+='<text x="'+(24+i*150)+'" y="170" font-family="sans-serif" font-size="11" fill="#9fb0cc">'+esc(x[0])+'</text><text x="'+(24+i*150)+'" y="196" font-family="sans-serif" font-size="20" font-weight="700" fill="#e8eefc">'+esc(x[1])+'</text>'});
 if(frame&&frame.asset_path&&/^assets\/[a-z0-9/_-]+\.(webp|png)$/i.test(frame.asset_path)){
  s+='<image href="'+esc(frame.asset_path)+'" x="0" y="0" width="480" height="220" preserveAspectRatio="none" pointer-events="none"/>';
 }else if(frame){
  s+='<rect x="2" y="2" width="476" height="216" rx="14" fill="none" stroke="'+color(fs.border)+'" stroke-width="'+Math.max(1,Math.min(6,Number(fs.width)||2))+'"/>';
 }
 return s+'</svg>'}

var API={formula:F,next:next,cumulative:cum,nextTenths:nextTenths,cumulativeTenths:cumTenths,levelForTenths:levelForTenths,progress:progress,fmtXp:fmtXp,fmtGain:fmtGain,
 safeColor:color,safePetalId:id,frameCss:frameCss,bgCss:bgCss,catalogMap:catalogMap};
r.Progression=API;
r.ProfileCard={render:render,toSVG:toSVG,avatar:avatar};
if(typeof module!=="undefined"&&module.exports){module.exports={Progression:API,ProfileCard:{toSVG:toSVG}}}
})(typeof window!=="undefined"?window:this);
