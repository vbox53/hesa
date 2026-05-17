/* ═══════════════════════════════════════════════════
   music-player.js
   Real music player using local MP3 file.
   File: assets/music/song1.mp3
   
   Features:
   - Play / Pause
   - Progress bar (click to seek)
   - Volume slider
   - Current time / duration display
   - Glowing neon animations
   - Keyboard shortcuts: Space = play/pause
═══════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── Config ── */
  var SONGS = [
  { title: 'song1',  src: 'song1.mp3.mp3',  emoji: '🎵' },
  ];

  /* Add more songs here if you have them:
  { title: 'song2', src: 'assets/music/song2.mp3', emoji: '🌙' },
  { title: 'song3', src: 'assets/music/song3.mp3', emoji: '💜' },
  */

  /* ── State ── */
  var audio   = new Audio();
  var idx     = 0;
  var muted   = false;
  var volume  = 0.7;

  /* ── Load current song ── */
  function loadSong(i) {
    idx = i;
    var song = SONGS[i];
    audio.src  = song.src;
    audio.load();
    updateSongInfo();
    updateProgress();
  }

  /* ── Update song info in UI ── */
  function updateSongInfo() {
    var song = SONGS[idx];
    setEl('mpTrack',  song.title);
    setEl('mpArtist', 'local · ' + song.src);
    var al = document.getElementById('mpAlbum');
    if (al) al.textContent = song.emoji;
  }

  /* ── Play / Pause ── */
  function togglePlay() {
    if (audio.paused) {
      audio.play().catch(function(e) {
        console.warn('Play failed:', e);
      });
    } else {
      audio.pause();
    }
  }

  /* ── Update play button icon ── */
  audio.addEventListener('play', function () {
    setEl('mpPlayBtn', '⏸');
    var btn = document.getElementById('mpPlayBtn');
    if (btn) btn.style.boxShadow = '0 0 22px rgba(217,70,239,.8)';
  });
  audio.addEventListener('pause', function () {
    setEl('mpPlayBtn', '▶');
    var btn = document.getElementById('mpPlayBtn');
    if (btn) btn.style.boxShadow = '0 0 12px rgba(139,47,201,.55)';
  });
  audio.addEventListener('ended', function () {
    /* Loop single song or go to next */
    if (SONGS.length > 1) {
      idx = (idx + 1) % SONGS.length;
      loadSong(idx);
      audio.play();
    } else {
      audio.currentTime = 0;
      audio.play();
    }
  });

  /* ── Progress bar update ── */
  audio.addEventListener('timeupdate', function () {
    updateProgress();
  });

  audio.addEventListener('loadedmetadata', function () {
    updateProgress();
  });

  function updateProgress() {
    var dur = audio.duration || 0;
    var cur = audio.currentTime || 0;
    var pct = dur > 0 ? (cur / dur) * 100 : 0;

    var fill = document.getElementById('mpFill');
    if (fill) fill.style.width = pct + '%';

    setEl('mpCur', fmt(cur));
    setEl('mpTot', fmt(dur));
  }

  /* ── Seek by clicking progress bar ── */
  function seekMusic(e) {
    var bar = document.getElementById('mpBar');
    if (!bar) return;
    var rect = bar.getBoundingClientRect();
    var pct  = (e.clientX - rect.left) / rect.width;
    pct = Math.max(0, Math.min(1, pct));
    if (audio.duration) {
      audio.currentTime = pct * audio.duration;
    }
  }

  /* ── Volume ── */
  function setVol(val) {
    volume = Math.max(0, Math.min(1, parseFloat(val)));
    audio.volume = volume;
    muted = (volume === 0);
    var vv = document.getElementById('mpVolVal');
    if (vv) vv.textContent = Math.round(volume * 100);
    var mb = document.getElementById('mpMuteBtn');
    if (mb) mb.textContent = muted ? '🔇' : '🔊';
  }

  function toggleMute() {
    muted = !muted;
    audio.muted = muted;
    var mb = document.getElementById('mpMuteBtn');
    if (mb) mb.textContent = muted ? '🔇' : '🔊';
  }

  /* ── Format seconds → m:ss ── */
  function fmt(s) {
    if (isNaN(s) || s === Infinity) return '0:00';
    return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  }

  /* ── DOM helper ── */
  function setEl(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  /* ── Attach all buttons ── */
  function attachButtons() {
    /* Play/Pause */
    var playBtn = document.getElementById('mpPlayBtn');
    if (playBtn) {
      playBtn.replaceWith(playBtn.cloneNode(true)); /* clear old listeners */
      document.getElementById('mpPlayBtn').addEventListener('click', togglePlay);
    }

    /* Progress bar click to seek */
    var bar = document.getElementById('mpBar');
    if (bar) {
      bar.style.cursor = 'none';
      bar.addEventListener('click', seekMusic);
    }

    /* Volume slider */
    var vol = document.getElementById('mpVol');
    if (vol) {
      vol.value = Math.round(volume * 100);
      vol.addEventListener('input', function () {
        setVol(this.value / 100);
      });
    }

    /* Mute button */
    var muteBtn = document.getElementById('mpMuteBtn');
    if (muteBtn) {
      muteBtn.replaceWith(muteBtn.cloneNode(true));
      document.getElementById('mpMuteBtn').addEventListener('click', toggleMute);
    }

    /* Next button (if exists) */
    var nextBtn = document.getElementById('mpNextBtn');
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        if (SONGS.length > 1) { idx = (idx + 1) % SONGS.length; loadSong(idx); audio.play(); }
      });
    }

    /* Prev button (if exists) */
    var prevBtn = document.getElementById('mpPrevBtn');
    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        if (audio.currentTime > 3) { audio.currentTime = 0; }
        else if (SONGS.length > 1) { idx = (idx - 1 + SONGS.length) % SONGS.length; loadSong(idx); audio.play(); }
      });
    }
  }

  /* ── Keyboard shortcut: Space = play/pause ── */
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      togglePlay();
    }
  });

  /* ── Init ── */
  function init() {
    audio.volume  = volume;
    audio.preload = 'metadata';
    loadSong(0);
    attachButtons();
  }

  /* Run after DOM ready */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 80);
  }

  /* Expose globally so profile.html can use it */
  window.MusicPlayer = {
    play:       function () { audio.play(); },
    pause:      function () { audio.pause(); },
    toggle:     togglePlay,
    setVol:     setVol,
    toggleMute: toggleMute,
    seek:       seekMusic,
  };

})();