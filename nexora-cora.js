/* ═══════════════════════════════════════════════════════
   nexora-core.js  —  Shared utilities for ALL pages
   Include BEFORE page-specific JS on every page.
   Provides: DB, auth guard, cursor, canvas, toast, nav
═══════════════════════════════════════════════════════ */
'use strict';

/* ── DB ── */
var NX = window.NX || {};
NX.DB = {
  get: function(k)   { try { return JSON.parse(localStorage.getItem('nx_'+k)); } catch(e) { return null; } },
  set: function(k,v) { localStorage.setItem('nx_'+k, JSON.stringify(v)); },
  del: function(k)   { localStorage.removeItem('nx_'+k); },

  getUsers:   function() { return this.get('users')   || []; },
  saveUsers:  function(u){ this.set('users', u); },
  getSession: function() { return this.get('session'); },
  setSession: function(u){ this.set('session', u); },
  clearSession: function(){ this.del('session'); },
  getPosts:   function() { return this.get('posts')   || []; },
  savePosts:  function(p){ this.set('posts', p); },
  getChats:   function() { return this.get('chats')   || {}; },
  saveChats:  function(c){ this.set('chats', c); },

  addUser: function(u){ var users=this.getUsers(); users.push(u); this.saveUsers(users); },
  findUser: function(v){ v=v.toLowerCase(); return this.getUsers().find(function(u){ return u.username.toLowerCase()===v||u.email.toLowerCase()===v; }); },
  findByUsername: function(n){ return this.getUsers().find(function(u){ return u.username.toLowerCase()===n.toLowerCase(); }); },
  findByEmail:    function(e){ return this.getUsers().find(function(u){ return u.email.toLowerCase()===e.toLowerCase(); }); },
};

/* Seed demo account */
(function(){
  if(NX.DB.getUsers().length===0){
    NX.DB.addUser({id:'demo_001',username:'demo',email:'demo@nexora.net',password:'demo123',role:'dreamer',bio:'lost soul navigating the void 🌙',points:1250,joined:Date.now()-86400000*30,avatar:'🌙'});
  }
})();

/* Seed default posts */
(function(){
  if(NX.DB.getPosts().length===0){
    NX.DB.savePosts([
      {id:'p1',author:'yuki',avatar:'⭐',category:'Anime & Manga',title:'jujutsu kaisen s2 — ep 18 REACTION',body:"ok i was NOT prepared for this episode 😭 the animation quality was absolutely insane. gojo's past arc is everything. anyone else ugly crying at 3am?",likes:['demo'],comments:[{author:'cloudie',avatar:'☁️',text:'same i was NOT ready 😭💜',time:Date.now()-120000}],time:Date.now()-900000,tags:['jjk','anime']},
      {id:'p2',author:'cloudie',avatar:'☁️',category:'Art & Design',title:'my new digital art ✦ cyber angel wip',body:"finished this at 4am last night. it's a cyber angel floating in the void. still deciding on the colour palette but loving the purple glow so far 💜",likes:['demo','yuki'],comments:[{author:'yuki',avatar:'⭐',text:'this is BEAUTIFUL 🌸',time:Date.now()-500000}],time:Date.now()-10800000,tags:['art','digital']},
      {id:'p3',author:'demo',avatar:'🌙',category:'Music',title:'underground music recs for night people 🌙',body:"currently obsessed: deftones — change / cocteau twins — heaven or las vegas / grouper — heavy water / chelsea wolfe — mer. if you know you know 🖤",likes:['yuki','cloudie','sleepyluna'],comments:[],time:Date.now()-18000000,tags:['music','recs']},
      {id:'p4',author:'sleepyluna',avatar:'💤',category:'Midnight Talks',title:"can't sleep again… anyone else awake at 4am?",body:"it's 4am and nexora is literally the only thing keeping me sane rn. anyone else just… awake feeling everything at once? 🌙",likes:['demo','cloudie'],comments:[{author:'demo',avatar:'🌙',text:'every single night lol',time:Date.now()-100000}],time:Date.now()-21600000,tags:['feelings','3am']},
    ]);
  }
})();

/* Seed default chats */
(function(){
  if(!NX.DB.getChats().general){
    NX.DB.saveChats({
      general:[
        {id:'c1',user:'yuki',avatar:'⭐',role:'reg',text:'hii everyone <3',time:Date.now()-3600000},
        {id:'c2',user:'cloudie',avatar:'☁️',role:'reg',text:'heyy!! 💜',time:Date.now()-3500000},
        {id:'c3',user:'sleepyluna',avatar:'💤',role:'reg',text:"can't sleep again lol 🌙",time:Date.now()-3400000},
        {id:'c4',user:'kiro',avatar:'🔮',role:'mod',text:'welcome to nexora everyone~ ✦',time:Date.now()-3300000},
      ],
      anime:[{id:'a1',user:'yuki',avatar:'⭐',role:'reg',text:'jjk s2 is everything 🌸',time:Date.now()-7200000}],
      gaming:[{id:'g1',user:'pixelghost',avatar:'👾',role:'reg',text:'anyone playing hades 2?',time:Date.now()-5400000}],
      music:[{id:'m1',user:'demo',avatar:'🌙',role:'reg',text:'deftones new tour!!',time:Date.now()-14400000}],
      '3am':[{id:'3a1',user:'sleepyluna',avatar:'💤',role:'reg',text:'its 4am again :)',time:Date.now()-1800000}],
    });
  }
})();

/* ── Auth guard ── */
NX.requireAuth = function(){
  var s = NX.DB.getSession();
  if(!s||!s.username){ window.location.href='hesaa.html'; return null; }
  return s;
};

/* ── Current user ── */
NX.user = NX.DB.getSession();

/* ── Helpers ── */
NX.getAv    = function(u){ var m={yuki:'⭐',cloudie:'☁️',demo:'🌙',pixelghost:'👾',sleepyluna:'💤',kiro:'🔮',luna:'🌸',voidz:'🌀',shade404:'💀',beats:'🎵',misty:'🌫️',riku:'✨'}; return m[u]||'👤'; };
NX.getColor = function(u){ var m={kiro:'#d946ef',luna:'#d946ef',yuki:'#c084fc',cloudie:'#d946ef'}; return m[u]||'#a855f7'; };
NX.fmtTime  = function(ts){ var d=Date.now()-ts; if(d<60000)return 'just now'; if(d<3600000)return Math.floor(d/60000)+' min ago'; if(d<86400000)return Math.floor(d/3600000)+' hr ago'; return new Date(ts).toLocaleDateString('en',{month:'short',day:'numeric'}); };
NX.fmtSec   = function(s){ return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
NX.uid      = function(){ return 'id_'+Date.now()+'_'+Math.random().toString(36).slice(2,7); };

/* ── Toast ── */
NX._toastTO = null;
NX.toast = function(icon, msg){
  clearTimeout(NX._toastTO);
  var ti=document.getElementById('toastIcon'); if(ti) ti.textContent=icon;
  var tm=document.getElementById('toastMsg');  if(tm) tm.textContent=msg;
  var t=document.getElementById('toast');
  if(t){ t.classList.add('show'); NX._toastTO=setTimeout(function(){ t.classList.remove('show'); },3000); }
};

/* ── Award points ── */
NX.awardPoints = function(n){
  if(!NX.user) return;
  var users=NX.DB.getUsers();
  var u=users.find(function(x){ return x.username===NX.user.username; });
  if(u){ u.points=(u.points||0)+n; NX.DB.saveUsers(users); NX.user.points=u.points; NX.DB.setSession(NX.user); }
};

/* ── Cursor + trail ── */
NX.initCursor = function(){
  var dot=document.getElementById('cursor-dot'), ring=document.getElementById('cursor-ring');
  if(!dot||!ring) return;
  var mX=innerWidth/2,mY=innerHeight/2,rX=mX,rY=mY,lastT=0;

  document.addEventListener('mousemove',function(e){
    mX=e.clientX; mY=e.clientY;
    dot.style.left=mX+'px'; dot.style.top=mY+'px';
    var now=Date.now(); if(now-lastT>38){ lastT=now; NX._spawnTrail(mX,mY); }
  });
  (function loop(){ rX+=(mX-rX)*.13; rY+=(mY-rY)*.13; ring.style.left=rX+'px'; ring.style.top=rY+'px'; requestAnimationFrame(loop); })();

  document.addEventListener('mousedown',function(){
    dot.style.width='6px'; dot.style.height='6px';
    ring.style.width='16px'; ring.style.height='16px'; ring.style.borderColor='rgba(217,70,239,.9)';
    NX._spawnBurst(mX,mY);
  });
  document.addEventListener('mouseup',function(){
    dot.style.width='9px'; dot.style.height='9px';
    ring.style.width='28px'; ring.style.height='28px'; ring.style.borderColor='rgba(168,85,247,.5)';
  });
  document.addEventListener('mouseover',function(e){
    var inter=e.target.closest&&e.target.closest('button,a,input,textarea,select,.nav-item,.panel,.post-card,.forum-card,.room-item,.friend-item,.setting-row');
    if(inter){ ring.style.width='40px'; ring.style.height='40px'; ring.style.borderColor='rgba(217,70,239,.7)'; ring.style.background='rgba(217,70,239,.04)'; }
    else{ ring.style.width='28px'; ring.style.height='28px'; ring.style.borderColor='rgba(168,85,247,.5)'; ring.style.background='transparent'; }
  });

  if(!document.getElementById('nxCKF')){
    var s=document.createElement('style'); s.id='nxCKF';
    s.textContent='@keyframes nxT{0%{opacity:.6;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(0)}}@keyframes nxB{0%{opacity:1;transform:translate(-50%,-50%) translate(0,0) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) translate(var(--tx),var(--ty)) scale(0)}}';
    document.head.appendChild(s);
  }
};
NX._spawnTrail=function(x,y){
  var p=document.createElement('div'); var c=Math.random()>.5?'#d946ef':'#8b2fc9';
  p.style.cssText='position:fixed;left:'+x+'px;top:'+y+'px;width:4px;height:4px;border-radius:50%;background:'+c+';pointer-events:none;z-index:99989;transform:translate(-50%,-50%);box-shadow:0 0 5px '+c+';animation:nxT .5s ease forwards;';
  document.body.appendChild(p); setTimeout(function(){ p.parentNode&&p.parentNode.removeChild(p); },520);
};
NX._spawnBurst=function(x,y){
  for(var i=0;i<5;i++){
    var p=document.createElement('div'),a=(i/5)*Math.PI*2,d=14+Math.random()*12;
    p.style.cssText='position:fixed;left:'+x+'px;top:'+y+'px;width:3px;height:3px;border-radius:50%;background:#f0abfc;pointer-events:none;z-index:99989;transform:translate(-50%,-50%);box-shadow:0 0 4px #d946ef;--tx:'+(Math.cos(a)*d)+'px;--ty:'+(Math.sin(a)*d)+'px;animation:nxB .4s ease forwards;';
    document.body.appendChild(p); setTimeout(function(){ p.parentNode&&p.parentNode.removeChild(p); },420);
  }
};

/* ── Canvas ── */
NX.initCanvas = function(){
  var canvas=document.getElementById('bgCanvas'); if(!canvas) return;
  var ctx=canvas.getContext('2d'); var W,H,mxN=.5,myN=.5;
  function resize(){ W=canvas.width=innerWidth; H=canvas.height=innerHeight; }
  resize(); window.addEventListener('resize',resize);
  document.addEventListener('mousemove',function(e){ mxN=e.clientX/innerWidth; myN=e.clientY/innerHeight; });
  var stars=Array.from({length:130},function(){ return{x:Math.random()*100,y:Math.random()*100,r:Math.random()*1.5+.2,ph:Math.random()*Math.PI*2,sp:Math.random()*.015+.004}; });
  var parts=Array.from({length:60},function(){ return{x:Math.random()*100,y:Math.random()*100,vx:(Math.random()-.5)*.2,vy:(Math.random()-.5)*.2,r:Math.random()*1.4+.3,a:Math.random()*.4+.08,col:Math.random()>.5?'139,47,201':'217,70,239'}; });
  function draw(){
    ctx.clearRect(0,0,W,H);
    stars.forEach(function(s){ s.ph+=s.sp; var al=((Math.sin(s.ph)+1)/2)*.72+.1; ctx.beginPath(); ctx.arc(s.x/100*W,s.y/100*H,s.r,0,Math.PI*2); ctx.fillStyle='rgba(253,244,255,'+al+')'; ctx.fill(); });
    parts.forEach(function(p){
      var dx=p.x/100-mxN,dy=p.y/100-myN,d=Math.sqrt(dx*dx+dy*dy);
      if(d<.1&&d>0){ p.vx+=(dx/d)*.01; p.vy+=(dy/d)*.01; }
      p.vx*=.996; p.vy*=.996; p.x+=p.vx; p.y+=p.vy;
      if(p.x<0)p.x=100; if(p.x>100)p.x=0; if(p.y<0)p.y=100; if(p.y>100)p.y=0;
      ctx.beginPath(); ctx.arc(p.x/100*W,p.y/100*H,p.r,0,Math.PI*2); ctx.fillStyle='rgba('+p.col+','+p.a+')'; ctx.fill();
    });
    var C=90;
    for(var i=0;i<parts.length;i++) for(var j=i+1;j<parts.length;j++){
      var ddx=(parts[i].x-parts[j].x)/100*W,ddy=(parts[i].y-parts[j].y)/100*H,dd=Math.sqrt(ddx*ddx+ddy*ddy);
      if(dd<C){ ctx.beginPath(); ctx.moveTo(parts[i].x/100*W,parts[i].y/100*H); ctx.lineTo(parts[j].x/100*W,parts[j].y/100*H); ctx.strokeStyle='rgba(139,47,201,'+(0.04*(1-dd/C))+')'; ctx.lineWidth=.7; ctx.stroke(); }
    }
    requestAnimationFrame(draw);
  }
  draw();
};

/* ── Populate shared nav UI ── */
NX.populateNav = function(activePage){
  var u = NX.user;
  if(!u) return;
  var ini = u.username.charAt(0).toUpperCase();
  ['tbAv','topbarAvatar','sidebarAvatar','widgetAvatar','cpbAvatar'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.textContent=ini;
  });
  ['tbName','topbarName','sidebarName','widgetName','heroName'].forEach(function(id){
    var el=document.getElementById(id); if(el) el.textContent=u.username;
  });
  var sr=document.getElementById('sidebarRole'); if(sr) sr.textContent=u.role||'dreamer';
  var wr=document.getElementById('widgetRole');  if(wr) wr.textContent='✦ '+(u.role||'dreamer')+' ✦';
  var sp=document.getElementById('sidebarPoints'); if(sp) sp.textContent=(u.points||0).toLocaleString();
  // active nav item
  document.querySelectorAll('.nav-item[data-page]').forEach(function(el){
    el.classList.toggle('active', el.dataset.page===activePage);
  });
  // active topbar nav btn
  document.querySelectorAll('.tn-btn[data-page]').forEach(function(el){
    el.classList.toggle('active', el.dataset.page===activePage);
  });
};

/* ── Logout ── */
NX.logout = function(){
  NX.DB.clearSession();
  NX.toast('⏏','logging out… see you in the void 🌙');
  setTimeout(function(){ window.location.href='hesaa.html'; },900);
};

/* ── Music engine (shared singleton) ── */
NX.Music = (function(){
  var PLAYLIST=[
    {title:'change (in the house of flies)',artist:'deftones',       emoji:'🎵',dur:302,col:'#2d1154'},
    {title:'heaven or las vegas',           artist:'cocteau twins',  emoji:'🌙',dur:244,col:'#1a0933'},
    {title:"heavy water",                   artist:'grouper',        emoji:'💜',dur:298,col:'#160830'},
    {title:'mer',                           artist:'chelsea wolfe',  emoji:'🖤',dur:267,col:'#0b0417'},
    {title:'interlude',                     artist:'blur',           emoji:'✦', dur:276,col:'#2d1154'},
    {title:"re: stacks",                    artist:'bon iver',       emoji:'🌸',dur:327,col:'#1a0933'},
    {title:'night owl',                     artist:'galimatias',     emoji:'🦋',dur:215,col:'#160830'},
  ];
  var idx=0,playing=false,muted=false,prog=0,tick=null,actx=null,osc=null,gain=null;

  function initAC(){ if(actx) return; actx=new(window.AudioContext||window.webkitAudioContext)(); gain=actx.createGain(); gain.gain.value=.04; gain.connect(actx.destination); }
  function startOsc(){ initAC(); if(actx.state==='suspended') actx.resume(); if(osc){try{osc.stop();}catch(e){}} osc=actx.createOscillator(); var fs=[220,261.63,293.66,329.63,349.23,392,440]; osc.frequency.value=fs[idx%fs.length]; osc.type='sine'; osc.connect(gain); osc.start(); }
  function stopOsc(){ if(osc){try{osc.stop();}catch(e){}} osc=null; }

  var pub={
    list: PLAYLIST,
    idx: function(){ return idx; },
    isPlaying: function(){ return playing; },
    toggle: function(){
      if(playing){ playing=false; clearInterval(tick); stopOsc(); }
      else{ playing=true; startOsc(); tick=setInterval(function(){ prog=Math.min(prog+1,PLAYLIST[idx].dur); if(prog>=PLAYLIST[idx].dur) pub.next(); pub.update(); },1000); }
      pub.update();
    },
    next: function(){ prog=0; idx=(idx+1)%PLAYLIST.length; if(playing){stopOsc();startOsc();} pub.update(); },
    prev: function(){ prog=0; idx=(idx-1+PLAYLIST.length)%PLAYLIST.length; if(playing){stopOsc();startOsc();} pub.update(); },
    setSong: function(i){ prog=0; idx=i; if(playing){stopOsc();startOsc();} pub.update(); },
    toggleMute: function(){ muted=!muted; if(gain) gain.gain.value=muted?.0:.04; pub.update(); },
    setVolume: function(v){ if(gain){ gain.gain.value=v; muted=(v===0); } },
    seek: function(pct){ prog=Math.floor(pct*PLAYLIST[idx].dur); pub.update(); },
    progress: function(){ return prog; },
    update: function(){
      var s=PLAYLIST[idx];
      var pct=(prog/s.dur)*100;
      /* update all known music widgets on page */
      ['mwTrack','mwTrack2'].forEach(function(id){ var el=document.getElementById(id); if(el) el.textContent=s.title; });
      ['mwArtist','mwArtist2'].forEach(function(id){ var el=document.getElementById(id); if(el) el.textContent=s.artist; });
      ['mwPlayBtn','mwPlayBtn2'].forEach(function(id){ var el=document.getElementById(id); if(el) el.textContent=playing?'⏸':'▶'; });
      ['mwFill','mwFill2'].forEach(function(id){ var el=document.getElementById(id); if(el) el.style.width=pct+'%'; });
      ['mwCur','mwCur2'].forEach(function(id){ var el=document.getElementById(id); if(el) el.textContent=NX.fmtSec(prog); });
      ['mwTot','mwTot2'].forEach(function(id){ var el=document.getElementById(id); if(el) el.textContent=NX.fmtSec(s.dur); });
      ['mwMuteBtn','mwMuteBtn2'].forEach(function(id){ var el=document.getElementById(id); if(el) el.textContent=muted?'🔇':'🔊'; });
      ['mwAlbumInner','mwAlbumInner2'].forEach(function(id){ var el=document.getElementById(id); if(el){ el.textContent=s.emoji; el.parentElement&&(el.parentElement.style.background='linear-gradient(135deg,'+s.col+',#8b2fc9)'); } });
      var vEl=document.getElementById('mwVolume'); if(vEl) vEl.value=muted?0:Math.round((gain?gain.gain.value:.04)*100/0.1);
    },
  };
  return pub;
})();

window.NX = NX;