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
  on({ id, op, args }) {
    const x = this.x, answer = (value, error) => this.port.postMessage({ id, value, error });
    if (op === "close") { x.tce_destroy(this.e); this.e = 0; return; }
    if (op === "track") {
      const [deck, left, right] = args, n = left.length, p = x.tce_track_buffer(this.e, deck, n);
      if (!p) return answer(null, "Not enough memory for this song.");
      const to = new Float32Array(x.memory.buffer, p, 2 * n);
      to.set(left); to.set(right, n);
      return answer(true);
    }
    if (op === "mix") {
      const p = this.text(args[0]), bad = x.tce_load_mix(this.e, p);
      x.free(p);
      if (bad) {
        const b = new Uint8Array(x.memory.buffer, x.tce_error(this.e));
        let s = "";
        for (let i = 0; b[i]; i++) s += String.fromCharCode(b[i]);
        return answer(null, s);
      }
      const v = {};
      for (const k of ["start", "end", "overlap_s", "nudge_ms", "b_trim", "keylock_latency_ms"]) v[k] = this.info(k);
      return answer(v);
    }
    if (op === "play") x.tce_play(this.e, args[0] ? 1 : 0);
    if (op === "seek") x.tce_seek(this.e, args[0]);
    if (op === "gain") x.tce_set_gain(this.e, args[0]);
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
    if ((this.sinceReport += n) > sampleRate / 20) this.report();
    return true;
  }
}
registerProcessor("tc-engine", TcEngine);
