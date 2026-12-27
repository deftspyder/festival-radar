// What a song file says about itself, read in the page: { title, artist, bpm, key }, each "" when it isn't there. Only the
// first part of the file is read. MP3, WAV and AIFF (ID3) and FLAC; other files give nothing. test_scan.py compares it with
// tower/owned.py read_tags, and keyOf with tower/measured.py key_of.
(function (root) {
  const NAMES = { TIT2: "title", TT2: "title", TPE1: "artist", TP1: "artist", TBPM: "bpm", TBP: "bpm", TKEY: "key", TKE: "key" };
  const VORBIS = { title: ["title"], artist: ["artist"], bpm: ["bpm", "tbpm", "tempo"], key: ["initialkey", "initial_key", "initial key", "tkey", "key"] };
  const bytes = async (b, a, n) => new Uint8Array(await b.slice(a, a + n).arrayBuffer()), str = (u) => String.fromCharCode(...u);
  const be = (u, i, n) => { let v = 0; for (let k = 0; k < n; k++) v = v * 256 + u[i + k]; return v; }, le = (u, i) => u[i] + u[i + 1] * 256 + u[i + 2] * 65536 + u[i + 3] * 16777216, seven = (u, i) => be([u[i] & 127, 0, 0, 0], 0, 1) * 2097152 + (u[i + 1] & 127) * 16384 + (u[i + 2] & 127) * 128 + (u[i + 3] & 127);
  const text = (u) => new TextDecoder(["latin1", "utf-16", "utf-16be", "utf-8"][u[0]] || "latin1").decode(u.subarray(1)).split("\0")[0].trim();
  function id3(u) {
    const out = {}, v = u[3], end = Math.min(u.length, 10 + seven(u, 6)), head = v === 2 ? 6 : 10; let i = 10;
    if (u[5] & 64) i += v === 4 ? seven(u, 10) : 4 + be(u, 10, 4);                     // an extended header
    while (i + head < end && u[i]) {
      const id = str(u.subarray(i, i + (v === 2 ? 3 : 4))), n = v === 2 ? be(u, i + 3, 3) : v === 4 ? seven(u, i + 4) : be(u, i + 4, 4), k = NAMES[id];
      if (k && n > 1 && i + head + n <= end && !out[k]) out[k] = text(u.subarray(i + head, i + head + n)); i += head + n;
    }
    return out;
  }
  function vorbis(u) {
    const all = {}, out = {}, d = new TextDecoder(); let i = 4 + le(u, 0), n = le(u, i); i += 4;
    for (; n-- > 0 && i + 4 <= u.length;) { const m = le(u, i), s = d.decode(u.subarray(i + 4, i + 4 + m)), e = s.indexOf("="), k = s.slice(0, e).toLowerCase(); if (e > 0 && !all[k]) all[k] = s.slice(e + 1).trim(); i += 4 + m; }
    for (const k in VORBIS) out[k] = VORBIS[k].map((x) => all[x]).find(Boolean) || ""; return out;
  }
  const BIG = 32 * 1048576;                     // a tag longer than this (cover art) is read only that far
  async function read(blob) {
    const none = { title: "", artist: "", bpm: "", key: "" }, h = await bytes(blob, 0, 12), start = str(h.subarray(0, 4)); let got = {};
    const tag = async (at) => { const x = await bytes(blob, at, 10); return str(x.subarray(0, 3)) === "ID3" ? id3(await bytes(blob, at, Math.min(BIG, 10 + seven(x, 6)))) : {}; };
    if (start.startsWith("ID3")) got = await tag(0);
    else if (start === "fLaC") for (let i = 4, last = false; !last && i < blob.size;) { const x = await bytes(blob, i, 4), n = be(x, 1, 3); last = x[0] > 127; if ((x[0] & 127) === 4) { got = vorbis(await bytes(blob, i + 4, n)); break; } i += 4 + n; }
    else if (start === "RIFF" || start === "FORM") for (let i = 12, k = 0; i + 8 < blob.size && k < 100; k++) { const x = await bytes(blob, i, 8), n = start === "RIFF" ? le(x, 4) : be(x, 4, 4); if (/^id3 $/i.test(str(x.subarray(0, 4)))) { got = await tag(i + 8); break; } i += 8 + n + n % 2; }
    return Object.assign(none, got);
  }
  // [the key as Syndicate writes it ("F#m"), its Camelot code] from any usual way of writing it, or [null, null]
  const MAJOR = { B: 1, "F#": 2, Gb: 2, "C#": 3, Db: 3, "G#": 4, Ab: 4, "D#": 5, Eb: 5, "A#": 6, Bb: 6, F: 7, C: 8, G: 9, D: 10, A: 11, E: 12 };
  const MINOR = { "G#": 1, Ab: 1, "D#": 2, Eb: 2, "A#": 3, Bb: 3, F: 4, C: 5, G: 6, D: 7, A: 8, E: 9, B: 10, "F#": 11, Gb: 11, "C#": 12, Db: 12 };
  function keyOf(t) {
    t = String(t || "").trim(); let m = /^0?([1-9]|1[0-2])\s*([ABDM])$/i.exec(t);
    if (m) { let n = +m[1], s = m[2].toUpperCase(); if (s === "D" || s === "M") { n = (n + 6) % 12 + 1; s = s === "M" ? "A" : "B"; } const T = s === "A" ? MINOR : MAJOR; return [Object.keys(T).find((k) => T[k] === n) + (s === "A" ? "m" : ""), n + s]; }
    m = /^([A-G])\s*([#b\u266f\u266d]?)\s*(m|min|minor|maj|major)?$/i.exec(t); if (!m) return [null, null];
    const minor = m[3] === "m" || /^min/i.test(m[3] || ""), a = { "\u266f": "#", "\u266d": "b", B: "b" }[m[2]] || m[2]; let note = m[1].toUpperCase() + a;
    note = { Cb: "B", "B#": "C", "E#": "F", Fb: "E" }[note] || note; const T = minor ? MINOR : MAJOR; return T[note] ? [note + (minor ? "m" : ""), T[note] + (minor ? "A" : "B")] : [null, null];
  }
  const api = { read, keyOf }; if (typeof module !== "undefined") module.exports = api; else root.TcTags = api;
})(typeof self !== "undefined" ? self : globalThis);
