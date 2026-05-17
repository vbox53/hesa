/* ═══════════════════════════════════════════════════
   profile-interests.js
   Handles the interests dropdown system on profile.html
   - select from dropdown
   - click ADD → tag appears
   - click ✕ → tag removed
   - saves to localStorage
   - prevents duplicates
═══════════════════════════════════════════════════ */

(function () {

  /* ── Storage key (set by profile.html before this script runs) ── */
  function getKey() {
    var user = window._NX_USER;
    if (!user || !user.username) return 'nx_int_guest';
    return 'nx_int_' + user.username;
  }

  /* ── Read / write interests ── */
  function getInts() {
    try {
      var v = localStorage.getItem(getKey());
      return v ? JSON.parse(v) : [];
    } catch (e) { return []; }
  }

  function saveInts(arr) {
    localStorage.setItem(getKey(), JSON.stringify(arr));
  }

  /* ── Render tags ── */
  function renderInterests() {
    var wrap = document.getElementById('intTags');
    if (!wrap) return;

    var arr = getInts();

    if (arr.length === 0) {
      wrap.innerHTML =
        '<span style="font-size:.64rem;color:var(--td)">no interests yet ✦</span>';
      return;
    }

    wrap.innerHTML = '';

    arr.forEach(function (tag) {
      var span = document.createElement('span');
      span.className = 'int-tag';
      span.style.cssText =
        'display:inline-flex;align-items:center;gap:5px;' +
        'padding:4px 10px;font-size:.64rem;' +
        'background:rgba(22,8,48,.88);' +
        'border:1px solid var(--nv);' +
        'border-radius:2px;color:var(--glow);' +
        'box-shadow:0 0 7px rgba(139,47,201,.25);' +
        'animation:tagPop .25s ease both;';
      span.textContent = tag;

      var btn = document.createElement('button');
      btn.textContent = '✕';
      btn.title = 'remove';
      btn.style.cssText =
        'background:none;border:none;color:var(--td);' +
        'cursor:none;font-size:.7rem;padding:0;line-height:1;';

      /* Remove on click */
      btn.addEventListener('click', function () {
        var current = getInts().filter(function (t) { return t !== tag; });
        saveInts(current);
        renderInterests();
        showToast('◇', '"' + tag + '" removed~');
      });

      span.appendChild(btn);
      wrap.appendChild(span);
    });
  }

  /* ── Add from dropdown ── */
  function addFromDropdown() {
    var sel = document.getElementById('intSelect');
    if (!sel) {
      showToast('⚠', 'dropdown not found~');
      return;
    }

    var idx = sel.selectedIndex;

    /* First option is the placeholder */
    if (idx <= 0) {
      showToast('⚠', 'please choose an interest first~');
      return;
    }

    var val = sel.options[idx].text.trim();

    if (!val) {
      showToast('⚠', 'please choose an interest first~');
      return;
    }

    var arr = getInts();

    /* Duplicate check */
    if (arr.indexOf(val) > -1) {
      showToast('⚠', '"' + val + '" already added~');
      sel.selectedIndex = 0;
      return;
    }

    /* Max limit */
    if (arr.length >= 20) {
      showToast('⚠', 'max 20 interests~');
      return;
    }

    /* Add and save */
    arr.push(val);
    saveInts(arr);
    renderInterests();

    /* Reset dropdown */
    sel.selectedIndex = 0;

    showToast('✦', '"' + val + '" added~ 💜');
  }

  /* ── Toast helper (uses page toast or falls back to console) ── */
  function showToast(icon, msg) {
    /* Try the page toast function first */
    if (typeof window.toast === 'function') {
      window.toast(icon, msg);
      return;
    }
    /* Fallback: direct DOM manipulation */
    var ti = document.getElementById('toastIcon');
    var tm = document.getElementById('toastMsg');
    var t  = document.getElementById('toast');
    if (ti) ti.textContent = icon;
    if (tm) tm.textContent = msg;
    if (t) {
      t.classList.add('show');
      clearTimeout(window._intToastTO);
      window._intToastTO = setTimeout(function () {
        t.classList.remove('show');
      }, 3000);
    }
  }

  /* ── Attach ADD button ── */
  function attachButton() {
    var btn = document.getElementById('intAddBtn');
    if (!btn) return;

    /* Remove any old handlers by cloning */
    var fresh = btn.cloneNode(true);
    btn.parentNode.replaceChild(fresh, btn);

    fresh.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      addFromDropdown();
    });
  }

  /* ── Init ── */
  function init() {
    attachButton();
    renderInterests();
  }

  /* Run after DOM is ready */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    /* DOM already ready — but wait a tick so profile.html sets _NX_USER */
    setTimeout(init, 50);
  }

  /* Expose renderInterests globally so profile.html can call it on load */
  window.renderInterests = renderInterests;

})();