(function(r){var C={
 rarities:["Common","Unusual","Rare","Epic","Legendary","Mythic","Ultra","Super","Eternal","Unique"],
 rarityOdds:{Common:50,Unusual:25,Rare:13,Epic:6.5,Legendary:3,Mythic:1.4,Ultra:0.7,Super:0.3,Eternal:0.1},
 finishes:["Normal","Holographic","Golden"],
 finishOdds:{Normal:99.2,Holographic:0.6,Golden:0.2},
 pullsPerOpening:5,
 packSettings:{starting:5,maximum:10,regenerationMinutes:10},
 pullHistoryLimit:50,
 storageKey:"florr-gacha-v2",
 legacyStorageKey:"florr-gacha-v1",
 supabase:{url:"https://ctsncdbqfgxvuubufjlx.supabase.co",anonKey:"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN0c25jZGJxZmd4dnV1YnVmamx4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MjgyMTUsImV4cCI6MjExMTQwNDIxNX0.g7zIULUjEvxZkAy1EB1M05ePCZAvvk5hcgLLQmVamqY"},
 crafting:{inputCount:5,
  transitions:{Common:{to:"Unusual",chanceBp:6400},Unusual:{to:"Rare",chanceBp:3200},Rare:{to:"Epic",chanceBp:1600},Epic:{to:"Legendary",chanceBp:800},Legendary:{to:"Mythic",chanceBp:400},Mythic:{to:"Ultra",chanceBp:200},Ultra:{to:"Super",chanceBp:100},Super:{to:"Eternal",chanceBp:10}},
  unique:{from:"Super",to:"Unique",chanceBp:10000},
  failureDestroyedWeights:[25,25,25,25],
  inheritanceChanceBp:2000,historyLimit:50},
 colors:{Common:"#7eef6d",Unusual:"#ffe65d",Rare:"#4d52e3",Epic:"#861fde",Legendary:"#de1f1f",Mythic:"#1fdbde",Ultra:"#ff2b75",Super:"#2bffa3",Eternal:"#ffb3ff",Unique:"#777777"}};
 if(typeof module!=="undefined")module.exports=C;else r.CONFIG=C;})(this);
