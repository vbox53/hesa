/* ═══════════════════════════════════════════════════════
   chat.js — NEXORA Real-time Global Chat
   
   ✔ Supabase Realtime — messages sync instantly
   ✔ Real authenticated username + avatar
   ✔ Global chat rooms (general, anime, gaming, etc.)
   ✔ Image sending
   ✔ Auto scroll
   ✔ Emoji panel
   ✔ Falls back to localStorage if Supabase unavailable
═══════════════════════════════════════════════════════ */

/* ── State ── */
var CHAT_USER    = null;
var CHAT_PROFILE = null;
var currentRoom  = 'general';
var pendingImage = null;
var realtimeChannel = null;
var isSupabaseReady = false;

/* ── Room metadata ── */
var ROOMS = {
  general: { name:'# general',    desc:'talk about anything · global chat' },
  anime:   { name:'# anime-talk', desc:'anime & manga discussion' },
  gaming:  { name:'# gaming',     desc:'gaming news, reviews, tips' },
  music:   { name:'# music-recs', desc:'music recs & vibes' },
  '3am':   { name:'# 3am-talks',  desc:'late night souls awake' },
};

var EMOJIS = ['😊','💜','🌙','⭐','🦋','😭','👾','🎵','🎨','🌸','💀','✦','🔮','☁️','🌀','🖤','😅','🥹','💤','👀','✨','🎮','💻','🔥','💯'];

/* ═══════════════════════════════════════════
   INIT — load user then start chat
═══════════════════════════════════════════ */
(async function init() {

  /* 1. Get authenticated user */
  await loadUser();

  /* 2. Update topbar */
  populateTopbar();

  /* 3. Setup realtime */
  await setupRealtime();

  /* 4. Setup presence (real online users) */
  await setupPresence();

  /* 4. Load messages */
  await loadMessages(currentRoom);

  /* 5. Render UI */
  renderUsersList();
  setupEmojis();

  /* 6. Wire inputs */
  wireInputs();

  if (window.NX) {
    if (NX.initCanvas) NX.initCanvas();
  }

})();

/* ═══════════════════════════════════════════
   LOAD AUTHENTICATED USER + PROFILE
═══════════════════════════════════════════ */
async function loadUser() {
  /* Try Supabase session */
  if (window.NXSupabase) {
    try {
      var res = await NXSupabase.auth.getSession();
      if (res.data && res.data.session) {
        var authUser = res.data.session.user;
        CHAT_USER = authUser;

        /* Load profile from profiles table */
        var profRes = await NXSupabase
          .from('profiles')
          .select('username, avatar, role, bio')
          .eq('id', authUser.id)
          .single();

        if (!profRes.error && profRes.data) {
          CHAT_PROFILE = profRes.data;
          isSupabaseReady = true;
        } else {
          /* Fallback to user_metadata */
          CHAT_PROFILE = {
            username: authUser.user_metadata && authUser.user_metadata.username
              ? authUser.user_metadata.username
              : authUser.email.split('@')[0],
            avatar: '🌙',
            role:   'dreamer',
          };
          isSupabaseReady = true;
        }
        return;
      }
    } catch(e) {
      console.warn('[chat] Supabase session error:', e);
    }
  }

  /* Fallback to localStorage */
  try {
    var raw = localStorage.getItem('nx_session');
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.username && parsed.username !== '§§') {
        CHAT_PROFILE = { username: parsed.username, avatar: parsed.avatar || '🌙', role: parsed.role || 'dreamer' };
        return;
      }
    }
  } catch(e) {}

  /* Guest fallback */
  CHAT_PROFILE = { username: 'guest', avatar: '👤', role: 'dreamer' };
}

/* ═══════════════════════════════════════════
   TOPBAR
═══════════════════════════════════════════ */
function populateTopbar() {
  if (!CHAT_PROFILE) return;
  var n = document.getElementById('tbName');
  var a = document.getElementById('tbAv');
  if (n) n.textContent = CHAT_PROFILE.username;
  if (a) a.textContent = (CHAT_PROFILE.username || '?').charAt(0).toUpperCase();
}

/* ═══════════════════════════════════════════
   SUPABASE REALTIME SETUP
   Dual approach: Broadcast (instant) +
   postgres_changes (reliable backup)
═══════════════════════════════════════════ */
var sentMessageIds = {}; /* { tempId: true } — track messages we sent */

async function setupRealtime() {
  if (!window.NXSupabase) return;

  console.log('[chat] setting up realtime...');

  realtimeChannel = NXSupabase
    .channel('nexora-chat-global', {
      config: { broadcast: { self: false } }
    })

    /* METHOD 1: Broadcast — instant delivery to all users */
    .on('broadcast', { event: 'new-message' }, function(payload) {
      var msg = payload.payload;
      if (!msg) return;
      if (msg.room !== currentRoom) return;
      if (sentMessageIds[msg.tempId]) return;
      console.log('[chat] ← broadcast from:', msg.username);
      appendMessage(msg);
    })

    /* METHOD 2: postgres_changes — catches all DB inserts as backup */
    .on('postgres_changes', {
      event:  'INSERT',
      schema: 'public',
      table:  'messages',
    }, function(payload) {
      var msg = payload.new;
      if (!msg) return;
      if (msg.room !== currentRoom) return;
      /* Skip our own recent messages */
      if (sentMessageIds[msg.id]) { delete sentMessageIds[msg.id]; return; }
      if (CHAT_PROFILE && msg.username === CHAT_PROFILE.username) {
        if (Date.now() - new Date(msg.created_at).getTime() < 5000) return;
      }
      console.log('[chat] ← postgres_changes from:', msg.username);
      appendMessage(msg);
    })

    .subscribe(function(status, err) {
      console.log('[chat] realtime status:', status);
      if (status === 'SUBSCRIBED') {
        console.log('[chat] ✅ realtime active — all users will sync');
      }
      if (status === 'CHANNEL_ERROR') {
        console.error('[chat] realtime error:', err);
      }
    });
}

/* Room switch — currentRoom variable filters messages in listener */
async function switchRealtimeRoom(room) {
  console.log('[chat] room =>', room);
}


/* ═══════════════════════════════════════════
   LOAD MESSAGES
═══════════════════════════════════════════ */
async function loadMessages(room) {
  var feed = document.getElementById('chatMessages');
  if (!feed) return;

  feed.innerHTML = '<div style="text-align:center;font-size:.57rem;color:rgba(124,58,237,.4);padding:8px 0">— ' + room + ' —</div>';

  if (window.NXSupabase && isSupabaseReady) {
    try {
      /* Load last 50 messages from Supabase */
      var res = await NXSupabase
        .from('messages')
        .select('*')
        .eq('room', room)
        .order('created_at', { ascending: true })
        .limit(50);

      if (!res.error && res.data && res.data.length > 0) {
        res.data.forEach(function(msg) {
          feed.insertAdjacentHTML('beforeend', buildMsgHTML(msg));
        });
        scrollBottom();
        return;
      }
    } catch(e) {
      console.warn('[chat] load messages error:', e);
    }
  }

  /* Fallback: load from localStorage */
  var localMsgs = getLocalMsgs(room);
  if (localMsgs.length > 0) {
    localMsgs.forEach(function(m) {
      feed.insertAdjacentHTML('beforeend', buildMsgHTML(m));
    });
  } else {
    /* Show seed messages if empty */
    getSeedMessages(room).forEach(function(m) {
      feed.insertAdjacentHTML('beforeend', buildMsgHTML(m));
    });
  }
  scrollBottom();
}

/* ═══════════════════════════════════════════
   BUILD MESSAGE HTML
═══════════════════════════════════════════ */
function buildMsgHTML(m) {
  var username = m.username || m.u || 'unknown';
  var avatar   = m.avatar   || m.e || '👤';
  var text     = m.message  || m.text || m.t || '';
  var imgUrl   = m.img_url  || m.img  || null;
  var ts       = m.created_at ? new Date(m.created_at).getTime() : (m.ts || m.time || Date.now());
  var isOwn    = CHAT_PROFILE && username === CHAT_PROFILE.username;
  var userId   = m.user_id  || '';

  /* Clickable only for other users */
  var clickAttr = !isOwn
    ? 'onclick="openUserCard(\'' + esc(username) + '\',\'' + esc(avatar) + '\',\'' + userId + '\')" ' +
      'style="cursor:none;transition:opacity .2s" onmouseover="this.style.opacity=\'.75\'" onmouseout="this.style.opacity=\'1\'"'
    : '';

  /* Avatar */
  var avHTML;
  if (avatar && (avatar.startsWith && (avatar.startsWith('data:') || avatar.startsWith('http')))) {
    avHTML = '<div ' + clickAttr + ' style="width:34px;height:34px;border-radius:2px;flex-shrink:0;' +
      'background:linear-gradient(135deg,#2d1154,#8b2fc9);overflow:hidden;' +
      'border:1px solid rgba(139,47,201,.4);align-self:flex-start;">' +
      '<img src="' + avatar + '" style="width:100%;height:100%;object-fit:cover;display:block;"></div>';
  } else {
    avHTML = '<div ' + clickAttr + ' style="width:34px;height:34px;border-radius:2px;flex-shrink:0;' +
      'background:linear-gradient(135deg,#2d1154,#8b2fc9);' +
      'display:flex;align-items:center;justify-content:center;font-size:.9rem;' +
      'border:1px solid rgba(139,47,201,.4);align-self:flex-start;">' + esc(avatar) + '</div>';
  }

  var imgPart = imgUrl
    ? '<div style="margin-top:5px;display:inline-block;border-radius:4px;overflow:hidden;' +
      'border:1.5px solid #8b2fc9;box-shadow:0 0 12px rgba(139,47,201,.5);">' +
      '<img src="' + imgUrl + '" style="display:block;max-width:260px;max-height:200px;object-fit:cover;cursor:none;" ' +
      'onclick="openChatImg(this.src)">' +
      '</div>'
    : '';

  var txtPart = text
    ? '<div style="font-size:.78rem;color:#d8b4fe;line-height:1.55;' +
      'background:' + (isOwn ? 'rgba(139,47,201,.22)' : 'rgba(22,8,48,.55)') + ';' +
      'border:1px solid ' + (isOwn ? '#8b2fc9' : 'rgba(139,47,201,.2)') + ';' +
      'border-radius:2px;padding:7px 11px;word-break:break-word;">' + esc(text) + '</div>'
    : '';

  var nameColor = isOwn ? '#c084fc' : '#a855f7';

  /* Clickable username */
  var nameHTML = isOwn
    ? '<span style="font-size:.65rem;font-family:Orbitron,sans-serif;color:' + nameColor + ';margin-bottom:1px;">' + esc(username) + '</span>'
    : '<span ' + clickAttr + ' style="font-size:.65rem;font-family:Orbitron,sans-serif;color:' + nameColor + ';margin-bottom:1px;">' + esc(username) + '</span>';

  return '<div style="display:flex;gap:10px;padding:6px 8px;border-radius:3px;' +
    'animation:cMsgIn .25s ease both;' + (isOwn ? 'flex-direction:row-reverse;' : '') + '">' +
    avHTML +
    '<div style="display:flex;flex-direction:column;gap:3px;max-width:72%;' + (isOwn ? 'align-items:flex-end;' : '') + '">' +
    nameHTML +
    imgPart + txtPart +
    '<span style="font-size:.55rem;color:rgba(124,58,237,.55);margin-top:2px;">' + fmtTime(ts) + '</span>' +
    '</div></div>';
}

function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function fmtTime(ts) {
  var d = Date.now() - ts;
  if (d < 60000)   return 'just now';
  if (d < 3600000) return Math.floor(d/60000) + 'm ago';
  return Math.floor(d/3600000) + 'h ago';
}

/* ═══════════════════════════════════════════
   APPEND SINGLE MESSAGE
═══════════════════════════════════════════ */
function appendMessage(msg) {
  var feed = document.getElementById('chatMessages');
  if (!feed) return;
  /* Remove empty state */
  var empty = feed.querySelector('[data-empty]');
  if (empty) empty.remove();
  feed.insertAdjacentHTML('beforeend', buildMsgHTML(msg));
  scrollBottom();
}

/* ═══════════════════════════════════════════
   SEND MESSAGE
═══════════════════════════════════════════ */
window.sendMessage = async function() {
  var inp  = document.getElementById('chatInput');
  var text = inp ? inp.value.trim() : '';
  if (!text && !pendingImage) { if (inp) inp.focus(); return; }
  if (!CHAT_PROFILE) return;

  /* Capture and clear immediately */
  var sentText  = text;
  var sentImage = pendingImage;
  var tempId    = 'tmp_' + Date.now() + '_' + Math.random().toString(36).slice(2,5);
  if (inp) inp.value = '';
  clearImg();
  if (inp) inp.focus();

  /* Build message object */
  var msgObj = {
    tempId:     tempId,
    room:       currentRoom,
    username:   CHAT_PROFILE.username,
    avatar:     CHAT_PROFILE.avatar || '🌙',
    message:    sentText,
    img_url:    sentImage || null,
    created_at: new Date().toISOString(),
  };

  /* Track as our own so realtime listener ignores it */
  sentMessageIds[tempId] = true;

  /* Append to our own feed immediately */
  appendMessage(msgObj);

  if (window.NXSupabase && isSupabaseReady && CHAT_USER) {
    try {
      /* 1. Broadcast to all connected users instantly */
      if (realtimeChannel) {
        realtimeChannel.send({
          type:    'broadcast',
          event:   'new-message',
          payload: msgObj,
        });
      }

      /* 2. Insert into database for persistence */
      var res = await NXSupabase.from('messages').insert({
        room:      currentRoom,
        user_id:   CHAT_USER.id,
        username:  CHAT_PROFILE.username,
        avatar:    CHAT_PROFILE.avatar || '🌙',
        message:   sentText,
        img_url:   sentImage || null,
      }).select('id').single();

      if (!res.error && res.data) {
        /* Track DB id so postgres_changes listener skips it */
        sentMessageIds[res.data.id] = true;
      }

    } catch(e) {
      console.warn('[chat] send error:', e);
    }
  } else {
    /* Fallback localStorage */
    saveLocalMsg(currentRoom, Object.assign({ id: tempId, ts: Date.now() }, msgObj));
  }

  /* Clean up tempId after 10s */
  setTimeout(function() { delete sentMessageIds[tempId]; }, 10000);
};

/* ═══════════════════════════════════════════
   SWITCH ROOM
═══════════════════════════════════════════ */
window.switchRoom = async function(room, el) {
  document.querySelectorAll('.room-btn').forEach(function(b) { b.classList.remove('active'); });
  if (el) el.classList.add('active');
  currentRoom = room;

  var meta = ROOMS[room] || { name:'# '+room, desc:'chat room' };
  var t = document.getElementById('chatRoomTitle');
  var d = document.getElementById('chatRoomDesc');
  var i = document.getElementById('chatInput');
  if (t) t.textContent = meta.name;
  if (d) d.textContent = meta.desc;
  if (i) i.placeholder = 'type a message in ' + meta.name + '…';

  /* Remove unread badge */
  var badge = document.getElementById('unread-' + room);
  if (badge) badge.remove();

  clearImg();

  /* Reload messages for new room */
  await loadMessages(room);

  /* Switch realtime subscription */
  await switchRealtimeRoom(room);

  if (i) i.focus();
};

/* ═══════════════════════════════════════════
   IMAGE UPLOAD
═══════════════════════════════════════════ */
function handleImg(file) {
  if (!file) return;
  if (file.size > 5*1024*1024) { showToast('⚠','max 5MB~'); return; }
  if (!file.type.match(/image\/(png|jpeg|gif|webp)/)) { showToast('⚠','use png/jpg/gif~'); return; }
  var reader = new FileReader();
  reader.onload = function(e) {
    pendingImage = e.target.result;
    showImgBar(e.target.result);
    var inp = document.getElementById('chatInput');
    if (inp) inp.focus();
  };
  reader.readAsDataURL(file);
}

function showImgBar(src) {
  var area = document.querySelector('.chat-input-area');
  if (!area) return;
  var bar = document.getElementById('chatImgBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'chatImgBar';
    bar.style.cssText = 'display:none;padding:8px 12px;align-items:center;gap:10px;' +
      'border-bottom:1px solid rgba(139,47,201,.3);background:rgba(11,4,23,.92);';
    area.insertBefore(bar, area.firstChild);
  }
  bar.innerHTML =
    '<img src="' + src + '" style="height:46px;max-width:70px;border-radius:3px;object-fit:cover;border:1px solid #8b2fc9;"/>' +
    '<span style="font-size:.65rem;color:#d8b4fe;">image ready · press ➤ to send</span>' +
    '<button onclick="clearImg()" style="margin-left:auto;background:none;border:none;color:rgba(124,58,237,.7);font-size:.95rem;cursor:none;padding:0;">✕</button>';
  bar.style.display = 'flex';
}

window.clearImg = function() {
  pendingImage = null;
  var bar = document.getElementById('chatImgBar');
  if (bar) bar.style.display = 'none';
  var fi  = document.getElementById('chatImgInput');
  if (fi)  fi.value = '';
};

function clearImg() { window.clearImg(); }

/* ═══════════════════════════════════════════
   USER CARD — mini profile popup
═══════════════════════════════════════════ */
window.openUserCard = async function(username, avatar, userId) {
  /* Remove existing card */
  var existing = document.getElementById('chatUserCard');
  if (existing) { existing.remove(); return; }

  /* Build card immediately with known data */
  var card = document.createElement('div');
  card.id = 'chatUserCard';
  card.style.cssText =
    'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:9998;' +
    'background:rgba(8,2,20,.97);border:1px solid var(--nv);border-radius:4px;' +
    'padding:22px;min-width:280px;max-width:340px;' +
    'backdrop-filter:blur(22px);box-shadow:0 0 40px rgba(139,47,201,.45);' +
    'animation:cardIn .3s ease both;';

  card.innerHTML =
    '<div style="position:absolute;top:10px;right:10px;">' +
      '<button onclick="document.getElementById(\'chatUserCard\').remove()" ' +
        'style="background:none;border:none;color:var(--td);font-size:.9rem;cursor:none;padding:4px;transition:color .2s" ' +
        'onmouseover="this.style.color=\'var(--pink)\'" onmouseout="this.style.color=\'var(--td)\'">✕</button>' +
    '</div>' +

    /* Avatar + name */
    '<div style="display:flex;align-items:center;gap:13px;margin-bottom:15px">' +
      '<div id="ucAvatar" style="width:52px;height:52px;border-radius:4px;flex-shrink:0;' +
        'background:linear-gradient(135deg,var(--mid),var(--nv));' +
        'display:flex;align-items:center;justify-content:center;font-size:1.5rem;' +
        'border:2px solid var(--nv);box-shadow:0 0 16px rgba(139,47,201,.6);">' +
        esc(avatar) +
      '</div>' +
      '<div>' +
        '<div id="ucName" style="font-family:var(--fd);font-size:.85rem;font-weight:700;color:var(--tb)">' + esc(username) + '</div>' +
        '<div id="ucRole" style="font-size:.62rem;color:var(--mag);margin-top:3px;">✦ loading…</div>' +
        '<div style="display:flex;align-items:center;gap:5px;margin-top:4px">' +
          '<span style="width:7px;height:7px;border-radius:50%;background:var(--green);box-shadow:0 0 5px var(--green);display:inline-block"></span>' +
          '<span style="font-size:.6rem;color:var(--green)">online now</span>' +
        '</div>' +
      '</div>' +
    '</div>' +

    /* Bio */
    '<div id="ucBio" style="font-size:.72rem;color:var(--td);line-height:1.65;' +
      'padding:9px 11px;background:rgba(22,8,48,.55);border-radius:3px;' +
      'border-left:2px solid var(--nv);margin-bottom:14px;min-height:32px;"></div>' +

    /* Stats row */
    '<div id="ucStats" style="display:flex;gap:10px;margin-bottom:14px;padding:8px;background:rgba(22,8,48,.4);border-radius:3px;">' +
      '<div style="flex:1;text-align:center"><div style="font-family:var(--fd);font-size:.85rem;color:var(--tb)" id="ucPostCount">…</div><div style="font-size:.57rem;color:var(--td)">posts</div></div>' +
      '<div style="flex:1;text-align:center"><div style="font-family:var(--fd);font-size:.85rem;color:var(--tb)" id="ucPoints">…</div><div style="font-size:.57rem;color:var(--td)">points</div></div>' +
    '</div>' +

    /* Action buttons */
    '<div style="display:flex;flex-direction:column;gap:7px">' +
      '<div style="display:flex;gap:7px">' +
        '<button id="ucAddFriendBtn" onclick="chatAddFriend(\'' + esc(username) + '\',\'' + (userId || '') + '\')" ' +
          'style="flex:1;padding:9px;background:linear-gradient(135deg,var(--nv),var(--mag));' +
          'border:none;border-radius:3px;color:white;font-size:.65rem;font-family:var(--fm);cursor:none;' +
          'transition:all .22s;box-shadow:0 0 12px rgba(139,47,201,.35)">♡ add friend</button>' +
        '<button onclick="chatOpenDM(\'' + esc(username) + '\',\'' + esc(avatar) + '\',\'' + (userId || '') + '\')" ' +
          'style="flex:1;padding:9px;background:rgba(139,47,201,.18);border:1px solid var(--nv);' +
          'border-radius:3px;color:var(--glow);font-size:.65rem;font-family:var(--fm);cursor:none;transition:all .22s">💬 message</button>' +
      '</div>' +
      '<button onclick="window.location.href=\'friends.html\'" ' +
        'style="width:100%;padding:8px;background:rgba(139,47,201,.08);border:1px solid var(--br);' +
        'border-radius:3px;color:var(--td);font-size:.62rem;font-family:var(--fm);cursor:none;transition:all .22s">◇ view full profile</button>' +
    '</div>';

  /* Overlay to close on outside click */
  var overlay = document.createElement('div');
  overlay.id = 'chatUserCardOverlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9997;';
  overlay.onclick = function() {
    card.remove();
    overlay.remove();
  };
  document.body.appendChild(overlay);
  document.body.appendChild(card);

  /* Inject animation CSS if needed */
  if (!document.getElementById('ucKF')) {
    var s = document.createElement('style'); s.id='ucKF';
    s.textContent = '@keyframes cardIn{from{opacity:0;transform:translate(-50%,-50%) scale(.94);}to{opacity:1;transform:translate(-50%,-50%) scale(1);}}';
    document.head.appendChild(s);
  }

  /* Load real profile data from Supabase */
  if (window.NXSupabase && userId) {
    try {
      var profRes = await NXSupabase.from('profiles').select('*').eq('id', userId).single();
      if (!profRes.error && profRes.data) {
        var p = profRes.data;
        var roleEl    = document.getElementById('ucRole');
        var bioEl     = document.getElementById('ucBio');
        var nameEl    = document.getElementById('ucName');
        var avEl      = document.getElementById('ucAvatar');
        var pointsEl  = document.getElementById('ucPoints');
        if (roleEl)   roleEl.textContent   = '✦ ' + (p.role || 'dreamer') + ' ✦';
        if (bioEl)    bioEl.textContent    = p.bio || 'a soul in the void 🌙';
        if (nameEl)   nameEl.textContent   = p.username;
        if (avEl)     avEl.textContent     = p.avatar || '🌙';
        if (pointsEl) pointsEl.textContent = (p.points || 0).toLocaleString();
      }
    } catch(e) {}

    /* Load post count */
    try {
      var postsRes = await NXSupabase.from('posts').select('id', {count:'exact'}).eq('user_id', userId);
      var pcEl = document.getElementById('ucPostCount');
      if (pcEl) pcEl.textContent = postsRes.count || 0;
    } catch(e) {
      var pcEl = document.getElementById('ucPostCount');
      if (pcEl) pcEl.textContent = '0';
    }
  } else {
    /* No userId — try by username */
    var bioEl = document.getElementById('ucBio');
    if (bioEl) bioEl.textContent = 'a soul in the void 🌙';
    var roleEl = document.getElementById('ucRole');
    if (roleEl) roleEl.textContent = '✦ void walker ✦';
    var pcEl = document.getElementById('ucPostCount');
    if (pcEl) pcEl.textContent = '0';
    var ptEl = document.getElementById('ucPoints');
    if (ptEl) ptEl.textContent = '0';
  }
};

/* ── Add friend from chat card ── */
window.chatAddFriend = async function(toUsername, toUserId) {
  if (!window.NXSupabase || !CHAT_USER || !CHAT_PROFILE) {
    showToast('⚠', 'not logged in~');
    return;
  }
  if (!toUserId) { showToast('⚠', 'cannot find user~'); return; }

  try {
    var res = await NXSupabase.from('friend_requests').insert({
      from_id:   CHAT_USER.id,
      to_id:     toUserId,
      from_user: CHAT_PROFILE.username,
      to_user:   toUsername,
      status:    'pending',
    });
    if (res.error) {
      showToast('⚠', res.error.code === '23505' ? 'request already sent~' : res.error.message);
      return;
    }
    var btn = document.getElementById('ucAddFriendBtn');
    if (btn) { btn.textContent = '✓ request sent~'; btn.disabled = true; btn.style.opacity = '.6'; }
    showToast('♡', 'friend request sent to ' + toUsername + '~');
  } catch(e) {
    showToast('⚠', 'could not send request~');
  }
};

/* ── Open DM from chat card ── */
window.chatOpenDM = function(username, avatar, userId) {
  /* Close card */
  var card = document.getElementById('chatUserCard');
  var ov   = document.getElementById('chatUserCardOverlay');
  if (card) card.remove();
  if (ov)   ov.remove();
  /* Navigate to friends page with user pre-selected via URL params */
  var params = new URLSearchParams({
    dm:       userId   || '',
    username: username || '',
    avatar:   avatar   || '👤',
  });
  window.location.href = 'friends.html?' + params.toString();
};

window.openChatImg = function(src) {
  var ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(4,1,10,.96);' +
    'display:flex;align-items:center;justify-content:center;cursor:none;backdrop-filter:blur(14px);';
  ov.innerHTML = '<div style="position:relative;max-width:90vw;">' +
    '<img src="' + src + '" style="max-width:100%;max-height:88vh;object-fit:contain;border-radius:4px;border:1px solid #8b2fc9;">' +
    '<button onclick="this.closest(\'div\').parentElement.remove()" ' +
    'style="position:absolute;top:-14px;right:-14px;width:28px;height:28px;border-radius:50%;background:#8b2fc9;border:none;color:white;cursor:none;">✕</button>' +
    '</div>';
  ov.onclick = function(e) { if (e.target===ov) ov.remove(); };
  document.body.appendChild(ov);
};

/* ═══════════════════════════════════════════
   EMOJI PANEL
═══════════════════════════════════════════ */
function setupEmojis() {
  var panel = document.getElementById('emojiPanel');
  if (!panel) return;
  panel.innerHTML = EMOJIS.map(function(e) {
    return '<span class="ep-em" style="cursor:none;font-size:1.1rem;padding:3px;border-radius:3px;display:inline-block;transition:background .15s" ' +
      'onclick="insertEmoji(\'' + e + '\')">' + e + '</span>';
  }).join('');
}

window.insertEmoji = function(e) {
  var inp = document.getElementById('chatInput');
  if (inp) { inp.value += e; inp.focus(); }
  var p = document.getElementById('emojiPanel');
  if (p) p.classList.remove('open');
};

window.toggleEmojiPanel = function() {
  var p = document.getElementById('emojiPanel');
  if (p) p.classList.toggle('open');
};

/* ═══════════════════════════════════════════
   ONLINE USERS — Supabase Realtime Presence
═══════════════════════════════════════════ */
var onlineUsers = {};    /* { username: { username, avatar, role, user_id } } */
var presenceChannel = null;

async function setupPresence() {
  if (!window.NXSupabase || !CHAT_PROFILE) return;

  presenceChannel = NXSupabase.channel('nexora-presence', {
    config: { presence: { key: CHAT_PROFILE.username } }
  });

  presenceChannel
    .on('presence', { event: 'sync' }, function() {
      var state = presenceChannel.presenceState();
      onlineUsers = {};
      Object.keys(state).forEach(function(key) {
        var data = state[key][0];
        if (data) onlineUsers[data.username] = data;
      });
      renderUsersList();
    })
    .on('presence', { event: 'join' }, function(ref) {
      if (ref.newPresences) {
        ref.newPresences.forEach(function(p) {
          if (p.username) onlineUsers[p.username] = p;
        });
        renderUsersList();
      }
    })
    .on('presence', { event: 'leave' }, function(ref) {
      if (ref.leftPresences) {
        ref.leftPresences.forEach(function(p) {
          if (p.username) delete onlineUsers[p.username];
        });
        renderUsersList();
      }
    })
    .subscribe(async function(status) {
      if (status === 'SUBSCRIBED') {
        /* Track this user as online */
        await presenceChannel.track({
          username: CHAT_PROFILE.username,
          avatar:   CHAT_PROFILE.avatar || '🌙',
          role:     CHAT_PROFILE.role   || 'dreamer',
          user_id:  CHAT_USER ? CHAT_USER.id : '',
          online_at: new Date().toISOString(),
        });
      }
    });
}

function renderUsersList() {
  var el = document.getElementById('usersList');
  if (!el) return;

  var users = Object.values(onlineUsers);

  if (users.length === 0) {
    /* Show current user at minimum */
    if (CHAT_PROFILE) {
      users = [{ username: CHAT_PROFILE.username, avatar: CHAT_PROFILE.avatar || '🌙', role: CHAT_PROFILE.role || 'dreamer', isMe: true }];
    }
  }

  el.innerHTML = users.map(function(u) {
    var isMe = CHAT_PROFILE && u.username === CHAT_PROFILE.username;
    var clickAttr = !isMe
      ? 'onclick="openUserCard(\'' + esc(u.username) + '\',\'' + esc(u.avatar || '👤') + '\',\'' + (u.user_id || '') + '\')" style="cursor:none"'
      : 'style="cursor:none"';
    return '<div class="u-item" ' + clickAttr + '>' +
      '<div class="u-av">' + esc(u.avatar || '👤') +
        '<div class="u-dot" style="background:var(--green);box-shadow:0 0 5px var(--green)"></div>' +
      '</div>' +
      '<div>' +
        '<div class="u-name">' + esc(u.username) + (isMe ? ' <span style="font-size:.55rem;color:var(--td)">(you)</span>' : '') + '</div>' +
        '<div class="u-status">' + esc(u.role || 'dreamer') + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

/* ═══════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════ */
function scrollBottom() {
  var feed = document.getElementById('chatMessages');
  if (feed) feed.scrollTop = feed.scrollHeight;
}

function makeId() {
  return 'c' + Date.now() + Math.random().toString(36).slice(2,5);
}

function showToast(icon, msg) {
  var ti=document.getElementById('toastIcon'), tm=document.getElementById('toastMsg'), t=document.getElementById('toast');
  if (ti) ti.textContent=icon; if (tm) tm.textContent=msg;
  if (t) { t.classList.add('show'); setTimeout(function(){ t.classList.remove('show'); },3000); }
}

/* localStorage fallback */
function getLocalMsgs(room) {
  try { var v=localStorage.getItem('nx_chat_msgs'); var all=v?JSON.parse(v):{}; return all[room]||[]; } catch(e){ return []; }
}
function saveLocalMsg(room, msg) {
  try { var v=localStorage.getItem('nx_chat_msgs'); var all=v?JSON.parse(v):{}; if(!all[room])all[room]=[]; all[room].push(msg); localStorage.setItem('nx_chat_msgs',JSON.stringify(all)); } catch(e){}
}

/* Seed messages for empty rooms */
function getSeedMessages(room) {
  var seeds = {
    general: [
      {username:'yuki',      avatar:'⭐', message:'hii everyone <3',           ts:Date.now()-3600000},
      {username:'cloudie',   avatar:'☁️', message:'heyy!! 💜',                 ts:Date.now()-3500000},
      {username:'sleepyluna',avatar:'💤', message:"can't sleep again lol 🌙",  ts:Date.now()-3400000},
    ],
    gaming: [{username:'pixelghost',avatar:'👾',message:'anyone playing hades 2?',ts:Date.now()-5400000}],
    anime:  [{username:'yuki',avatar:'⭐',message:'jjk s2 is everything 🌸',ts:Date.now()-7200000}],
    music:  [{username:'beats',avatar:'🎵',message:'deftones new tour!!',ts:Date.now()-14400000}],
    '3am':  [{username:'sleepyluna',avatar:'💤',message:'its 4am again :)',ts:Date.now()-1800000}],
  };
  return seeds[room] || [];
}

/* ═══════════════════════════════════════════
   WIRE ALL INPUTS
═══════════════════════════════════════════ */
function wireInputs() {
  /* Send button */
  var sendBtn = document.getElementById('sendBtn');
  if (sendBtn) sendBtn.onclick = function(e) { e.preventDefault(); window.sendMessage(); };

  /* Enter key */
  var inp = document.getElementById('chatInput');
  if (inp) {
    inp.onkeydown = function(e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); window.sendMessage(); }
    };
    inp.focus();
  }

  /* Image attach */
  var attachBtn = document.getElementById('chatAttachBtn');
  var imgInput  = document.getElementById('chatImgInput');
  if (attachBtn && imgInput) {
    attachBtn.onclick = function(e) { e.preventDefault(); imgInput.click(); };
    imgInput.onchange = function() { handleImg(this.files && this.files[0]); this.value=''; };
  }

  /* Emoji button */
  var emojiBtn = document.querySelector('.chat-emoji-btn');
  if (emojiBtn) {
    emojiBtn.onclick = function(e) { e.stopPropagation(); window.toggleEmojiPanel(); };
  }

  /* Close emoji on outside click */
  document.addEventListener('click', function(e) {
    if (!e.target.closest('.chat-emoji-btn') && !e.target.closest('.emoji-panel')) {
      var p = document.getElementById('emojiPanel');
      if (p) p.classList.remove('open');
    }
  });

  /* Inject animation CSS */
  if (!document.getElementById('chatAnimKF')) {
    var s = document.createElement('style'); s.id='chatAnimKF';
    s.textContent = '@keyframes cMsgIn{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:translateY(0);}}';
    document.head.appendChild(s);
  }
}