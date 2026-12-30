/* The lock screen, headset buttons and other apps (Bill, 26 Dec 2026: this app is a music player too).
   Android keeps a page's sound going, and shows play and pause on the lock screen, when an <audio> element plays. The live
   player makes its sound another way, so hold() plays a silent one beside it for as long as a live mix plays. */
(function () {
  "use strict";
  const ms = navigator.mediaSession, set = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };      // a button this phone doesn't know
  let el = null, mine = false, H = {};
  function silence() {
    const r = 8000, n = r * 10, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(); });
    w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, r, true); v.setUint32(28, r, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
    return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  }
  window.TCNow = {
    // { play, pause, next, prev, seek(seconds) }: leave one out and its button isn't offered
    on(h) { H = h; if (ms) { set("play", h.play); set("pause", h.pause); set("nexttrack", h.next || null); set("previoustrack", h.prev || null); set("seekto", h.seek ? e => h.seek(e.seekTime) : null); } },
    show(title, artist, album) { if (ms && window.MediaMetadata) ms.metadata = title ? new MediaMetadata({ title, artist: artist || "", album: album || "Tower Control", artwork: [{ src: new URL("tower/icon-512.png", new URL(/\/tower\//.test(location.pathname) ? "../" : "./", location.href)).href, sizes: "512x512", type: "image/png" }] }) : null; },
    state(playing, at, length) { if (!ms) return; ms.playbackState = playing ? "playing" : "paused"; try { if (length > 0 && ms.setPositionState) ms.setPositionState({ duration: length, position: Math.max(0, Math.min(length, at || 0)), playbackRate: 1 }); } catch (e) {} },
    get held() { return window.TCApp && TCApp.live ? mine : !!el && !el.paused; },
    hold(on) {
      // Inside the Android app from 1.20 the app does this itself (it stays awake and holds the phone's audio focus), with no silent
      // sound: one sound output less for Android to move about (docs/technical.md in Tower Control, "Crash when the sound output changes").
      if (window.TCApp && TCApp.live) { on = !!on; if (on !== mine) TCApp.live(mine = on); return; }
      if (!el) {
        if (!on) return; el = new Audio(silence()); el.loop = true;
        // paused or started by the phone itself (a call, headphones pulled out), not by us: the live player follows
        el.addEventListener("pause", () => { if (mine && H.pause) { mine = false; H.pause(); } });
        el.addEventListener("play", () => { if (!mine && H.play) { mine = true; H.play(); } });
      }
      if (on === mine) return; mine = on;
      if (on) el.play().catch(() => { mine = false; }); else el.pause();
    },
  };
})();
