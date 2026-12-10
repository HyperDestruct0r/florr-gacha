// Pass 2.2 Theme Manager (Owner only). Mounted by admin-ui.js ONLY when the server said is_owner. Hiding is cosmetic: the database function
// set_active_theme re-checks the Owner on every call, so editing this script in DevTools changes nothing for anyone else.
// PREVIEW = local only (ThemeKit.preview, no network call). ACTIVATE = confirmation dialog, then Cloud.setActiveTheme (server, Owner only).
(function(r){
"use strict";
var K=r.Kit,el=K.el,TK=r.ThemeKit,busy=false,bar=null,mounted=null;

function name(id){return TK.THEMES[id]?TK.THEMES[id].name:id}
function updateBar(){
 var p=TK.previewing();
 if(!p){if(bar&&bar.parentNode)bar.parentNode.removeChild(bar);bar=null;return}
 if(!bar){bar=el("div","theme-preview-bar");bar.setAttribute("role","status");document.body.appendChild(bar)}
 bar.textContent="";
 bar.appendChild(el("span","","Previewing "));bar.lastChild.appendChild(el("b","",name(p)));
 bar.appendChild(el("span","note","Only you can see this. Players still see "+name(TK.active())+"."));
 var b=el("button","ghost","Return to active theme");b.type="button";b.id="themeEndPreview";b.onclick=function(){TK.endPreview()};bar.appendChild(b);
}
TK.onChange(function(){updateBar()});

function mini(id){
 var C=r.CONFIG&&r.CONFIG.colors||{},m=el("div","thm-mini");TK.scope(m,id);m.setAttribute("aria-hidden","true");
 var u=TK.previewUrl(id);if(u)m.style.backgroundImage="linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.35)),url("+u+")";
 var pn=el("div","panel");
 var h=el("div","row");h.appendChild(el("b","","Petal Pack"));h.appendChild(el("span","chip-info","5 packs"));h.appendChild(el("span","badge","3"));pn.appendChild(h);
 var b=el("div","row");var a=el("button","primary","Open");a.type="button";a.tabIndex=-1;var g=el("button","ghost","Details");g.type="button";g.tabIndex=-1;b.appendChild(a);b.appendChild(g);pn.appendChild(b);
 var pr=el("div","bar2");pr.appendChild(el("i"));pr.firstChild.style.width="62%";pn.appendChild(pr);
 var sw=el("div","row");["Common","Rare","Epic","Legendary","Mythic"].forEach(function(k){var d=el("span");d.style.cssText="width:14px;height:14px;border-radius:4px;display:inline-block;background:"+(C[k]||"#888");sw.appendChild(d)});pn.appendChild(sw);
 m.appendChild(pn);return m;
}

function card(id,ui){
 var t=TK.THEMES[id],active=TK.active()===id,pv=TK.previewing()===id;
 var c=el("div","thm-card"+(active?" active":""));c.dataset.theme=id;
 var img=el("img","thm-img");img.alt=t.name+" theme background preview";img.loading="lazy";img.decoding="async";img.width=640;img.height=360;
 img.onerror=function(){img.style.display="none";c.insertBefore(el("div","thm-img note","Preview image unavailable"),c.firstChild);try{console.warn("[themes] preview image failed: "+TK.previewUrl(id))}catch(_){}};
 img.src=TK.previewUrl(id);c.appendChild(img);
 var body=el("div","thm-body"),h=el("h4","",t.name);
 if(active)h.appendChild(el("span","thm-flag on","✓ Active for all players"));
 if(pv)h.appendChild(el("span","thm-flag","Previewing"));
 body.appendChild(h);body.appendChild(el("p","note",t.description));body.appendChild(mini(id));
 var acts=el("div","thm-actions");
 var pb=el("button","ghost",pv?"Stop preview":"Preview");pb.type="button";pb.dataset.act="preview";pb.disabled=busy;
 pb.onclick=function(){if(pv)TK.endPreview();else TK.preview(id);ui.render()};
 var ab=el("button","primary",active?"Active":"Activate…");ab.type="button";ab.dataset.act="activate";ab.disabled=busy||active;
 ab.onclick=function(){activate(id,ui)};
 acts.appendChild(pb);acts.appendChild(ab);body.appendChild(acts);
 body.appendChild(el("p","note thm-meta","Preview is local to you and changes nothing for players."));
 c.appendChild(body);return c;
}

async function activate(id,ui){
 if(busy)return;
 var ok=await K.confirm("This changes the theme for EVERY player.\n\nEveryone who is online will see “"+name(id)+"” right away, and everyone else will see it the next time they open Florr Gacha.\n\nNothing is saved until you confirm.",{title:"Activate "+name(id)+" for all players?",confirmLabel:"Activate for everyone",cancelLabel:"Cancel"});
 if(!ok)return;
 busy=true;ui.render();
 try{
  var row=await r.Cloud.setActiveTheme(id);
  TK._state.previewing=null;                 // the activated theme is now the real one; leave preview mode silently
  await TK.setActive(id,row||{});
  K.toast(name(id)+" is now the active theme for all players.","ok");
 }catch(e){
  K.toast(e&&e.code==="FORBIDDEN"?"Only the Owner can change the global theme.":((e&&e.message)||"Could not change the theme."),"error");
 }
 busy=false;ui.render();updateBar();
}

function panel(){
 var host=el("div","panel");host.id="themeManager";
 var ui={render:function(){var old=mounted;if(!old||!old.parentNode)return;var np=panel();old.parentNode.replaceChild(np,old)}};mounted=host;
 var ph=el("div","panel-head");ph.appendChild(el("h3","","Theme Manager"));ph.appendChild(el("span","chip-info","Owner only"));host.appendChild(ph);
 host.appendChild(el("p","note","Pick the look every player sees. Preview shows a theme only to you; Activate changes it for everyone after you confirm."));
 (TK.GROUPS||[{id:"all",name:"Themes",description:"Choose a theme.",themes:TK.ORDER}]).forEach(function(group){
  var section=el("section","thm-category");section.dataset.category=group.id;
  var head=el("div","thm-category-head");head.appendChild(el("h4","",group.name));
  if(group.description)head.appendChild(el("p","note",group.description));
  section.appendChild(head);
  var g=el("div","thm-grid");
  group.themes.forEach(function(id){if(TK.THEMES[id])g.appendChild(card(id,ui))});
  if(g.children.length){section.appendChild(g);host.appendChild(section)}
 });
 return host;
}
r.ThemeManagerUI={panel:panel,updateBar:updateBar};
})(window);
