/* ═══════════════════════════════════════════════════════
   profile-stats.js — Real Dynamic Profile Stats
   
   Counts:
   ✔ Posts       — from localStorage nx_posts + Supabase
   ✔ Friends     — from localStorage nx_fr_friends_username
   ✔ Likes       — total likes received on user's posts
   ✔ Void Points — from saved profile data
   
   Online Status:
   ✔ Sets user online on load
   ✔ Sets user offline on tab close / logout
   ✔ Updates status dot in UI
   ✔ Uses Supabase Realtime Presence if available
═══════════════════════════════════════════════════════ */

(function () {

  /* ══════════════════════════════════════════
     GET CURRENT USER
  ══════════════════════════════════════════ */
  function getUser() {
    /* Try window._NX_USER set by profile.html */
    if (window._NX_USER && window._NX_USER.username) return window._NX_USER;
    /* Try nx_session */
    try {
      var s = localStorage.getItem('nx_session');
      if (s) { var p = JSON.parse(s); if (p && p.username && p.username !== '§§') return p; }
    } catch(e) {}
    /* Try NX.DB */
    try {
      if (window.NX && NX.DB) { var u = NX.DB.getSession(); if (u && u.username) return u; }
    } catch(e) {}
    return null;
  }

  /* ══════════════════════════════════════════
     HELPERS
  ══════════════════════════════════════════ */
  function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function getPosts() {
    try {
      var v = localStorage.getItem('nx_posts');
      if (v) { var p = JSON.parse(v); if (Array.isArray(p)) return p; }
    } catch(e) {}
    try {
      var v2 = localStorage.getItem('nexora_posts');
      if (v2) { var p2 = JSON.parse(v2); if (Array.isArray(p2)) return p2; }
    } catch(e) {}
    return [];
  }

  function getFriends(username) {
    try {
      var v = localStorage.getItem('nx_fr_friends_' + username);
      if (v) { var f = JSON.parse(v); if (Array.isArray(f)) return f; }
    } catch(e) {}
    return [];
  }

  function getProfileData(user) {
    try {
      var all = JSON.parse(localStorage.getItem('nx_profile_data') || '{}');
      var key = (user.id && user.id !== 'guest') ? user.id : user.username;
      return all[key] || {};
    } catch(e) { return {}; }
  }

  /* ══════════════════════════════════════════
     COUNT STATS
  ══════════════════════════════════════════ */
  function countStats() {
    var user = getUser();
    if (!user) return;

    var username = user.username;
    var posts    = getPosts();
    var myPosts  = posts.filter(function(p) {
      return p.author === username || p.user === username;
    });

    /* Posts count */
    var postCount = myPosts.length;

    /* Likes received */
    var likesCount = myPosts.reduce(function(total, p) {
      return total + ((p.likes || []).length);
    }, 0);

    /* Friends count */
    var friendsCount = getFriends(username).length;

    /* Void points */
    var profData = getProfileData(user);
    var points   = profData.points || user.points || 0;

    /* Update UI immediately */
    updateStatsUI(postCount, friendsCount, likesCount, points);

    /* Also fetch from Supabase if available */
    fetchSupabaseStats(user, username);
  }

  function updateStatsUI(posts, friends, likes, points) {
    /* Animate counter if changing */
    animateCounter('statPosts',   posts);
    animateCounter('statFriends', friends);
    animateCounter('statLikes',   likes);
    animateCounter('statPts',     points);

    /* Update badge text */
    var badgePosts = document.getElementById('badgePosts');
    if (badgePosts) badgePosts.textContent = '📝 ' + posts + ' post' + (posts !== 1 ? 's' : '');

    /* Update fr count label in friends panel */
    var frCount = document.getElementById('frCountLabel');
    if (frCount) frCount.textContent = friends + ' friend' + (friends !== 1 ? 's' : '');
  }

  /* Smooth number animation */
  function animateCounter(id, target) {
    var el = document.getElementById(id);
    if (!el) return;
    var current = parseInt(el.textContent) || 0;
    if (current === target) return;
    var step  = Math.ceil(Math.abs(target - current) / 12);
    var timer = setInterval(function() {
      if (current < target) {
        current = Math.min(current + step, target);
      } else {
        current = Math.max(current - step, target);
      }
      el.textContent = current.toLocaleString();
      if (current === target) clearInterval(timer);
    }, 40);
  }

  /* ══════════════════════════════════════════
     FETCH FROM SUPABASE (if available)
  ══════════════════════════════════════════ */
  async function fetchSupabaseStats(user, username) {
    if (!window.NXSupabase) return;

    try {
      /* Get Supabase session */
      var sessionRes = await NXSupabase.auth.getSession();
      var session = sessionRes.data && sessionRes.data.session;
      if (!session) return;

      var userId = session.user.id;

      /* 1. Posts count from Supabase */
      var postsRes = await NXSupabase
        .from('posts')
        .select('id, likes', { count: 'exact' })
        .eq('user_id', userId);

      if (!postsRes.error) {
        var sbPosts = postsRes.data || [];
        var sbPostCount  = sbPosts.length;
        var sbLikesCount = sbPosts.reduce(function(t, p) {
          return t + ((p.likes || []).length);
        }, 0);

        /* Use whichever is higher (local or Supabase) */
        var localPosts = parseInt(document.getElementById('statPosts') && document.getElementById('statPosts').textContent) || 0;
        if (sbPostCount > localPosts) animateCounter('statPosts', sbPostCount);
        if (sbLikesCount > 0)        animateCounter('statLikes',  sbLikesCount);
      }

      /* 2. Profile points from Supabase */
      var profRes = await NXSupabase
        .from('profiles')
        .select('points')
        .eq('id', userId)
        .single();

      if (!profRes.error && profRes.data && profRes.data.points) {
        animateCounter('statPts', profRes.data.points);
      }

    } catch(err) {
      /* Silently fail — local counts still shown */
    }
  }

  /* ══════════════════════════════════════════
     ONLINE STATUS
  ══════════════════════════════════════════ */
  var presenceChannel = null;

  function setOnline() {
    updateStatusDots(true);
    setupRealtimePresence();
  }

  function setOffline() {
    updateStatusDots(false);
    if (presenceChannel) {
      try { NXSupabase.removeChannel(presenceChannel); } catch(e) {}
      presenceChannel = null;
    }
  }

  function updateStatusDots(isOnline) {
    /* All status dots on the page */
    document.querySelectorAll('.status-dot, .tb-status .status-dot').forEach(function(dot) {
      dot.style.background   = isOnline ? 'var(--green)' : 'var(--td)';
      dot.style.boxShadow    = isOnline ? '0 0 5px var(--green)' : 'none';
    });

    /* Status text */
    document.querySelectorAll('.tb-status span:last-child, .conv-statusText').forEach(function(el) {
      el.textContent = isOnline ? 'online' : 'offline';
    });
  }

  function setupRealtimePresence() {
    if (!window.NXSupabase) return;
    var user = getUser();
    if (!user) return;

    try {
      presenceChannel = NXSupabase.channel('online-users', {
        config: { presence: { key: user.username } }
      });

      presenceChannel
        .on('presence', { event: 'sync' }, function() {
          /* Update online status based on presence state */
          updateStatusDots(true);
        })
        .subscribe(function(status) {
          if (status === 'SUBSCRIBED') {
            presenceChannel.track({
              username: user.username,
              online_at: new Date().toISOString(),
            });
          }
        });
    } catch(e) {
      /* Realtime not available — just show online */
    }
  }

  /* Go offline when tab closes */
  window.addEventListener('beforeunload', function() {
    setOffline();
  });

  /* Go offline when page hidden */
  document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
      updateStatusDots(false);
    } else {
      updateStatusDots(true);
      /* Re-track presence */
      if (presenceChannel && window.NXSupabase) {
        var user = getUser();
        if (user) {
          try {
            presenceChannel.track({
              username: user.username,
              online_at: new Date().toISOString(),
            });
          } catch(e) {}
        }
      }
    }
  });

  /* ══════════════════════════════════════════
     WATCH FOR POST CHANGES
     Re-count stats when posts change in localStorage
  ══════════════════════════════════════════ */
  window.addEventListener('storage', function(e) {
    if (e.key === 'nx_posts' || e.key === 'nexora_posts' || e.key === 'nx_profile_data') {
      countStats();
    }
  });

  /* ══════════════════════════════════════════
     EXPOSE GLOBALLY
     So other scripts can trigger a recount
  ══════════════════════════════════════════ */
  window.ProfileStats = {
    refresh: countStats,
    setOnline: setOnline,
    setOffline: setOffline,
  };

  /* ══════════════════════════════════════════
     INIT
  ══════════════════════════════════════════ */
  function init() {
    countStats();
    setOnline();
  }

  /* Run after page and _NX_USER are ready */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      setTimeout(init, 150);
    });
  } else {
    setTimeout(init, 150);
  }

})();