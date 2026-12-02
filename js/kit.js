// Shared UI components: elements, icons, toasts, modals, confirmation dialogs, spinners, empty/error states.
// Presentation only. Contains no game logic.
(function(r){
"use strict";
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined&&text!==null)e.textContent=text;return e}
function icon(name,cls){var s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("class","ic"+(cls?" "+cls:""));s.setAttribute("aria-hidden","true");var u=document.createElementNS("http://www.w3.org/2000/svg","use");u.setAttribute("href","#i-"+name);s.appendChild(u);return s}
function fmt(n){return Number(n).toLocaleString("en-US")}
function $(i){return document.getElementById(i)}

// ---- toasts (non-blocking notifications) ----
function toast(msg,kind,ms){
 var box=$("toasts");if(!box)return;
 var t=el("div","toast "+(kind||"info"));t.setAttribute("role",kind==="error"?"alert":"status");
 t.appendChild(icon(kind==="error"?"alert":kind==="success"?"check":"info"));t.appendChild(el("span","",msg));
 box.appendChild(t);
 while(box.children.length>4)box.removeChild(box.firstChild);
 setTimeout(function(){t.classList.add("out");setTimeout(function(){if(t.parentNode)t.parentNode.removeChild(t)},220)},ms||(kind==="error"?6000:3600));
}

// ---- modals (focus trapped, Esc closes, click outside closes) ----
var stack=[];
function focusables(root){return Array.prototype.slice.call(root.querySelectorAll('button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(function(n){return n.offsetParent!==null})}
function modal(opts){
 opts=opts||{};
 var back=el("div","modal-back"),box=el("div","modal "+(opts.cls||"")),head=el("div","modal-head"),body=el("div","modal-body"),prev=document.activeElement;
 box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");
 var tid="mt"+Math.random().toString(36).slice(2,8);box.setAttribute("aria-labelledby",tid);
 var h=el("h2","",opts.title||"");h.id=tid;head.appendChild(h);
 var x=el("button","icon-btn close");x.type="button";x.setAttribute("aria-label","Close");x.appendChild(icon("close"));head.appendChild(x);
 box.appendChild(head);box.appendChild(body);if(opts.content)body.appendChild(opts.content);
 var foot=null;if(opts.actions){foot=el("div","modal-foot");opts.actions.forEach(function(a){foot.appendChild(a)});box.appendChild(foot)}
 back.appendChild(box);document.body.appendChild(back);document.documentElement.classList.add("modal-open");
 var api={el:box,body:body,closed:false,close:function(v){if(api.closed)return;api.closed=true;stack.splice(stack.indexOf(api),1);back.classList.add("out");setTimeout(function(){if(back.parentNode)back.parentNode.removeChild(back)},160);if(!stack.length)document.documentElement.classList.remove("modal-open");try{if(prev&&prev.focus)prev.focus()}catch(_){}if(opts.onClose)opts.onClose(v)}};
 x.onclick=function(){api.close(false)};
 back.addEventListener("mousedown",function(e){if(e.target===back&&!opts.persistent)api.close(false)});
 api.key=function(e){
  if(e.key==="Escape"&&!opts.persistent){e.preventDefault();api.close(false)}
  else if(e.key==="Tab"){var f=focusables(box);if(!f.length)return;var first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
 };
 stack.push(api);
 setTimeout(function(){var f=opts.focus?box.querySelector(opts.focus):null;(f||focusables(box)[0]||box).focus()},0);
 return api;
}
document.addEventListener("keydown",function(e){var top=stack[stack.length-1];if(top)top.key(e)});

// ---- confirmation dialog: resolves true/false. Replaces window.confirm so every consequential action looks consistent ----
function confirmDialog(message,o){
 o=o||{};
 return new Promise(function(res){
  var ok=el("button",o.danger?"danger":"primary",o.confirmLabel||"Confirm"),no=el("button","ghost",o.cancelLabel||"Cancel"),done=false;
  ok.type=no.type="button";ok.id="kitConfirmOk";no.id="kitConfirmCancel";
  var p=el("p","confirm-text",message);
  var m=modal({title:o.title||"Please confirm",cls:"modal-sm",content:p,actions:[no,ok],focus:"#kitConfirmOk",onClose:function(v){if(!done){done=true;res(!!v)}}});
  ok.onclick=function(){done=true;m.close(true);res(true)};no.onclick=function(){m.close(false)};
 });
}

// ---- loading / empty / error states ----
function spinner(label){var d=el("div","loading");d.setAttribute("role","status");d.appendChild(el("span","spinner"));d.appendChild(el("span","",label||"Loading…"));return d}
function empty(ic,title,text,action){var d=el("div","empty");d.appendChild(icon(ic||"flower","big"));d.appendChild(el("h3","",title));if(text)d.appendChild(el("p","note",text));if(action)d.appendChild(action);return d}
function errorBox(msg,retry){var d=el("div","errbox");d.setAttribute("role","alert");d.appendChild(icon("alert"));d.appendChild(el("span","",msg));if(retry){var b=el("button","",'Retry');b.type="button";b.onclick=retry;d.appendChild(b)}return d}

r.Kit={el:el,icon:icon,fmt:fmt,toast:toast,modal:modal,confirm:confirmDialog,spinner:spinner,empty:empty,errorBox:errorBox};
})(window);
