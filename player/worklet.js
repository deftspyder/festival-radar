// Runs the player core on the browser's audio thread. Talks to player.js by messages.
class TcEngine extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const nothing = () => 0;
    const imports = {};
    for (const i of WebAssembly.Module.imports(options.processorOptions.module))
      (imports[i.module] = imports[i.module] || {})[i.name] = nothing;     // the core uses no files, clock or console
    this.x = new WebAssembly.Instance(options.processorOptions.module, imports).exports;
    if (this.x._initialize) this.x._initialize();
    this.e = this.x.tce_create(sampleRate);
    this.out = this.x.malloc(2 * 128 * 4);
    this.sinceReport = 0;
    this.decks = [null, null];        // the song each deck holds
    this.coming = this.next = null;   // a change of mix: the one the core is preparing or fading in, and the one after that
    this.port.onmessage = (m) => this.on(m.data);
  }
  text(s) {                                                                 // JSON escaped to ASCII by player.js
    const p = this.x.malloc(s.length + 1), b = new Uint8Array(this.x.memory.buffer, p, s.length + 1);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    b[s.length] = 0;
    return p;
  }
  info(name) {
    const p = this.text(name), v = this.x.tce_info(this.e, p);
    this.x.free(p);
    return v;
  }
  error() {
    const b = new Uint8Array(this.x.memory.buffer, this.x.tce_error(this.e));
    let s = "";
    for (let i = 0; b[i]; i++) s += String.fromCharCode(b[i]);
    return s;
  }
  mixInfo() {
    const v = {};
    for (const k of ["start", "end", "overlap_s", "nudge_ms", "b_trim", "keylock_latency_ms"]) v[k] = this.info(k);
    return v;
  }
  drop(which) {                                                             // it will never be heard: something newer came
    if (this[which]) this.port.postMessage({ id: this[which].id, value: null });
    this[which] = null;
  }
  change() {                                                                // hands this.next to the core, unless that is busy fading one in
    const p = this.text(this.next.json), r = this.x.tce_change_mix(this.e, p);
    this.x.free(p);
    if (r === 2) return;
    if (r === 1) this.port.postMessage({ id: this.next.id, error: this.error() });
    this.drop("coming");
    if (r === 0) this.coming = this.next;
    this.next = null;
  }
  put({ p, length }, left, right, at) {
    const to = new Float32Array(this.x.memory.buffer, p, 2 * length);
    to.set(left, at); to.set(right, length + at);
  }
  on({ id, op, args }) {
    const x = this.x, answer = (value, error) => this.port.postMessage({ id, value, error });
    if (op === "close") { x.tce_destroy(this.e); this.e = 0; return; }
    if (op === "change") {
      this.drop("next");
      this.next = { id, json: args[0] };
      return this.change();
    }
    if (op === "track" || op === "mix") { this.drop("coming"); this.drop("next"); }
    if (op === "track") {
      const [deck, left, right, at, length] = args, p = x.tce_track_buffer(this.e, deck, length);
      this.decks[deck] = p ? { id, p, length } : null;
      if (!p) return answer(null, "Not enough memory for this song.");
      this.put(this.decks[deck], left, right, at);
      return answer(id);
    }
    if (op === "more") {                                                    // more of the song a deck holds, also while it plays
      const [deck, song, left, right, at] = args, d = this.decks[deck], same = !!d && d.id === song;
      if (same) this.put(d, left, right, at);
      return answer(same);
    }
    if (op === "mix") {
      const p = this.text(args[0]), bad = x.tce_load_mix(this.e, p);
      x.free(p);
      return bad ? answer(null, this.error()) : answer(this.mixInfo());
    }
    if (op === "play") x.tce_play(this.e, args[0] ? 1 : 0);
    if (op === "seek") x.tce_seek(this.e, args[0]);
    if (op === "gain") args[0] === null ? x.tce_safe_gain(this.e) : x.tce_set_gain(this.e, args[0]);
    this.report();
    answer(true);
  }
  report() {
    this.sinceReport = 0;
    this.port.postMessage({ time: this.x.tce_time(this.e), beat: this.x.tce_beat(this.e), playing: !!this.x.tce_playing(this.e) });
  }
  process(inputs, [out]) {
    if (!this.e) return false;                                              // closed: the browser may let go of it
    const n = out[0].length;
    this.x.tce_process(this.e, this.out, this.out + 4 * 128, n);
    out[0].set(new Float32Array(this.x.memory.buffer, this.out, n));
    if (out[1]) out[1].set(new Float32Array(this.x.memory.buffer, this.out + 4 * 128, n));
    if (this.coming && !this.x.tce_changing(this.e)) {                      // the new mix is what is heard now
      this.port.postMessage({ id: this.coming.id, value: this.mixInfo() });
      this.coming = null;
      this.report();
    }
    if (this.next) this.change();
    if ((this.sinceReport += n) > sampleRate / 20) this.report();
    return true;
  }
}
registerProcessor("tc-engine", TcEngine);
