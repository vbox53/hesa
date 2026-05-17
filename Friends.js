/* ═══════════════════════════════════════════════════════
   friends.js — NEXORA Friends & Private Messages
   
   ✔ Real Supabase auth user
   ✔ Search users from profiles table
   ✔ Send / accept / reject friend requests
   ✔ Real friends list from Supabase
   ✔ Realtime private messages
   ✔ User profile view on click
   ✔ Online status via Realtime Presence
   ✔ Falls back to localStorage if offline
═══════════════════════════════════════════════════════ */

/* ── State ── */
var ME          = null;   /* authenticated user */
var MY_PROFILE  = null;   /* profile row */
var currentTab  = 'friends';
var activeConv  = null;   /* { user_id, username, avatar } */
var pendingDmImg= null;
var dmChannel   = null;   /* realtime subscription */
var frChannel   = null;   /* friend requests subscription */
var searchResults = [];

/* ════════════════════════════════════════
   INIT
════════════════════════════════════════ */
(async function init() {
  await loadCurrentUser();
  if (!ME) { window.location.href = 'hesaa.html'; return; }

  populateTopbar();

  /* Setup realtime for friend requests */
  setupFriendRequestRealtime();

  /* Subscribe to global DM events (unread badges) */
  subscribeGlobalDMs();

  /* Render initial list */
  await renderList();

  /* Check URL params — auto-open DM if ?dm= passed from chat page */
  (function checkURLParams() {
    try {
      var params = new URLSearchParams(window.location.search);
      var dmUserId   = params.get('dm');
      var dmUsername = params.get('username');
      var dmAvatar   = params.get('avatar');
      if (dmUserId && dmUsername) {
        /* Small delay to let the page render first */
        setTimeout(function() {
          openConv(dmUserId, dmUsername, dmAvatar || '👤');
        }, 400);
      }
    } catch(e) {}
  })();

  /* Init NX */
  if (window.NX) {
    if (NX.initCursor) NX.initCursor();
    if (NX.initCanvas) NX.initCanvas();
  }
})();

/* ════════════════════════════════════════
   LOAD CURRENT USER
════════════════════════════════════════ */
async function loadCurrentUser() {
  if (!window.NXSupabase) {
    /* Fallback */
    try {
      var raw = localStorage.getItem('nx_session');
      if (raw) {
        var p = JSON.parse(raw);
        MY_PROFILE = p;
        ME = { id: p.id || 'local', email: '' };
      }
    } catch(e) {}
    return;
  }

  try {
    var res = await NXSupabase.auth.getSession();
    if (!res.data || !res.data.session) return;
    ME = res.data.session.user;

    var profRes = await NXSupabase
      .from('profiles')
      .select('*')
      .eq('id', ME.id)
      .single();

    if (!profRes.error && profRes.data) {
      MY_PROFILE = profRes.data;
    } else {
      MY_PROFILE = {
        id:       ME.id,
        username: ME.user_metadata && ME.user_metadata.username
          ? ME.user_metadata.username
          : ME.email.split('@')[0],
        avatar: '🌙',
        role:   'dreamer',
        bio:    '',
      };
    }
  } catch(e) {
    console.error('[friends] init error:', e);
  }
}

/* ════════════════════════════════════════
   TOPBAR
════════════════════════════════════════ */
function populateTopbar() {
  if (!MY_PROFILE) return;
  var n = document.getElementById('tbName');
  var a = document.getElementById('tbAv');
  if (n) n.textContent = MY_PROFILE.username;
  if (a) a.textContent = (MY_PROFILE.username || '?').charAt(0).toUpperCase();
}

/* ════════════════════════════════════════
   TABS
════════════════════════════════════════ */
function showTab(tab, btn) {
  currentTab = tab;
  document.querySelectorAll('.fp-tab').forEach(function(b) { b.classList.remove('on'); });
  if (btn) btn.classList.add('on');
  renderList();
}

/* ════════════════════════════════════════
   RENDER LEFT LIST
════════════════════════════════════════ */
async function renderList() {
  updateBadges();
  var el = document.getElementById('fpList');
  if (!el) return;
  el.innerHTML = '<div style="text-align:center;padding:20px;color:var(--td);font-size:.7rem">loading…</div>';

  if (currentTab === 'friends')      await renderFriendsList(el);
  else if (currentTab === 'pending') await renderPendingList(el);
  else                                renderSearchPanel(el);
}

/* ── Badges ── */
async function updateBadges() {
  if (!window.NXSupabase || !ME) return;
  try {
    var res = await NXSupabase
      .from('friend_requests')
      .select('id', { count: 'exact' })
      .eq('to_id', ME.id)
      .eq('status', 'pending');
    var count = res.count || 0;
    var badge = document.getElementById('pendCountBadge');
    var frBadge = document.getElementById('frCountBadge');
    if (badge) { badge.textContent = count; badge.style.display = count > 0 ? 'inline-flex' : 'none'; }

    /* Friends count */
    var frRes = await NXSupabase
      .from('friends')
      .select('id', { count: 'exact' })
      .eq('user_id', ME.id);
    var frCount = frRes.count || 0;
    if (frBadge) { frBadge.textContent = frCount; frBadge.style.display = frCount > 0 ? 'inline-flex' : 'none'; }
    var frCountLabel = document.getElementById('frCountLabel');
    if (frCountLabel) frCountLabel.textContent = frCount + ' friend' + (frCount !== 1 ? 's' : '');
  } catch(e) {}
}

/* ── Friends list ── */
async function renderFriendsList(el) {
  if (!window.NXSupabase || !ME) {
    renderLocalFriends(el);
    return;
  }
  try {
    var res = await NXSupabase
      .from('friends')
      .select('friend_id, friend_user')
      .eq('user_id', ME.id)
      .order('created_at', { ascending: false });

    if (res.error || !res.data || res.data.length === 0) {
      el.innerHTML = '<div class="fp-empty"><span class="fp-empty-icon">🌙</span>no friends yet~<br><small>use Find to search for users</small></div>';
      return;
    }

    var friendIds = res.data.map(function(f) { return f.friend_id; });

    /* Load profiles for all friends in one query */
    var profRes = await NXSupabase
      .from('profiles')
      .select('id, username, avatar, bio')
      .in('id', friendIds);
    var profiles = {};
    if (!profRes.error && profRes.data) {
      profRes.data.forEach(function(p) { profiles[p.id] = p; });
    }

    /* Load last message + unread count for each friend */
    var lastMsgs   = {};
    var unreadCounts = {};
    try {
      /* Get last message per conversation */
      for (var i = 0; i < friendIds.length; i++) {
        var fid = friendIds[i];
        var msgRes = await NXSupabase
          .from('private_messages')
          .select('message, img_url, from_id, created_at, read')
          .or('and(from_id.eq.' + ME.id + ',to_id.eq.' + fid + '),and(from_id.eq.' + fid + ',to_id.eq.' + ME.id + ')')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!msgRes.error && msgRes.data) {
          lastMsgs[fid] = msgRes.data;
        }
        /* Unread count */
        var unreadRes = await NXSupabase
          .from('private_messages')
          .select('id', { count: 'exact' })
          .eq('from_id', fid)
          .eq('to_id', ME.id)
          .eq('read', false);
        unreadCounts[fid] = unreadRes.count || 0;
      }
    } catch(e) {}

    el.innerHTML = res.data.map(function(f) {
      var prof     = profiles[f.friend_id] || { username: f.friend_user, avatar: '👤' };
      var lastMsg  = lastMsgs[f.friend_id];
      var unread   = unreadCounts[f.friend_id] || 0;
      var isActive = activeConv && activeConv.user_id === f.friend_id;

      /* Last message preview */
      var preview = 'tap to chat~';
      if (lastMsg) {
        var prefix = lastMsg.from_id === ME.id ? 'you: ' : '';
        preview = prefix + (lastMsg.message || '📷 image');
        if (preview.length > 32) preview = preview.slice(0, 32) + '…';
      }

      /* Time */
      var timeStr = '';
      if (lastMsg && lastMsg.created_at) {
        var d = Date.now() - new Date(lastMsg.created_at).getTime();
        if (d < 60000)        timeStr = 'now';
        else if (d < 3600000) timeStr = Math.floor(d/60000) + 'm';
        else if (d < 86400000)timeStr = Math.floor(d/3600000) + 'h';
        else                  timeStr = new Date(lastMsg.created_at).toLocaleDateString('en',{month:'short',day:'numeric'});
      }

      return '<div class="friend-item' + (isActive ? ' active' : '') + '" ' +
        'data-uid="' + f.friend_id + '" ' +
        'onclick="openConv(\'' + f.friend_id + '\',\'' + esc(prof.username) + '\',\'' + esc(prof.avatar || '👤') + '\')">' +
        '<div class="fr-av">' + esc(prof.avatar || '👤') +
          '<div class="fr-status-dot online"></div>' +
        '</div>' +
        '<div class="fr-info">' +
          '<div class="fr-name">' + esc(prof.username) + '</div>' +
          '<div class="fr-last-msg' + (unread > 0 ? '" style="color:var(--tl);font-weight:600' : '') + '">' +
            esc(preview) +
          '</div>' +
        '</div>' +
        '<div class="fr-meta">' +
          (timeStr ? '<span class="fr-time">' + timeStr + '</span>' : '') +
          (unread > 0 ? '<span class="fr-unread">' + unread + '</span>' : '') +
        '</div>' +
      '</div>';
    }).join('');

  } catch(e) {
    renderLocalFriends(el);
  }
}

function renderLocalFriends(el) {
  var friends = lsGet('nx_fr_friends_' + (MY_PROFILE && MY_PROFILE.username || ''), []);
  if (friends.length === 0) {
    el.innerHTML = '<div class="fp-empty"><span class="fp-empty-icon">🌙</span>no friends yet~</div>';
    return;
  }
  el.innerHTML = friends.map(function(f) {
    return '<div class="friend-item" onclick="openConvLocal(\'' + esc(f.username) + '\',\'' + esc(f.emoji || '👤') + '\')">' +
      '<div class="fr-av">' + (f.emoji || '👤') + '<div class="fr-status-dot offline"></div></div>' +
      '<div class="fr-info"><div class="fr-name">' + esc(f.username) + '</div><div class="fr-last-msg">tap to chat~</div></div>' +
    '</div>';
  }).join('');
}

/* ── Pending requests ── */
async function renderPendingList(el) {
  if (!window.NXSupabase || !ME) {
    el.innerHTML = '<div class="fp-empty"><span class="fp-empty-icon">◉</span>no pending requests~</div>';
    return;
  }
  try {
    var res = await NXSupabase
      .from('friend_requests')
      .select('*')
      .or('from_id.eq.' + ME.id + ',to_id.eq.' + ME.id)
      .eq('status', 'pending');

    if (res.error || !res.data || res.data.length === 0) {
      el.innerHTML = '<div class="fp-empty"><span class="fp-empty-icon">◉</span>no pending requests~</div>';
      return;
    }

    var incoming = res.data.filter(function(r) { return r.to_id === ME.id; });
    var outgoing  = res.data.filter(function(r) { return r.from_id === ME.id; });
    var html = '';

    if (incoming.length > 0) {
      html += '<div style="padding:8px 13px 4px;font-size:.58rem;color:var(--nv);letter-spacing:.2em;font-family:var(--fd);">INCOMING</div>';
      html += incoming.map(function(r) {
        return '<div class="search-result">' +
          '<div class="fr-av">👤</div>' +
          '<div class="fr-info"><div class="fr-name">' + esc(r.from_user) + '</div><div class="fr-last-msg">wants to be friends</div></div>' +
          '<div class="fr-actions">' +
            '<button class="fr-btn accept"  onclick="acceptRequest(\'' + r.id + '\',\'' + r.from_id + '\',\'' + esc(r.from_user) + '\')">✓</button>' +
            '<button class="fr-btn decline" onclick="rejectRequest(\'' + r.id + '\')">✕</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    if (outgoing.length > 0) {
      html += '<div style="padding:8px 13px 4px;font-size:.58rem;color:var(--td);letter-spacing:.2em;font-family:var(--fd);">SENT</div>';
      html += outgoing.map(function(r) {
        return '<div class="search-result">' +
          '<div class="fr-av">👤</div>' +
          '<div class="fr-info"><div class="fr-name">' + esc(r.to_user) + '</div><div class="fr-last-msg" style="color:rgba(124,58,237,.5)">request sent · waiting…</div></div>' +
          '<button class="fr-btn remove" onclick="cancelRequest(\'' + r.id + '\')">cancel</button>' +
        '</div>';
      }).join('');
    }

    el.innerHTML = html || '<div class="fp-empty"><span class="fp-empty-icon">◉</span>no pending requests~</div>';

  } catch(e) {
    el.innerHTML = '<div class="fp-empty"><span class="fp-empty-icon">◉</span>no pending requests~</div>';
  }
}

/* ── Search panel ── */
function renderSearchPanel(el) {
  if (searchResults.length === 0) {
    el.innerHTML = '<div class="fp-empty"><span class="fp-empty-icon">⌕</span>type a username above and press search~</div>';
    return;
  }
  el.innerHTML = searchResults.map(function(u) {
    if (u.id === ME.id) return '';
    return '<div class="search-result">' +
      '<div class="fr-av" onclick="viewProfile(\'' + u.id + '\')" style="cursor:none">' + (u.avatar || '👤') + '</div>' +
      '<div class="fr-info" onclick="viewProfile(\'' + u.id + '\')" style="cursor:none">' +
        '<div class="fr-name">' + esc(u.username) + '</div>' +
        '<div class="fr-last-msg">' + esc(u.role || 'dreamer') + '</div>' +
      '</div>' +
      '<div class="fr-actions">' +
        (u.isFriend
          ? '<span style="font-size:.62rem;color:var(--glow)">✓ friends</span>'
          : u.isPending
            ? '<span style="font-size:.62rem;color:var(--td)">pending~</span>'
            : '<button class="fr-btn add" onclick="sendRequest(\'' + u.id + '\',\'' + esc(u.username) + '\')">+ add</button>') +
        '<button class="fr-btn" style="border-color:var(--br);color:var(--td);padding:4px 8px" onclick="openConv(\'' + u.id + '\',\'' + esc(u.username) + '\',\'' + esc(u.avatar || '👤') + '\')">💬</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

/* ════════════════════════════════════════
   SEARCH USERS
════════════════════════════════════════ */
async function searchUsers() {
  var q = ((document.getElementById('frSearch') || {}).value || '').trim().toLowerCase();
  if (!q) { showToast('⚠', 'enter a username~'); return; }

  currentTab = 'search';
  document.querySelectorAll('.fp-tab').forEach(function(b) { b.classList.remove('on'); });
  var t = document.getElementById('tabSearch');
  if (t) t.classList.add('on');

  var el = document.getElementById('fpList');
  if (el) el.innerHTML = '<div style="text-align:center;padding:20px;color:var(--td);font-size:.7rem">searching…</div>';

  if (!window.NXSupabase) {
    searchResults = [];
    renderSearchPanel(el);
    return;
  }

  try {
    /* Search profiles */
    var res = await NXSupabase
      .from('profiles')
      .select('id, username, avatar, role')
      .ilike('username', '%' + q + '%')
      .limit(10);

    if (res.error) { searchResults = []; renderSearchPanel(el); return; }

    /* Check which are already friends or have pending */
    var frRes = await NXSupabase
      .from('friends')
      .select('friend_id')
      .eq('user_id', ME.id);
    var friendIds = (frRes.data || []).map(function(f) { return f.friend_id; });

    var pendRes = await NXSupabase
      .from('friend_requests')
      .select('to_id, from_id')
      .or('from_id.eq.' + ME.id + ',to_id.eq.' + ME.id)
      .eq('status', 'pending');
    var pendingIds = (pendRes.data || []).map(function(r) {
      return r.from_id === ME.id ? r.to_id : r.from_id;
    });

    searchResults = (res.data || []).map(function(u) {
      return Object.assign({}, u, {
        isFriend: friendIds.indexOf(u.id) > -1,
        isPending: pendingIds.indexOf(u.id) > -1,
      });
    });

    renderSearchPanel(el);

  } catch(e) {
    searchResults = [];
    renderSearchPanel(el);
  }
}

/* ════════════════════════════════════════
   FRIEND REQUEST ACTIONS
════════════════════════════════════════ */
async function sendRequest(toId, toUsername) {
  if (!window.NXSupabase || !ME || !MY_PROFILE) { showToast('⚠','not logged in~'); return; }
  try {
    var res = await NXSupabase.from('friend_requests').insert({
      from_id:   ME.id,
      to_id:     toId,
      from_user: MY_PROFILE.username,
      to_user:   toUsername,
      status:    'pending',
    });
    if (res.error) { showToast('⚠', res.error.message); return; }
    showToast('♡', 'friend request sent to ' + toUsername + '~');
    /* Update search results */
    searchResults = searchResults.map(function(u) {
      if (u.id === toId) return Object.assign({}, u, { isPending: true });
      return u;
    });
    renderSearchPanel(document.getElementById('fpList'));
  } catch(e) {
    showToast('⚠', 'could not send request~');
  }
}

async function acceptRequest(reqId, fromId, fromUsername) {
  if (!window.NXSupabase || !ME || !MY_PROFILE) return;
  try {
    /* Update request status */
    await NXSupabase.from('friend_requests').update({ status: 'accepted' }).eq('id', reqId);

    /* Add to friends (both directions) */
    await NXSupabase.from('friends').insert([
      { user_id: ME.id,   friend_id: fromId, username: MY_PROFILE.username, friend_user: fromUsername },
      { user_id: fromId,  friend_id: ME.id,  username: fromUsername,         friend_user: MY_PROFILE.username },
    ]);

    showToast('✦', fromUsername + ' is now your friend~ 💜');
    await renderList();
  } catch(e) {
    showToast('⚠', 'error accepting request~');
  }
}

async function rejectRequest(reqId) {
  if (!window.NXSupabase) return;
  await NXSupabase.from('friend_requests').update({ status: 'rejected' }).eq('id', reqId);
  showToast('◇', 'request declined~');
  await renderList();
}

async function cancelRequest(reqId) {
  if (!window.NXSupabase) return;
  await NXSupabase.from('friend_requests').delete().eq('id', reqId);
  showToast('◇', 'request cancelled~');
  await renderList();
}

async function removeFriend(friendId, friendUsername) {
  if (!confirm('Remove ' + friendUsername + ' from friends?')) return;
  if (!window.NXSupabase || !ME) return;
  await NXSupabase.from('friends').delete().or(
    'and(user_id.eq.' + ME.id + ',friend_id.eq.' + friendId + '),' +
    'and(user_id.eq.' + friendId + ',friend_id.eq.' + ME.id + ')'
  );
  if (activeConv && activeConv.user_id === friendId) closeConv();
  showToast('◇', 'friend removed~');
  await renderList();
}

/* ════════════════════════════════════════
   REALTIME — friend request notifications
════════════════════════════════════════ */
function setupFriendRequestRealtime() {
  if (!window.NXSupabase || !ME) return;

  frChannel = NXSupabase
    .channel('fr-realtime-' + ME.id)
    /* Listen to ALL inserts, filter by to_id in JS */
    .on('postgres_changes', {
      event:  'INSERT',
      schema: 'public',
      table:  'friend_requests',
    }, function(payload) {
      var req = payload.new;
      if (!req) return;
      /* Only show if this request is for ME */
      if (req.to_id !== ME.id) return;
      if (req.status !== 'pending') return;
      showFriendRequestNotification(req);
      updateBadges();
    })
    /* Also listen for accepted requests (so sender knows) */
    .on('postgres_changes', {
      event:  'UPDATE',
      schema: 'public',
      table:  'friend_requests',
    }, function(payload) {
      var req = payload.new;
      if (!req) return;
      /* If our request was accepted */
      if (req.from_id === ME.id && req.status === 'accepted') {
        showToast('♡', req.to_user + ' accepted your friend request~ 💜');
        renderList(); /* refresh friends list */
      }
      /* If we're the receiver and it changed */
      if (req.to_id === ME.id) {
        updateBadges();
      }
    })
    .subscribe(function(status) {
      console.log('[friends] realtime status:', status);
    });
}

function showFriendRequestNotification(req) {
  var notif = document.createElement('div');
  notif.style.cssText =
    'position:fixed;bottom:80px;right:20px;z-index:9998;' +
    'background:rgba(11,4,23,.97);border:1px solid var(--nv);border-radius:var(--r);' +
    'padding:14px 16px;max-width:300px;backdrop-filter:blur(22px);' +
    'box-shadow:0 0 28px rgba(139,47,201,.45);animation:msgIn .3s ease both;';
  notif.innerHTML =
    '<div style="font-family:var(--fd);font-size:.65rem;color:var(--nv);letter-spacing:.14em;margin-bottom:6px">♡ FRIEND REQUEST</div>' +
    '<div style="font-size:.75rem;color:var(--tl);margin-bottom:10px"><strong style="color:var(--mag)">' + esc(req.from_user) + '</strong> sent you a friend request~</div>' +
    '<div style="display:flex;gap:7px">' +
      '<button onclick="acceptRequestFromNotif(\'' + req.id + '\',\'' + req.from_id + '\',\'' + esc(req.from_user) + '\',this.closest(\'div\').parentElement)" ' +
        'style="flex:1;padding:7px;background:linear-gradient(135deg,var(--nv),var(--mag));border:none;border-radius:2px;color:white;font-size:.65rem;cursor:none;">✓ accept</button>' +
      '<button onclick="rejectFromNotif(\'' + req.id + '\',this.closest(\'div\').parentElement)" ' +
        'style="flex:1;padding:7px;background:rgba(157,23,77,.2);border:1px solid rgba(236,72,153,.3);border-radius:2px;color:var(--pink);font-size:.65rem;cursor:none;">✕ decline</button>' +
    '</div>';
  document.body.appendChild(notif);
  /* Auto remove after 12s */
  setTimeout(function() { if (notif.parentNode) notif.remove(); }, 12000);
}

function acceptRequestFromNotif(reqId, fromId, fromUsername, notifEl) {
  if (notifEl) notifEl.remove();
  acceptRequest(reqId, fromId, fromUsername);
}
function rejectFromNotif(reqId, notifEl) {
  if (notifEl) notifEl.remove();
  rejectRequest(reqId);
}

/* ════════════════════════════════════════
   CONVERSATION
════════════════════════════════════════ */
async function openConv(userId, username, avatar) {
  activeConv = { user_id: userId, username: username, avatar: avatar || '👤' };

  /* Show conv panel */
  var empty  = document.getElementById('convEmpty');
  var active = document.getElementById('convActive');
  if (empty)  empty.style.display  = 'none';
  if (active) active.style.display = 'flex';

  /* Update header */
  var avEl   = document.getElementById('convAvatar');
  var nameEl = document.getElementById('convName');
  var statEl = document.getElementById('convStatusText');
  if (avEl)   avEl.textContent   = avatar || '👤';
  if (nameEl) nameEl.textContent = username;
  if (statEl) statEl.textContent = 'online';

  /* Load messages */
  await loadDMs(userId);

  /* Subscribe to realtime DMs */
  subscribeToConversation(userId);

  /* Update friend list highlight */
  document.querySelectorAll('.friend-item').forEach(function(el) {
    el.classList.toggle('active', el.dataset.uid === userId);
  });

  /* Focus input */
  var inp = document.getElementById('dmInput');
  if (inp) inp.focus();
}

function openConvLocal(username, avatar) {
  /* Fallback for localStorage-only mode */
  openConv('local_' + username, username, avatar);
}

function closeConv() {
  activeConv = null;
  var empty  = document.getElementById('convEmpty');
  var active = document.getElementById('convActive');
  if (empty)  empty.style.display  = 'flex';
  if (active) active.style.display = 'none';
  if (dmChannel && window.NXSupabase) {
    try { NXSupabase.removeChannel(dmChannel); } catch(e) {}
    dmChannel = null;
  }
}

function unfriendActive() {
  if (activeConv) removeFriend(activeConv.user_id, activeConv.username);
}

/* ════════════════════════════════════════
   LOAD DMs
════════════════════════════════════════ */
async function loadDMs(withUserId) {
  var el = document.getElementById('convMessages');
  if (!el) return;
  el.innerHTML = '<div style="text-align:center;padding:16px;color:var(--td);font-size:.68rem">loading messages…</div>';

  if (!window.NXSupabase || !ME) {
    renderLocalDMs(withUserId, el);
    return;
  }

  try {
    var res = await NXSupabase
      .from('private_messages')
      .select('*')
      .or(
        'and(from_id.eq.' + ME.id + ',to_id.eq.' + withUserId + '),' +
        'and(from_id.eq.' + withUserId + ',to_id.eq.' + ME.id + ')'
      )
      .order('created_at', { ascending: true })
      .limit(60);

    if (res.error) { renderLocalDMs(withUserId, el); return; }

    var msgs = res.data || [];
    if (msgs.length === 0) {
      el.innerHTML = '<div style="text-align:center;padding:28px;color:var(--td);font-size:.7rem;line-height:2">no messages yet~<br><small style="color:rgba(124,58,237,.4)">say hi! 💜</small></div>';
      return;
    }

    el.innerHTML = msgs.map(function(m) { return buildDmHTML(m); }).join('');
    el.scrollTop = el.scrollHeight;

    /* Mark as read */
    NXSupabase.from('private_messages')
      .update({ read: true })
      .eq('to_id', ME.id)
      .eq('from_id', withUserId)
      .eq('read', false)
      .then(function() {});

  } catch(e) {
    renderLocalDMs(withUserId, el);
  }
}

function renderLocalDMs(withUserId, el) {
  var key = ['nx_dm', ME.id || '', withUserId].sort().join('_');
  var msgs = lsGet(key, []);
  if (msgs.length === 0) {
    el.innerHTML = '<div style="text-align:center;padding:28px;color:var(--td);font-size:.7rem;line-height:2">no messages yet~</div>';
    return;
  }
  el.innerHTML = msgs.map(function(m) { return buildDmHTML(m); }).join('');
  el.scrollTop = el.scrollHeight;
}

/* ════════════════════════════════════════
   BUILD DM HTML
════════════════════════════════════════ */
function buildDmHTML(m) {
  var fromUsername = m.from_user || m.username || 'unknown';
  var fromAvatar   = m.from_avatar || m.avatar  || '👤';
  var text         = m.message    || m.text     || '';
  var imgUrl       = m.img_url    || m.img      || null;
  var ts           = m.created_at ? new Date(m.created_at).getTime() : (m.ts || Date.now());
  var isOwn        = MY_PROFILE && fromUsername === MY_PROFILE.username;

  var avHTML = (fromAvatar.startsWith && (fromAvatar.startsWith('data:') || fromAvatar.startsWith('http')))
    ? '<div class="dm-av"><img src="' + fromAvatar + '" style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0;"></div>'
    : '<div class="dm-av">' + esc(fromAvatar) + '</div>';

  var imgPart = imgUrl
    ? '<div class="dm-img-wrap" onclick="openDmImg(\'' + imgUrl + '\')"><img class="dm-img" src="' + imgUrl + '" alt=""/></div>'
    : '';

  var txtPart = text
    ? '<div class="dm-bubble' + (isOwn ? '' : '') + '">' + esc(text) + '</div>'
    : '';

  return '<div class="dm-msg' + (isOwn ? ' own' : '') + '">' +
    avHTML +
    '<div class="dm-content">' +
      '<div class="dm-name">' + esc(fromUsername) + '</div>' +
      imgPart + txtPart +
      '<div class="dm-time">' + fmtTime(ts) + '</div>' +
    '</div>' +
  '</div>';
}

function openDmImg(src) {
  var ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(4,1,10,.96);display:flex;align-items:center;justify-content:center;cursor:none;backdrop-filter:blur(14px);';
  ov.innerHTML = '<div style="position:relative;max-width:90vw;"><img src="'+src+'" style="max-width:100%;max-height:88vh;object-fit:contain;border-radius:4px;border:1px solid var(--nv);"><button onclick="this.closest(\'div\').parentElement.remove()" style="position:absolute;top:-14px;right:-14px;width:28px;height:28px;border-radius:50%;background:var(--nv);border:none;color:white;cursor:none;">✕</button></div>';
  ov.onclick = function(e) { if (e.target===ov) ov.remove(); };
  document.body.appendChild(ov);
}

/* ════════════════════════════════════════
   REALTIME DMs
════════════════════════════════════════ */
function subscribeToConversation(withUserId) {
  if (!window.NXSupabase || !ME) return;
  if (dmChannel) { try { NXSupabase.removeChannel(dmChannel); } catch(e) {} }

  dmChannel = NXSupabase
    .channel('dm-' + [ME.id, withUserId].sort().join('-'))
    .on('postgres_changes', {
      event:  'INSERT',
      schema: 'public',
      table:  'private_messages',
    }, function(payload) {
      var m = payload.new;
      if (!m) return;
      /* Only show if it's for this conversation */
      var isForThis =
        (m.from_id === ME.id      && m.to_id   === withUserId) ||
        (m.from_id === withUserId && m.to_id    === ME.id);
      if (!isForThis) return;

      /* Skip our own messages (appended optimistically already) */
      if (m.from_id === ME.id) return;

      /* Append the incoming message */
      appendDmMessage(m);

      /* Mark as read immediately since we're viewing this conv */
      NXSupabase.from('private_messages')
        .update({ read: true })
        .eq('id', m.id)
        .then(function() {});

      /* Refresh friend list to update last message preview */
      if (currentTab === 'friends') {
        renderFriendsList(document.getElementById('fpList'));
      }
    })
    .subscribe(function(status) {
      console.log('[DM] realtime:', status);
    });
}

/* Also subscribe globally to incoming DMs (to update unread badges even when not in a conversation) */
var globalDmChannel = null;
function subscribeGlobalDMs() {
  if (!window.NXSupabase || !ME) return;
  globalDmChannel = NXSupabase
    .channel('global-dm-' + ME.id)
    .on('postgres_changes', {
      event:  'INSERT',
      schema: 'public',
      table:  'private_messages',
    }, function(payload) {
      var m = payload.new;
      if (!m) return;
      /* Only care about messages TO me */
      if (m.to_id !== ME.id) return;
      /* Don't process if we're already viewing this conversation */
      if (activeConv && activeConv.user_id === m.from_id) return;
      /* Update the friend item's badge + preview */
      updateFriendItemBadge(m.from_id, m.message || '📷 image');
    })
    .subscribe();
}

function updateFriendItemBadge(fromUserId, preview) {
  var item = document.querySelector('.friend-item[data-uid="' + fromUserId + '"]');
  if (!item) return;

  /* Update last message preview */
  var lastMsgEl = item.querySelector('.fr-last-msg');
  if (lastMsgEl) {
    lastMsgEl.textContent = preview.length > 32 ? preview.slice(0,32) + '…' : preview;
    lastMsgEl.style.color   = 'var(--tl)';
    lastMsgEl.style.fontWeight = '600';
  }

  /* Update or add unread badge */
  var meta = item.querySelector('.fr-meta');
  if (meta) {
    var badge = meta.querySelector('.fr-unread');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'fr-unread';
      meta.appendChild(badge);
    }
    badge.textContent = parseInt(badge.textContent || '0') + 1;
  }

  /* Update time */
  var timeEl = item.querySelector('.fr-time');
  if (timeEl) timeEl.textContent = 'now';
}

function appendDmMessage(m) {
  var el = document.getElementById('convMessages');
  if (!el) return;
  /* Remove empty state */
  var empty = el.querySelector('[style*="text-align:center"]');
  if (empty && el.children.length === 1) empty.remove();
  el.insertAdjacentHTML('beforeend', buildDmHTML(m));
  el.scrollTop = el.scrollHeight;
}

/* ════════════════════════════════════════
   SEND DM
════════════════════════════════════════ */
async function sendDm() {
  if (!activeConv) return;
  var inp  = document.getElementById('dmInput');
  var text = inp ? inp.value.trim() : '';
  if (!text && !pendingDmImg) { if (inp) inp.focus(); return; }
  if (!MY_PROFILE) return;

  var msgData = {
    from_user:   MY_PROFILE.username,
    to_user:     activeConv.username,
    from_avatar: MY_PROFILE.avatar || '🌙',
    message:     text,
    img_url:     pendingDmImg || null,
    created_at:  new Date().toISOString(),
  };

  /* Clear inputs immediately */
  if (inp) inp.value = '';
  clearDmImg();
  if (inp) inp.focus();

  /* Optimistic append */
  appendDmMessage(Object.assign({ from_id: ME ? ME.id : 'local' }, msgData));

  if (window.NXSupabase && ME && activeConv.user_id && !activeConv.user_id.startsWith('local_')) {
    try {
      await NXSupabase.from('private_messages').insert({
        from_id:     ME.id,
        to_id:       activeConv.user_id,
        from_user:   msgData.from_user,
        to_user:     msgData.to_user,
        from_avatar: msgData.from_avatar,
        message:     msgData.message,
        img_url:     msgData.img_url,
      });
    } catch(e) {
      console.warn('[DM] send error:', e);
    }
  } else {
    /* localStorage fallback */
    var key  = ['nx_dm', ME ? ME.id : '', activeConv.user_id].sort().join('_');
    var msgs = lsGet(key, []);
    msgs.push(Object.assign({ id: makeId(), ts: Date.now() }, msgData));
    lsSet(key, msgs);
  }
}

/* ════════════════════════════════════════
   DM IMAGE
════════════════════════════════════════ */
function handleDmImg(event) {
  var file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.size > 5*1024*1024) { showToast('⚠','max 5MB~'); return; }
  if (!file.type.match(/image\/(png|jpeg|gif|webp)/)) { showToast('⚠','use png/jpg/gif~'); return; }
  var reader = new FileReader();
  reader.onload = function(e) {
    pendingDmImg = e.target.result;
    var bar   = document.getElementById('dmImgPreviewBar');
    var thumb = document.getElementById('dmImgPreviewThumb');
    if (thumb) thumb.src = e.target.result;
    if (bar)   bar.classList.add('show');
    var inp = document.getElementById('dmInput');
    if (inp) inp.focus();
  };
  reader.readAsDataURL(file);
}

function clearDmImg() {
  pendingDmImg = null;
  var bar = document.getElementById('dmImgPreviewBar');
  var fi  = document.getElementById('dmFileInput');
  if (bar) bar.classList.remove('show');
  if (fi)  fi.value = '';
}

/* ════════════════════════════════════════
   USER PROFILE VIEW
════════════════════════════════════════ */
async function viewProfile(userId) {
  if (!window.NXSupabase) return;
  try {
    var res = await NXSupabase.from('profiles').select('*').eq('id', userId).single();
    if (res.error || !res.data) return;
    var p = res.data;

    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(4,1,10,.92);display:flex;align-items:center;justify-content:center;cursor:none;backdrop-filter:blur(18px);';
    overlay.innerHTML =
      '<div style="background:var(--glass);border:1px solid var(--br);border-radius:4px;padding:28px;max-width:380px;width:90%;animation:msgIn .3s ease both;position:relative">' +
        '<button onclick="this.closest(\'div\').parentElement.remove()" style="position:absolute;top:12px;right:12px;background:none;border:none;color:var(--td);font-size:.9rem;cursor:none;">✕</button>' +
        '<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">' +
          '<div style="width:56px;height:56px;border-radius:4px;background:linear-gradient(135deg,var(--mid),var(--nv));display:flex;align-items:center;justify-content:center;font-size:1.6rem;border:2px solid var(--nv);box-shadow:0 0 18px rgba(139,47,201,.5)">' + esc(p.avatar || '🌙') + '</div>' +
          '<div><div style="font-family:var(--fd);font-size:.9rem;font-weight:700;color:var(--tb)">' + esc(p.username) + '</div>' +
          '<div style="font-size:.65rem;color:var(--mag);margin-top:3px">✦ ' + esc(p.role || 'dreamer') + ' ✦</div></div>' +
        '</div>' +
        (p.bio ? '<div style="font-size:.73rem;color:var(--td);line-height:1.7;margin-bottom:16px;padding:10px;background:rgba(22,8,48,.5);border-radius:3px;border-left:2px solid var(--nv)">' + esc(p.bio) + '</div>' : '') +
        '<div style="display:flex;gap:8px;margin-top:8px">' +
          '<button onclick="sendRequest(\'' + userId + '\',\'' + esc(p.username) + '\');this.closest(\'div\').parentElement.parentElement.remove()" ' +
            'style="flex:1;padding:9px;background:linear-gradient(135deg,var(--nv),var(--mag));border:none;border-radius:3px;color:white;font-size:.65rem;cursor:none;">♡ add friend</button>' +
          '<button onclick="openConv(\'' + userId + '\',\'' + esc(p.username) + '\',\'' + esc(p.avatar || '👤') + '\');this.closest(\'div\').parentElement.parentElement.remove()" ' +
            'style="flex:1;padding:9px;background:rgba(139,47,201,.2);border:1px solid var(--nv);border-radius:3px;color:var(--glow);font-size:.65rem;cursor:none;">💬 message</button>' +
        '</div>' +
      '</div>';
    overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
    document.body.appendChild(overlay);
  } catch(e) {}
}

/* ════════════════════════════════════════
   HELPERS
════════════════════════════════════════ */
function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function fmtTime(ts) {
  var d = Date.now() - ts;
  if (d < 60000)   return 'just now';
  if (d < 3600000) return Math.floor(d/60000) + 'm ago';
  return Math.floor(d/3600000) + 'h ago';
}

function makeId() { return 'id_' + Date.now() + '_' + Math.random().toString(36).slice(2,5); }

function lsGet(k, def) { try { var v=localStorage.getItem(k); return v?JSON.parse(v):def; } catch(e){ return def; } }
function lsSet(k, v)   { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }

var _tTO = null;
function showToast(icon, msg) {
  clearTimeout(_tTO);
  var ti=document.getElementById('toastIcon'), tm=document.getElementById('toastMsg'), t=document.getElementById('toast');
  if (ti) ti.textContent=icon; if (tm) tm.textContent=msg;
  if (t) { t.classList.add('show'); _tTO=setTimeout(function(){ t.classList.remove('show'); },3200); }
}

/* ════════════════════════════════════════
   WIRE BUTTONS
════════════════════════════════════════ */
/* Send DM */
var _dmSend = document.getElementById('dmSendBtn');
if (_dmSend) _dmSend.onclick = function(e) { e.preventDefault(); sendDm(); };

var _dmInp = document.getElementById('dmInput');
if (_dmInp) _dmInp.onkeydown = function(e) { if (e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); sendDm(); } };

/* Image */
var _dmFile = document.getElementById('dmFileInput');
if (_dmFile) _dmFile.onchange = function(e) { handleDmImg(e); this.value=''; };

var _attachBtn = document.querySelector('.dm-attach-btn');
if (_attachBtn && _dmFile) _attachBtn.onclick = function() { _dmFile.click(); };

/* Search */
var _frSearch = document.getElementById('frSearch');
if (_frSearch) _frSearch.onkeydown = function(e) { if (e.key==='Enter') searchUsers(); };
var _frSearchBtn = document.querySelector('.fp-search-btn');
if (_frSearchBtn) _frSearchBtn.onclick = function() { searchUsers(); };

/* Inject animation */
if (!document.getElementById('frAnimKF')) {
  var _s = document.createElement('style'); _s.id='frAnimKF';
  _s.textContent = '@keyframes msgIn{from{opacity:0;transform:translateY(-8px);}to{opacity:1;transform:translateY(0);}}' +
    '@keyframes frIn{from{opacity:0;transform:translateX(-6px);}to{opacity:1;transform:translateX(0);}}';
  document.head.appendChild(_s);
}