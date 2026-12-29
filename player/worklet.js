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
    this.file = options.processorOptions.file;                             // makes a file, not live sound: nothing to wait for
    // Live sound is made up to 0.35 s before it is heard (stock). What is in stock: the samples, and where in the mix each block is.
    this.most = this.file ? 0 : Math.round(sampleRate * 0.35 / 128);
    this.stock = [0, 1].map(() => new Float32Array(this.most * 128));
    this.place = Array.from({ length: this.most }, () => ({ time: 0, beat: 0, plays: false }));
    this.first = this.have = 0;       // the next block to be heard, and how many there are
    this.runs = false;                  // playing, as far as anyone can hear
    this.spare = 0;                   // ms of work that may be done now
    this.cost = 0.3;                  // the part of the time that making the sound takes, lately
    this.arrived = [];                // changes of mix that are made but not heard yet
    this.last = [0, 0];               // the last sample heard, and what is left of it after a stop
    this.sounds = this.fading = false;
    this.fade = Math.round(sampleRate * 0.005);
    this.waiting = false;             // asked to play, but the core still warms up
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
      if (!this.runs) this.back();
      this.drop("next");
      this.next = { id, json: args[0] };
      return this.change();
    }
    if (op === "track" || op === "mix") { this.empty(); this.runs = this.waiting = false; this.drop("coming"); this.drop("next"); }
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
    if (op === "play") {
      if (!args[0] && this.arrived.length) this.empty();                    // paused as a new mix comes in: goes on in the new one
      this.play(!!args[0]);
      if (!args[0] && (this.coming || this.next)) this.back();
    }
    if (op === "seek") { const on = this.playing(); this.empty(); x.tce_play(this.e, 0); x.tce_seek(this.e, args[0]); this.play(on); }
    if (op === "gain") args[0] === null ? x.tce_safe_gain(this.e) : x.tce_set_gain(this.e, args[0]);
    this.report();
    answer(true);
  }
  // Starting at a new place takes a moment of work. Done at once it stops the sound of a slow phone, so the core does it in
  // small steps first (about 0.15 s) and then plays.
  play(on) {
    this.waiting = on && !this.file && !this.x.tce_ready(this.e);
    this.runs = on && !this.waiting;
    if (!on || !this.have || this.place[(this.first + this.have - 1) % this.most].plays) this.x.tce_play(this.e, this.runs ? 1 : 0);
  }
  playing() { return this.waiting || (this.most ? this.runs : !!this.x.tce_playing(this.e)); }
  report() {
    this.sinceReport = 0;
    const at = this.have ? this.place[this.first] : { time: this.x.tce_time(this.e), beat: this.x.tce_beat(this.e) };
    this.port.postMessage({ time: at.time, beat: at.beat, playing: this.playing() });
  }
  empty() {                                                                 // what is in stock won't be heard
    this.have = this.first = 0;
    for (const a of this.arrived.splice(0)) this.port.postMessage(a.told);
  }
  back() {                                                                  // paused before a change: it starts from what was heard last
    if (!this.have) return;
    const at = this.place[this.first].time;
    this.empty(); this.x.tce_seek(this.e, at);
  }
  make(n) {                                                                 // the core's next block, in this.heard
    this.x.tce_process(this.e, this.out, this.out + 4 * 128, n);
    if (!this.heard || this.heard[0].buffer !== this.x.memory.buffer || this.heard[0].length !== n)      // the core's memory moves when it grows
      this.heard = [0, 1].map((c) => new Float32Array(this.x.memory.buffer, this.out + c * 4 * 128, n));
    if (this.coming && !this.x.tce_changing(this.e)) {                      // the new mix is what is heard from here
      const told = { id: this.coming.id, value: this.mixInfo() };
      this.coming = null;
      if (this.runs && this.most) this.arrived.push({ after: this.have, told });
      else { this.port.postMessage(told); this.report(); }
    }
    if (this.next) this.change();
  }
  // A phone's processor is slow for a moment now and then: when the work grows, or for no reason we can see. Then the sound comes
  // from stock and less is made: 72% of the time at most is spent on it with a full stock, 86% as it runs out. The stock grows back
  // slowly, a fifth faster than it is used. The phone needs time for its own sound work: when it was kept too busy, the browser fell
  // behind and threw away sound that was already made (measured, 28 Dec 2026). Date.now counts whole milliseconds, which is right on average.
  // What it owes is capped (-20 ms): after half a minute of too much work the next start stayed silent for 24 s (a cheap phone, 29 Dec 2026).
  refill(n) {
    const x = this.x, ms = 1000 * n / sampleRate;
    this.spare = Math.min(4, this.spare + Math.min(0.86 - 0.14 * (this.have / this.most) ** 2, 1.2 * this.cost) * ms);
    for (let k = 0; k < 3 && this.have < this.most && x.tce_playing(this.e) && (!this.have || this.spare > 0); k++) {
      const t = Date.now(), at = (this.first + this.have) % this.most, place = this.place[at];
      this.make(n);
      for (const c of [0, 1]) this.stock[c].set(this.heard[c], at * 128);
      place.time = x.tce_time(this.e); place.beat = x.tce_beat(this.e); place.plays = !!x.tce_playing(this.e);
      this.have++;
      const took = Date.now() - t;
      this.spare = Math.max(-20, this.spare - took); this.cost += (took / ms - this.cost) / 64;
    }
  }
  // Sound that starts or stops from one sample to the next ticks. So a start comes up over 5 ms, and after a stop the last
  // sample dies away over about as long.
  soften(out, n) {
    const plays = this.runs, was = this.sounds;
    if (!plays && !was && !this.fading) return;
    let end = plays ? n : 0;                                                // where the sound stops in this block
    if (!plays && was) for (end = n; end && !out[0][end - 1] && !(out[1] && out[1][end - 1]); end--);
    if (plays && !was) this.up = 0;
    const down = Math.exp(-5 / this.fade);
    for (let c = 0; c < out.length; c++) {
      const o = out[c];
      if (this.up < this.fade) for (let i = 0; i < end; i++) o[i] *= Math.min(1, (this.up + i + 1) / this.fade);
      let v = end ? o[end - 1] : this.last[c];
      for (let i = end; i < n; i++) o[i] = v *= down;
      this.last[c] = v;
    }
    this.up += end;
    this.sounds = plays;
    this.fading = !plays && Math.max(...this.last.map(Math.abs)) > 1e-5;
  }
  process(inputs, [out]) {
    if (!this.e) return false;                                              // closed: the browser may let go of it
    const n = out[0].length;
    if (this.waiting) this.play(true);
    if (this.runs && this.most) {
      this.refill(n);
      if (this.have) {
        const at = this.first * 128;
        for (let c = 0; c < out.length; c++) out[c].set(this.stock[Math.min(c, 1)].subarray(at, at + n));
        this.runs = this.place[this.first].plays;
        this.first = (this.first + 1) % this.most; this.have--;
        for (const a of this.arrived) a.after--;
        while (this.arrived.length && this.arrived[0].after < 0) { this.port.postMessage(this.arrived.shift().told); this.report(); }
      } else this.runs = false;
    } else if (this.waiting && this.most) {                                 // warming up: some time left for the phone here too
      const ms = 1000 * n / sampleRate, t = Date.now();
      this.spare = Math.min(4, this.spare + 0.7 * ms);
      if (this.spare > 0) { this.make(n); this.spare = Math.max(-20, this.spare - (Date.now() - t)); }
    } else {
      this.make(n);
      for (let c = 0; c < Math.min(2, out.length); c++) out[c].set(this.heard[c]);
    }
    if (!this.file) this.soften(out, n);
    if ((this.sinceReport += n) > sampleRate / 20) this.report();
    return true;
  }
}
registerProcessor("tc-engine", TcEngine);
