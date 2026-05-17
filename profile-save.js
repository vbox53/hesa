/* ═══════════════════════════════════════════════════
   profile-save.js  — FIXED VERSION
   
   KEY FIX: uses session user ID (not username) as
   the storage key so data survives username changes.
   
   Saves:
   - username, role, bio
   - avatar (base64 image or emoji)
   - banner (base64 image or gradient index)
   
   Loads automatically on page refresh.
═══════════════════════════════════════════════════ */

(function () {

  /* ══════════════════════════════════════════
     MASTER STORAGE KEY
     Uses user ID so key never changes even if
     username changes.
  ══════════════════════════════════════════ */
  var MASTER_KEY = 'nx_profile_data'; /* one key holds everything */

  /* ── Get current session user ── */
  /* Works with both Supabase auth AND old localStorage session */
  function getSessionUser() {
    /* 1. Try Supabase session (window._NX_USER set by profile.html) */
    if (window._NX_USER && window._NX_USER.username) {
      return window._NX_USER;
    }
    /* 2. Try old nx_session localStorage */
    try {
      var s = localStorage.getItem('nx_session');
      if (s) {
        var parsed = JSON.parse(s);
        if (parsed && parsed.username) return parsed;
      }
    } catch(e) {}
    /* 3. Try NX.DB session */
    try {
      if (window.NX && NX.DB) {
        var sess = NX.DB.getSession();
        if (sess && sess.username) return sess;
      }
    } catch(e) {}
    return null;
  }

  /* ── Read / write master profile data ── */
  function readData() {
    try {
      var v = localStorage.getItem(MASTER_KEY);
      return v ? JSON.parse(v) : {};
    } catch(e) { return {}; }
  }

  function writeData(obj) {
    try { localStorage.setItem(MASTER_KEY, JSON.stringify(obj)); } catch(e) {}
  }

  /* ── Get profile for current user ── */
  function getUserData() {
    var u = getSessionUser();
    if (!u) return {};
    var all = readData();
    return all[u.id || u.username] || {};
  }

  /* ── Save profile for current user ── */
  function setUserData(obj) {
    var u = getSessionUser();
    if (!u) return;
    var all = readData();
    var key = u.id || u.username;
    all[key] = Object.assign(all[key] || {}, obj);
    writeData(all);
  }

  /* ══════════════════════════════════════════
     UNIQUE USERNAME CHECK
  ══════════════════════════════════════════ */
  function isUsernameTaken(newName, currentUsername) {
    /* Check NX.DB users */
    if (window.NX && NX.DB) {
      var users = NX.DB.getUsers();
      for (var i = 0; i < users.length; i++) {
        if (users[i].username.toLowerCase() === newName.toLowerCase() &&
            users[i].username.toLowerCase() !== currentUsername.toLowerCase()) {
          return true;
        }
      }
    }
    /* Also check all saved profiles */
    var all = readData();
    var keys = Object.keys(all);
    for (var j = 0; j < keys.length; j++) {
      var p = all[keys[j]];
      if (p.username && p.username.toLowerCase() === newName.toLowerCase() &&
          p.username.toLowerCase() !== currentUsername.toLowerCase()) {
        return true;
      }
    }
    return false;
  }

  /* ══════════════════════════════════════════
     SAVE PROFILE
  ══════════════════════════════════════════ */
  function saveProfile() {
    var u = getSessionUser();

    /* If no session found — try to build a minimal user from the displayed name */
    if (!u) {
      var dispName = document.getElementById('dispName');
      var fallbackName = dispName ? dispName.textContent.trim() : '';
      if (fallbackName && fallbackName !== '—') {
        u = { username: fallbackName, id: 'local_' + fallbackName };
        window._NX_USER = u;
      } else {
        showMsg('⚠', 'session error — please refresh the page~');
        return;
      }
    }

    /* Read form */
    var nameEl = document.getElementById('epName');
    var roleEl = document.getElementById('epRole');
    var bioEl  = document.getElementById('epBio');

    var newName = (nameEl ? nameEl.value.trim() : '') || u.username;
    var newRole = roleEl ? roleEl.value.trim() : '';
    var newBio  = bioEl  ? bioEl.value.trim()  : '';

    /* Validate username */
    if (!newName) {
      showMsg('⚠', 'username cannot be empty~');
      return;
    }
    if (newName.length < 2) {
      showMsg('⚠', 'username too short — min 2 characters~');
      return;
    }
    if (!/^[a-zA-Z0-9_\-\.]+$/.test(newName)) {
      showMsg('⚠', 'username: only letters, numbers, _ - . allowed~');
      return;
    }

    /* Unique username check */
    if (newName !== u.username && isUsernameTaken(newName, u.username)) {
      showMsg('⚠', '"' + newName + '" is already taken~ choose another');
      return;
    }

    /* Save to localStorage */
    setUserData({
      username: newName,
      role:     newRole || 'dreamer',
      bio:      newBio,
      savedAt:  Date.now(),
    });

    /* Save emoji avatar if selected */
    var selEm = document.querySelector('#avGrid .av-opt.sel');
    if (selEm && selEm.dataset.emoji) {
      setUserData({ avatarEmoji: selEm.dataset.emoji, avatarImg: null });
      applyEmojiAvatar(selEm.dataset.emoji);
    }

    /* Save banner color if selected */
    var selBan = document.querySelector('#banGrid .ban-swatch.sel');
    if (selBan && selBan.dataset.i !== undefined) {
      setUserData({ bannerIdx: parseInt(selBan.dataset.i), bannerImg: null });
      applyBannerColor(parseInt(selBan.dataset.i));
    }

    /* Update NX.DB session to keep in sync */
    syncToNXDB(newName, newRole, newBio);

    /* Update display immediately */
    applyDisplay({ username: newName, role: newRole || 'dreamer', bio: newBio });

    /* Close edit panel */
    closeEditPanel();

    showMsg('💾', 'saved successfully~ 💜');
  }

  /* ══════════════════════════════════════════
     LOAD — runs on page load
  ══════════════════════════════════════════ */
  function loadSaved() {
    var u    = getSessionUser();
    var data = getUserData();

    /* Merge: saved data overrides session data */
    var displayName = data.username || (u && u.username) || '';
    var displayRole = data.role     || (u && u.role)     || 'dreamer';
    var displayBio  = data.bio      || (u && u.bio)      || '';

    /* Apply text to page */
    applyDisplay({ username: displayName, role: displayRole, bio: displayBio });

    /* Avatar */
    if (data.avatarImg) {
      applyAvatarImage(data.avatarImg);
    } else if (data.avatarEmoji) {
      applyEmojiAvatar(data.avatarEmoji);
    } else if (u && u.avatar) {
      applyEmojiAvatar(u.avatar);
    }

    /* Banner */
    if (data.bannerImg) {
      applyBannerImage(data.bannerImg);
    } else if (data.bannerIdx !== undefined && data.bannerIdx !== null) {
      applyBannerColor(data.bannerIdx);
    } else if (u && u.banner) {
      var cg = document.getElementById('coverGrad');
      if (cg) cg.style.background = u.banner;
    }

    /* Interests */
    if (typeof window.renderInterests === 'function') {
      window.renderInterests();
    }
  }

  /* ══════════════════════════════════════════
     APPLY HELPERS
  ══════════════════════════════════════════ */
  function applyDisplay(data) {
    setText('dispName',  data.username);
    setText('tbName',    data.username);
    setText('dispRole',  '✦ ' + (data.role || 'dreamer') + ' ✦');
    setText('dispBio',   data.bio || '');
    setText('badgeRole', '🌙 ' + (data.role || 'dreamer'));
    var tbAv = document.getElementById('tbAv');
    if (tbAv && data.username) {
      /* Only update text if no image already shown */
      if (!tbAv.querySelector('img')) {
        tbAv.textContent = data.username.charAt(0).toUpperCase();
      }
    }
  }

  function applyEmojiAvatar(emoji) {
    var avEm = document.getElementById('avEmoji');
    var avPh = document.getElementById('avPhoto');
    if (avEm) { avEm.textContent = emoji; avEm.style.display = 'block'; }
    if (avPh) avPh.classList.remove('active');
  }

  function applyAvatarImage(src) {
    var avPh = document.getElementById('avPhoto');
    var avEm = document.getElementById('avEmoji');
    if (!avPh) return;
    avPh.src = src;
    avPh.classList.add('active');
    if (avEm) avEm.style.display = 'none';
    updateTopbarAvatar(src);
  }

  function applyBannerImage(src) {
    var cPh  = document.getElementById('coverPhoto');
    var cg   = document.getElementById('coverGrad');
    var moon = document.getElementById('coverMoon');
    if (!cPh) return;
    cPh.src = src; cPh.classList.add('active');
    if (cg)   cg.style.opacity   = '0';
    if (moon) moon.style.display = 'none';
  }

  function applyBannerColor(i) {
    var banners = window._NX_BANNERS;
    if (!banners || !banners[i]) return;
    var cg   = document.getElementById('coverGrad');
    var cPh  = document.getElementById('coverPhoto');
    var moon = document.getElementById('coverMoon');
    if (cg)   { cg.style.background = banners[i]; cg.style.opacity = '1'; }
    if (cPh)  cPh.classList.remove('active');
    if (moon) moon.style.display = 'block';
  }

  function updateTopbarAvatar(src) {
    var tbAv = document.getElementById('tbAv');
    if (!tbAv) return;
    tbAv.textContent = '';
    tbAv.style.padding  = '0';
    tbAv.style.overflow = 'hidden';
    var img = tbAv.querySelector('img') || document.createElement('img');
    img.src = src;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:2px;display:block;';
    if (!tbAv.contains(img)) tbAv.appendChild(img);
  }

  /* ══════════════════════════════════════════
     AVATAR / BANNER UPLOAD
  ══════════════════════════════════════════ */
  function handleAvatarUpload(file) {
    if (!file) return;
    if (file.size > 5*1024*1024) { showMsg('⚠','max 5MB~'); return; }
    if (!file.type.match(/image\/(png|jpeg|gif|webp)/)) { showMsg('⚠','use png/jpg/gif~'); return; }
    var reader = new FileReader();
    reader.onload = function(e) {
      setUserData({ avatarImg: e.target.result, avatarEmoji: null });
      applyAvatarImage(e.target.result);
      showMsg('◇','avatar updated~ 💜');
    };
    reader.readAsDataURL(file);
  }

  function handleBannerUpload(file) {
    if (!file) return;
    if (file.size > 10*1024*1024) { showMsg('⚠','max 10MB~'); return; }
    if (!file.type.match(/image\/(png|jpeg|gif|webp)/)) { showMsg('⚠','use png/jpg/gif~'); return; }
    var reader = new FileReader();
    reader.onload = function(e) {
      setUserData({ bannerImg: e.target.result, bannerIdx: null });
      applyBannerImage(e.target.result);
      showMsg('◇','banner updated~ 💜');
    };
    reader.readAsDataURL(file);
  }

  /* ══════════════════════════════════════════
     SYNC TO NX.DB (keep session in sync)
  ══════════════════════════════════════════ */
  function syncToNXDB(newName, newRole, newBio) {
    if (!window.NX || !NX.DB) return;
    var u = getSessionUser();
    if (!u) return;
    var users = NX.DB.getUsers();
    var found = users.find(function(x){ return x.id===u.id || x.username===u.username; });
    if (!found) return;
    /* Update posts if username changed */
    if (newName !== found.username) {
      var posts = NX.DB.getPosts();
      posts.forEach(function(p){ if(p.author===found.username) p.author=newName; });
      NX.DB.savePosts(posts);
    }
    found.username = newName;
    found.role     = newRole || found.role;
    found.bio      = newBio;
    NX.DB.saveUsers(users);
    /* Update session */
    try {
      var sess = JSON.parse(localStorage.getItem('nx_session')) || {};
      sess.username = newName;
      sess.role     = newRole || sess.role;
      sess.bio      = newBio;
      localStorage.setItem('nx_session', JSON.stringify(sess));
      window._NX_USER = sess;
    } catch(e) {}
  }

  /* ══════════════════════════════════════════
     UI HELPERS
  ══════════════════════════════════════════ */
  function closeEditPanel() {
    var panel = document.getElementById('editPanel');
    var btn   = document.getElementById('editToggleBtn');
    if (panel) panel.style.display = 'none';
    if (btn)   btn.textContent = '✏ edit profile';
    window._editOpen = false;
  }

  function setText(id, val) {
    var el = document.getElementById(id);
    if (el && val !== undefined) el.textContent = val;
  }

  function showMsg(icon, msg) {
    if (typeof window.toast === 'function') { window.toast(icon, msg); return; }
    var ti=document.getElementById('toastIcon'),
        tm=document.getElementById('toastMsg'),
        t =document.getElementById('toast');
    if (ti) ti.textContent = icon;
    if (tm) tm.textContent = msg;
    if (t) {
      t.classList.add('show');
      clearTimeout(window._psTO);
      window._psTO = setTimeout(function(){ t.classList.remove('show'); }, 3200);
    }
  }

  /* ══════════════════════════════════════════
     WIRE BUTTONS + INPUTS
  ══════════════════════════════════════════ */
  function wireAll() {
    /* Save button */
    var saveBtn = document.getElementById('saveProfileBtn');
    if (saveBtn) {
      var f = saveBtn.cloneNode(true);
      saveBtn.parentNode.replaceChild(f, saveBtn);
      document.getElementById('saveProfileBtn').addEventListener('click', function(e){
        e.preventDefault(); saveProfile();
      });
    }

    /* Avatar file inputs */
    ['avFile','epAvFile'].forEach(function(id){
      var inp = document.getElementById(id);
      if (inp) inp.addEventListener('change', function(){
        handleAvatarUpload(this.files && this.files[0]);
      });
    });

    /* Banner file inputs */
    ['bannerFile','epBannerFile'].forEach(function(id){
      var inp = document.getElementById(id);
      if (inp) inp.addEventListener('change', function(){
        handleBannerUpload(this.files && this.files[0]);
      });
    });
  }

  /* ══════════════════════════════════════════
     INIT
  ══════════════════════════════════════════ */
  function init() {
    wireAll();
    loadSaved();
  }

  /* Expose globally */
  window.ProfileSave = {
    save:    saveProfile,
    load:    loadSaved,
    getData: getUserData,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 120);
  }

})();