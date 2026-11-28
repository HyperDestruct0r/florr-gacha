(function(r){
function load(cfg,store){try{var raw=store.getItem(cfg.storageKey);if(!raw)return null;var s=JSON.parse(raw);
 if(s&&s.inventory&&s.stats)return s}catch(e){}return null}
function save(cfg,store,s){try{store.setItem(cfg.storageKey,JSON.stringify(s));return true}catch(e){return false}}
function reset(cfg,store){store.removeItem(cfg.storageKey)}
var API={load:load,save:save,reset:reset};
if(typeof module!=="undefined")module.exports=API;else r.Store=API;})(this);
