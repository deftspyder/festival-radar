/* One mix made on this phone from its two songs, with Tower Control's own player (player/). tower/ makes a file of it, which
   plays like any song: with the screen off, and with no signal. The parts of songs are read as research-next.html reads them. */
(function () {
  "use strict";
  const RATE = 48000;
  // the seconds of a song a mix can use at any type and length offered in Research (the same as fr_sync.py part_spans)
  function span(def, k) {
    const t = def.tempo, n = 4 * Math.max(16, def.recipe.overlap);
    return k === "a" ? [Math.max(0, def.a.loop.start_s - 16 * t.a_beat_s - 1), def.a.consumed_to_s + 1] : [Math.max(0, def.b.entry_s - n * t.b_beat_s - 1), def.b.entry_s + (n + 16) * t.b_beat_s + 1];
  }
  // the stretch of a decoded song that a mix needs; the rest is let go of. length: what the song should last
  function cut(all, [s0, s1], length, make) {
    if (length && Math.abs(all.duration - length) > 2) throw new Error("another song with the same file name");
    const sr = all.sampleRate, i0 = Math.floor(s0 * sr), i1 = Math.min(all.length, Math.ceil(s1 * sr)), buf = make(2, i1 - i0, sr);
    for (const c of [0, 1]) buf.copyToChannel(all.getChannelData(Math.min(c, all.numberOfChannels - 1)).subarray(i0, i1), c);
    return { buf, from: i0 / sr };
  }
  // a part your PC cut (fr_sync.py cut_part): it starts with a click, and the time is counted from there
  function part(buf, from_s) {
    const x = buf.getChannelData(0), sr = buf.sampleRate;
    let at = 0; for (let i = 0; i < 0.17 * sr; i++) if (Math.abs(x[i]) > Math.abs(x[at])) at = i;
    let near = 0; for (let i = 0; i < at + 0.1 * sr; i++) if (Math.abs(i - at) > 100) near = Math.max(near, Math.abs(x[i]));   // a click with silence around it
    if (Math.abs(x[at]) < 0.2 || near > 0.3 * Math.abs(x[at])) throw new Error("the part has no start mark");
    return { buf, from: from_s - at / sr };
  }
  /* Only the stretch of a part that a mix plays, so it can start before all of it is here and decoded. Works because these parts have one
     fixed bitrate (cut_part): every frame's place is known. The file's start, which holds the mark, is joined to the frames of the stretch,
     a whole number of samples further on. get(from, to): those bytes of the file. want: seconds of the song. Resolves to what part() gives
     and where it goes in the whole part: samples `good` to `upto` of buf belong at `at`. has: the seconds of the song that are here, without
     a limit where the part itself starts or ends. null: not a file this works for. */
  // about which bytes of a part hold these seconds: to ask for them before its start has said how it is made (fr_sync.py makes them all at 160)
  const about = (from_s, want) => [Math.max(0, Math.floor((want[0] - from_s - 1.5) * 20000) - 8192), Math.ceil((want[1] - from_s + 0.3) * 20000) + 8192];
  const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], HEAD = 15, WARM = 3, MARK_AT = 0.05, HEAD_BYTES = 12288;
  async function stretch(get, from_s, want, sr, decode) {
    const u = await get(0, HEAD_BYTES), o = u[0] === 73 && u[1] === 68 && u[2] === 51 ? 10 + (u[6] << 21 | u[7] << 14 | u[8] << 7 | u[9]) : 0;     // an ID3 tag comes first
    const kb = KBPS[u[o + 2] >> 4], rate = [44100, 48000, 32000][u[o + 2] >> 2 & 3]; if (u[o] !== 255 || (u[o + 1] & 254) !== 250 || !kb || !rate) return null;     // MPEG 1, layer 3
    const size = 144000 * kb / rate, samples = 1152 * sr / rate, place = i => o + i * size;
    const find = (b, off, i) => { const at = Math.round(place(i)) - off; for (let j = at - 2; j <= at + 2; j++) if (b[j] === u[o] && b[j + 1] === u[o + 1] && (b[j + 2] & 253) === (u[o + 2] & 253)) return j; return -1; };
    let step = 1; while (step * 1152 * sr % rate) if (++step > 1000) return null;
    const frame = s => (s - from_s + MARK_AT) * sr / samples, end = Math.ceil(frame(want[1])) + WARM;
    let k = Math.floor(frame(want[0])) - WARM; k -= ((k - HEAD) % step + step) % step; if (k <= HEAD) k = HEAD;
    const off = Math.max(0, Math.floor(place(k)) - 8), b = await get(off, Math.ceil(place(end)) + 8), cut = find(u, 0, HEAD), i0 = find(b, off, k); if (cut < 0 || i0 < 0) return null;
    let i1 = find(b, off, end); if (i1 < 0) i1 = b.length;                      // the part ends here
    const x = new Uint8Array(cut + i1 - i0); x.set(u.subarray(0, cut)); x.set(b.subarray(i0, i1), cut);
    // the browser's change of sample rate has no music to go on with at the end: the last samples are left out
    const s = part(await decode(x.buffer), from_s), upto = s.buf.length - 64, good = k === HEAD ? 0 : (HEAD + WARM) * samples, moved = Math.round((k - HEAD) * samples);
    return Object.assign(s, { good: Math.ceil(good), upto, at: Math.ceil(good) + moved, has: [k === HEAD ? -Infinity : s.from + (good + moved) / sr, b.length < Math.ceil(place(end)) + 8 - off ? Infinity : s.from + (upto + moved) / sr] });
  }
  const secs = def => { const t = def.tempo; return 16 * t.a_beat_s + TcMixdef.timeAt(t, t.overlap_beats + 16); };      // as research-next.html shows it
  function wav(b) {
    const n = b.length, sr = b.sampleRate, L = b.getChannelData(0), R = b.getChannelData(1), v = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt()));
    w(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 4, true);
    const edge = sr * 0.02, to = (x, i) => Math.round(Math.max(-1, Math.min(1, x * Math.min(1, i / edge, (n - 1 - i) / edge))) * 32767);
    for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, to(L[i], i), true); v.setInt16(46 + i * 4, to(R[i], i), true); }
    return new Blob([v.buffer], { type: "audio/wav" });
  }
  /* o: the mix (tc_options row). from(k): { file: Blob } the whole song, or { part: ArrayBuffer, from_s }; k is "a" or "b".
     One at a time: a decoded song is about 100 MB until its stretch is cut out. */
  let line = Promise.resolve();
  const make = (o, from, lengths = {}, base = "../player/") => { const p = line.then(() => build(o, from, lengths, base)); line = p.catch(() => {}); return p; };
  async function build(o, from, lengths, base) {
    const def = o.data.live.def, ctx = new OfflineAudioContext(2, Math.ceil(secs(def) * RATE), RATE), S = [];
    for (const k of ["a", "b"]) {
      const f = await from(k), buf = await ctx.decodeAudioData(f.part || await f.file.arrayBuffer());
      S.push(f.part ? part(buf, f.from_s) : cut(buf, span(def, k), lengths[k], (c, n, r) => new AudioBuffer({ numberOfChannels: c, length: n, sampleRate: r })));
    }
    return wav((await render(def, S, base, ctx)).buf);
  }
  /* The sound of a mix, from 4 bars before the second song comes in to 4 bars after the first is out. S: both stretches. Without ctx
     it is for a set (setplay.js): as loud as recorded, and with what the player says about it. */
  async function render(def, S, base = "../player/", ctx = null) {
    const c = ctx || new OfflineAudioContext(2, Math.ceil(secs(def) * RATE), RATE), p = await TcPlayer.create(c, base);
    await p.track(0, S[0].buf); await p.track(1, S[1].buf);
    const info = await p.mix(def, [S[0].from, S[1].from]); if (!ctx) await p.gain(1);
    await p.seek(info.start); await p.play();
    return { buf: await c.startRendering(), info };
  }
  window.TCMixFile = { span, cut, part, stretch, about, make, render };
})();
