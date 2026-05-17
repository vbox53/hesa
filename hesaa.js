/* ═══════════════════════════════════════════════════════
   hesaa.js — NEXORA Auth with Supabase
   Matches existing hesaa.html form IDs:
   Login:  #loginUsername, #loginPassword
   Signup: #regUsername, #regEmail, #regPassword, #regConfirm
═══════════════════════════════════════════════════════ */

var _authLoading = false;

/* ── If already logged in → redirect ── */
(async function checkSession() {
  try {
    var res = await NXSupabase.auth.getSession();
    if (res.data && res.data.session) {
      window.location.href = 'home.html';
    }
  } catch(e) {}
})();

/* ════════════════════════════════════════
   TAB SWITCHING (existing switchTab fn)
════════════════════════════════════════ */
function switchTab(tab) {
  var loginForm    = document.getElementById('loginForm');
  var registerForm = document.getElementById('registerForm');
  var tabLogin     = document.getElementById('tabLogin');
  var tabRegister  = document.getElementById('tabRegister');

  if (tab === 'login') {
    if (loginForm)    loginForm.classList.add('active');
    if (registerForm) registerForm.classList.remove('active');
    if (tabLogin)     tabLogin.classList.add('active');
    if (tabRegister)  tabRegister.classList.remove('active');
  } else {
    if (loginForm)    loginForm.classList.remove('active');
    if (registerForm) registerForm.classList.add('active');
    if (tabLogin)     tabLogin.classList.remove('active');
    if (tabRegister)  tabRegister.classList.add('active');
  }
  clearMsgs();
}

/* ════════════════════════════════════════
   LOGIN — called by form onsubmit
════════════════════════════════════════ */
async function handleLogin(e) {
  if (e) e.preventDefault();
  if (_authLoading) return;

  var emailOrUser = ((document.getElementById('loginUsername') || {}).value || '').trim();
  var password    = ((document.getElementById('loginPassword') || {}).value || '').trim();

  if (!emailOrUser) { showError('please enter your email or username~'); return; }
  if (!password)    { showError('please enter your password~'); return; }

  /* Supabase requires email — if user typed username, look up email */
  var email = emailOrUser;
  if (!emailOrUser.includes('@')) {
    /* Look up email from profiles table */
    showLoading('loginForm');
    var lookupRes = await NXSupabase
      .from('profiles')
      .select('id, username')
      .eq('username', emailOrUser)
      .single();

    if (lookupRes.error || !lookupRes.data) {
      hideLoading('loginForm');
      showError('username not found~ check your username or use email');
      return;
    }
    /* Get the auth user's email via admin — not available client-side.
       Ask user to use email instead, or we try auth directly with the typed value */
    /* Since we can't look up email by username client-side without service key,
       we'll let them type email. Show friendly message: */
    hideLoading('loginForm');
    showError('please use your email address to sign in~');
    return;
  }

  showLoading('loginForm');

  try {
    var res = await NXSupabase.auth.signInWithPassword({
      email:    email,
      password: password,
    });

    hideLoading('loginForm');

    if (res.error) {
      showError(friendlyError(res.error.message));
      return;
    }

    showSuccess('welcome back~ ✦ entering the void…');
    setTimeout(function() { window.location.href = 'home.html'; }, 900);

  } catch(err) {
    hideLoading('loginForm');
    showError('connection error — please try again~');
    console.error('[Login]', err);
  }
}

/* ════════════════════════════════════════
   SIGNUP — called by form onsubmit
════════════════════════════════════════ */
async function handleRegister(e) {
  if (e) e.preventDefault();
  if (_authLoading) return;

  var username  = ((document.getElementById('regUsername') || {}).value || '').trim();
  var email     = ((document.getElementById('regEmail')    || {}).value || '').trim();
  var password  = ((document.getElementById('regPassword') || {}).value || '').trim();
  var confirm   = ((document.getElementById('regConfirm')  || {}).value || '').trim();

  /* Validate */
  if (!username) { showError('please choose a username~'); return; }
  if (username.length < 2) { showError('username too short — min 2 chars~'); return; }
  if (!/^[a-zA-Z0-9_\-\.]+$/.test(username)) {
    showError('username: only letters, numbers, _ - . allowed~'); return;
  }
  if (!email)    { showError('please enter your email~'); return; }
  if (!password) { showError('please enter a password~'); return; }
  if (password.length < 6) { showError('password too short — min 6 characters~'); return; }
  if (password !== confirm) { showError('passwords do not match~'); return; }

  showLoading('registerForm');

  try {
    /* 1. Check username availability */
    var checkRes = await NXSupabase
      .from('profiles')
      .select('username')
      .eq('username', username)
      .maybeSingle();

    if (checkRes.data) {
      hideLoading('registerForm');
      showError('"' + username + '" is already taken~ choose another');
      return;
    }

    /* 2. Sign up with Supabase Auth */
    var signUpRes = await NXSupabase.auth.signUp({
      email:    email,
      password: password,
      options: {
        data: { username: username },
      }
    });

    if (signUpRes.error) {
      hideLoading('registerForm');
      showError(friendlyError(signUpRes.error.message));
      return;
    }

    var user = signUpRes.data && signUpRes.data.user;
    if (!user) {
      hideLoading('registerForm');
      showError('signup failed — please try again~');
      return;
    }

    /* 3. Create profile in profiles table */
    await NXSupabase.from('profiles').insert({
      id:       user.id,
      username: username,
      avatar:   '🌙',
      bio:      '',
      role:     'dreamer',
      points:   0,
    });

    hideLoading('registerForm');

    /* 4. Check if session created (email confirm disabled) */
    if (signUpRes.data.session) {
      showSuccess('account created~ welcome to the void ✦');
      setTimeout(function() { window.location.href = 'home.html'; }, 1000);
    } else {
      /* Email confirmation required */
      showSuccess('almost there~ check your email to confirm your account 📧');
    }

  } catch(err) {
    hideLoading('registerForm');
    showError('connection error — please try again~');
    console.error('[Signup]', err);
  }
}

/* ════════════════════════════════════════
   FORGOT PASSWORD
════════════════════════════════════════ */
async function showForgot() {
  var email = ((document.getElementById('loginUsername') || {}).value || '').trim();
  if (!email || !email.includes('@')) {
    showError('enter your email address in the field above first~');
    return;
  }
  var res = await NXSupabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + '/hesaa.html',
  });
  if (res.error) {
    showError(friendlyError(res.error.message));
  } else {
    showSuccess('password reset email sent~ check your inbox 📧');
  }
}

/* ════════════════════════════════════════
   UI HELPERS
════════════════════════════════════════ */
function showLoading(formId) {
  _authLoading = true;
  var form = document.getElementById(formId);
  var btn  = form && form.querySelector('button[type="submit"]');
  if (btn) { btn.disabled = true; btn.style.opacity = '.65'; }
}

function hideLoading(formId) {
  _authLoading = false;
  var form = document.getElementById(formId);
  var btn  = form && form.querySelector('button[type="submit"]');
  if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
}

function showError(msg) {
  clearMsgs();
  var el = document.getElementById('msgError');
  if (el) { el.textContent = '⚠ ' + msg; el.style.display = 'block'; }
}

function showSuccess(msg) {
  clearMsgs();
  var el = document.getElementById('msgSuccess');
  if (el) { el.textContent = '✦ ' + msg; el.style.display = 'block'; }
}

function clearMsgs() {
  var e = document.getElementById('msgError');
  var s = document.getElementById('msgSuccess');
  if (e) e.style.display = 'none';
  if (s) s.style.display = 'none';
}

function friendlyError(msg) {
  msg = (msg || '').toLowerCase();
  if (msg.includes('invalid') && msg.includes('credential'))
    return 'wrong email or password~';
  if (msg.includes('email not confirmed'))
    return 'please confirm your email first~ check your inbox';
  if (msg.includes('already registered') || msg.includes('already exists'))
    return 'email already registered~ try signing in';
  if (msg.includes('password') && (msg.includes('short') || msg.includes('weak')))
    return 'password too short — min 6 characters~';
  if (msg.includes('rate limit'))
    return 'too many attempts — wait a moment~';
  if (msg.includes('network'))
    return 'network error — check your connection~';
  return msg || 'something went wrong~';
}

/* ════════════════════════════════════════
   PASSWORD VISIBILITY TOGGLE
════════════════════════════════════════ */
(function wirePasswordToggles() {
  function wire(btnId, inputId) {
    var btn = document.getElementById(btnId);
    var inp = document.getElementById(inputId);
    if (btn && inp) {
      btn.onclick = function() {
        inp.type = inp.type === 'password' ? 'text' : 'password';
        btn.textContent = inp.type === 'password' ? '👁' : '🙈';
      };
    }
  }
  wire('toggleLoginPw', 'loginPassword');
  wire('toggleRegPw',   'regPassword');
})();

/* ════════════════════════════════════════
   VISUAL EFFECTS
════════════════════════════════════════ */
(function initVisuals() {
  /* Custom cursor */
  var dot  = document.getElementById('cursor-dot');
  var ring = document.getElementById('cursor-ring');
  if (dot && ring) {
    var rx = 0, ry = 0;
    document.addEventListener('mousemove', function(e) {
      if (dot)  { dot.style.left  = e.clientX + 'px'; dot.style.top  = e.clientY + 'px'; }
      rx += (e.clientX - rx) * 0.12; ry += (e.clientY - ry) * 0.12;
      if (ring) { ring.style.left = rx + 'px'; ring.style.top = ry + 'px'; }
    });
    document.addEventListener('click', function() {
      if (dot) { dot.style.transform='translate(-50%,-50%) scale(2.2)'; setTimeout(function(){ dot.style.transform='translate(-50%,-50%) scale(1)'; },200); }
    });
  }

  /* Canvas stars */
  var canvas = document.getElementById('bgCanvas');
  if (canvas) {
    var ctx = canvas.getContext('2d');
    var W, H, stars = [];
    function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
    resize(); window.addEventListener('resize', resize);
    for (var i = 0; i < 80; i++) {
      stars.push({ x:Math.random()*100, y:Math.random()*100, r:Math.random()*1.2+.3, p:Math.random()*6 });
    }
    function draw() {
      ctx.clearRect(0,0,W,H);
      ctx.fillStyle='rgba(4,1,10,1)'; ctx.fillRect(0,0,W,H);
      stars.forEach(function(s) {
        s.p += 0.018;
        ctx.beginPath(); ctx.arc(s.x/100*W, s.y/100*H, s.r, 0, Math.PI*2);
        ctx.fillStyle='rgba(255,255,255,'+(0.15+Math.abs(Math.sin(s.p))*0.65)+')'; ctx.fill();
      });
      requestAnimationFrame(draw);
    }
    draw();
  }

  /* Floaters */
  var floaters = document.getElementById('floaters');
  if (floaters) {
    var syms = ['🌙','✦','⭐','🦋','💜','◈'];
    if (!document.getElementById('floatKF')) {
      var sk = document.createElement('style'); sk.id='floatKF';
      sk.textContent = '@keyframes floatUp{0%{opacity:0;transform:translateY(0);}20%{opacity:.5;}80%{opacity:.25;}100%{opacity:0;transform:translateY(-100vh);}}';
      document.head.appendChild(sk);
    }
    for (var j = 0; j < 6; j++) {
      (function(sym, delay) {
        var el = document.createElement('span');
        el.textContent = sym;
        el.style.cssText = 'position:absolute;left:'+(8+Math.random()*84)+'%;bottom:-30px;font-size:'+(0.8+Math.random()*0.9)+'rem;opacity:0;pointer-events:none;animation:floatUp '+(8+Math.random()*7)+'s '+delay+'s ease-in-out infinite;';
        floaters.appendChild(el);
      })(syms[j % syms.length], j * 1.3);
    }
  }
})();