/* ═══════════════════════════════════════════════════════
   nexora-auth.js
   Shared auth + profile helpers for all pages.
   
   Load order on every page (except hesaa.html):
   1. supabase CDN
   2. nexora-supabase.js
   3. nexora-auth.js
   4. page-specific script
═══════════════════════════════════════════════════════ */

var NXAuth = (function() {

  /* ── Current session cache ── */
  var _session = null;
  var _profile = null;

  /* ════════════════════════════════════════
     GET CURRENT SESSION
     Returns Supabase session or null
  ════════════════════════════════════════ */
  async function getSession() {
    if (_session) return _session;
    var res = await NXSupabase.auth.getSession();
    _session = (res.data && res.data.session) ? res.data.session : null;
    return _session;
  }

  /* ════════════════════════════════════════
     GET CURRENT USER
     Returns auth.user object or null
  ════════════════════════════════════════ */
  async function getUser() {
    var sess = await getSession();
    return sess ? sess.user : null;
  }

  /* ════════════════════════════════════════
     GET PROFILE
     Loads profile from profiles table
  ════════════════════════════════════════ */
  async function getProfile() {
    if (_profile) return _profile;
    var user = await getUser();
    if (!user) return null;
    var res = await NXSupabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    _profile = res.data || null;
    return _profile;
  }

  /* ════════════════════════════════════════
     REQUIRE AUTH
     Redirects to login if not authenticated.
     Call at top of every protected page.
  ════════════════════════════════════════ */
  async function requireAuth() {
    var user = await getUser();
    if (!user) {
      window.location.href = 'hesaa.html';
      return null;
    }
    return user;
  }

  /* ════════════════════════════════════════
     UPDATE TOPBAR
     Populates name + avatar in topbar
  ════════════════════════════════════════ */
  async function populateTopbar() {
    var profile = await getProfile();
    if (!profile) return;
    var tbName = document.getElementById('tbName');
    var tbAv   = document.getElementById('tbAv');
    var tbName2 = document.getElementById('topbarName');
    var tbAv2   = document.getElementById('topbarAvatar');
    if (tbName)  tbName.textContent  = profile.username;
    if (tbAv)    tbAv.textContent    = (profile.username || '?').charAt(0).toUpperCase();
    if (tbName2) tbName2.textContent = profile.username;
    if (tbAv2)   tbAv2.textContent   = (profile.username || '?').charAt(0).toUpperCase();
  }

  /* ════════════════════════════════════════
     SAVE PROFILE
     Updates profile in Supabase
  ════════════════════════════════════════ */
  async function saveProfile(data) {
    var user = await getUser();
    if (!user) throw new Error('not authenticated');
    var res = await NXSupabase
      .from('profiles')
      .upsert({
        id:       user.id,
        username: data.username,
        avatar:   data.avatar  || '🌙',
        bio:      data.bio     || '',
        role:     data.role    || 'dreamer',
      });
    if (res.error) throw res.error;
    _profile = null; /* clear cache so next getProfile() fetches fresh */
    return true;
  }

  /* ════════════════════════════════════════
     LOGOUT
  ════════════════════════════════════════ */
  async function logout() {
    await NXSupabase.auth.signOut();
    _session = null;
    _profile = null;
    window.location.href = 'hesaa.html';
  }

  /* ════════════════════════════════════════
     LISTEN FOR AUTH CHANGES
     Call once per page to react to
     login/logout events automatically.
  ════════════════════════════════════════ */
  function onAuthChange(callback) {
    NXSupabase.auth.onAuthStateChange(function(event, session) {
      _session = session;
      _profile = null; /* clear profile cache on auth change */
      if (callback) callback(event, session);
    });
  }

  /* ── Public API ── */
  return {
    getSession:    getSession,
    getUser:       getUser,
    getProfile:    getProfile,
    requireAuth:   requireAuth,
    populateTopbar: populateTopbar,
    saveProfile:   saveProfile,
    logout:        logout,
    onAuthChange:  onAuthChange,
    /* Direct Supabase client */
    sb:            function() { return NXSupabase; },
  };

})();

console.log('[NEXORA] Auth helper ready ✦');