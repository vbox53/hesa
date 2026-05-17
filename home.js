/* ═══════════════════════════════════════════════════════
   home.js — NEXORA Home Page JavaScript
═══════════════════════════════════════════════════════ */

'use strict';

/* ══════════════════════════════════════════════════════
   DB — shared localStorage helpers
══════════════════════════════════════════════════════ */
var DB = {
  getUsers:     function() { try { return JSON.parse(localStorage.getItem('nexora_users'))   || []; } catch(e) { return []; } },
  saveUsers:    function(u) { localStorage.setItem('nexora_users',   JSON.stringify(u)); },
  getSession:   function() {
    /* Try multiple session keys */
    var keys = ['nx_session', 'nexora_session'];
    for (var i = 0; i < keys.length; i++) {
      try {
        var v = localStorage.getItem(keys[i]);
        if (v) { var p = JSON.parse(v); if (p && p.username) return p; }
      } catch(e) {}
    }
    return null;
  },
  setSession:   function(u) { localStorage.setItem('nx_session', JSON.stringify(u)); },
  clearSession: function() { localStorage.removeItem('nx_session'); localStorage.removeItem('nexora_session'); },
  getPosts:     function() {
    /* Try both post storage keys */
    try { var v = localStorage.getItem('nx_posts');      if (v) { var p = JSON.parse(v); if (p && p.length) return p; } } catch(e) {}
    try { var v = localStorage.getItem('nexora_posts');  if (v) { var p = JSON.parse(v); if (p && p.length) return p; } } catch(e) {}
    return [];
  },
  savePosts:    function(p) { localStorage.setItem('nx_posts', JSON.stringify(p)); localStorage.setItem('nexora_posts', JSON.stringify(p)); },
};

/* ══════════════════════════════════════════════════════
   AUTH GUARD — works with Supabase + old system
══════════════════════════════════════════════════════ */
var CURRENT_USER = (function authGuard() {
  /* Try old session first (fast) */
  var session = DB.getSession();
  if (session && session.username && session.username !== '§§') return session;

  /* Try Supabase session from localStorage */
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.includes('supabase') && k.includes('auth')) {
        var v = JSON.parse(localStorage.getItem(k) || '{}');
        if (v && v.user) {
          var meta = v.user.user_metadata || {};
          return {
            id:       v.user.id,
            username: meta.username || v.user.email.split('@')[0],
            email:    v.user.email,
            avatar:   '🌙',
            role:     'dreamer',
          };
        }
      }
    }
  } catch(e) {}

  /* No session — redirect to login */
  window.location.href = 'hesaa.html';
  return null;
})();

if (!CURRENT_USER) throw new Error('auth_redirect');

/* ══════════════════════════════════════════════════════
   LOAD LATEST PROFILE FROM SUPABASE
   Updates topbar + sidebar after Supabase responds
══════════════════════════════════════════════════════ */
(function loadSupabaseProfile() {
  /* Only runs if Supabase is available */
  if (!window.NXSupabase) return;

  NXSupabase.auth.getSession().then(function(res) {
    var session = res.data && res.data.session;
    if (!session) return;

    /* Load profile from profiles table */
    return NXSupabase
      .from('profiles')
      .select('username, avatar, bio, role, points')
      .eq('id', session.user.id)
      .single();

  }).then(function(res) {
    if (!res || res.error || !res.data) return;

    var profile = res.data;

    /* Update CURRENT_USER with fresh data */
    CURRENT_USER.username = profile.username || CURRENT_USER.username;
    CURRENT_USER.avatar   = profile.avatar   || CURRENT_USER.avatar;
    CURRENT_USER.role     = profile.role     || CURRENT_USER.role;
    CURRENT_USER.bio      = profile.bio      || CURRENT_USER.bio;
    CURRENT_USER.points   = profile.points   || CURRENT_USER.points;

    /* Re-populate UI with fresh data */
    applyUserToUI(CURRENT_USER);

  }).catch(function(err) {
    /* Silently fail — old data still shown */
    console.warn('[home] profile load failed:', err);
  });
})();

/* Apply user data to all UI elements */
function applyUserToUI(u) {
  if (!u) return;
  var ini  = (u.username || '?').charAt(0).toUpperCase();
  var pts  = (u.points   || 0).toLocaleString();
  var postCount = DB.getPosts().filter(function(p) { return p.author === u.username; }).length;

  /* ── Text fields ── */
  var tn = document.getElementById('topbarName');    if (tn) tn.textContent = u.username;
  var tn2= document.getElementById('tbName');        if (tn2) tn2.textContent = u.username;
  var sn = document.getElementById('sidebarName');   if (sn) sn.textContent = u.username;
  var sr = document.getElementById('sidebarRole');   if (sr) sr.textContent = u.role || 'dreamer';
  var sp = document.getElementById('sidebarPoints'); if (sp) sp.textContent = pts;
  var so = document.getElementById('sidebarPosts');  if (so) so.textContent = postCount;
  var hn = document.getElementById('heroName');      if (hn) hn.textContent = u.username;
  var wn = document.getElementById('widgetName');    if (wn) wn.textContent = u.username;
  var wr = document.getElementById('widgetRole');    if (wr) wr.textContent = '✦ ' + (u.role || 'dreamer') + ' ✦';
  var wp = document.getElementById('wPoints');       if (wp) wp.textContent = pts;
  var wpc= document.getElementById('wPosts');        if (wpc) wpc.textContent = postCount;

  /* ── Avatar — check for uploaded image first ── */
  var avImg = localStorage.getItem('nx_av_' + u.username);
  var avatarIds = ['topbarAvatar', 'sidebarAvatar', 'cpbAvatar', 'widgetAvatar', 'tbAv'];

  avatarIds.forEach(function(id) {
    var el = document.getElementById(id);
    if (!el) return;

    if (avImg) {
      /* Show uploaded image */
      el.textContent = '';
      el.style.cssText += ';background-image:url(' + avImg + ');background-size:cover;' +
        'background-position:center;background-repeat:no-repeat;';
    } else if (u.avatar && u.avatar !== '🌙' && u.avatar.length <= 4) {
      /* Show emoji avatar */
      el.textContent = u.avatar;
      el.style.backgroundImage = 'none';
    } else {
      /* Show initial letter */
      el.textContent = ini;
      el.style.backgroundImage = 'none';
    }
  });
}

/* ══════════════════════════════════════════════════════
   SEED DEFAULT POSTS if empty
══════════════════════════════════════════════════════ */
(function seedPosts() {
  if (DB.getPosts().length === 0) {
    DB.savePosts([
      { id:'p1', author:'yuki',       avatar:'⭐', category:'Anime & Manga',  title:'jujutsu kaisen s2 — ep 18 REACTION',            body:"ok i was NOT prepared for this episode 😭 the animation quality was absolutely insane. gojos past arc is everything. anyone else ugly crying at 3am?", likes:['demo'], comments:[{author:'cloudie',avatar:'☁️',text:'same i was NOT ready 😭💜',time:Date.now()-120000}], time:Date.now()-900000,  tags:['jjk','anime','crying'] },
      { id:'p2', author:'cloudie',    avatar:'☁️', category:'Art & Design',   title:'my new digital art piece ✦ cyber angel wip',    body:"finished this at 4am last night haha. it\'s a cyber angel floating in the void. still deciding on the colour palette but loving the purple glow so far 💜", likes:['demo','yuki'], comments:[{author:'yuki',avatar:'⭐',text:'this is BEAUTIFUL 🌸 the glow is perfect',time:Date.now()-500000}], time:Date.now()-10800000, tags:['art','digital','wip'] },
      { id:'p3', author:'demo',       avatar:'🌙', category:'Music',          title:'underground music recs for night people 🌙',    body:"currently obsessed: deftones — change / cocteau twins — heaven or las vegas / grouper — heavy water / chelsea wolfe — mer. if you know you know 🖤", likes:['yuki','cloudie','sleepyluna'], comments:[], time:Date.now()-18000000, tags:['music','recs','3am'] },
      { id:'p4', author:'sleepyluna', avatar:'💤', category:'Midnight Talks', title:"can't sleep again… anyone else awake at 4am?", body:"it\'s 4am and nexora is literally the only thing keeping me sane rn. anyone else just… awake feeling everything at once? this place feels like home 🌙", likes:['demo','cloudie'], comments:[{author:'cloudie',avatar:'☁️',text:'always here 💜 you\'re not alone',time:Date.now()-200000},{author:'demo',avatar:'🌙',text:'every single night lol',time:Date.now()-100000}], time:Date.now()-21600000, tags:['feelings','3am','insomnia'] },
      { id:'p5', author:'pixelghost', avatar:'👾', category:'Gaming',         title:'hades 2 early access — first impressions',      body:"ok after 6 hours straight i can confirm: it\'s perfect. the new cast, the music, melinoe is such a great protagonist. supergiant cooked again fr", likes:['demo'], comments:[], time:Date.now()-32400000, tags:['gaming','hades2','indie'] },
    ]);
  }
})();

/* ══════════════════════════════════════════════════════
   SECTION 1 — CURSOR + MOUSE TRAIL
══════════════════════════════════════════════════════ */
(function initCursor() {
  var dot  = document.getElementById('cursor-dot');
  var ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;

  var mX = window.innerWidth/2, mY = window.innerHeight/2;
  var rX = mX, rY = mY;
  var lastTrail = 0;

  document.addEventListener('mousemove', function(e) {
    mX = e.clientX; mY = e.clientY;
    dot.style.left = mX + 'px'; dot.style.top = mY + 'px';
    var now = Date.now();
    if (now - lastTrail > 38) { lastTrail = now; spawnTrail(mX, mY); }
  });

  (function loopRing() {
    rX += (mX - rX) * 0.13; rY += (mY - rY) * 0.13;
    ring.style.left = rX + 'px'; ring.style.top = rY + 'px';
    requestAnimationFrame(loopRing);
  })();

  document.addEventListener('mousedown', function() {
    dot.style.width='6px'; dot.style.height='6px';
    ring.style.width='16px'; ring.style.height='16px';
    ring.style.borderColor='rgba(217,70,239,0.9)';
    spawnBurst(mX, mY);
  });
  document.addEventListener('mouseup', function() {
    dot.style.width='9px'; dot.style.height='9px';
    ring.style.width='28px'; ring.style.height='28px';
    ring.style.borderColor='rgba(168,85,247,0.5)';
  });

  document.addEventListener('mouseover', function(e) {
    var inter = e.target.closest && e.target.closest('button,a,input,textarea,.nav-item,.post-card,.forum-card,.qs-card,.room-item,.friend-item');
    if (inter) {
      ring.style.width='40px'; ring.style.height='40px';
      ring.style.borderColor='rgba(217,70,239,0.75)';
      ring.style.background='rgba(217,70,239,0.05)';
    } else {
      ring.style.width='28px'; ring.style.height='28px';
      ring.style.borderColor='rgba(168,85,247,0.5)';
      ring.style.background='transparent';
    }
  });

  function spawnTrail(x, y) {
    var p = document.createElement('div');
    var col = Math.random() > 0.5 ? '#d946ef' : '#8b2fc9';
    p.style.cssText = 'position:fixed;left:'+x+'px;top:'+y+'px;width:4px;height:4px;border-radius:50%;background:'+col+';pointer-events:none;z-index:99989;transform:translate(-50%,-50%);box-shadow:0 0 5px '+col+';animation:hmTrail .5s ease forwards;';
    document.body.appendChild(p);
    setTimeout(function() { p.parentNode && p.parentNode.removeChild(p); }, 520);
  }
  function spawnBurst(x, y) {
    for (var i = 0; i < 5; i++) {
      var p = document.createElement('div');
      var a = (i/5)*Math.PI*2, d = 14+Math.random()*14;
      p.style.cssText = 'position:fixed;left:'+x+'px;top:'+y+'px;width:3px;height:3px;border-radius:50%;background:#f0abfc;pointer-events:none;z-index:99989;transform:translate(-50%,-50%);box-shadow:0 0 4px #d946ef;--tx:'+(Math.cos(a)*d)+'px;--ty:'+(Math.sin(a)*d)+'px;animation:hmBurst .4s ease forwards;';
      document.body.appendChild(p);
      setTimeout(function() { p.parentNode && p.parentNode.removeChild(p); }, 420);
    }
  }

  if (!document.getElementById('hmKF')) {
    var s = document.createElement('style'); s.id = 'hmKF';
    s.textContent =
      '@keyframes hmTrail{0%{opacity:.6;transform:translate(-50%,-50%) scale(1);}100%{opacity:0;transform:translate(-50%,-50%) scale(0);}}' +
      '@keyframes hmBurst{0%{opacity:1;transform:translate(-50%,-50%) translate(0,0) scale(1);}100%{opacity:0;transform:translate(-50%,-50%) translate(var(--tx),var(--ty)) scale(0);}}';
    document.head.appendChild(s);
  }
})();


/* ══════════════════════════════════════════════════════
   SECTION 2 — CANVAS: stars + interactive particles
══════════════════════════════════════════════════════ */
(function initCanvas() {
  var canvas = document.getElementById('bgCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var W, H, mxN = 0.5, myN = 0.5;

  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  resize(); window.addEventListener('resize', resize);
  document.addEventListener('mousemove', function(e) { mxN = e.clientX/window.innerWidth; myN = e.clientY/window.innerHeight; });

  var stars = Array.from({length:140}, function() {
    return { x:Math.random()*100, y:Math.random()*100, r:Math.random()*1.5+0.2, ph:Math.random()*Math.PI*2, sp:Math.random()*0.015+0.004 };
  });
  var parts = Array.from({length:70}, function() {
    return { x:Math.random()*100, y:Math.random()*100, vx:(Math.random()-0.5)*0.2, vy:(Math.random()-0.5)*0.2, r:Math.random()*1.5+0.3, a:Math.random()*0.4+0.08, col:Math.random()>0.5?'139,47,201':'217,70,239' };
  });

  function draw() {
    ctx.clearRect(0,0,W,H);
    stars.forEach(function(s) {
      s.ph += s.sp;
      var al = ((Math.sin(s.ph)+1)/2)*0.72+0.1;
      ctx.beginPath(); ctx.arc(s.x/100*W, s.y/100*H, s.r, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(253,244,255,'+al+')'; ctx.fill();
    });
    parts.forEach(function(p) {
      var dx = p.x/100 - mxN, dy = p.y/100 - myN, d = Math.sqrt(dx*dx+dy*dy);
      if (d < 0.1 && d > 0) { p.vx += (dx/d)*0.01; p.vy += (dy/d)*0.01; }
      p.vx *= 0.996; p.vy *= 0.996;
      p.x += p.vx; p.y += p.vy;
      if (p.x<0) p.x=100; if (p.x>100) p.x=0;
      if (p.y<0) p.y=100; if (p.y>100) p.y=0;
      ctx.beginPath(); ctx.arc(p.x/100*W, p.y/100*H, p.r, 0, Math.PI*2);
      ctx.fillStyle = 'rgba('+p.col+','+p.a+')'; ctx.fill();
    });
    var CONN = 95;
    for (var i=0;i<parts.length;i++) for (var j=i+1;j<parts.length;j++) {
      var ddx=(parts[i].x-parts[j].x)/100*W, ddy=(parts[i].y-parts[j].y)/100*H, dd=Math.sqrt(ddx*ddx+ddy*ddy);
      if (dd<CONN) {
        ctx.beginPath(); ctx.moveTo(parts[i].x/100*W,parts[i].y/100*H); ctx.lineTo(parts[j].x/100*W,parts[j].y/100*H);
        ctx.strokeStyle='rgba(139,47,201,'+(0.04*(1-dd/CONN))+')'; ctx.lineWidth=0.7; ctx.stroke();
      }
    }
    requestAnimationFrame(draw);
  }
  draw();
})();


/* ══════════════════════════════════════════════════════
   SECTION 3 — POPULATE USER INFO FROM SESSION
══════════════════════════════════════════════════════ */
(function populateUser() {
  if (!CURRENT_USER) return;
  /* Also check profile-save.js saved data for latest username/bio */
  try {
    var profData = JSON.parse(localStorage.getItem('nx_profile_data') || '{}');
    var key = CURRENT_USER.id || CURRENT_USER.username;
    if (profData[key]) {
      var saved = profData[key];
      if (saved.username && saved.username !== '§§') CURRENT_USER.username = saved.username;
      if (saved.role)     CURRENT_USER.role   = saved.role;
      if (saved.bio)      CURRENT_USER.bio    = saved.bio;
    }
  } catch(e) {}

  /* Load saved avatar */
  var avKey = 'nx_av_' + CURRENT_USER.username;
  var avImg  = localStorage.getItem(avKey);
  var avEmoji = CURRENT_USER.avatar || '🌙';

  /* Set greeting based on time */
  var hg = document.getElementById('heroGreeting');
  var hr = new Date().getHours();
  if (hg) hg.textContent = hr >= 0 && hr < 5 ? 'still awake,' : hr < 12 ? 'good morning,' : hr < 18 ? 'good afternoon,' : 'good evening,';

  /* Apply to all UI elements (handles avatar image automatically) */
  applyUserToUI(CURRENT_USER);
})();


/* ══════════════════════════════════════════════════════
   SECTION 4 — POSTS SYSTEM
══════════════════════════════════════════════════════ */
var currentFilter = 'all';

var AVATARS = { yuki:'⭐', cloudie:'☁️', demo:'🌙', pixelghost:'👾', sleepyluna:'💤', kiro:'🔮', luna:'🌸', voidz:'🌀', shade404:'💀' };
var COLORS  = { kiro:'#d946ef', luna:'#d946ef', yuki:'#c084fc', cloudie:'#d946ef' };

function getAv(u) { return AVATARS[u] || '👤'; }
function getColor(u) { return COLORS[u] || '#a855f7'; }
function fmtTime(ts) {
  var d = Date.now() - ts;
  if (d < 60000)    return 'just now';
  if (d < 3600000)  return Math.floor(d/60000) + ' min ago';
  if (d < 86400000) return Math.floor(d/3600000) + ' hr ago';
  return new Date(ts).toLocaleDateString('en',{month:'short',day:'numeric'});
}

function renderPosts(filter) {
  var feed = document.getElementById('postsFeed');
  if (!feed) return;
  var posts = DB.getPosts().slice().reverse();
  if (filter === 'trending') posts = posts.sort(function(a,b) { return (b.likes||[]).length - (a.likes||[]).length; }).slice(0,8);
  if (filter === 'mine')     posts = posts.filter(function(p) { return p.author === (CURRENT_USER && CURRENT_USER.username); });
  if (posts.length === 0) {
    feed.innerHTML = '<div style="text-align:center;padding:32px;color:var(--td);font-size:.78rem">no posts yet~ be the first! ✦</div>';
    return;
  }
  feed.innerHTML = posts.map(buildPostCard).join('');
}

function buildPostCard(p) {
  var liked   = CURRENT_USER && (p.likes||[]).indexOf(CURRENT_USER.username) > -1;
  var isMine  = CURRENT_USER && p.author === CURRENT_USER.username;
  var tags    = (p.tags||[]).map(function(t) { return '<span class="pc-tag">#'+t+'</span>'; }).join('');
  var comments= (p.comments||[]).map(function(c) {
    return '<div class="comment-item" style="display:flex;gap:7px;padding:8px 14px;border-top:1px solid rgba(139,47,201,.08)">' +
      '<div class="cm-av" style="width:24px;height:24px;border-radius:2px;background:linear-gradient(135deg,var(--purple),var(--nv));display:flex;align-items:center;justify-content:center;font-size:.7rem;flex-shrink:0;border:1px solid var(--br)">' + (c.avatar||getAv(c.author)) + '</div>' +
      '<div><div style="font-size:.65rem;color:'+getColor(c.author)+';margin-bottom:2px">'+c.author+'</div><div style="font-size:.7rem;color:var(--td);line-height:1.5">'+c.text+'</div></div></div>';
  }).join('');

  return '<div class="post-card" id="pc-'+p.id+'">' +
    '<div class="pc-header">' +
      '<div class="pc-av">' + (p.avatar || getAv(p.author)) + '</div>' +
      '<div class="pc-meta">' +
        '<div class="pc-user' + (p.author==='kiro'||p.author==='luna'?' mod':'') + '" style="color:'+getColor(p.author)+'">' + p.author + '</div>' +
        '<div class="pc-sub"><span class="pc-cat">' + p.category + '</span><span>·</span><span>' + fmtTime(p.time) + '</span></div>' +
      '</div>' +
      (isMine ? '<button class="pc-more" onclick="deletePost(\''+p.id+'\')" title="delete post">✕</button>' : '') +
    '</div>' +
    '<div class="pc-title">' + p.title + '</div>' +
    '<div class="pc-body">'  + p.body  + '</div>' +
    '<div class="pc-footer">' +
      '<button class="pc-action' + (liked?' liked':'') + '" id="like-'+p.id+'" onclick="likePost(\''+p.id+'\')">💜 ' + (p.likes||[]).length + '</button>' +
      '<button class="pc-action" onclick="toggleComments(\''+p.id+'\')">💬 ' + (p.comments||[]).length + '</button>' +
      '<button class="pc-action" onclick="savePost(\''+p.id+'\')">🔖</button>' +
      '<div class="pc-tags">' + tags + '</div>' +
    '</div>' +
    '<div id="cmt-'+p.id+'" style="display:none">' +
      comments +
      '<div style="display:flex;gap:7px;padding:8px 14px;border-top:1px solid rgba(139,47,201,.08)">' +
        '<input type="text" id="cmtInput-'+p.id+'" placeholder="add a comment…" style="flex:1;background:rgba(11,4,23,.8);border:1px solid var(--br);border-radius:2px;padding:7px 10px;color:var(--tl);font-family:var(--font-m,\'Share Tech Mono\',monospace);font-size:.72rem;outline:none" onkeydown="if(event.key===\'Enter\')addComment(\''+p.id+'\')">' +
        '<button onclick="addComment(\''+p.id+'\')" style="padding:6px 12px;background:linear-gradient(135deg,var(--nv),var(--mag));border:none;border-radius:2px;color:white;font-size:.62rem;cursor:none">post</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function filterPosts(f, btn) {
  currentFilter = f;
  document.querySelectorAll('.sh-filter').forEach(function(b) { b.classList.remove('active'); });
  if (btn) btn.classList.add('active');
  renderPosts(f);
}

function toggleComments(id) {
  var el = document.getElementById('cmt-'+id);
  if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

function likePost(id) {
  if (!CURRENT_USER) return;
  var posts = DB.getPosts();
  var post  = posts.find(function(p) { return p.id === id; });
  if (!post) return;
  post.likes = post.likes || [];
  var idx = post.likes.indexOf(CURRENT_USER.username);
  if (idx > -1) post.likes.splice(idx, 1);
  else { post.likes.push(CURRENT_USER.username); awardPoints(5); }
  DB.savePosts(posts);
  renderPosts(currentFilter);
  showToast('✦', idx > -1 ? 'removed like' : 'liked! 💜');
}

function addComment(id) {
  var input = document.getElementById('cmtInput-'+id);
  if (!input || !input.value.trim() || !CURRENT_USER) return;
  var posts = DB.getPosts();
  var post  = posts.find(function(p) { return p.id === id; });
  if (!post) return;
  post.comments = post.comments || [];
  post.comments.push({ author:CURRENT_USER.username, avatar:getAv(CURRENT_USER.username), text:input.value.trim(), time:Date.now() });
  DB.savePosts(posts);
  awardPoints(10);
  renderPosts(currentFilter);
  showToast('💬', 'comment posted~');
}

function deletePost(id) {
  if (!CURRENT_USER) return;
  var posts = DB.getPosts().filter(function(p) { return !(p.id===id && p.author===CURRENT_USER.username); });
  DB.savePosts(posts);
  renderPosts(currentFilter);
  showToast('✦', 'post deleted~');
  updateStats();
}

function savePost(id) { showToast('🔖', 'post saved to bookmarks~'); }

/* Post modal */
function openPostModal() {
  var m = document.getElementById('postModal');
  if (m) m.classList.add('open');
  var inp = document.getElementById('cpbInput');
  var mt  = document.getElementById('modalTitle');
  if (inp && mt && inp.value) mt.value = inp.value;
}
function closePostModal() {
  var m = document.getElementById('postModal');
  if (m) m.classList.remove('open');
}

function submitPost() {
  if (!CURRENT_USER) return;
  var title = (document.getElementById('modalTitle')    || {}).value || '';
  var body  = (document.getElementById('modalBody')     || {}).value || '';
  var cat   = (document.getElementById('modalCategory') || {}).value || 'General';

  title = title.trim(); body = body.trim();
  if (!title) { showToast('⚠', 'please add a title'); return; }
  if (!body)  { showToast('⚠', 'please write something'); return; }

  var newPost = {
    id:       'p_' + Date.now(),
    author:   CURRENT_USER.username,
    avatar:   getAv(CURRENT_USER.username),
    category: cat, title: title, body: body,
    likes: [], comments: [], tags: [],
    time: Date.now()
  };
  var posts = DB.getPosts();
  posts.push(newPost);
  DB.savePosts(posts);

  /* Clear form */
  document.getElementById('modalTitle').value    = '';
  document.getElementById('modalBody').value     = '';
  var ci = document.getElementById('cpbInput'); if (ci) ci.value = '';

  closePostModal();
  awardPoints(25);
  renderPosts(currentFilter);
  updateStats();
  showToast('✦', 'post published~ 💜');
}

/* close modal on overlay click */
document.addEventListener('click', function(e) {
  if (e.target && e.target.id === 'postModal') closePostModal();
});


/* ══════════════════════════════════════════════════════
   SECTION 5 — ONLINE USERS GRID
══════════════════════════════════════════════════════ */
var ONLINE_USERS = [
  {n:'mojac<3',  e:'🌙', r:'dreamer',    s:'listening to deftones'},
  {n:'yuki',     e:'⭐', r:'stargazer',  s:'watching jjk'},
  {n:'pixelghost',e:'👾',r:'gamer',      s:'playing hades 2'},
  {n:'sleepyluna',e:'💤',r:'insomniac',  s:"can't sleep"},
  {n:'cloudie',  e:'☁️', r:'artist',     s:'drawing at 3am'},
  {n:'kiro',     e:'🔮', r:'moderator',  s:'moderating'},
  {n:'luna',     e:'🌸', r:'moderator',  s:'online'},
  {n:'voidz',    e:'🌀', r:'void walker',s:'in the void'},
  {n:'misty',    e:'🌫️',r:'dreamer',    s:'reading'},
  {n:'beats',    e:'🎵', r:'music lover',s:'vibing'},
  {n:'riku',     e:'✨', r:'moderator',  s:'active'},
  {n:'shade404', e:'💀', r:'horror fan', s:'spooked'},
];

function renderOnlineGrid() {
  var el = document.getElementById('onlineGrid');
  if (!el) return;
  el.innerHTML = ONLINE_USERS.map(function(u) {
    return '<div class="online-av" data-tooltip="'+u.n+' · '+u.r+'" onclick="showToast(\''+u.n+'\',\''+u.r+' · '+u.s+'\')">' +
      u.e +
      '<div class="online-av-dot"></div>' +
    '</div>';
  }).join('');
  var lbl = document.getElementById('onlineLabel');
  if (lbl) lbl.textContent = ONLINE_USERS.length + ' souls';
}

function renderFriendsList() {
  var el = document.getElementById('friendsList');
  if (!el) return;
  var friends = ONLINE_USERS.slice(0, 7);
  el.innerHTML = friends.map(function(u) {
    return '<div class="friend-item">' +
      '<div class="friend-av">' + u.e + '<div class="f-dot"></div></div>' +
      '<div class="friend-info">' +
        '<div class="friend-name' + (u.r==='moderator'?' mod':'') + '">' + u.n + '</div>' +
        '<div class="friend-status">' + u.s + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
  var fc = document.getElementById('friendsCount');
  if (fc) fc.textContent = friends.length + ' online';
}


/* ══════════════════════════════════════════════════════
   SECTION 6 — ACTIVITY FEED
══════════════════════════════════════════════════════ */
var ACTIVITIES = [
  { icon:'💜', text:'<strong>yuki</strong> liked your post', time:'2 min ago' },
  { icon:'💬', text:'<strong>sleepyluna</strong> commented on midnight talks', time:'8 min ago' },
  { icon:'🌸', text:'<strong>cloudie</strong> added you as a friend', time:'32 min ago' },
  { icon:'⭐', text:'<strong>kiro</strong> pinned your post in general', time:'1 hr ago' },
  { icon:'🎵', text:'<strong>beats</strong> shared a music rec you\'ll love', time:'2 hr ago' },
  { icon:'👾', text:'<strong>pixelghost</strong> joined your gaming thread', time:'3 hr ago' },
];

function renderActivity() {
  var el = document.getElementById('activityFeed');
  if (!el) return;
  el.innerHTML = ACTIVITIES.map(function(a) {
    return '<div class="act-item">' +
      '<div class="act-icon">' + a.icon + '</div>' +
      '<div class="act-text">' + a.text + '</div>' +
      '<div class="act-time">' + a.time + '</div>' +
    '</div>';
  }).join('');
}


/* ══════════════════════════════════════════════════════
   SECTION 7 — NOTIFICATIONS
══════════════════════════════════════════════════════ */
var NOTIFS = [
  { icon:'💜', text:'<strong>yuki</strong> liked your post "underground music recs"', time:'2 min ago' },
  { icon:'💬', text:'<strong>sleepyluna</strong> commented on your post', time:'8 min ago' },
  { icon:'🌸', text:'<strong>cloudie</strong> sent you a friend request', time:'1 hr ago' },
];

function renderNotifications() {
  var el = document.getElementById('ndList');
  if (!el) return;
  el.innerHTML = NOTIFS.length === 0
    ? '<div style="padding:14px;text-align:center;color:var(--td);font-size:.72rem">all caught up~ ✦</div>'
    : NOTIFS.map(function(n) {
        return '<div class="nd-item"><div class="nd-ico">'+n.icon+'</div><div><div class="nd-text">'+n.text+'</div><div class="nd-time">'+n.time+'</div></div></div>';
      }).join('');
  var badge = document.getElementById('notifBadge');
  if (badge) badge.textContent = NOTIFS.length;
  var navBadge = document.querySelector('.nav-badge');
}

function clearNotifs() {
  NOTIFS = [];
  renderNotifications();
  var badge = document.getElementById('notifBadge');
  if (badge) badge.style.display = 'none';
  showToast('◉', 'notifications cleared~');
}

/* Toggle notification dropdown */
var notifOpen = false;
var notifBtn = document.getElementById('notifBtn');
if (notifBtn) {
  notifBtn.addEventListener('click', function(e) {
    e.stopPropagation();
    notifOpen = !notifOpen;
    var nd = document.getElementById('notifDropdown');
    if (nd) nd.classList.toggle('open', notifOpen);
  });
}
document.addEventListener('click', function(e) {
  if (notifOpen && e.target && !e.target.closest('#notifDropdown') && !e.target.closest('#notifBtn')) {
    notifOpen = false;
    var nd = document.getElementById('notifDropdown');
    if (nd) nd.classList.remove('open');
  }
});


/* ══════════════════════════════════════════════════════
   SECTION 8 — MUSIC PLAYER (oscillator)
══════════════════════════════════════════════════════ */
var PLAYLIST = [
  { title:'change (in the house of flies)', artist:'deftones',        emoji:'🎵', dur:302, col:'#2d1154' },
  { title:'heaven or las vegas',            artist:'cocteau twins',   emoji:'🌙', dur:244, col:'#1a0933' },
  { title:'heavy water / i\'d rather be sleeping', artist:'grouper', emoji:'💜', dur:298, col:'#160830' },
  { title:'mer',                            artist:'chelsea wolfe',   emoji:'🖤', dur:267, col:'#0b0417' },
  { title:'interlude',                      artist:'blur',            emoji:'✦', dur:276, col:'#2d1154' },
  { title:'re: stacks',                     artist:'bon iver',        emoji:'🌸', dur:327, col:'#1a0933' },
  { title:'night owl',                      artist:'galimatias',      emoji:'🦋', dur:215, col:'#160830' },
];
var musicIdx     = 0;
var musicPlaying = false;
var musicMuted   = false;
var musicProgress= 0;
var musicTick    = null;
var audioCtx     = null;
var oscillator   = null;
var gainNode     = null;

function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  gainNode = audioCtx.createGain();
  gainNode.gain.value = 0.04;
  gainNode.connect(audioCtx.destination);
}
function startOsc() {
  if (!audioCtx) initAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  if (oscillator) { try { oscillator.stop(); } catch(e){} }
  oscillator = audioCtx.createOscillator();
  var freqs = [220,261.63,293.66,329.63,349.23,392,440];
  oscillator.frequency.value = freqs[musicIdx % freqs.length];
  oscillator.type = 'sine';
  oscillator.connect(gainNode);
  oscillator.start();
}
function stopOsc() { if (oscillator) { try { oscillator.stop(); } catch(e){} oscillator = null; } }

function togglePlay() {
  if (musicPlaying) {
    musicPlaying = false;
    clearInterval(musicTick);
    stopOsc();
  } else {
    musicPlaying = true;
    startOsc();
    musicTick = setInterval(tickMusic, 1000);
  }
  updateMusicUI();
}
function tickMusic() {
  var song = PLAYLIST[musicIdx];
  musicProgress = Math.min(musicProgress + 1, song.dur);
  var pct = (musicProgress / song.dur) * 100;
  updateMusicProgress(pct, musicProgress, song.dur);
  if (musicProgress >= song.dur) nextTrack();
}
function nextTrack() { musicProgress=0; musicIdx=(musicIdx+1)%PLAYLIST.length; if(musicPlaying){stopOsc();startOsc();} updateMusicUI(); updateMusicProgress(0,0,PLAYLIST[musicIdx].dur); }
function prevTrack() { musicProgress=0; musicIdx=(musicIdx-1+PLAYLIST.length)%PLAYLIST.length; if(musicPlaying){stopOsc();startOsc();} updateMusicUI(); updateMusicProgress(0,0,PLAYLIST[musicIdx].dur); }
function toggleMute() {
  musicMuted = !musicMuted;
  if (gainNode) gainNode.gain.value = musicMuted ? 0 : 0.04;
  var btn = document.getElementById('mwMuteBtn');
  if (btn) btn.textContent = musicMuted ? '🔇' : '🔊';
}
function seekTrack(e, el) {
  var rect = el.getBoundingClientRect();
  var pct  = (e.clientX - rect.left) / rect.width;
  var song = PLAYLIST[musicIdx];
  musicProgress = Math.floor(pct * song.dur);
  updateMusicProgress(pct*100, musicProgress, song.dur);
}
function fmtSec(s) { return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'); }
function updateMusicUI() {
  var song = PLAYLIST[musicIdx];
  var tk = document.getElementById('mwTrack');     if (tk) tk.textContent = song.title;
  var ar = document.getElementById('mwArtist');    if (ar) ar.textContent = song.artist;
  var pb = document.getElementById('mwPlayBtn');   if (pb) pb.textContent = musicPlaying ? '⏸' : '▶';
  var ai = document.getElementById('mwAlbumInner');if (ai) ai.textContent = song.emoji;
  var al = document.getElementById('mwAlbum');     if (al) al.style.background = 'linear-gradient(135deg,'+song.col+',#8b2fc9)';
  updateMusicProgress(musicProgress/song.dur*100, musicProgress, song.dur);
  renderPlaylist();
}
function updateMusicProgress(pct, cur, tot) {
  var f = document.getElementById('mwFill');   if (f) f.style.width = pct + '%';
  var c = document.getElementById('mwCur');    if (c) c.textContent = fmtSec(cur);
  var t = document.getElementById('mwTot');    if (t) t.textContent = fmtSec(tot);
}
var playlistOpen = false;
function togglePlaylist() {
  playlistOpen = !playlistOpen;
  var pl = document.getElementById('mwPlaylist');
  if (pl) pl.classList.toggle('open', playlistOpen);
}
function renderPlaylist() {
  var pl = document.getElementById('mwPlaylist');
  if (!pl) return;
  pl.innerHTML = PLAYLIST.map(function(s, i) {
    return '<div class="mw-pl-item' + (i===musicIdx?' playing':'') + '" onclick="setSong('+i+')">' +
      '<span class="mw-pl-emoji">' + s.emoji + '</span>' +
      '<div class="mw-pl-info"><div class="mw-pl-name">' + s.title + '</div><div class="mw-pl-art">' + s.artist + '</div></div>' +
      (i===musicIdx ? '<span style="color:var(--mag);font-size:.7rem">▶</span>' : '') +
    '</div>';
  }).join('');
}
function setSong(i) {
  musicIdx = i; musicProgress = 0;
  if (musicPlaying) { stopOsc(); startOsc(); }
  updateMusicUI();
  showToast('🎵', 'now playing: ' + PLAYLIST[i].title + '~');
}


/* ══════════════════════════════════════════════════════
   SECTION 9 — STATS / HERO STARS
══════════════════════════════════════════════════════ */
function updateStats() {
  var posts = DB.getPosts();
  var sp = document.getElementById('postsToday');
  if (sp) sp.textContent = posts.filter(function(p) { return Date.now()-p.time < 86400000; }).length;

  var qsPosts = document.getElementById('qsPosts');
  if (qsPosts) qsPosts.textContent = (364000 + posts.length).toLocaleString();
}

function renderHeroStars() {
  var el = document.getElementById('heroStars');
  if (!el) return;
  for (var i = 0; i < 20; i++) {
    var s = document.createElement('div');
    s.style.cssText = 'position:absolute;width:'+(1+Math.random()*2)+'px;height:'+(1+Math.random()*2)+'px;background:white;border-radius:50%;top:'+(Math.random()*100)+'%;left:'+(Math.random()*100)+'%;opacity:'+(0.2+Math.random()*0.6)+';animation:twinkleHS '+(1.5+Math.random()*2.5)+'s ease-in-out '+(Math.random()*2)+'s infinite alternate;';
    el.appendChild(s);
  }
  if (!document.getElementById('hsKF')) {
    var sk = document.createElement('style'); sk.id='hsKF';
    sk.textContent = '@keyframes twinkleHS{0%{opacity:.15;}100%{opacity:.8;}}';
    document.head.appendChild(sk);
  }
}


/* ══════════════════════════════════════════════════════
   SECTION 10 — SEARCH
══════════════════════════════════════════════════════ */
var searchInput = document.getElementById('searchInput');
if (searchInput) {
  searchInput.addEventListener('input', function() {
    var q = this.value.trim().toLowerCase();
    if (q.length < 2) { renderPosts(currentFilter); return; }
    var feed = document.getElementById('postsFeed');
    if (!feed) return;
    var results = DB.getPosts().filter(function(p) {
      return p.title.toLowerCase().indexOf(q) > -1 || p.body.toLowerCase().indexOf(q) > -1 || p.author.toLowerCase().indexOf(q) > -1;
    });
    feed.innerHTML = results.length === 0
      ? '<div style="text-align:center;padding:24px;color:var(--td);font-size:.75rem">no results for "'+q+'"</div>'
      : results.reverse().map(buildPostCard).join('');
  });
  searchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') { this.value = ''; renderPosts(currentFilter); this.blur(); }
  });
}


/* ══════════════════════════════════════════════════════
   SECTION 11 — NAVIGATION LINKS (ensure all work)
══════════════════════════════════════════════════════ */
/* All <a> tags with href go to real pages.
   Dead links (#) show a toast instead of navigating */
document.addEventListener('click', function(e) {
  var link = e.target.closest('a[href="#"]');
  if (link) {
    e.preventDefault();
    var label = link.querySelector('.nav-label');
    var name  = label ? label.textContent.trim() : 'this page';
    showToast('◈', name + ' coming soon~ ✦');
  }
});

/* Scroll to feed */
function scrollToFeed() {
  var el = document.getElementById('feedAnchor');
  if (el) el.scrollIntoView({ behavior:'smooth', block:'start' });
}


/* ══════════════════════════════════════════════════════
   SECTION 12 — TOAST
══════════════════════════════════════════════════════ */
var toastTO = null;
function showToast(icon, msg) {
  clearTimeout(toastTO);
  var ti = document.getElementById('toastIcon'); if (ti) ti.textContent = icon;
  var tm = document.getElementById('toastMsg');  if (tm) tm.textContent = msg;
  var t  = document.getElementById('toast');
  if (t) {
    t.classList.add('show');
    toastTO = setTimeout(function() { t.classList.remove('show'); }, 3000);
  }
}


/* ══════════════════════════════════════════════════════
   SECTION 13 — LOGOUT
══════════════════════════════════════════════════════ */
function doLogout() {
  DB.clearSession();
  showToast('⏏', 'logging out… see you in the void 🌙');
  setTimeout(function() { window.location.href = 'hasa.html'; }, 900);
}


/* ══════════════════════════════════════════════════════
   SECTION 14 — AWARD POINTS helper
══════════════════════════════════════════════════════ */
function awardPoints(n) {
  if (!CURRENT_USER) return;
  var users = DB.getUsers();
  var u = users.find(function(x) { return x.username === CURRENT_USER.username; });
  if (u) {
    u.points = (u.points || 0) + n;
    DB.saveUsers(users);
    CURRENT_USER.points = u.points;
    DB.setSession(CURRENT_USER);
    var sp = document.getElementById('sidebarPoints');
    if (sp) sp.textContent = u.points.toLocaleString();
    var wp = document.getElementById('wPoints');
    if (wp) wp.textContent = u.points.toLocaleString();
  }
}


/* ══════════════════════════════════════════════════════
   SECTION 15 — LIVE ONLINE COUNTER (simulated)
══════════════════════════════════════════════════════ */
setInterval(function() {
  var n = 88 + Math.floor(Math.random()*20);
  var el1 = document.getElementById('onlineCount');  if (el1) el1.textContent = n;
  var el2 = document.getElementById('qsOnline');     if (el2) el2.textContent = n;
  var el3 = document.getElementById('statOnline');   if (el3) el3.textContent = n;
}, 28000);


/* ══════════════════════════════════════════════════════
   INIT — run everything on DOM ready
══════════════════════════════════════════════════════ */
(function init() {
  renderHeroStars();
  renderPosts('all');
  renderOnlineGrid();
  renderFriendsList();
  renderActivity();
  renderNotifications();
  updateMusicUI();
  updateStats();
})();