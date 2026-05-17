/* ═══════════════════════════════════════════════════════
   nexora-social.js — Global Social Realtime Layer
   
   Load on EVERY page after nexora-supabase.js.
   Handles:
   ✔ Realtime friend request notifications
   ✔ Accept / reject flow from any page
   ✔ Unread DM count in topbar
   ✔ Friend request badge on nav
═══════════════════════════════════════════════════════ */

(function() {

  var _me      = null;
  var _profile = null;
  var _frCh    = null;  /* friend_requests channel */
  var _dmCh    = null;  /* private_messages channel */
  var _notifQ  = [];    /* queued notifications */

  /* ════════════════════════════════════════
     INIT — auto runs on every page
  ════════════════════════════════════════ */
  async function init() {
    if (!window.NXSupabase) return;

    /* Get session */
    try {
      var res = await NXSupabase.auth.getSession();
      if (!res.data || !res.data.session) return;
      _me = res.data.session.user;
    } catch(e) { return; }

    /* Get profile */
    try {
      var pr = await NXSupabase.from('profiles').select('username,avatar,role').eq('id', _me.id).single();
      if (!pr.error) _profile = pr.data;
    } catch(e) {}

    /* Subscribe to friend requests directed at me */
    subscribeFriendRequests();

    /* Subscribe to DMs directed at me */
    subscribeDMs();

    /* Load unread counts */
    loadUnreadCounts();
  }

  /* ════════════════════════════════════════
     FRIEND REQUEST REALTIME
  ════════════════════════════════════════ */
  function subscribeFriendRequests() {
    if (!_me) return;
    _frCh = NXSupabase
      .channel('social-fr-' + _me.id)
      .on('postgres_changes', {
        event:  'INSERT',
        schema: 'public',
        table:  'friend_requests',
      }, function(payload) {
        var req = payload.new;
        if (!req) return;
        /* Only handle requests sent TO me */
        if (req.to_id !== _me.id) return;
        if (req.status !== 'pending') return;
        showFriendRequestNotif(req);
        updateFriendBadge(1);
      })
      .on('postgres_changes', {
        event:  'UPDATE',
        schema: 'public',
        table:  'friend_requests',
      }, function(payload) {
        var req = payload.new;
        if (!req) return;
        /* Our sent request was accepted */
        if (req.from_id === _me.id && req.status === 'accepted') {
          showAcceptedNotif(req.to_user);
        }
      })
      .subscribe();
  }

  /* ════════════════════════════════════════
     DM REALTIME
  ════════════════════════════════════════ */
  function subscribeDMs() {
    if (!_me) return;
    _dmCh = NXSupabase
      .channel('social-dm-' + _me.id)
      .on('postgres_changes', {
        event:  'INSERT',
        schema: 'public',
        table:  'private_messages',
      }, function(payload) {
        var msg = payload.new;
        if (!msg) return;
        /* Only show if sent TO me */
        if (msg.to_id !== _me.id) return;
        var onFriends = window.location.href.includes('friends.html');
        if (!onFriends) {
          showDmNotif(msg);
          updateDmBadge();
        }
      })
      .subscribe();
  }

  /* ════════════════════════════════════════
     LOAD UNREAD COUNTS
  ════════════════════════════════════════ */
  async function loadUnreadCounts() {
    if (!_me || !window.NXSupabase) return;
    try {
      /* Unread DMs */
      var dmRes = await NXSupabase
        .from('private_messages')
        .select('id', { count: 'exact' })
        .eq('to_id', _me.id)
        .eq('read', false);
      if (dmRes.count > 0) updateDmBadge(dmRes.count);

      /* Pending friend requests */
      var frRes = await NXSupabase
        .from('friend_requests')
        .select('id', { count: 'exact' })
        .eq('to_id', _me.id)
        .eq('status', 'pending');
      if (frRes.count > 0) updateFriendBadge(frRes.count);
    } catch(e) {}
  }

  /* ════════════════════════════════════════
     BADGE UPDATES
  ════════════════════════════════════════ */
  function updateFriendBadge(count) {
    /* Friends page link badge */
    document.querySelectorAll('.tn-btn, a[href="friends.html"]').forEach(function(el) {
      if (el.href && el.href.includes('friends.html')) {
        if (!el.querySelector('.social-badge')) {
          var b = document.createElement('span');
          b.className = 'social-badge';
          b.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;' +
            'background:var(--mag);color:white;font-size:.48rem;padding:1px 4px;' +
            'border-radius:99px;margin-left:3px;min-width:14px;box-shadow:0 0 5px var(--mag);';
          el.appendChild(b);
        }
        var badge = el.querySelector('.social-badge');
        if (badge) { badge.textContent = count; badge.style.display = count > 0 ? 'inline-flex' : 'none'; }
      }
    });
  }

  function updateDmBadge(count) {
    /* Notification badge in topbar */
    var badge = document.getElementById('notifBadge') || document.querySelector('.tb-badge');
    if (badge && count) badge.textContent = count;
  }

  /* ════════════════════════════════════════
     FRIEND REQUEST NOTIFICATION POPUP
  ════════════════════════════════════════ */
  function showFriendRequestNotif(req) {
    var notif = document.createElement('div');
    notif.className = 'nexora-notif';
    notif.style.cssText =
      'position:fixed;bottom:24px;right:24px;z-index:99999;' +
      'background:rgba(8,2,20,.97);border:1px solid var(--nv);border-radius:4px;' +
      'padding:16px 18px;max-width:310px;' +
      'backdrop-filter:blur(22px);' +
      'box-shadow:0 0 32px rgba(139,47,201,.5);' +
      'animation:socialNotifIn .35s ease both;';

    notif.innerHTML =
      '<div style="display:flex;align-items:flex-start;gap:11px">' +
        '<div style="font-size:1.4rem;flex-shrink:0">♡</div>' +
        '<div style="flex:1">' +
          '<div style="font-family:var(--fd);font-size:.62rem;color:var(--nv);letter-spacing:.16em;margin-bottom:5px">FRIEND REQUEST</div>' +
          '<div style="font-size:.74rem;color:var(--tl);line-height:1.5;margin-bottom:12px">' +
            '<strong style="color:var(--mag)">' + esc(req.from_user) + '</strong> sent you a friend request~' +
          '</div>' +
          '<div style="display:flex;gap:7px">' +
            '<button class="sn-accept" data-id="' + req.id + '" data-from="' + req.from_id + '" data-name="' + esc(req.from_user) + '" ' +
              'style="flex:1;padding:8px;background:linear-gradient(135deg,var(--nv),var(--mag));' +
              'border:none;border-radius:3px;color:white;font-size:.65rem;font-family:var(--fm);cursor:none;">✓ accept</button>' +
            '<button class="sn-reject" data-id="' + req.id + '" ' +
              'style="flex:1;padding:8px;background:rgba(157,23,77,.18);border:1px solid rgba(236,72,153,.3);' +
              'border-radius:3px;color:var(--pink);font-size:.65rem;font-family:var(--fm);cursor:none;">✕ decline</button>' +
          '</div>' +
        '</div>' +
        '<button onclick="this.parentElement.parentElement.remove()" ' +
          'style="background:none;border:none;color:var(--td);font-size:.8rem;cursor:none;flex-shrink:0;padding:2px;">✕</button>' +
      '</div>';

    /* Wire buttons */
    notif.querySelector('.sn-accept').addEventListener('click', function() {
      var id   = this.dataset.id;
      var from = this.dataset.from;
      var name = this.dataset.name;
      acceptFriendRequest(id, from, name, notif);
    });
    notif.querySelector('.sn-reject').addEventListener('click', function() {
      var id = this.dataset.id;
      rejectFriendRequest(id, notif);
    });

    document.body.appendChild(notif);
    /* Auto-dismiss after 15s */
    setTimeout(function() { if (notif.parentNode) { notif.style.animation='socialNotifOut .3s ease both'; setTimeout(function(){ notif.remove(); }, 300); } }, 15000);
  }

  /* ════════════════════════════════════════
     ACCEPT / REJECT
  ════════════════════════════════════════ */
  async function acceptFriendRequest(reqId, fromId, fromUsername, notifEl) {
    if (!_me || !_profile) return;
    try {
      /* Update request status */
      await NXSupabase.from('friend_requests').update({ status: 'accepted' }).eq('id', reqId);

      /* Add both friendship rows */
      await NXSupabase.from('friends').insert([
        { user_id: _me.id, friend_id: fromId, username: _profile.username, friend_user: fromUsername },
        { user_id: fromId, friend_id: _me.id, username: fromUsername,       friend_user: _profile.username },
      ]);

      if (notifEl) notifEl.remove();
      showSimpleNotif('✦', fromUsername + ' is now your friend~ 💜', 'success');
      updateFriendBadge(0);

      /* Refresh friends list if on friends page */
      if (window.renderList) window.renderList();
    } catch(e) {
      showSimpleNotif('⚠', 'could not accept request~', 'error');
    }
  }

  async function rejectFriendRequest(reqId, notifEl) {
    try {
      await NXSupabase.from('friend_requests').update({ status: 'rejected' }).eq('id', reqId);
      if (notifEl) notifEl.remove();
    } catch(e) {}
  }

  /* ════════════════════════════════════════
     ACCEPTED NOTIFICATION (sent to requester)
  ════════════════════════════════════════ */
  function showAcceptedNotif(acceptorName) {
    showSimpleNotif('♡', acceptorName + ' accepted your friend request~ 💜', 'success');
    /* Refresh if on friends page */
    if (window.renderList) window.renderList();
  }

  /* ════════════════════════════════════════
     DM NOTIFICATION
  ════════════════════════════════════════ */
  function showDmNotif(msg) {
    var notif = document.createElement('div');
    notif.className = 'nexora-notif';
    notif.style.cssText =
      'position:fixed;bottom:24px;right:24px;z-index:99999;' +
      'background:rgba(8,2,20,.97);border:1px solid var(--br);border-radius:4px;' +
      'padding:13px 16px;max-width:300px;' +
      'backdrop-filter:blur(22px);' +
      'box-shadow:0 0 24px rgba(139,47,201,.3);' +
      'animation:socialNotifIn .3s ease both;cursor:none;';

    notif.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px">' +
        '<div style="font-size:1rem;flex-shrink:0">💬</div>' +
        '<div style="flex:1;min-width:0">' +
          '<div style="font-size:.62rem;color:var(--nv);font-family:var(--fd);letter-spacing:.14em;margin-bottom:3px">NEW MESSAGE</div>' +
          '<div style="font-size:.7rem;color:var(--mag);margin-bottom:2px">' + esc(msg.from_user) + '</div>' +
          '<div style="font-size:.68rem;color:var(--td);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
            esc(msg.message || '📷 sent an image') +
          '</div>' +
        '</div>' +
        '<button onclick="window.location.href=\'friends.html\'" ' +
          'style="padding:5px 9px;background:linear-gradient(135deg,var(--nv),var(--mag));border:none;border-radius:2px;color:white;font-size:.58rem;cursor:none;flex-shrink:0;">open</button>' +
      '</div>';

    notif.addEventListener('click', function() { window.location.href = 'friends.html'; });
    document.body.appendChild(notif);
    setTimeout(function() { if (notif.parentNode) { notif.style.animation='socialNotifOut .3s ease both'; setTimeout(function(){ notif.remove(); }, 300); } }, 6000);
  }

  /* ════════════════════════════════════════
     SIMPLE TOAST NOTIFICATION
  ════════════════════════════════════════ */
  function showSimpleNotif(icon, msg, type) {
    var color = type === 'success' ? 'var(--nv)' : 'rgba(220,38,38,.6)';
    var notif = document.createElement('div');
    notif.style.cssText =
      'position:fixed;bottom:24px;right:24px;z-index:99999;' +
      'background:rgba(8,2,20,.95);border:1px solid ' + color + ';border-radius:4px;' +
      'padding:12px 16px;max-width:280px;display:flex;align-items:center;gap:10px;' +
      'backdrop-filter:blur(18px);box-shadow:0 0 20px rgba(139,47,201,.3);' +
      'animation:socialNotifIn .3s ease both;font-size:.74rem;color:var(--tl);';
    notif.innerHTML = '<span style="font-size:.95rem;flex-shrink:0">' + icon + '</span>' + esc(msg);
    document.body.appendChild(notif);
    setTimeout(function() { if (notif.parentNode) notif.remove(); }, 4000);
  }

  /* ════════════════════════════════════════
     ESCAPE
  ════════════════════════════════════════ */
  function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  /* ════════════════════════════════════════
     INJECT CSS
  ════════════════════════════════════════ */
  (function injectCSS() {
    if (document.getElementById('socialNotifCSS')) return;
    var s = document.createElement('style');
    s.id = 'socialNotifCSS';
    s.textContent =
      '@keyframes socialNotifIn{from{opacity:0;transform:translateX(20px);}to{opacity:1;transform:translateX(0);}}' +
      '@keyframes socialNotifOut{from{opacity:1;transform:translateX(0);}to{opacity:0;transform:translateX(20px);}}' +
      '.nexora-notif + .nexora-notif{margin-bottom:8px;}';
    document.head.appendChild(s);
  })();

  /* ════════════════════════════════════════
     EXPOSE GLOBALLY
  ════════════════════════════════════════ */
  window.NXSocial = {
    init:          init,
    acceptRequest: acceptFriendRequest,
    rejectRequest: rejectFriendRequest,
  };

  /* Auto-init after DOM ready */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() { setTimeout(init, 200); });
  } else {
    setTimeout(init, 200);
  }

})();