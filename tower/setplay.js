/* A whole set on this phone: full songs, joined by their approved mixes, as one long piece of sound (Bill, 26 Dec 2026: "Yes,
   build it next"). The rules are those of the set player on the PC (Tower Control engine/setplayer):
   - Between mixes the song plays straight from its file. The mixes come from Tower Control's own player (player/).
   - A song goes into its next mix 3.4 beats before the mix starts and leaves the last one when its echoes are over, less when
     mixes follow each other closely. Both copies are at the same sample there, and fade into each other in 30 ms.
   - In a mix the second song is matched to the first; until its next mix it goes back to as recorded. Everything is 8 dB down.
   - No approved mix between two songs, or one that can't be made: the song plays to its end and the next one follows at once.
   The sound is made a little ahead of what is heard, in pieces of 10 seconds in the phone's storage. sw.js hands them to an
   ordinary <audio> element as one long file, so it has no gaps and Android treats it as music, also with the screen off. */
(function () {
  "use strict";
  const SR = 48000, FADE = 1440, GAIN = 10 ** (-8 / 20), CHUNK = 10 * SR, AHEAD = 12 * 60, wait = ms => new Promise(r => setTimeout(r, ms));
  let dbp; const open = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open("tc-setplay", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; });
  const write = async f => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction("s", "readwrite"); f(t.objectStore("s")); t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error || new Error("not saved")); }); };

  /* where a mix takes the first song over, and where it lets go of the second one, in seconds of the mix (0 = the second song comes
     in). at: from where the first song is free. next: the mix after this one. null: it doesn't fit after the mix before it. */
  function takes(def, at) {
    const s = def.a.loop.start_s, d = def.tempo.a_beat_s; for (const m of [-3.4, -2.4, -1.4, -.4, .6]) if (s + m * d >= at + .06) return m * d;
    return s + .6 * d >= at - .01 ? at - s : null;      // right after each other: from one mix straight into the next
  }
  function plan(def, next) {
    const t = def.tempo, d2 = t.b_beat_s, T = TcMixdef.timeAt(t, t.overlap_beats), land = def.b.start_s + t.overlap_beats * d2, L = t.b_shift_semitones ? [15.8, .6] : [14.6, 10.6, 6.6, 2.6, .6];
    const m = L.find(x => !next || takes(next, land + x * d2) !== null) ?? L.at(-1);
    return { T, land, after: m * d2 };
  }

  /* items: [{ key, title, sub, seconds, blob() }]  joins[k]: the mix definition between items k and k + 1, or null
     marks: [{ at, i, to }] song i from then on, or with to: the mix into song to. at in seconds of the run; end when it is known */
  function run({ items, joins, from = 0, base = "../player/", changed = () => {}, problem = () => {} }) {
    const token = Date.now().toString(36) + Math.random().toString(36).slice(2, 7), R = { token, from, marks: [], end: null, made: 0, heard: 0, dead: false, error: null };
    const n = Math.min(3.9e9, 4 * SR * Math.ceil(60 + items.slice(from).reduce((s, x) => s + (x.seconds || 600) + 2, 0) + joins.slice(from).reduce((s, d) => s + (d ? d.tempo.overlap_s + 10 : 0), 0)));
    R.url = `set.wav?t=${token}&n=${n}`;
    const gone = () => { if (R.dead) throw Object.assign(new Error("stopped"), { gone: 1 }); };
    let first; R.ready = new Promise((ok, no) => { first = { ok, no }; }); R.ready.catch(() => {});

    /* ---------- writing: what goes in is stereo at 48 kHz; the last 30 ms wait for what follows ---------- */
    let buf = new Int16Array(CHUNK * 2), used = 0, tail = null, low = 0;
    const flush = async () => { gone(); const k = Math.floor((R.made - 1) / CHUNK), b = buf.buffer; buf = new Int16Array(CHUNK * 2); used = 0; await write(s => s.put(b, token + ":" + k)); first.ok(); };
    async function put(L, R_, i0, i1, g0, k) {            // samples i0 to i1, at volume g0 * k^samples
      for (let i = i0; i < i1;) {
        const c = Math.min(i1 - i, CHUNK - used);
        for (let j = 0; j < c; j++, i++) { const g = g0 * 32767; g0 *= k; const l = L[i] * g, r = R_[i] * g, o = 2 * (used + j); buf[o] = l > 32767 ? 32767 : l < -32768 ? -32768 : Math.round(l); buf[o + 1] = r > 32767 ? 32767 : r < -32768 ? -32768 : Math.round(r); }
        used += c; R.made += c; if (used === CHUNK) { await flush(); await wait(0); }
      }
    }
    // A stretch of sound. over: 30 ms more than its length wait in it, to fade into the same music in the next stretch.
    async function add(L, R_, i0, i1, g = GAIN, k = 1, over = false) {
      const pick = (x, i) => i >= 0 && i < x.length ? x[i] : 0;
      let i = i0;
      if (tail) { const a = new Float32Array(FADE), b = new Float32Array(FADE); for (let j = 0; j < FADE; j++) { const w = (j + 1) / (FADE + 1), q = g * k ** j; a[j] = tail[0][j] * (1 - w) + pick(L, i0 + j) * q * w; b[j] = tail[1][j] * (1 - w) + pick(R_, i0 + j) * q * w; } tail = null; await put(a, b, 0, FADE, 1, 1); i += FADE; g *= k ** FADE; }
      await put(L, R_, i, i1, g, k);
      if (over) { const q = g * k ** (i1 - i); tail = [L, R_].map(x => Float32Array.from({ length: FADE }, (_, j) => pick(x, i1 + j) * q)); }
    }
    const letGo = async () => { if (tail) { const t = tail; tail = null; for (const x of t) for (let j = 0; j < FADE; j++) x[j] *= 1 - j / FADE; await put(t[0], t[1], 0, FADE, 1, 1); } };      // nothing takes over: fade out
    const mark = m => { R.marks.push(m); changed(); };
    // what was heard a while ago is cleared, except the song that plays and the one before it
    async function clear() {
      const now = R.marks.filter(m => m.to === undefined && m.at <= R.heard), keep = now.length > 1 ? now.at(-2).at : 0, k = Math.floor((keep - 1) * SR / CHUNK);
      if (k > low) { const a = low; low = k; await write(s => { for (let j = a; j < k; j++) s.delete(token + ":" + j); }); }
    }
    R.kept = () => low * CHUNK / SR;

    /* ---------- the songs, one decoded at a time ---------- */
    async function load(i) {
      const f = await items[i].blob(); gone(); const b = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await f.arrayBuffer()); gone();
      const L = b.getChannelData(0), R_ = b.getChannelData(Math.min(1, b.numberOfChannels - 1)); let a = 0, z = b.length;
      while (a < z && Math.abs(L[a]) < .003 && Math.abs(R_[a]) < .003) a++; while (z > a && Math.abs(L[z - 1]) < .003 && Math.abs(R_[z - 1]) < .003) z--;
      if (a === z) throw new Error("no sound in it"); return { b, L, R: R_, a: Math.max(0, a - 480), z: Math.min(b.length, z + 4800) };       // from the first to the last sound: no silence between songs
    }
    // the stretch a mix needs; refused when the file isn't as long as the song the mix was made for
    const some = (X, def, k, i) => TCMixFile.cut(X.b, TCMixFile.span(def, k), items[i].seconds, (c, len, r) => new AudioBuffer({ numberOfChannels: c, length: len, sampleRate: r }));
    async function make() {
      let was = null;             // the last song that could be read: { i, out, join, h, stretch }: its sound so far goes up to sample out
      const rest = async () => {  // the mix after it isn't there: it goes on to its end
        if (!was || was.join === null) { was = null; return; } const w = was; was = null; try { const X = await load(w.i); await add(X.L, X.R, w.out, Math.max(w.out + FADE, X.z)); } catch (e) { if (e.gone || e.name === "QuotaExceededError") throw e; }
      };
      for (let i = from; i < items.length; i++) {
        while (R.made / SR - R.heard > AHEAD) { await wait(1000); gone(); }
        gone(); await clear(); let X; try { X = await load(i); } catch (e) { if (e.gone) throw e; problem(items[i], e); continue; }
        let at = X.a, g = 1, mixed = false;
        if (was && was.join !== null && was.i === i - 1) try {
          const def = joins[was.join], p = plan(def, joins[i]), S = [was.stretch, some(X, def, "b", i)];
          const { buf: M, info } = await TCMixFile.render(def, S, base); gone();
          const nudge = info.nudge_ms / 1000, stop = Math.min(p.T + nudge + p.after, M.duration + info.start - .04), i0 = Math.round((was.h - info.start) * SR), i1 = Math.round((stop - info.start) * SR);
          mark({ at: R.made / SR, i: was.i, to: i, beat: def.tempo.a_beat_s }); await add(M.getChannelData(0), M.getChannelData(1), i0, i1, GAIN, 1, true);
          at = Math.round((p.land + stop - nudge - p.T) * SR); g = info.b_trim; was = null; mixed = true;
        } catch (e) { if (e.gone || e.name === "QuotaExceededError") throw e; problem(items[i], e, true); }
        if (!mixed) { await rest(); await letGo(); }
        const d = joins[i]; let h = d && i + 1 < items.length ? takes(d, at / SR) : null, stretch = null; if (h !== null) try { stretch = some(X, d, "a", i); } catch (e) { h = null; problem(items[i + 1], e, true); }
        const z = h === null ? X.z : Math.round((d.a.loop.start_s + h) * SR), len = z - at;
        if (len > FADE) { mark({ at: R.made / SR, i }); await add(X.L, X.R, at, z, GAIN * g, (1 / g) ** (1 / len), h !== null); }
        was = { i, out: z, join: h === null ? null : i, h, stretch };
      }
      await rest(); await letGo(); if (!R.made) throw new Error("none of its songs could be played");
      R.end = R.made / SR; if (used) await flush(); await write(s => s.put(1, token + ":end")); changed();
    }
    R.stop = () => { R.dead = true; };
    make().catch(e => { if (e.gone) return; R.error = e; first.no(e); changed(); });
    return R;
  }
  // what earlier runs left behind
  const clean = keep => write(s => { const q = s.getAllKeys(); q.onsuccess = () => q.result.forEach(k => { if (!keep || !k.startsWith(keep + ":")) s.delete(k); }); }).catch(() => {});
  window.TCSet = { run, clean, can: () => !!(navigator.serviceWorker && navigator.serviceWorker.controller && window.AudioWorkletNode && window.OfflineAudioContext && window.indexedDB) };
})();
