/* ═══════════════════════════════════════════════════════
   nexora-cursor.js
   Universal cursor fix — works on EVERY page.
   Include this as the FIRST script on every HTML page.
   Provides:
   ✔ Glowing dot cursor
   ✔ Smooth lagging ring
   ✔ Mouse-trail particles
   ✔ Click burst effect
   ✔ Hover expand on interactive elements
   ✔ Works above ALL elements (z-index: 99999)
   ✔ Never disappears
═══════════════════════════════════════════════════════ */

(function() {
  'use strict';

  /* ── Inject cursor CSS ── */
  var style = document.createElement('style');
  style.textContent = [
    '*, *::before, *::after { cursor: none !important; }',
    '#nx-cursor-dot {',
      'position: fixed;',
      'width: 10px;',
      'height: 10px;',
      'background: #d946ef;',
      'border-radius: 50%;',
      'pointer-events: none;',
      'z-index: 2147483647;',
      'transform: translate(-50%, -50%);',
      'box-shadow: 0 0 10px #d946ef, 0 0 22px #d946ef, 0 0 40px rgba(217,70,239,0.4);',
      'mix-blend-mode: screen;',
      'transition: width 0.12s ease, height 0.12s ease, background 0.12s ease;',
      'will-change: left, top;',
    '}',
    '#nx-cursor-ring {',
      'position: fixed;',
      'width: 30px;',
      'height: 30px;',
      'border: 1.5px solid rgba(168, 85, 247, 0.6);',
      'border-radius: 50%;',
      'pointer-events: none;',
      'z-index: 2147483646;',
      'transform: translate(-50%, -50%);',
      'transition: width 0.18s ease, height 0.18s ease,',
        'border-color 0.18s ease, background 0.18s ease;',
      'will-change: left, top;',
    '}',
    '@keyframes nx-trail-fade {',
      '0%   { opacity: 0.65; transform: translate(-50%,-50%) scale(1); }',
      '100% { opacity: 0;    transform: translate(-50%,-50%) scale(0); }',
    '}',
    '@keyframes nx-burst {',
      '0%   { opacity: 1; transform: translate(-50%,-50%) translate(0,0) scale(1); }',
      '100% { opacity: 0; transform: translate(-50%,-50%) translate(var(--tx),var(--ty)) scale(0); }',
    '}',
  ].join('\n');
  document.head.appendChild(style);

  /* ── Create cursor elements ── */
  function createCursor() {
    /* Remove any existing cursors first */
    var old1 = document.getElementById('nx-cursor-dot');
    var old2 = document.getElementById('nx-cursor-ring');
    var old3 = document.getElementById('cursor-dot');
    var old4 = document.getElementById('cursor-ring');
    if (old1) old1.remove();
    if (old2) old2.remove();

    var dot  = document.createElement('div');
    var ring = document.createElement('div');
    dot.id  = 'nx-cursor-dot';
    ring.id = 'nx-cursor-ring';

    /* If page already has cursor elements, use them */
    var existDot  = old3;
    var existRing = old4;
    if (existDot)  { existDot.id  = 'nx-cursor-dot';  existDot.style.cssText  = ''; }
    if (existRing) { existRing.id = 'nx-cursor-ring'; existRing.style.cssText = ''; }

    if (!existDot)  document.body.appendChild(dot);
    if (!existRing) document.body.appendChild(ring);

    return {
      dot:  existDot  || dot,
      ring: existRing || ring
    };
  }

  /* ── Init cursor on DOM ready ── */
  function init() {
    var els    = createCursor();
    var dot    = els.dot;
    var ring   = els.ring;

    var mX = window.innerWidth  / 2;
    var mY = window.innerHeight / 2;
    var rX = mX, rY = mY;
    var lastTrail = 0;
    var animID;

    /* Position dot instantly */
    document.addEventListener('mousemove', function(e) {
      mX = e.clientX;
      mY = e.clientY;
      dot.style.left = mX + 'px';
      dot.style.top  = mY + 'px';

      /* Trail particle — throttled to 40ms */
      var now = Date.now();
      if (now - lastTrail > 40) {
        lastTrail = now;
        spawnTrail(mX, mY);
      }
    }, { passive: true });

    /* Ring follows with smooth lag */
    function animateRing() {
      rX += (mX - rX) * 0.13;
      rY += (mY - rY) * 0.13;
      ring.style.left = rX + 'px';
      ring.style.top  = rY + 'px';
      animID = requestAnimationFrame(animateRing);
    }
    animateRing();

    /* Click: shrink dot + ring + burst */
    document.addEventListener('mousedown', function() {
      dot.style.width   = '6px';
      dot.style.height  = '6px';
      dot.style.background = '#f0abfc';
      ring.style.width  = '16px';
      ring.style.height = '16px';
      ring.style.borderColor = 'rgba(217,70,239,0.95)';
      spawnBurst(mX, mY);
    });

    document.addEventListener('mouseup', function() {
      dot.style.width   = '10px';
      dot.style.height  = '10px';
      dot.style.background = '#d946ef';
      ring.style.width  = '30px';
      ring.style.height = '30px';
      ring.style.borderColor = 'rgba(168,85,247,0.6)';
    });

    /* Hover on interactive elements: ring expands */
    document.addEventListener('mouseover', function(e) {
      var el = e.target;
      var isInteractive = el.closest &&
        el.closest('button, a, input, textarea, select, label, ' +
          '.nav-item, .panel, .post-card, .forum-card, .room-item, ' +
          '.friend-item, .setting-row, .tab, .room-btn, .av-option, ' +
          '.prof-av-wrap, .prof-cover, .qs-card, .online-av');
      if (isInteractive) {
        ring.style.width       = '44px';
        ring.style.height      = '44px';
        ring.style.borderColor = 'rgba(217,70,239,0.8)';
        ring.style.background  = 'rgba(217,70,239,0.05)';
      } else {
        ring.style.width       = '30px';
        ring.style.height      = '30px';
        ring.style.borderColor = 'rgba(168,85,247,0.6)';
        ring.style.background  = 'transparent';
      }
    });

    /* Show cursor when entering window */
    document.addEventListener('mouseenter', function() {
      dot.style.opacity  = '1';
      ring.style.opacity = '1';
    });

    /* Hide when leaving window */
    document.addEventListener('mouseleave', function() {
      dot.style.opacity  = '0';
      ring.style.opacity = '0';
    });
  }

  /* ── Trail particle ── */
  function spawnTrail(x, y) {
    var p   = document.createElement('div');
    var col = Math.random() > 0.5 ? '#d946ef' : '#8b2fc9';
    p.style.cssText = [
      'position:fixed',
      'left:' + x + 'px',
      'top:' + y + 'px',
      'width:4px',
      'height:4px',
      'border-radius:50%',
      'background:' + col,
      'pointer-events:none',
      'z-index:2147483645',
      'transform:translate(-50%,-50%)',
      'box-shadow:0 0 6px ' + col,
      'animation:nx-trail-fade 0.5s ease forwards',
    ].join(';');
    document.body.appendChild(p);
    setTimeout(function() {
      if (p.parentNode) p.parentNode.removeChild(p);
    }, 520);
  }

  /* ── Click burst ── */
  function spawnBurst(x, y) {
    for (var i = 0; i < 6; i++) {
      var p    = document.createElement('div');
      var ang  = (i / 6) * Math.PI * 2;
      var dist = 16 + Math.random() * 14;
      var tx   = Math.cos(ang) * dist;
      var ty   = Math.sin(ang) * dist;
      p.style.cssText = [
        'position:fixed',
        'left:' + x + 'px',
        'top:' + y + 'px',
        'width:3px',
        'height:3px',
        'border-radius:50%',
        'background:#f0abfc',
        'pointer-events:none',
        'z-index:2147483645',
        'transform:translate(-50%,-50%)',
        'box-shadow:0 0 5px #d946ef',
        '--tx:' + tx + 'px',
        '--ty:' + ty + 'px',
        'animation:nx-burst 0.45s ease forwards',
      ].join(';');
      document.body.appendChild(p);
      setTimeout(function() {
        if (p.parentNode) p.parentNode.removeChild(p);
      }, 460);
    }
  }

  /* ── Run on DOM ready ── */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();