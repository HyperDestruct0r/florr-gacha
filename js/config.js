(function(r){var C={
 version:"1.8",
 rarities:["Common","Unusual","Rare","Epic","Legendary","Mythic","Ultra","Super","Eternal","Unique"],
 rarityOdds:{Common:50,Unusual:25,Rare:13,Epic:6.5,Legendary:3,Mythic:1.4,Ultra:0.7,Super:0.3,Eternal:0.1},
 finishes:["Normal","Holographic","Golden"],
 finishOdds:{Normal:99.2,Holographic:0.6,Golden:0.2},
 pullsPerOpening:5,
 packSettings:{starting:5,maximum:10,regenerationMinutes:10},
 pullHistoryLimit:50,
 storageKey:"florr-gacha-v2",
 legacyStorageKey:"florr-gacha-v1",
 supabase:{url:"https://ctsncdbqfgxvuubufjlx.supabase.co",publishableKey:"sb_publishable_UnPxB0LXjxJNEvLDI3xYjQ_vypzlsCp"},
 crafting:{inputCount:5,
  transitions:{Common:{to:"Unusual",chanceBp:6400},Unusual:{to:"Rare",chanceBp:3200},Rare:{to:"Epic",chanceBp:1600},Epic:{to:"Legendary",chanceBp:800},Legendary:{to:"Mythic",chanceBp:400},Mythic:{to:"Ultra",chanceBp:200},Ultra:{to:"Super",chanceBp:100},Super:{to:"Eternal",chanceBp:10}},
  unique:{from:"Super",to:"Unique",chanceBp:10000},
  failureDestroyedWeights:[25,25,25,25],
  inheritanceChanceBp:2000,historyLimit:50},
 scoring:{
  // DISPLAY COPY ONLY. The database (scoring_rarity_points / scoring_finish_multipliers) is the authority; a test keeps both identical.
  rarityOrder:["Common","Unusual","Rare","Epic","Legendary","Mythic","Ultra","Super","Unique","Eternal"],
  rarityPoints:{Common:1,Unusual:5,Rare:25,Epic:125,Legendary:625,Mythic:3125,Ultra:15625,Super:78125,Unique:390625,Eternal:546875},
  finishMultipliers:{Normal:1,Holographic:3,Golden:9},
  tieBreakOrder:["Eternal","Unique","Super","Ultra","Mythic","Legendary","Epic","Rare","Unusual","Common"]},
 economy:{
  // DISPLAY COPY ONLY. The database (star_sell_prices, star_finish_multipliers, shop_pack_types, shop_discount_tiers) and the open-pack
  // Edge Function are the authority; tests/pass18.test.js keeps every number below identical to them.
  sellPrices:{Common:1,Unusual:1,Rare:2,Epic:12,Legendary:62,Mythic:312,Ultra:1562,Super:7812,Eternal:54687},
  sellFinishMultipliers:{Normal:1,Holographic:3,Golden:9},
  marketRarities:["Common","Unusual","Rare","Epic","Legendary","Mythic","Ultra","Super","Eternal"],
  // Petal Market base prices = the leaderboard scoring value of a Normal card of that rarity (Eternal is 7x Super, not 5x).
  marketBasePrices:{Common:1,Unusual:5,Rare:25,Epic:125,Legendary:625,Mythic:3125,Ultra:15625,Super:78125,Eternal:546875},
  market:{offersPerRarity:2,offerCount:18,rotationUtcHour:0,maxQuantity:1000},
  discountTiersBp:[{pct:0,bp:9000},{pct:5,bp:500},{pct:10,bp:250},{pct:20,bp:150},{pct:40,bp:75},{pct:50,bp:25}],
  packs:{
   standard:{name:"Standard Pack",price:570,oddsBp:{Common:5000,Unusual:2500,Rare:1300,Epic:650,Legendary:300,Mythic:140,Ultra:70,Super:30,Eternal:10}},
   rare:{name:"Rare Pack",price:1630,oddsBp:{Rare:6000,Epic:1750,Legendary:1250,Mythic:550,Ultra:350,Super:75,Eternal:25}},
   legendary:{name:"Legendary Pack",price:4140,oddsBp:{Legendary:6000,Mythic:2500,Ultra:1300,Super:150,Eternal:50}},
   ultra:{name:"Ultra Pack",price:30060,oddsBp:{Ultra:8000,Super:1500,Eternal:500}}},
  packFinishBp:{Normal:9850,Holographic:100,Golden:50},
  maxPacksPerPurchase:10,maxSellPerRequest:1000,historyLimit:15},
 username:{minLength:3,maxLength:16,pattern:"^[A-Za-z0-9_]{3,16}$",
  reserved:["admin","administrator","moderator","mod","system","sys","support","staff","owner","root","superuser","server","bot","official","florr","petalgacha","null","undefined","anonymous","deleted","everyone","here"]},
 leaderboard:{pageSize:25,categories:["value","cards","unique","completion"]},
 trading:{cardsPerSide:20,expiryHours:48,pollSeconds:20,historyPageSize:25},
 colors:{Common:"#7eef6d",Unusual:"#ffe65d",Rare:"#4d52e3",Epic:"#861fde",Legendary:"#de1f1f",Mythic:"#1fdbde",Ultra:"#ff2b75",Super:"#2bffa3",Eternal:"#ffb3ff",Unique:"#777777"}};
 if(typeof module!=="undefined")module.exports=C;else r.CONFIG=C;})(this);
