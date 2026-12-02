// Optional sound effects, synthesized with the Web Audio API (original, no audio files, NO background music).
// Sounds only play in response to explicit gameplay events, never on page navigation.
(function(r){
"use strict";
var ctx=null,master=null,last={},noiseBuf=null,Ctor=r.AudioContext||r.webkitAudioContext;
function ensure(){
 if(!Ctor)return null;
 if(!ctx){try{ctx=new Ctor();master=ctx.createGain();master.connect(ctx.destination)}catch(_){ctx=null;return null}}
 if(ctx.state==="suspended"&&ctx.resume)ctx.resume().catch(function(){});
 return ctx;
}
function level(){var v=Settings.get("sfxVolume")/100;return Settings.get("muted")?0:v*v*0.45}
function noise(){if(noiseBuf)return noiseBuf;var n=ctx.sampleRate*0.6,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);for(var i=0;i<n;i++)d[i]=Math.random()*2-1;return noiseBuf=b}
// one enveloped tone
function tone(t0,freq,dur,o){o=o||{};var osc=ctx.createOscillator(),g=ctx.createGain();osc.type=o.type||"sine";osc.frequency.setValueAtTime(freq,t0);if(o.to)osc.frequency.exponentialRampToValueAtTime(o.to,t0+dur);
 var a=o.gain===undefined?0.5:o.gain;g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(a,t0+(o.attack||0.01));g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);osc.connect(g);g.connect(master);osc.start(t0);osc.stop(t0+dur+0.05)}
function swoosh(t0,dur,f0,f1,gain){var s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise();f.type="bandpass";f.Q.value=1.2;f.frequency.setValueAtTime(f0,t0);f.frequency.exponentialRampToValueAtTime(f1,t0+dur);
 g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(gain,t0+dur*0.35);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t0);s.stop(t0+dur+0.05)}
function arp(t0,notes,step,dur,o){notes.forEach(function(n,i){tone(t0+i*step,n,dur,o)})}
var N={C5:523.25,E5:659.25,G5:783.99,A5:880,C6:1046.5,E6:1318.5,G6:1568,C7:2093,A4:440,D5:587.33,F5:698.46,B5:987.77,G4:392};
var FX={
 click:function(t){tone(t,620,0.05,{type:"triangle",gain:0.18})},
 open:function(t){swoosh(t,0.7,300,2600,0.5);tone(t+0.55,N.G4,0.2,{type:"triangle",gain:0.25})},
 flip:function(t){swoosh(t,0.16,1400,3200,0.22)},
 tier1:function(t){tone(t,N.C6,0.18,{type:"triangle",gain:0.28})},
 tier2:function(t){arp(t,[N.C6,N.E6],0.07,0.22,{type:"triangle",gain:0.3})},
 tier3:function(t){arp(t,[N.C5,N.E5,N.G5,N.C6],0.07,0.3,{type:"triangle",gain:0.3})},
 tier4:function(t){arp(t,[N.C5,N.E5,N.G5,N.C6,N.E6],0.07,0.4,{type:"triangle",gain:0.34});tone(t,N.C5/2,0.6,{type:"sine",gain:0.3})},
 tier5:function(t){arp(t,[N.C5,N.G5,N.C6,N.E6,N.G6,N.C7],0.065,0.5,{type:"triangle",gain:0.34});tone(t,N.C5/2,0.9,{type:"sine",gain:0.4});swoosh(t,0.5,500,4000,0.25)},
 holo:function(t){arp(t,[N.E6,N.G6,N.C7,N.G6,N.E6,N.C7],0.045,0.25,{type:"sine",gain:0.2})},
 gold:function(t){tone(t,N.A5,0.9,{type:"sine",gain:0.3});tone(t,N.A5*2.76,0.5,{type:"sine",gain:0.12});tone(t+0.09,N.E6,0.8,{type:"sine",gain:0.22})},
 craftOk:function(t){arp(t,[N.C5,N.E5,N.G5,N.C6,N.E6],0.09,0.45,{type:"triangle",gain:0.32});tone(t+0.45,N.C6,0.8,{type:"sine",gain:0.25})},
 craftFail:function(t){tone(t,N.G4,0.35,{type:"sawtooth",gain:0.14,to:N.G4/2});tone(t+0.16,N.G4*0.75,0.45,{type:"sawtooth",gain:0.12,to:N.G4/3})},
 error:function(t){tone(t,220,0.18,{type:"square",gain:0.1});tone(t+0.12,175,0.24,{type:"square",gain:0.1})},
 done:function(t){arp(t,[N.G5,N.C6],0.08,0.2,{type:"triangle",gain:0.22})}
};
var MIN_GAP={flip:40,click:50};
function play(name){
 try{
  var v=level();if(v<=0)return;var fx=FX[name];if(!fx)return;
  var now=Date.now(),gap=MIN_GAP[name]||90;if(last[name]&&now-last[name]<gap)return;last[name]=now;
  if(!ensure())return;master.gain.value=v;fx(ctx.currentTime+0.01);
 }catch(_){}
}
// tier index 0..9 (Common..Unique) -> reveal sound
function reveal(rarityIndex,finish){
 var t=rarityIndex<=1?(rarityIndex===0?null:"tier1"):rarityIndex===2?"tier2":rarityIndex===3?"tier3":rarityIndex===4?"tier4":"tier5";
 play("flip");if(t)setTimeout(function(){play(t)},60);
 if(finish==="Holographic")setTimeout(function(){play("holo")},220);else if(finish==="Golden")setTimeout(function(){play("gold")},220);
}
r.Sfx={play:play,reveal:reveal,unlock:ensure};
})(window);
