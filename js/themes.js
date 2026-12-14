// Pass 2.2 — Global theme system. THE single source of truth for themes: token sets, asset manifest, loader, and global-theme sync.
// ADDING A THEME = (1) add an entry to THEMES (tokens = only what differs from BASE), (2) add its MANIFEST entry, (3) drop its artwork in
// assets/themes/<id>/, (4) it is registered by being in both tables. No page/component code changes. See docs/THEMES.md.
// SECURITY: this file only DISPLAYS the server's choice. Who may CHANGE the global theme is decided by the database function
// set_active_theme (Owner only, Pass 2.1 app_owners). Preview here is purely local and never calls the server.
(function(r){
"use strict";
var VERSION=3;                       // THEME_CONFIG_VERSION: bump when a theme definition changes incompatibly (stored with the active theme)
var CACHE_KEY="florr.theme.v1",POLL_MS=300000;

// Base tokens = the Default theme (identical to the :root defaults in css/style.css; tests keep both equal).
var BASE={"--bg":"#101521","--bg2":"#171F2E","--p":"#202B3D","--p2":"#29374B","--cy":"#42B9E8","--cy-d":"#2a8fba","--t":"#F1F4FA","--m":"#9BA9BC",
 "--line":"rgba(155,169,188,.16)","--line2":"rgba(155,169,188,.28)","--hi":"#E6B85C","--hi-rgb":"230,184,92","--hi-ink":"#2a1b00","--cy-rgb":"66,185,232",
 "--acc-hi":"#52c5f1","--acc-lo":"#2f9fd0","--acc-hi2":"#6dd0f5","--acc-lo2":"#3aa9da","--acc-edge":"#7fd8f7","--acc-ink":"#06202d","--acc-deep":"#1b6788","--av2":"#2b6fb3",
 "--hover":"#33455d","--on-text":"#cdeefc","--ph":"#7d8ba0","--sheen":"rgba(41,55,75,.35)","--top-bg":"rgba(16,21,33,.94)","--side-bg":"rgba(23,31,46,.78)","--nav-bg":"#101521",
 "--scrim":"rgba(8,11,18,.84)","--tip-bg":"#0b101a","--shadow":"0 6px 18px rgba(4,8,16,.35)","--r-l":"16px","--r-m":"12px",
 "--veil":"linear-gradient(180deg,rgba(16,21,33,0),rgba(16,21,33,0))","--bg-fallback":"linear-gradient(180deg,#101521,#171F2E)"};
// NEVER themed (semantic): --gold (Golden finish / warnings), --ok, --bad, and the rarity colors in config.js. Tests enforce this.

function T(over){var o={},k;for(k in BASE)o[k]=BASE[k];for(k in over)o[k]=over[k];return o}

var THEMES={
 "default":{id:"default",name:"Default",category:"core",description:"The original Florr Gacha look: a dark fantasy night of navy and charcoal with cyan accents and gold highlights.",tokens:T({})},
 "garden":{id:"garden",name:"Garden",category:"core",description:"A sunlit fantasy garden: lush trees, wildflowers and a winding stone path, with leaf-green accents and warm golden light.",tokens:T({
  "--bg":"#0f1c14","--bg2":"#16281b","--p":"#1d3323","--p2":"#294632","--cy":"#7ad88a","--cy-d":"#4fae62","--t":"#f0f7ec","--m":"#a9c2a9",
  "--line":"rgba(190,225,190,.18)","--line2":"rgba(190,225,190,.30)","--hi":"#f4c76a","--hi-rgb":"244,199,106","--hi-ink":"#2a1b00","--cy-rgb":"122,216,138",
  "--acc-hi":"#8fe39c","--acc-lo":"#4fb868","--acc-hi2":"#a6ecb0","--acc-lo2":"#62c77a","--acc-edge":"#c3f5ca","--acc-ink":"#07220f","--acc-deep":"#2a7a3c","--av2":"#2f8a4a",
  "--hover":"#35583f","--on-text":"#dcf7e0","--ph":"#86a08a","--sheen":"rgba(80,130,90,.30)","--top-bg":"rgba(13,26,18,.94)","--side-bg":"rgba(18,34,24,.80)","--nav-bg":"#0f1c14",
  "--scrim":"rgba(5,12,8,.84)","--tip-bg":"#08130c","--shadow":"0 6px 18px rgba(2,10,4,.38)","--r-l":"18px","--r-m":"13px",
  "--veil":"radial-gradient(ellipse at 50% 42%,rgba(8,20,12,.34),rgba(8,20,12,.08) 72%),linear-gradient(180deg,rgba(8,20,12,.22),rgba(8,20,12,0) 30%)",
  "--bg-fallback":"linear-gradient(180deg,#2c6b73 0%,#7fae78 50%,#2f6f3a 100%)"})},
 "winter":{id:"winter",name:"Winter",category:"core",description:"A frozen twilight valley: snow-laden evergreens, an ice-bound lake, glittering crystals and distant mountains under a soft aurora.",tokens:T({
  "--bg":"#0b1626","--bg2":"#112239","--p":"#192e47","--p2":"#243f5e","--cy":"#8fd8ff","--cy-d":"#5eb4e6","--t":"#f2f8ff","--m":"#a8bdd4",
  "--line":"rgba(170,205,240,.18)","--line2":"rgba(170,205,240,.30)","--hi":"#dff1ff","--hi-rgb":"223,241,255","--hi-ink":"#0b2236","--cy-rgb":"143,216,255",
  "--acc-hi":"#a6e2ff","--acc-lo":"#62b8ee","--acc-hi2":"#bdeaff","--acc-lo2":"#78c4f4","--acc-edge":"#dff4ff","--acc-ink":"#06202d","--acc-deep":"#3a7fae","--av2":"#3f86c4",
  "--hover":"#33567a","--on-text":"#e6f6ff","--ph":"#8aa1ba","--sheen":"rgba(110,160,210,.22)","--top-bg":"rgba(9,20,36,.94)","--side-bg":"rgba(14,29,48,.80)","--nav-bg":"#0b1626",
  "--scrim":"rgba(4,10,20,.86)","--tip-bg":"#07111e","--shadow":"0 6px 18px rgba(2,6,16,.42)","--r-l":"14px","--r-m":"11px",
  "--veil":"radial-gradient(ellipse at 50% 45%,rgba(6,14,30,.34),rgba(6,14,30,.08) 72%),linear-gradient(180deg,rgba(6,14,30,.18),rgba(6,14,30,0) 30%)",
  "--bg-fallback":"linear-gradient(180deg,#0b1d3c 0%,#2f6296 45%,#9fcce6 60%,#bcd6ec 100%)"})},
 "christmas-new-year":{id:"christmas-new-year",name:"Christmas / New Year",category:"seasonal",description:"A festive winter village beneath the aurora, with glowing cottages, decorated evergreens and New Year's fireworks.",tokens:T({
  "--bg":"#091626","--bg2":"#10263c","--p":"#132a40","--p2":"#1d3a52","--cy":"#a3e2ff","--cy-d":"#67c5ed","--t":"#f2f8ff","--m":"#b4cadb",
  "--line":"rgba(177,219,242,.18)","--line2":"rgba(177,219,242,.30)","--hi":"#ffd98b","--hi-rgb":"255,217,139","--hi-ink":"#35200a","--cy-rgb":"163,226,255",
  "--acc-hi":"#a8e5ff","--acc-lo":"#65c3ec","--acc-hi2":"#c2efff","--acc-lo2":"#83d1f3","--acc-edge":"#e0f7ff","--acc-ink":"#082336","--acc-deep":"#397ca0","--av2":"#3b83a8",
  "--hover":"#355a76","--on-text":"#e0f5ff","--ph":"#91adbf","--sheen":"rgba(100,160,200,.22)","--top-bg":"rgba(8,21,36,.94)","--side-bg":"rgba(13,31,50,.82)","--nav-bg":"#091626",
  "--scrim":"rgba(3,10,20,.86)","--tip-bg":"#06101d","--shadow":"0 6px 18px rgba(2,7,16,.42)","--r-l":"17px","--r-m":"12px",
  "--veil":"radial-gradient(ellipse at 50% 42%,rgba(3,12,24,.42),rgba(3,12,24,.12) 72%),linear-gradient(180deg,rgba(3,12,24,.24),rgba(3,12,24,0) 32%)",
  "--bg-fallback":"linear-gradient(180deg,#07152a 0%,#173b61 48%,#244c68 100%)"})},
 "autumn-harvest":{id:"autumn-harvest",name:"Autumn / Harvest",category:"seasonal",description:"An enchanted harvest path framed by amber foliage, copper leaves and the warm light of late autumn.",tokens:T({
  "--bg":"#1c160f","--bg2":"#2b2015","--p":"#3a2a1b","--p2":"#4a3622","--cy":"#ffd08a","--cy-d":"#e5a653","--t":"#fff5e8","--m":"#d0b99e",
  "--line":"rgba(238,190,126,.18)","--line2":"rgba(238,190,126,.30)","--hi":"#ffd27d","--hi-rgb":"255,210,125","--hi-ink":"#35200a","--cy-rgb":"255,208,138",
  "--acc-hi":"#f5c879","--acc-lo":"#d98b36","--acc-hi2":"#ffdda0","--acc-lo2":"#e8a34d","--acc-edge":"#ffe2a8","--acc-ink":"#2c1907","--acc-deep":"#92551f","--av2":"#a7652d",
  "--hover":"#63472c","--on-text":"#ffebd0","--ph":"#b99d7f","--sheen":"rgba(180,112,45,.22)","--top-bg":"rgba(28,22,15,.95)","--side-bg":"rgba(43,32,21,.84)","--nav-bg":"#1c160f",
  "--scrim":"rgba(12,8,4,.86)","--tip-bg":"#171008","--shadow":"0 6px 18px rgba(10,5,1,.42)","--r-l":"18px","--r-m":"13px",
  "--veil":"radial-gradient(ellipse at 50% 42%,rgba(30,17,7,.38),rgba(30,17,7,.12) 72%),linear-gradient(180deg,rgba(30,17,7,.24),rgba(30,17,7,0) 32%)",
  "--bg-fallback":"linear-gradient(180deg,#49301a 0%,#93602c 48%,#3d2818 100%)"})}
,
 "jungle":{id:"jungle",name:"Jungle",category:"biomes",description:"A forest training clearing with a cozy cabin, target dummies, and dense trees framing the scene.",tokens:T({"--bg":"#0c1b12","--bg2":"#13271a","--p":"#1b3524","--p2":"#294a32","--cy":"#8cdb91","--cy-d":"#5bbd6c","--t":"#f0f8ed","--m":"#b0c9b0","--line":"rgba(190,225,190,.18)","--line2":"rgba(190,225,190,.30)","--hi":"#f0c878","--hi-rgb":"240,200,120","--hi-ink":"#2a1b00","--cy-rgb":"140,219,145","--acc-hi":"#9be5a1","--acc-lo":"#56b96b","--acc-hi2":"#b6efbb","--acc-lo2":"#6bc77e","--acc-edge":"#d0f5d3","--acc-ink":"#092010","--acc-deep":"#286c3c","--av2":"#2f8247","--hover":"#355c3e","--on-text":"#e0f5df","--ph":"#91ad94","--sheen":"rgba(80,140,90,.25)","--top-bg":"rgba(10,25,15,.95)","--side-bg":"rgba(16,35,22,.84)","--nav-bg":"#0c1b12","--scrim":"rgba(4,12,7,.86)","--tip-bg":"#07130b","--shadow":"0 6px 18px rgba(2,8,4,.42)","--r-l":"18px","--r-m":"13px","--veil":"radial-gradient(ellipse at 50% 45%,rgba(5,18,8,.30),rgba(5,18,8,.10) 72%),linear-gradient(180deg,rgba(5,18,8,.20),rgba(5,18,8,0) 32%)","--bg-fallback":"linear-gradient(180deg,#12331e 0%,#28613a 48%,#102418 100%)"})},
 "ocean":{id:"ocean",name:"Ocean",category:"biomes",description:"A vivid underwater world of coral, sea plants, bubbles, distant fish, and shafts of filtered sunlight.",tokens:T({"--bg":"#071b2a","--bg2":"#0d2a3d","--p":"#103044","--p2":"#1d4962","--cy":"#75d8f2","--cy-d":"#3baecf","--t":"#effaff","--m":"#a9cbd8","--line":"rgba(165,220,238,.18)","--line2":"rgba(165,220,238,.30)","--hi":"#f1c978","--hi-rgb":"241,201,120","--hi-ink":"#2a1b00","--cy-rgb":"117,216,242","--acc-hi":"#83e1f5","--acc-lo":"#3daecb","--acc-hi2":"#a9edfa","--acc-lo2":"#59c5df","--acc-edge":"#c5f5fc","--acc-ink":"#06202d","--acc-deep":"#236f91","--av2":"#287a9b","--hover":"#28546a","--on-text":"#dff7ff","--ph":"#89afbf","--sheen":"rgba(65,160,190,.22)","--top-bg":"rgba(5,24,38,.95)","--side-bg":"rgba(10,39,56,.84)","--nav-bg":"#071b2a","--scrim":"rgba(2,12,20,.87)","--tip-bg":"#04131e","--shadow":"0 6px 18px rgba(1,8,14,.44)","--r-l":"16px","--r-m":"12px","--veil":"radial-gradient(ellipse at 50% 45%,rgba(2,18,30,.30),rgba(2,18,30,.08) 72%),linear-gradient(180deg,rgba(2,18,30,.18),rgba(2,18,30,0) 32%)","--bg-fallback":"linear-gradient(180deg,#07304d 0%,#087ca0 50%,#06253a 100%)"})},
 "desert":{id:"desert",name:"Desert",category:"biomes",description:"Golden dunes, sandstone formations, cacti, and a distant pyramid beneath a warm desert sun.",tokens:T({"--bg":"#24190f","--bg2":"#332316","--p":"#3b2818","--p2":"#5a3d25","--cy":"#ffd08a","--cy-d":"#d99a4b","--t":"#fff6e9","--m":"#d4b999","--line":"rgba(245,205,150,.18)","--line2":"rgba(245,205,150,.30)","--hi":"#ffe0a0","--hi-rgb":"255,224,160","--hi-ink":"#35200a","--cy-rgb":"255,208,138","--acc-hi":"#ffdb9a","--acc-lo":"#d58d3b","--acc-hi2":"#ffe7b8","--acc-lo2":"#e5a653","--acc-edge":"#fff0d2","--acc-ink":"#321d08","--acc-deep":"#92551f","--av2":"#a7652d","--hover":"#6a4b2e","--on-text":"#ffedcf","--ph":"#b99b79","--sheen":"rgba(200,135,60,.22)","--top-bg":"rgba(35,24,14,.95)","--side-bg":"rgba(51,35,22,.84)","--nav-bg":"#24190f","--scrim":"rgba(14,8,3,.86)","--tip-bg":"#1b1008","--shadow":"0 6px 18px rgba(12,6,1,.42)","--r-l":"18px","--r-m":"13px","--veil":"radial-gradient(ellipse at 50% 45%,rgba(35,18,5,.24),rgba(35,18,5,.08) 72%),linear-gradient(180deg,rgba(35,18,5,.16),rgba(35,18,5,0) 32%)","--bg-fallback":"linear-gradient(180deg,#a96e2c 0%,#e6b65c 48%,#68411f 100%)"})},
 "hel":{id:"hel",name:"Hel",category:"biomes",description:"A dark crimson wasteland of jagged black rock, glowing fissures, and distant embers.",tokens:T({"--bg":"#1b0b10","--bg2":"#2a1017","--p":"#3b1720","--p2":"#50212b","--cy":"#ff8c79","--cy-d":"#d6534b","--t":"#fff0ed","--m":"#d0a7a5","--line":"rgba(255,170,155,.18)","--line2":"rgba(255,170,155,.30)","--hi":"#ffc078","--hi-rgb":"255,192,120","--hi-ink":"#351300","--cy-rgb":"255,140,121","--acc-hi":"#ff9a83","--acc-lo":"#cf5149","--acc-hi2":"#ffb6a5","--acc-lo2":"#e66a58","--acc-edge":"#ffd0c4","--acc-ink":"#200606","--acc-deep":"#8c2929","--av2":"#8d3038","--hover":"#642a32","--on-text":"#ffe1db","--ph":"#b58b8c","--sheen":"rgba(200,55,45,.22)","--top-bg":"rgba(27,8,14,.96)","--side-bg":"rgba(42,14,21,.86)","--nav-bg":"#1b0b10","--scrim":"rgba(10,2,5,.88)","--tip-bg":"#14070b","--shadow":"0 6px 18px rgba(10,1,4,.48)","--r-l":"16px","--r-m":"12px","--veil":"radial-gradient(ellipse at 50% 45%,rgba(20,2,5,.36),rgba(20,2,5,.12) 72%),linear-gradient(180deg,rgba(20,2,5,.24),rgba(20,2,5,0) 32%)","--bg-fallback":"linear-gradient(180deg,#4a1019 0%,#8e2529 48%,#230b12 100%)"})},
 "neon-seoul":{id:"neon-seoul",name:"Neon Seoul",category:"community",description:"A Seoul-inspired night skyline with Korean signage, three original rooftop guardians, and a faint supernatural arc.",tokens:T({"--bg":"#100d22","--bg2":"#1a1534","--p":"#251d45","--p2":"#34265a","--cy":"#9b8cff","--cy-d":"#7664d8","--t":"#f5f0ff","--m":"#b9afd4","--line":"rgba(190,170,255,.18)","--line2":"rgba(190,170,255,.30)","--hi":"#f3c978","--hi-rgb":"243,201,120","--hi-ink":"#2a1b00","--cy-rgb":"155,140,255","--acc-hi":"#b5a6ff","--acc-lo":"#9184ed","--acc-hi2":"#d1c7ff","--acc-lo2":"#9384ec","--acc-edge":"#e1d9ff","--acc-ink":"#170f36","--acc-deep":"#51419b","--av2":"#5b4aa8","--hover":"#44376c","--on-text":"#e9e2ff","--ph":"#a79abd","--sheen":"rgba(130,95,210,.24)","--top-bg":"rgba(16,12,34,.96)","--side-bg":"rgba(26,20,52,.86)","--nav-bg":"#100d22","--scrim":"rgba(7,5,18,.88)","--tip-bg":"#0c0919","--shadow":"0 6px 18px rgba(4,2,14,.48)","--r-l":"17px","--r-m":"12px","--veil":"radial-gradient(ellipse at 52% 42%,rgba(13,7,30,.30),rgba(13,7,30,.10) 72%),linear-gradient(180deg,rgba(10,6,24,.20),rgba(10,6,24,0) 32%)","--bg-fallback":"linear-gradient(180deg,#15102e 0%,#34245c 48%,#100d22 100%)"})},
 "space":{id:"space",name:"Space",category:"community",description:"An expansive planetary system beneath colorful nebulae, distant galaxies, and a far-off black hole with a glowing accretion disk.",tokens:T({"--bg":"#070916","--bg2":"#10152b","--p":"#171e39","--p2":"#252d50","--cy":"#80baff","--cy-d":"#568bd8","--t":"#f1f3ff","--m":"#aab3d0","--line":"rgba(155,175,255,.18)","--line2":"rgba(155,175,255,.30)","--hi":"#e8c5ff","--hi-rgb":"232,197,255","--hi-ink":"#24102f","--cy-rgb":"128,186,255","--acc-hi":"#9bc9ff","--acc-lo":"#5e8fe0","--acc-hi2":"#c0dcff","--acc-lo2":"#7aa7ef","--acc-edge":"#d9e9ff","--acc-ink":"#07152d","--acc-deep":"#345eaa","--av2":"#3f5f9d","--hover":"#303e68","--on-text":"#e0eaff","--ph":"#8998bd","--sheen":"rgba(90,110,210,.22)","--top-bg":"rgba(7,9,22,.96)","--side-bg":"rgba(15,20,43,.86)","--nav-bg":"#070916","--scrim":"rgba(2,3,12,.89)","--tip-bg":"#050711","--shadow":"0 6px 18px rgba(0,0,10,.50)","--r-l":"16px","--r-m":"12px","--veil":"radial-gradient(ellipse at 50% 45%,rgba(5,8,25,.34),rgba(5,8,25,.10) 72%),linear-gradient(180deg,rgba(5,7,22,.20),rgba(5,7,22,0) 32%)","--bg-fallback":"linear-gradient(180deg,#090d27 0%,#29205a 48%,#080a18 100%)"})}

};
var ORDER=["default","garden","winter","christmas-new-year","autumn-harvest","jungle","ocean","desert","hel","neon-seoul","space"];
var GROUPS=[
 {id:"core",name:"Core Themes",description:"The classic Florr Gacha looks.",themes:["default","garden","winter"]},
 {id:"seasonal",name:"Seasonal Themes",description:"Themes for the changing seasons and celebrations.",themes:["christmas-new-year","autumn-harvest"]},
 {id:"biomes",name:"Florr Biomes",description:"Original scenes inspired by the worlds of Florr.io.",themes:["jungle","ocean","desert","hel"]},
 {id:"community",name:"Community / Miscellaneous",description:"Community-requested themes and original fan-inspired worlds.",themes:["neon-seoul","space"]}
];

// ---- centralized asset manifest. Paths are relative to the site root (the GitHub Pages origin). Nothing else in the app names an image path.
// Versioned file names (.v1.) are the cache-busting scheme: changed artwork gets a NEW name, old names are never reused.
function dir(id){return "assets/themes/"+id+"/"}
var MANIFEST={
 "default":{configVersion:VERSION,
  background:{desktop:"assets/bg.svg",mid:"assets/bg.svg",mobile:"assets/bg-mobile.svg",fallback:null},   // the original vector backdrop is kept (tiny, resolution independent)
  preview:dir("default")+"preview.v1.webp",decor:{divider:dir("default")+"decor/divider.v1.svg"}},
 "garden":{configVersion:VERSION,
  background:{desktop:dir("garden")+"background.v1.webp",mid:dir("garden")+"background-1280.v1.webp",mobile:dir("garden")+"background-mobile.v1.webp",fallback:dir("garden")+"background-fallback.v1.jpg"},
  preview:dir("garden")+"preview.v1.webp",decor:{divider:dir("garden")+"decor/divider.v1.svg"}},
 "winter":{configVersion:VERSION,
  background:{desktop:dir("winter")+"background.v1.webp",mid:dir("winter")+"background-1280.v1.webp",mobile:dir("winter")+"background-mobile.v1.webp",fallback:dir("winter")+"background-fallback.v1.jpg"},
  preview:dir("winter")+"preview.v1.webp",decor:{divider:dir("winter")+"decor/divider.v1.svg"}},
 "christmas-new-year":{configVersion:VERSION,
  background:{desktop:dir("christmas-new-year")+"background.v1.webp",mid:dir("christmas-new-year")+"background-1280.v1.webp",mobile:dir("christmas-new-year")+"background-mobile.v1.webp",fallback:dir("christmas-new-year")+"background-fallback.v1.jpg"},
  preview:dir("christmas-new-year")+"preview.v1.webp",decor:{divider:dir("christmas-new-year")+"decor/divider.v1.svg"}},
 "autumn-harvest":{configVersion:VERSION,
  background:{desktop:dir("autumn-harvest")+"background.v1.webp",mid:dir("autumn-harvest")+"background-1280.v1.webp",mobile:dir("autumn-harvest")+"background-mobile.v1.webp",fallback:dir("autumn-harvest")+"background-fallback.v1.jpg"},
  preview:dir("autumn-harvest")+"preview.v1.webp",decor:{divider:dir("autumn-harvest")+"decor/divider.v1.svg"}}
,
 "jungle":{configVersion:VERSION,
  background:{desktop:dir("jungle")+"background.v1.webp",mid:dir("jungle")+"background-1280.v1.webp",mobile:dir("jungle")+"background-mobile.v1.webp",fallback:dir("jungle")+"background-fallback.v1.jpg"},
  preview:dir("jungle")+"preview.v1.webp",decor:{divider:dir("jungle")+"decor/divider.v1.svg"}},
 "ocean":{configVersion:VERSION,
  background:{desktop:dir("ocean")+"background.v1.webp",mid:dir("ocean")+"background-1280.v1.webp",mobile:dir("ocean")+"background-mobile.v1.webp",fallback:dir("ocean")+"background-fallback.v1.jpg"},
  preview:dir("ocean")+"preview.v1.webp",decor:{divider:dir("ocean")+"decor/divider.v1.svg"}},
 "desert":{configVersion:VERSION,
  background:{desktop:dir("desert")+"background.v1.webp",mid:dir("desert")+"background-1280.v1.webp",mobile:dir("desert")+"background-mobile.v1.webp",fallback:dir("desert")+"background-fallback.v1.jpg"},
  preview:dir("desert")+"preview.v1.webp",decor:{divider:dir("desert")+"decor/divider.v1.svg"}},
 "hel":{configVersion:VERSION,
  background:{desktop:dir("hel")+"background.v1.webp",mid:dir("hel")+"background-1280.v1.webp",mobile:dir("hel")+"background-mobile.v1.webp",fallback:dir("hel")+"background-fallback.v1.jpg"},
  preview:dir("hel")+"preview.v1.webp",decor:{divider:dir("hel")+"decor/divider.v1.svg"}},
 "neon-seoul":{configVersion:VERSION,background:{desktop:dir("neon-seoul")+"background.v1.webp",mid:dir("neon-seoul")+"background-1280.v1.webp",mobile:dir("neon-seoul")+"background-mobile.v1.webp",fallback:dir("neon-seoul")+"background-fallback.v1.jpg"},preview:dir("neon-seoul")+"preview.v1.webp",decor:{divider:dir("neon-seoul")+"decor/divider.v1.svg"}},
 "space":{configVersion:VERSION,background:{desktop:dir("space")+"background.v1.webp",mid:dir("space")+"background-1280.v1.webp",mobile:dir("space")+"background-mobile.v1.webp",fallback:dir("space")+"background-fallback.v1.jpg"},preview:dir("space")+"preview.v1.webp",decor:{divider:dir("space")+"decor/divider.v1.svg"}}
};

var doc=typeof document!=="undefined"?document:null,win=typeof window!=="undefined"?window:null;
var state={active:"default",shown:null,previewing:null,serverVersion:null,updatedAt:null,seq:0,layerOn:0,started:false,off:null,timer:null,subs:[],loadFail:{}};
var imgCache={},lastPick=null;

function known(id){return typeof id==="string"&&Object.prototype.hasOwnProperty.call(THEMES,id)&&Object.prototype.hasOwnProperty.call(MANIFEST,id)}
function norm(id){return known(id)?id:"default"}
// Same origin as the page = the GitHub Pages origin. Resolved against the DOCUMENT (not the stylesheet: url() inside a CSS variable would otherwise resolve relative to css/).
function url(p){try{return doc?new URL(p,doc.baseURI).href:p}catch(_){return p}}

// ---- viewport variant: portrait/narrow -> mobile, small laptops/Chromebooks (<=1400px wide) -> 1280, otherwise full size
function variantKeys(){
 var w=win?win.innerWidth:1920,h=win?win.innerHeight:1080,dpr=win&&win.devicePixelRatio||1;
 if(h>w*1.05||w<=699)return["mobile","mid","desktop"];
 if(w<=1400||(w<=1700&&dpr<1.5))return["mid","desktop"];
 return["desktop","mid"];
}
function pick(id){var b=MANIFEST[id].background,ks=variantKeys();for(var i=0;i<ks.length;i++)if(b[ks[i]])return b[ks[i]];return null}

// ---- image loading: de-duplicated (one request per URL per session), decoded before use, never throws
function loadImg(u){
 if(!doc)return Promise.reject(new Error("no document"));
 if(imgCache[u])return imgCache[u];
 var p=new Promise(function(res,rej){var im=new Image();im.decoding="async";im.onload=function(){(im.decode?im.decode().catch(function(){}):Promise.resolve()).then(function(){res(u)})};im.onerror=function(){delete imgCache[u];rej(new Error("failed to load "+u))};im.src=url(u)});
 imgCache[u]=p;return p;
}

function layers(){
 if(!doc)return null;
 var host=doc.getElementById("themeBg");
 if(!host){host=doc.createElement("div");host.id="themeBg";host.className="theme-bg";host.setAttribute("aria-hidden","true");host.appendChild(doc.createElement("i"));host.appendChild(doc.createElement("i"));
  if(doc.body)doc.body.insertBefore(host,doc.body.firstChild);else return null}
 return host.children;
}

function applyTokens(id){
 if(!doc)return;var t=THEMES[id].tokens,s=doc.documentElement.style,k;
 for(k in t)s.setProperty(k,t[k]);
 doc.documentElement.setAttribute("data-theme",id);
 var mc=doc.querySelector('meta[name="theme-color"]');if(mc)mc.setAttribute("content",t["--nav-bg"]);
}

function swapBackground(id,seq){
 var L=layers();if(!L)return Promise.resolve();
 var m=MANIFEST[id],first=pick(id),chain=[];
 if(first)chain.push(first);if(m.background.fallback&&chain.indexOf(m.background.fallback)<0)chain.push(m.background.fallback);
 function attempt(i){
  if(i>=chain.length){
   // every artwork file failed: keep the theme's own CSS fallback gradient (never blank, never a broken layout)
   if(seq===state.seq){L[0].classList.remove("on");L[1].classList.remove("on");state.loadFail[id]=true;try{console.warn("[themes] artwork for '"+id+"' unavailable; using the CSS fallback background.")}catch(_){}}
   return;
  }
  return loadImg(chain[i]).then(function(u){
   if(seq!==state.seq)return;                       // a newer theme request superseded this one
   var next=state.layerOn?0:1,cur=state.layerOn;
   L[next].style.backgroundImage="url("+url(u)+")";
   // load-before-remove: the new picture is fully decoded before the old one fades out
   L[next].classList.add("on");L[cur].classList.remove("on");state.layerOn=next;lastPick=u;delete state.loadFail[id];
  },function(e){try{console.warn("[themes] "+e.message)}catch(_){}return attempt(i+1)});
 }
 return Promise.resolve(attempt(0));
}

function applyDecor(id,seq){
 if(!doc)return;var d=MANIFEST[id].decor&&MANIFEST[id].decor.divider;
 if(!d){doc.documentElement.style.setProperty("--deco-divider","none");return}
 loadImg(d).then(function(){if(seq===state.seq)doc.documentElement.style.setProperty("--deco-divider","url("+url(d)+")")},function(e){try{console.warn("[themes] "+e.message)}catch(_){}if(seq===state.seq)doc.documentElement.style.setProperty("--deco-divider","none")});
}

function preload(id){
 if(!doc||!doc.head)return;var u=pick(id);if(!u||u.slice(-4)===".svg")return;
 if(doc.querySelector('link[data-theme-preload]'))return;
 var l=doc.createElement("link");l.rel="preload";l.as="image";l.href=url(u);l.setAttribute("data-theme-preload","1");doc.head.appendChild(l);
}

function show(id,quiet){
 id=norm(id);if(state.shown===id)return Promise.resolve();
 var first=state.shown===null;state.shown=id;state.seq++;var seq=state.seq;
 if(doc&&!first&&!quiet){var h=doc.documentElement;h.classList.add("theme-switching");setTimeout(function(){h.classList.remove("theme-switching")},420)}
 applyTokens(id);applyDecor(id,seq);
 return swapBackground(id,seq).then(function(){emit()});
}

function emit(){var s=snapshot();state.subs.forEach(function(f){try{f(s)}catch(_){}})}
function snapshot(){return{active:state.active,shown:state.shown,previewing:state.previewing,updatedAt:state.updatedAt}}

// ---- cache of the last known GLOBAL theme (for a flash-free first paint only; the server always wins)
function readCache(){try{var c=JSON.parse(localStorage.getItem(CACHE_KEY));if(c&&known(c.id)&&c.cv===VERSION)return c}catch(_){}return null}
function writeCache(id,at){try{localStorage.setItem(CACHE_KEY,JSON.stringify({id:id,cv:VERSION,at:at||null}))}catch(_){}}

// ---- public: set the global theme as learned from the server (or the cache). A preview in progress is never overridden.
function setActive(id,meta){
 var n=norm(id);
 if(meta&&meta.config_version!=null)state.serverVersion=meta.config_version;
 if(meta&&meta.config_version!=null&&meta.config_version>VERSION){try{console.warn("[themes] server theme config version "+meta.config_version+" is newer than this build ("+VERSION+"). Reload to get the latest theme definitions.")}catch(_){}}
 if(meta&&meta.updated_at)state.updatedAt=meta.updated_at;
 state.active=n;writeCache(n,state.updatedAt);
 if(!state.previewing)return show(n);
 emit();return Promise.resolve();
}

function init(){   // synchronous, called from <head>: paints the last known theme immediately
 if(!doc)return;var c=readCache(),id=c?c.id:"default";state.active=id;
 applyTokens(id);state.shown=id;applyDecor(id,state.seq);preload(id);
 var s0=state.seq,go=function(){if(s0===state.seq)swapBackground(id,s0)};   // a newer show() (server answer) always wins over this first paint
 if(doc.body)go();else doc.addEventListener("DOMContentLoaded",go);
}

// ---- Owner-local preview. Never touches the server, never touches the cache of the global theme.
function preview(id){if(!known(id))return Promise.resolve();state.previewing=id;return show(id)}
function endPreview(){if(!state.previewing)return Promise.resolve();state.previewing=null;return show(state.active)}

// ---- server sync (Supabase). Realtime when possible, low-frequency polling as a safety net, refresh on focus/online.
function fetchActive(){
 if(!r.Cloud||!r.Cloud.getActiveTheme)return Promise.resolve(null);
 return r.Cloud.getActiveTheme().then(function(row){if(row&&row.active_theme)setActive(row.active_theme,row);return row},function(e){try{console.warn("[themes] could not read the global theme; keeping the current one.",e&&e.message)}catch(_){}return null});
}
function start(){
 if(state.started||!doc)return;state.started=true;
 fetchActive();
 if(r.Cloud&&r.Cloud.subscribeTheme){try{state.off=r.Cloud.subscribeTheme(function(row){if(row&&row.active_theme)setActive(row.active_theme,row)},function(){fetchActive()})}catch(_){}}
 state.timer=setInterval(function(){if(!doc.hidden)fetchActive()},POLL_MS);
 doc.addEventListener("visibilitychange",function(){if(!doc.hidden)fetchActive()});
 if(win)win.addEventListener("online",fetchActive);
 var rz=null;if(win)win.addEventListener("resize",function(){clearTimeout(rz);rz=setTimeout(function(){var id=state.shown;if(!id||pick(id)===lastPick)return;state.shown=null;show(id,true)},500)});
}
function stop(){if(state.off){try{state.off()}catch(_){}state.off=null}if(state.timer){clearInterval(state.timer);state.timer=null}state.started=false}

// ---- Theme Manager helpers
function scope(el,id){var t=THEMES[norm(id)].tokens,k;for(k in t)el.style.setProperty(k,t[k])}   // token-scope an element so it renders a theme without activating it
function previewUrl(id){return known(id)?MANIFEST[id].preview:null}

r.ThemeKit={VERSION:VERSION,BASE:BASE,THEMES:THEMES,MANIFEST:MANIFEST,ORDER:ORDER,GROUPS:GROUPS,known:known,norm:norm,list:function(){return ORDER.filter(known).map(function(i){return THEMES[i]})},
 init:init,start:start,stop:stop,setActive:setActive,preview:preview,endPreview:endPreview,active:function(){return state.active},shown:function(){return state.shown},
 previewing:function(){return state.previewing},onChange:function(f){state.subs.push(f)},scope:scope,previewUrl:previewUrl,variantKeys:variantKeys,pick:pick,loadImg:loadImg,
 refresh:fetchActive,_state:state};
if(typeof module!=="undefined")module.exports=r.ThemeKit;
if(doc)init();
})(typeof window!=="undefined"?window:globalThis);
