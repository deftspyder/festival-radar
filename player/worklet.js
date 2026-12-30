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
    // Live sound comes from a tape (blocks of 128 samples): the core makes it up to 6 s before it is heard, so a phone that is a little
    // too slow for a while still plays on. With `keeps` the tape also holds what was heard: playing it again takes no work and no wait.
    this.sec = Math.round(sampleRate / 128);
    this.ahead = 6 * this.sec;
    this.soon = Math.round(this.sec * 0.5);                                 // a change of mix or loudness is heard about this much later
    this.keeps = false;
    this.tape = []; this.pool = [];                                         // pieces of a second
    this.whole = this.base = this.at = this.made = 0;                                    // blocks: the first one that is kept, the next to be heard, the next to be made
    this.top = 0;                     // where in the mix the tape starts, seconds
    this.core = "idle";               // what the core does: "warm" (up, before it can go on), "make" (the tape), "swap" (gets another mix ready), "end" (all of it is made), "idle" (no mix)
    this.cut = 0; this.mend = 0;      // the block it goes on from when it is warm, and how many blocks fade over from what was there
    this.runs = false;                // asked to play
    this.dry = 1;                     // blocks to have before it sounds (again)
    this.spare = 0;                   // ms of work that may be done now
    this.cost = 0.3;                  // the part of the time that making the sound takes, lately
    this.arrived = [];                // changes of mix that are made but not heard yet
    this.last = [0, 0];               // the last sample heard, and what is left of it after a stop
    this.sounds = this.fading = false;
    this.fade = Math.round(sampleRate * 0.005);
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
      if (!this.file && (!this.runs || this.core !== "make" || this.made - this.at > this.soon)) this.swap();
      return this.change();
    }
    if (op === "keep") { this.keeps = !!args[0]; return answer(true); }
    if (op === "track" || op === "mix") { this.empty(0); this.core = "idle"; this.runs = false; this.drop("coming"); this.drop("next"); }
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
      if (bad) return answer(null, this.error());
      this.empty(this.info("start")); if (!this.file) this.core = "warm";
      return answer(this.mixInfo());
    }
    if (op === "play") {
      this.runs = !!args[0];
      if (this.file) x.tce_play(this.e, this.runs ? 1 : 0);
      else if (this.runs) this.dry = this.reserve(0.05);
      else if (this.coming || this.next) this.swap();                       // paused as a new mix comes in: goes on in the new one
      else if (this.arrived.length) { this.arrived.splice(0).forEach((a) => this.port.postMessage(a.told)); this.resume(); }
    }
    if (op === "seek") this.jump(args[0]);
    if (op === "gain") {
      args[0] === null ? x.tce_safe_gain(this.e) : x.tce_set_gain(this.e, args[0]);
      if (this.made > this.at && this.core !== "swap") this.resume();
    }
    this.report();
    answer(true);
  }
  playing() { return this.file ? !!this.x.tce_playing(this.e) : this.runs; }
  report() {
    this.sinceReport = 0;
    const [time, beat] = this.file ? [this.x.tce_time(this.e), this.x.tce_beat(this.e)] : this.place(this.at);
    this.port.postMessage({ time, beat, playing: this.playing() });
  }
  // ---- the tape
  piece(block) { return this.tape[Math.floor(block / this.sec)]; }
  place(block) {                                                            // where in the mix a block starts: seconds, beats
    const d = block > this.base && this.piece(block - 1), i = 2 * ((block - 1) % this.sec);
    return d ? [d.at[i], d.at[i + 1]] : [this.top, this.topBeat];
  }
  empty(seconds) {
    for (const a of this.arrived.splice(0)) this.port.postMessage(a.told);
    this.pool.push(...this.tape.filter(Boolean).splice(0, 8)); this.pool.length = Math.min(this.pool.length, 8);
    this.tape = []; this.whole = this.base = this.at = this.made = this.cut = this.mend = 0;
    this.top = seconds; this.topBeat = this.x.tce_beat_at(this.e, seconds);
  }
  forget(block) {                                                           // what is before this block isn't needed any more
    if (block <= this.base) return;
    [this.top, this.topBeat] = this.place(block);
    for (let k = Math.floor(this.base / this.sec); k < Math.floor(block / this.sec); k++) { if (this.pool.length < 8) this.pool.push(this.tape[k]); this.tape[k] = null; }
    this.base = block; this.whole = Math.max(this.whole, block);
  }
  store(n) {
    const k = Math.floor(this.made / this.sec), i = this.made % this.sec, x = this.x;
    const d = this.tape[k] = this.tape[k] || this.pool.pop() || { s: [0, 1].map(() => new Float32Array(this.sec * 128)), at: new Float64Array(2 * this.sec) };
    for (let c = 0; c < 2; c++) {
      if (this.mend > 0) for (let j = 0, o = i * 128; j < n; j++, o++) { const w = 1 - (this.mend - (j + 1) / n) / 10; d.s[c][o] += (this.heard[c][j] - d.s[c][o]) * w; }
      else d.s[c].set(this.heard[c], i * 128);
    }
    if (this.mend > 0) this.mend--;
    d.at[2 * i] = x.tce_time(this.e); d.at[2 * i + 1] = x.tce_beat(this.e);
    this.made++;
    if (x.tce_ready(this.e) === 1) this.whole = this.made;                  // after a jump, the first song may still be missing here
  }
  jump(seconds) {
    if (this.file) return this.x.tce_seek(this.e, seconds);
    this.dry = this.reserve(0.05);
    if (this.core !== "swap" && !this.arrived.length && this.core !== "warm" && seconds >= this.place(this.whole)[0] - 1e-3 && seconds < this.place(this.made)[0]) {      // it is on the tape
      let lo = this.whole, hi = this.made;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.place(mid)[0] <= seconds + 1e-3) lo = mid; else hi = mid; }
      this.at = lo; return;
    }
    this.empty(seconds);
    this.x.tce_play(this.e, 0); this.x.tce_seek(this.e, seconds);
    if (this.core !== "swap" && this.core !== "idle") this.core = "warm";
  }
  swap() { this.x.tce_play(this.e, 0); this.core = "swap"; this.mend = 0; this.told(null); }                     // what is on the tape plays on meanwhile
  told(top) {                                                               // the change that is ready: the page hears of it
    const m = this.moved; this.moved = null;
    if (m && top !== null) this.arrived.push({ at: this.made, top, told: m });
    else if (m) this.port.postMessage({ id: m.id, value: null });
  }
  // The core goes on from a place that is about to be heard, at the same beat: in another mix, or at another loudness
  resume() {
    this.cut = this.runs ? Math.min(this.made, this.at + this.soon) : this.at;
    this.x.tce_play(this.e, 0); this.x.tce_seek(this.e, this.x.tce_time_at(this.e, this.place(this.cut)[1]));
    this.core = "warm";
  }
  // Starting at a new place takes a moment of work. Done at once it stops the sound of a slow phone, so the core does it in
  // small steps first (about 0.15 s of sound) and then goes on.
  warmed() {
    if (this.at > this.cut) { this.soon = Math.min(3 * this.sec, this.soon * 2); return this.resume(); }      // not ready in time: a later moment
    this.mend = this.runs && this.made >= this.cut + 10 && this.cut > this.at ? 10 : 0;
    this.made = this.cut;
    const top = this.x.tce_time(this.e);
    this.told(top);
    if (!this.runs) for (const a of this.arrived.splice(0)) { this.forget(this.cut); this.top = top; this.whole = this.cut; this.port.postMessage(a.told); }
    this.x.tce_play(this.e, 1); this.core = "make";
  }
  make(n) {                                                                 // the core's next block, in this.heard
    this.x.tce_process(this.e, this.out, this.out + 4 * 128, n);
    if (!this.heard || this.heard[0].buffer !== this.x.memory.buffer || this.heard[0].length !== n)      // the core's memory moves when it grows
      this.heard = [0, 1].map((c) => new Float32Array(this.x.memory.buffer, this.out + c * 4 * 128, n));
    if (this.coming && !this.x.tce_changing(this.e)) {                      // the new mix is what is heard from here
      const told = { id: this.coming.id, value: this.mixInfo() };
      this.coming = null;
      if (this.file) { this.port.postMessage(told); this.report(); }
      else if (this.core === "swap") this.moved = told;
      else this.arrived.push({ at: this.made, top: this.x.tce_time(this.e), told });
    }
    if (this.next) this.change();
  }
  // A phone's processor is slow for a moment now and then: when the work grows, or for no reason we can see. Then the sound comes
  // from the tape and less is made: 78% of the time at most is spent on it, 86% as the tape runs out. The tape grows
  // slowly, by a third faster than it is used. The phone needs time for its own sound work: when it was kept too busy, the browser fell
  // behind and threw away sound that was already made (measured, 28 Dec 2026), and could stay silent for seconds after it (29 Dec 2026). So
  // never more than that: when the tape has run out all the same, it waits a moment for more. Date.now counts whole milliseconds, which is right on average.
  work(n) {
    const x = this.x, ms = 1000 * n / sampleRate, low = Math.min(1, (this.made - this.at) / (0.35 * this.sec));
    this.spare = Math.min(4, this.spare + (this.runs ? Math.min(0.86 - 0.08 * low * low, low < 1 ? 1 : 1.3 * this.cost) : 0.5) * ms);
    for (let k = 0; k < 3 && this.spare > 0 && this.core !== "idle" && this.core !== "end"; k++) {
      const does = this.core;
      if (does === "make" && this.made - this.at >= this.ahead) break;
      // ready: 1 = can go on, 2 = the first song and its effects have caught up too, which is worth waiting for while the tape plays
      if (does === "warm") { const ok = x.tce_ready(this.e); if (ok === 2 || ok && this.cut - this.at < 0.15 * this.sec) { this.warmed(); continue; } }
      const t = Date.now();
      this.make(n);
      if (does === "make") {
        this.store(n);
        if (!x.tce_playing(this.e)) this.core = "end";
      } else if (does === "swap" && !this.coming && !this.next) {
        if (!this.moved) { x.tce_play(this.e, 1); this.core = "make"; }     // refused: the old one goes on
        else this.resume();
      }
      const took = Date.now() - t;
      this.spare = Math.max(-20, this.spare - took);
      if (does === "make") this.cost += (took / ms - this.cost) / 64;
    }
  }
  reserve(seconds) { return this.cost > 0.4 ? Math.round(seconds * this.sec) : 1; }
  // Sound that starts or stops from one sample to the next ticks. So a start comes up over 5 ms, and after a stop the last
  // sample dies away over about as long.
  soften(out, n, plays) {
    const was = this.sounds;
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
    if (this.file) {
      this.make(n);
      for (let c = 0; c < Math.min(2, out.length); c++) out[c].set(this.heard[c]);
    } else {
      this.work(n);
      const have = this.made - this.at, plays = this.runs && have > 0 && (have >= this.dry || this.core === "end");
      if (plays) {
        const d = this.piece(this.at), i = this.at % this.sec * 128;
        for (let c = 0; c < out.length; c++) out[c].set(d.s[Math.min(c, 1)].subarray(i, i + n));
        this.at++; this.dry = 1;
        while (this.arrived.length && this.arrived[0].at < this.at) { const a = this.arrived.shift(); this.forget(a.at); this.top = a.top; this.whole = Math.max(this.whole, a.at); this.port.postMessage(a.told); this.report(); }
        if (!this.keeps || this.at - this.base > 90 * this.sec) this.forget(Math.max(this.base, this.at - (this.keeps ? 90 * this.sec : 0)));
      } else if (this.runs && !have) { if (this.core === "end" || this.core === "idle") this.runs = false; else this.dry = Math.max(this.dry, this.sounds && this.core === "make" && this.made > this.base ? this.reserve(0.3) : 1); }
      this.soften(out, n, plays && (this.core !== "end" || this.made > this.at));      // the last block may end halfway
    }
    if ((this.sinceReport += n) > sampleRate / 20) this.report();
    return true;
  }
}
registerProcessor("tc-engine", TcEngine);
