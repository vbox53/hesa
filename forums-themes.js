/* ═══════════════════════════════════════════════════════
   forums-themes.js  —  Dynamic category themes
   Adds: CSS backgrounds, canvas tints, cursor colour,
         theme banners, floating particles
═══════════════════════════════════════════════════════ */

(function() {

  /* ══════════════════════════════════════════
     THEME DEFINITIONS
  ══════════════════════════════════════════ */
  var THEMES = {

    'all': {
      theme: 'default', tb: 'general',
      icon: '💬', label: 'ALL CATEGORIES',
      desc: 'the void of all voices ~ choose your realm', deco: '✦',
      bg: 'radial-gradient(ellipse at 20% 50%, rgba(139,47,201,.18) 0%, transparent 60%),' +
          'radial-gradient(ellipse at 80% 20%, rgba(217,70,239,.12) 0%, transparent 55%)',
      cursor: '#d946ef',
    },

    'General': {
      theme: 'default', tb: 'general',
      icon: '💜', label: 'GENERAL',
      desc: 'talk about everything ~ the main void', deco: '◈',
      bg: 'radial-gradient(ellipse at 30% 60%, rgba(139,47,201,.2) 0%, transparent 55%),' +
          'radial-gradient(ellipse at 70% 30%, rgba(217,70,239,.14) 0%, transparent 50%)',
      cursor: '#d946ef',
    },

    'Horror & Mystery': {
      theme: 'horror', tb: 'horror',
      icon: '💀', label: 'HORROR & MYSTERY',
      desc: 'enter if you dare ~ the darkness is watching', deco: '💀',
      particles: ['💀','🩸','👁️','🕷️','⚰️','🔪'],
      cursor: '#ef4444',
      bg: /* dark blood drip pattern */
        'repeating-linear-gradient(180deg,' +
          'transparent,' +
          'transparent 98px,' +
          'rgba(220,38,38,.06) 98px,' +
          'rgba(220,38,38,.06) 100px' +
        '),' +
        'radial-gradient(ellipse at 10% 20%, rgba(220,38,38,.22) 0%, transparent 45%),' +
        'radial-gradient(ellipse at 90% 80%, rgba(120,10,10,.35) 0%, transparent 50%),' +
        'radial-gradient(ellipse at 50% 50%, rgba(8,0,0,.6) 0%, transparent 100%)',
    },

    'Gaming': {
      theme: 'gaming', tb: 'gaming',
      icon: '🎮', label: 'GAMING',
      desc: 'INSERT COIN TO CONTINUE ~ level up your feed', deco: '🎮',
      particles: ['🎮','⚡','🕹️','💚','★','🏆'],
      cursor: '#22c55e',
      bg: /* pixel grid pattern */
        'repeating-linear-gradient(0deg,' +
          'rgba(34,197,94,.04) 0,' +
          'rgba(34,197,94,.04) 1px,' +
          'transparent 1px,' +
          'transparent 32px' +
        '),' +
        'repeating-linear-gradient(90deg,' +
          'rgba(34,197,94,.04) 0,' +
          'rgba(34,197,94,.04) 1px,' +
          'transparent 1px,' +
          'transparent 32px' +
        '),' +
        'radial-gradient(ellipse at 15% 85%, rgba(34,197,94,.2) 0%, transparent 45%),' +
        'radial-gradient(ellipse at 85% 15%, rgba(22,163,74,.15) 0%, transparent 40%)',
    },

    'Anime & Manga': {
      theme: 'anime', tb: 'anime',
      icon: '🌸', label: 'ANIME & MANGA',
      desc: 'kawaii desu ne ~ your anime sanctuary ✨', deco: '🌸',
      particles: ['🌸','✨','💕','⭐','🎀','🦋'],
      cursor: '#f472b6',
      bg: /* soft petal pattern */
        'radial-gradient(circle at 20% 30%, rgba(244,114,182,.22) 0%, transparent 40%),' +
        'radial-gradient(circle at 80% 70%, rgba(251,191,221,.18) 0%, transparent 45%),' +
        'radial-gradient(circle at 50% 10%, rgba(244,114,182,.12) 0%, transparent 35%),' +
        'repeating-radial-gradient(circle at 100% 0,' +
          'transparent 0,' +
          'transparent 28px,' +
          'rgba(244,114,182,.04) 28px,' +
          'rgba(244,114,182,.04) 29px' +
        ')',
    },

    'Art & Design': {
      theme: 'art', tb: 'art',
      icon: '🎨', label: 'ART & DESIGN',
      desc: 'create, destroy, inspire ~ the canvas is yours', deco: '🎨',
      cursor: '#fb923c',
      bg: /* paint splash diagonals */
        'linear-gradient(135deg,' +
          'rgba(251,146,60,.08) 0%,' +
          'transparent 40%' +
        '),' +
        'linear-gradient(225deg,' +
          'rgba(234,88,12,.1) 0%,' +
          'transparent 45%' +
        '),' +
        'radial-gradient(ellipse at 25% 75%, rgba(251,146,60,.18) 0%, transparent 45%),' +
        'radial-gradient(ellipse at 75% 25%, rgba(245,101,24,.14) 0%, transparent 40%)',
    },

    'Music': {
      theme: 'music', tb: 'music',
      icon: '🎵', label: 'MUSIC',
      desc: 'frequencies of the void ~ what are you listening to', deco: '🎵',
      cursor: '#a78bfa',
      bg: /* sound wave pattern */
        'repeating-linear-gradient(90deg,' +
          'transparent,' +
          'transparent 18px,' +
          'rgba(167,139,250,.05) 18px,' +
          'rgba(167,139,250,.05) 20px' +
        '),' +
        'radial-gradient(ellipse at 30% 40%, rgba(167,139,250,.2) 0%, transparent 50%),' +
        'radial-gradient(ellipse at 70% 60%, rgba(124,58,237,.18) 0%, transparent 45%)',
    },

    'Programming': {
      theme: 'programming', tb: 'programming',
      icon: '💻', label: 'PROGRAMMING',
      desc: '> console.log("welcome to the machine") _', deco: '{ }',
      cursor: '#38bdf8',
      bg: /* terminal scanline */
        'repeating-linear-gradient(0deg,' +
          'rgba(56,189,248,.025) 0,' +
          'rgba(56,189,248,.025) 1px,' +
          'transparent 1px,' +
          'transparent 4px' +
        '),' +
        'radial-gradient(ellipse at 20% 80%, rgba(56,189,248,.18) 0%, transparent 45%),' +
        'radial-gradient(ellipse at 80% 20%, rgba(2,132,199,.14) 0%, transparent 40%)',
    },

    'Midnight Talks': {
      theme: 'midnight', tb: 'midnight',
      icon: '🌙', label: 'MIDNIGHT TALKS',
      desc: '3:47am ~ you are not alone in the void', deco: '🌙',
      cursor: '#818cf8',
      bg: /* deep space stars simulation via dots */
        'radial-gradient(circle 1px at 15% 25%, rgba(255,255,255,.5) 0%, transparent 1px),' +
        'radial-gradient(circle 1px at 45% 55%, rgba(255,255,255,.4) 0%, transparent 1px),' +
        'radial-gradient(circle 1px at 75% 15%, rgba(255,255,255,.6) 0%, transparent 1px),' +
        'radial-gradient(circle 1px at 85% 65%, rgba(255,255,255,.3) 0%, transparent 1px),' +
        'radial-gradient(circle 1px at 35% 85%, rgba(255,255,255,.5) 0%, transparent 1px),' +
        'radial-gradient(ellipse at 50% 90%, rgba(129,140,248,.2) 0%, transparent 60%),' +
        'radial-gradient(ellipse at 20% 10%, rgba(67,56,202,.22) 0%, transparent 50%)',
    },
  };

  /* ══════════════════════════════════════════
     BACKGROUND LAYER
  ══════════════════════════════════════════ */
  var bgLayer = null;

  function ensureBgLayer() {
    if (!bgLayer) {
      bgLayer = document.createElement('div');
      bgLayer.id = 'themeBgLayer';
      bgLayer.style.cssText =
        'position:fixed;inset:0;z-index:0;pointer-events:none;' +
        'transition:opacity .6s ease, background .7s ease;opacity:0;';
      /* Insert after canvas */
      var canvas = document.getElementById('bgCanvas');
      if (canvas && canvas.parentNode) {
        canvas.parentNode.insertBefore(bgLayer, canvas.nextSibling);
      } else {
        document.body.insertBefore(bgLayer, document.body.firstChild);
      }
    }
    return bgLayer;
  }

  function applyBg(themeKey, bgGradient) {
    var layer = ensureBgLayer();
    /* Fade out → change → fade in */
    layer.style.opacity = '0';
    setTimeout(function() {
      layer.style.background = bgGradient;
      layer.style.opacity    = '0.85';
    }, 300);
  }

  /* ══════════════════════════════════════════
     CURSOR COLOUR
  ══════════════════════════════════════════ */
  function updateCursor(color) {
    var ids = ['cursor-dot','nx-cursor-dot'];
    for (var i = 0; i < ids.length; i++) {
      var dot = document.getElementById(ids[i]);
      if (dot) {
        dot.style.transition  = 'background .4s, box-shadow .4s';
        dot.style.background  = color;
        dot.style.boxShadow   = '0 0 10px ' + color + ', 0 0 22px ' + color;
      }
    }
  }

  /* ══════════════════════════════════════════
     CANVAS TINT
  ══════════════════════════════════════════ */
  var CANVAS_FILTERS = {
    'default':     'hue-rotate(0deg)   saturate(1)   brightness(1)',
    'horror':      'hue-rotate(170deg) saturate(0.7)  brightness(0.75)',
    'gaming':      'hue-rotate(78deg)  saturate(1.3)  brightness(1.05)',
    'anime':       'hue-rotate(315deg) saturate(1.25) brightness(1.05)',
    'music':       'hue-rotate(240deg) saturate(0.95) brightness(0.9)',
    'art':         'hue-rotate(28deg)  saturate(1.2)  brightness(1.05)',
    'programming': 'hue-rotate(195deg) saturate(1.15) brightness(1)',
    'midnight':    'hue-rotate(218deg) saturate(0.85) brightness(0.7)',
  };

  function updateCanvas(theme) {
    var canvas = document.getElementById('bgCanvas');
    if (canvas) {
      canvas.style.transition = 'filter .7s ease';
      canvas.style.filter     = CANVAS_FILTERS[theme] || CANVAS_FILTERS['default'];
    }
  }

  /* ══════════════════════════════════════════
     THEME BANNER
  ══════════════════════════════════════════ */
  function updateBanner(def) {
    var old = document.getElementById('themeBanner');
    if (old) old.remove();
    var feed = document.getElementById('forumFeed');
    if (!feed) return;

    var banner = document.createElement('div');
    banner.id = 'themeBanner';
    banner.className = 'theme-banner';
    banner.dataset.tb = def.tb;
    banner.innerHTML =
      '<div class="theme-banner-icon">' + def.icon + '</div>' +
      '<div style="flex:1;min-width:0;">' +
        '<div class="theme-banner-title">' + def.label + '</div>' +
        '<div class="theme-banner-desc">' + def.desc + '</div>' +
      '</div>' +
      '<div class="theme-banner-deco">' + (def.deco || def.icon) + '</div>';
    feed.parentNode.insertBefore(banner, feed);
  }

  /* ══════════════════════════════════════════
     FLOATING PARTICLES
  ══════════════════════════════════════════ */
  function spawnParticles(symbols) {
    for (var i = 0; i < 7; i++) {
      (function(delay, sym) {
        setTimeout(function() {
          var el = document.createElement('div');
          el.textContent = sym;
          el.style.cssText =
            'position:fixed;' +
            'left:' + (5 + Math.random() * 88) + '%;' +
            'bottom:-30px;' +
            'font-size:' + (.9 + Math.random() * 1.1) + 'rem;' +
            'pointer-events:none;z-index:9998;' +
            'animation:themeParticle ' + (2.8 + Math.random() * 2.5) + 's ease forwards;' +
            'opacity:0;';
          document.body.appendChild(el);
          setTimeout(function() {
            if (el.parentNode) el.parentNode.removeChild(el);
          }, 6000);
        }, delay);
      })(i * 220, symbols[Math.floor(Math.random() * symbols.length)]);
    }
  }

  /* Inject keyframes once */
  if (!document.getElementById('themeKF')) {
    var s = document.createElement('style');
    s.id = 'themeKF';
    s.textContent =
      '@keyframes themeParticle{' +
        '0%{opacity:0;transform:translateY(0) scale(.7);}' +
        '15%{opacity:.85;}' +
        '85%{opacity:.5;}' +
        '100%{opacity:0;transform:translateY(-90vh) scale(1.15);}' +
      '}' +
      '@keyframes themeBannerIn{' +
        'from{opacity:0;transform:translateY(-8px);}' +
        'to{opacity:1;transform:translateY(0);}' +
      '}';
    document.head.appendChild(s);
  }

  /* ══════════════════════════════════════════
     MAIN APPLY FUNCTION
  ══════════════════════════════════════════ */
  function apply(category) {
    var def = THEMES[category] || THEMES['all'];

    /* 1. Set data-theme on body */
    document.body.dataset.theme = def.theme;

    /* 2. Dynamic background gradient */
    if (def.bg) applyBg(def.theme, def.bg);

    /* 3. Canvas tint */
    updateCanvas(def.theme);

    /* 4. Cursor colour */
    if (def.cursor) updateCursor(def.cursor);

    /* 5. Theme banner */
    updateBanner(def);

    /* 6. Particles */
    if (def.particles) spawnParticles(def.particles);

    /* 7. Save preference */
    try { localStorage.setItem('nx_forum_theme', category); } catch(e) {}
  }

  /* ── Restore on load ── */
  function restore() {
    try {
      var saved = localStorage.getItem('nx_forum_theme');
      if (saved && THEMES[saved]) apply(saved);
    } catch(e) {}
  }

  /* ── Public API ── */
  window.CategoryTheme = {
    apply:   apply,
    restore: restore,
    themes:  THEMES,
  };

  /* Auto-restore saved theme */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', restore);
  } else {
    setTimeout(restore, 50);
  }

})();