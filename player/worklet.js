// The player in the page. Two parts, both in this file:
//   Maker   runs the player core and makes the sound, seconds before it is heard. It has a thread of its own (a worker), so heavy work
//           never keeps the sound, Pause or a jump waiting. Where a page can't have one, it runs on the browser's audio thread, a little at a time.
//   TcEngine, on the audio thread, only plays what is made, from a tape. Talks to player.js by messages.
const nothing = () => 0;
class Maker {
  constructor(module, rate, post) {
    const imports = {};
    for (const i of WebAssembly.Module.imports(module)) (imports[i.module] = imports[i.module] || {})[i.name] = nothing;     // the core uses no files, clock or console
    this.x = new WebAssembly.Instance(module, imports).exports;
    if (this.x._initialize) this.x._initialize();
    this.e = this.x.tce_create(rate);
    this.out = this.x.malloc(2 * 128 * 4);
    this.post = post; this.sec = Math.round(rate / 128); this.ms = 128000 / rate;
    this.ahead = 12 * this.sec;       // so far before it is heard
    this.state = "idle";              // "warm" (up, before it can go on), "make" (the sound), "swap" (gets another mix ready), "wait" (for its next place), "end" (all of it is made), "idle" (no mix)
    this.gen = 0;                     // which stretch of sound is being made: it counts on with every new place
    this.at = this.made = this.cut = 0;      // blocks of 128 samples: the one heard now, the next to be made, the one this stretch starts at
    this.beat = 0; this.moves = false;       // the beat it starts at; a new place was asked for while another mix is made ready
    this.decks = [null, null];        // the song each deck holds
    this.coming = this.next = null;   // a change of mix: the one the core is preparing or fading in, and the one after that
    this.done = null;                 // the change that is ready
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
  answer(id, value, error) { this.post({ k: "page", m: { id, value, error } }); }
  drop(which) {                                                             // it will never be heard: something newer came
    if (this[which]) this.answer(this[which].id, null);
    this[which] = null;
  }
  change() {                                                                // hands this.next to the core, unless that is busy fading one in
    const p = this.text(this.next.json), r = this.x.tce_change_mix(this.e, p);
    this.x.free(p);
    if (r === 2) return;
    if (r === 1) this.answer(this.next.id, undefined, this.error());
    this.drop("coming");
    if (r === 0) this.coming = this.next;
    this.next = null;
  }
  put({ p, length }, left, right, at) {
    const to = new Float32Array(this.x.memory.buffer, p, 2 * length);
    to.set(left, at); to.set(right, length + at);
  }
  start(gen, cut) {                                                         // the core has its new place: up to there in small steps, unheard
    this.gen = gen; this.cut = this.made = cut;
    this.state = this.state === "swap" ? "swap" : "warm"; this.moves = true;
  }
  on(m) {
    const x = this.x;
    if (m.at !== undefined) this.at = m.at;
    if (m.op === "tick") return;
    if (m.op === "close") { x.tce_destroy(this.e); this.e = 0; return; }
    if (m.op === "change") {
      this.drop("next");
      this.next = m;
      if (m.swap) this.swap();
      return this.change();
    }
    if (m.op === "swap") return this.swap();
    if (m.op === "track" || m.op === "mix") { this.state = "idle"; this.drop("coming"); this.drop("next"); this.done = null; }
    if (m.op === "track") {
      const [deck, left, right, at, length] = m.args, p = x.tce_track_buffer(this.e, deck, length);
      this.decks[deck] = p ? { id: m.id, p, length } : null;
      if (!p) return this.answer(m.id, null, "Not enough memory for this song.");
      this.put(this.decks[deck], left, right, at);
      return this.answer(m.id, m.id);
    }
    if (m.op === "more") {                                                  // more of the song a deck holds, also while it plays
      const [deck, song, left, right, at] = m.args, d = this.decks[deck], same = !!d && d.id === song;
      if (same) this.put(d, left, right, at);
      return this.answer(m.id, same);
    }
    if (m.op === "mix") {
      const p = this.text(m.args[0]), bad = x.tce_load_mix(this.e, p);
      x.free(p);
      if (bad) return this.answer(m.id, null, this.error());
      const info = this.mixInfo();
      if (!m.file) { this.place(m.gen, 0, info.start); this.start(m.gen, 0); }
      return this.answer(m.id, info);
    }
    if (m.op === "gain") m.gain === null ? x.tce_safe_gain(this.e) : x.tce_set_gain(this.e, m.gain);
    if (m.op === "goto" && this.state !== "idle") {                         // to a second of the mix, or to the beat a stretch starts at, in the mix it has now
      x.tce_play(this.e, 0);
      const s = m.seconds !== undefined ? m.seconds : x.tce_time_at(this.e, m.beat === null ? this.beat : m.beat);
      x.tce_seek(this.e, s);
      this.place(m.gen, m.cut, s); this.start(m.gen, m.cut);
    }
  }
  place(gen, cut, seconds) { this.beat = this.x.tce_beat_at(this.e, seconds); this.post({ k: "top", gen, cut, seconds, beat: this.beat }); }
  swap() { this.x.tce_play(this.e, 0); this.state = "swap"; this.moves = false; }
  process(n) {                                                              // the core's next block, in this.heard
    this.x.tce_process(this.e, this.out, this.out + 4 * 128, n);
    if (!this.heard || this.heard[0].buffer !== this.x.memory.buffer || this.heard[0].length !== n)      // the core's memory moves when it grows
      this.heard = [0, 1].map((c) => new Float32Array(this.x.memory.buffer, this.out + c * 4 * 128, n));
    if (this.coming && !this.x.tce_changing(this.e)) {                      // the new mix is what is heard from here
      this.done = { id: this.coming.id, value: this.mixInfo() };
      this.coming = null;
    }
    if (this.next) this.change();
  }
  get busy() { return this.state === "warm" || this.state === "swap" || this.state === "make" && this.made - this.at < this.ahead; }
  // One block of work. `block` gets what is made: (samples of the left and right side, seconds, beat, complete, a change that is heard from here)
  step(block) {
    const x = this.x;
    // ready: 1 = can go on, 2 = the first song and its effects have caught up too, which is worth waiting for while there is sound to play
    if (this.state === "warm") { const ok = x.tce_ready(this.e); if (ok === 2 || ok && this.cut - this.at < 0.15 * this.sec) { x.tce_play(this.e, 1); this.state = "make"; } }
    const does = this.state;
    this.process(128);
    if (does === "make") {
      const told = this.done; this.done = null; this.made++;
      if (!x.tce_playing(this.e)) this.state = "end";
      block(this.heard, x.tce_time(this.e), x.tce_beat(this.e), x.tce_ready(this.e) !== 1, told);
    } else if (does === "swap" && !this.coming && !this.next) {
      const told = this.done; this.done = null;
      if (told) { this.state = "wait"; this.post({ k: "moved", told }); }   // the tape says where it goes on
      else { this.post({ k: "stay" }); if (this.moves) this.state = "warm"; else { x.tce_play(this.e, 1); this.state = "make"; } }     // refused: the old one goes on
    }
  }
}

// ---- in a worker: as fast as it can, up to `ahead`, and between two portions it reads the messages
if (typeof registerProcessor !== "function") {
  self.onmessage = ({ data: { module, rate, port } }) => {
    const turn = new MessageChannel(), m = new Maker(module, rate, (d) => { flush(); port.postMessage(d); });
    let waiting = false, got = null, cost = 0.3;
    const flush = () => {
      if (!got || !got.n) return;
      const g = got, s = g.s.map((v) => v.slice(0, g.n * 128)); got = null;
      port.postMessage({ k: "made", gen: g.gen, n: g.n, s, at: g.at, whole: g.whole, end: m.state === "end", cost }, [s[0].buffer, s[1].buffer]);
    };
    const block = (heard, time, beat, whole, told) => {
      if (told) { flush(); port.postMessage({ k: "arrived", gen: m.gen, told }); }
      got = got || { gen: m.gen, n: 0, s: [new Float32Array(32 * 128), new Float32Array(32 * 128)], at: [], whole: [] };
      for (const c of [0, 1]) got.s[c].set(heard[c], got.n * 128);
      got.at.push(time, beat); got.whole.push(whole); got.n++;
    };
    const go = () => { if (!waiting && m.e && m.busy) { waiting = true; turn.port2.postMessage(0); } };
    turn.port1.onmessage = () => {
      waiting = false; if (!m.e) return;
      const t = performance.now(); let n = 0;
      do { m.step(block); n++; } while (m.busy && (!got || got.n < 32) && performance.now() - t < 20);
      if (m.state === "make") cost += ((performance.now() - t) / n / m.ms - cost) / 16;
      flush(); go();
    };
    port.onmessage = ({ data }) => { flush(); m.on(data); if (m.e) go(); else self.close(); };
    self.postMessage("ready");
  };
}

// ---- on the audio thread
if (typeof registerProcessor === "function") registerProcessor("tc-engine", class TcEngine extends AudioWorkletProcessor {
  constructor({ processorOptions: { module, file, apart } }) {
    super();
    this.file = file;                                                      // makes a file, not live sound: nothing to wait for
    this.sinceReport = 0;
    // Live sound comes from a tape (blocks of 128 samples), made up to 12 s before it is heard, so a phone that is a little too slow
    // for a while still plays on. With `keeps` the tape also holds what was heard: playing it again takes no work and no wait.
    this.sec = Math.round(sampleRate / 128);
    this.soon = this.least = Math.round(this.sec * 0.6);                          // a change of mix or loudness is heard about this much later
    this.keeps = false;
    this.tape = []; this.pool = [];                                         // pieces of a second
    this.whole = this.base = this.at = this.made = 0;                       // blocks: the first one that is kept, the next to be heard, the next to come
    this.top = 0; this.topBeat = null;                                      // where in the mix the tape starts, seconds and beat
    this.gen = 0;                                                           // the stretch of sound asked for last: what is still coming of an older one is too late
    this.fresh = null;                                                      // that stretch as long as it isn't on the tape yet, and the block where it belongs
    this.phase = "idle";                                                    // "on", "end" (the rest is on the tape), "idle" (no mix)
    this.changing = this.swapping = false;                                  // another mix is being made ready: at all, or instead of more of this one
    this.moved = null;                                                      // it is ready, but not on the tape yet
    this.arrived = [];                                                      // changes of mix that are on the tape but not heard yet
    this.runs = false;                                                      // asked to play
    this.dry = 1;                                                           // blocks to have before it sounds (again)
    this.spare = 0;                                                         // ms of work that may be done now, on this thread
    this.lag = 0;                                                           // ms that this thread is behind (behind())
    this.zero = null; this.left = 0; this.rests = 0;                        // the clock against the sound's time when it isn't behind, when it last stopped working, and how often it had nothing to do lately
    this.cost = 0.3;                                                        // the part of the time that making the sound takes, lately
    this.last = [0, 0];                                                     // the last sample heard, and what is left of it after a stop
    this.sounds = this.fading = false;
    this.fade = Math.round(sampleRate * 0.005);
    if (!apart) this.maker = new Maker(module, sampleRate, (m) => this.hear(m));
    this.port.onmessage = ({ data }) => {
      if (data.op === "maker") { this.apart = data.port; this.apart.onmessage = (m) => this.hear(m.data); } else this.on(data);
    };
  }
  say(m, transfer) { m.at = this.at; if (this.apart) this.apart.postMessage(m, transfer || []); else this.maker.on(m); }
  tell(m) { this.port.postMessage(m); }
  on(m) { this.does(m); this.left = Date.now(); }
  does({ id, op, args }) {
    const answer = (value) => this.tell({ id, value });
    if (op === "close") { this.say({ op }); this.closed = true; return; }
    if (op === "keep") { this.keeps = !!args[0]; return answer(true); }
    if (op === "change") {
      this.told(null);
      const swap = !this.file && (!this.runs || this.phase !== "on" || !!this.fresh || this.swapping || this.made - this.at > this.soon);
      this.changing = true; this.swapping = this.swapping || swap;
      return this.say({ op, id, json: args[0], swap: this.swapping });
    }
    if (op === "track" || op === "mix") { this.empty(0); this.told(null); this.phase = "idle"; this.runs = this.changing = this.swapping = false; this.fresh = null; this.gen++; }
    if (op === "track") return this.say({ op, id, args }, [args[1].buffer, args[2].buffer]);
    if (op === "more") return this.say({ op, id, args }, [args[2].buffer, args[3].buffer]);
    if (op === "mix") {
      if (!this.file) { this.phase = "on"; this.fresh = { cut: 0, got: [], n: 0 }; }
      return this.say({ op, id, args, gen: this.gen, file: this.file });
    }
    if (op === "play") {
      this.runs = !!args[0];
      if (this.file) this.maker.x.tce_play(this.maker.e, this.runs ? 1 : 0);
      else if (this.runs) this.dry = this.reserve(0.05);
      else if (this.changing) { if (!this.swapping) { this.swapping = true; this.say({ op: "swap" }); } }      // paused as a new mix comes in: goes on in the new one
      else this.settle();
    }
    if (op === "seek") this.jump(args[0]);
    if (op === "gain") {
      this.say({ op, gain: args[0] });
      if (!this.file && this.phase !== "idle" && !this.swapping) this.resume();
    }
    this.report();
    answer(true);
  }
  playing() { return this.file ? !!this.maker.x.tce_playing(this.maker.e) : this.runs; }
  report() {
    this.sinceReport = 0;
    const m = this.maker, [time, beat] = this.file ? [m.x.tce_time(m.e), m.x.tce_beat(m.e)] : this.place(this.at);
    this.tell({ time, beat: beat === null ? 0 : beat, playing: this.playing() });
  }
  // ---- what comes from the maker
  hear(m) {
    if (m.k === "page") {
      if (m.m.error && m.m.value === null && this.phase === "on" && !this.made && this.topBeat === null) this.phase = "idle";      // this mix can't be read
      return this.tell(m.m);
    }
    if (m.k === "moved") { this.changing = this.swapping = false; this.moved = m.told; return this.resume(); }
    if (m.k === "stay") { this.changing = this.swapping = false; if (!this.runs) this.settle(); return; }      // the mix stays as it was
    if (m.gen !== this.gen) return;
    if (m.k === "top") { if (this.fresh) { this.fresh.top = m.seconds; this.fresh.beat = m.beat; if (this.made === this.base) { this.top = m.seconds; this.topBeat = m.beat; this.report(); } } return; }
    if (m.k === "arrived") { this.changing = false; if (this.fresh) this.fresh.told = m.told; else this.arrived.push({ at: this.made, top: this.place(this.made)[0], told: m.told }); return; }
    this.cost = m.cost;
    if (this.fresh && !this.fresh.n && this.fresh.cut) {                      // the first of it. Not ready in time: a later moment
      if (this.runs && this.at > this.fresh.cut) { this.soon = Math.min(3 * this.sec, this.soon * 2); return this.resume(); }
      this.soon = Math.max(this.least, this.soon - (this.least >> 1));
    }
    if (this.fresh) { this.fresh.got.push(m); this.fresh.n += m.n; } else this.add(m, 0);
    if (m.end) this.phase = "end";
  }
  add(m, from) { for (let k = from; k < m.n; k++) this.store([m.s[0].subarray(k * 128, k * 128 + 128), m.s[1].subarray(k * 128, k * 128 + 128)], m.at[2 * k], m.at[2 * k + 1], m.whole[k]); }
  // The new stretch goes on the tape as soon as there is enough of it. What was there plays on until then, and fades over into it.
  adopt() {
    const f = this.fresh, old = this.made - this.at, there = f.cut + f.n - this.at;      // blocks left of the old, and of the new
    if (!f.n || there <= 0 || this.runs && this.phase !== "end" && there < Math.min(this.sec >> 2, old)) return;
    const from = Math.max(f.cut, this.at); let skip = from - f.cut, top = f.top;
    this.fresh = null;
    if (skip) { let k = skip - 1; for (const m of f.got) { if (k < m.n) { top = m.at[2 * k]; break; } k -= m.n; } }
    this.mend = old > 0 && this.made >= from + 10 ? 10 : 0;
    this.made = from;
    if (from === this.base) { this.top = top; if (!skip) this.topBeat = f.beat; }
    const m = this.moved || f.told; this.moved = null;
    if (m) this.arrived.push({ at: from, top, told: m });
    for (const g of f.got) { if (skip < g.n) this.add(g, skip); skip = Math.max(0, skip - g.n); }
    if (!this.runs) this.settle(true);
  }
  // While paused nothing is heard, so a change that is on the tape counts as heard
  settle(here) {
    if (!this.arrived.length) return;
    const l = this.arrived.splice(0), a = l[l.length - 1], on = here && a.at === this.at;
    if (on) { this.forget(a.at); this.top = a.top; this.whole = Math.max(this.whole, a.at); }
    l.forEach((v) => this.tell(v.told));
    if (!on) this.resume(); else this.report();
  }
  // ---- the tape
  piece(block) { return this.tape[Math.floor(block / this.sec)]; }
  place(block) {                                                            // where in the mix a block starts: seconds, beats
    const d = block > this.base && this.piece(block - 1), i = 2 * ((block - 1) % this.sec);
    return d ? [d.at[i], d.at[i + 1]] : [this.top, this.topBeat];
  }
  empty(seconds) {
    for (const a of this.arrived.splice(0)) this.tell(a.told);
    this.pool.push(...this.tape.filter(Boolean).splice(0, 14)); this.pool.length = Math.min(this.pool.length, 14);
    this.tape = []; this.whole = this.base = this.at = this.made = this.mend = 0;
    this.top = seconds; this.topBeat = null;
  }
  forget(block) {                                                           // what is before this block isn't needed any more
    if (block <= this.base) return;
    [this.top, this.topBeat] = this.place(block);
    for (let k = Math.floor(this.base / this.sec); k < Math.floor(block / this.sec); k++) { if (this.pool.length < 14) this.pool.push(this.tape[k]); this.tape[k] = null; }
    this.base = block; this.whole = Math.max(this.whole, block);
  }
  store(s, time, beat, whole) {
    const k = Math.floor(this.made / this.sec), i = this.made % this.sec;
    const d = this.tape[k] = this.tape[k] || this.pool.pop() || { s: [0, 1].map(() => new Float32Array(this.sec * 128)), at: new Float64Array(2 * this.sec) };
    for (let c = 0; c < 2; c++) {
      if (this.mend > 0) for (let j = 0, o = i * 128; j < 128; j++, o++) { const w = 1 - (this.mend - (j + 1) / 128) / 10; d.s[c][o] += (s[c][j] - d.s[c][o]) * w; }
      else d.s[c].set(s[c], i * 128);
    }
    if (this.mend > 0) this.mend--;
    d.at[2 * i] = time; d.at[2 * i + 1] = beat;
    this.made++;
    if (!whole) this.whole = this.made;                                     // after a jump, the first song may still be missing here
  }
  // The maker goes to another place, or goes on from one that is about to be heard: in another mix, or at another loudness
  ask(cut, where) {
    if (this.fresh && this.fresh.told) this.moved = this.moved || this.fresh.told;
    this.gen++; this.fresh = { cut, got: [], n: 0 }; this.phase = "on"; this.say({ op: "goto", gen: this.gen, cut, ...where });
  }
  jump(seconds) {
    if (this.file) return this.maker.x.tce_seek(this.maker.e, seconds);
    if (this.phase === "idle") return;
    this.dry = this.reserve(0.05);
    if (!this.swapping && !this.arrived.length && !this.fresh && seconds >= this.place(this.whole)[0] - 1e-3 && seconds < this.place(this.made)[0]) {      // it is on the tape
      let lo = this.whole, hi = this.made;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.place(mid)[0] <= seconds + 1e-3) lo = mid; else hi = mid; }
      this.at = lo; return;
    }
    this.empty(seconds); this.ask(0, { seconds });
  }
  resume() { const cut = this.runs ? Math.min(this.made, this.at + this.soon) : this.at; this.ask(cut, { beat: this.place(cut)[1] }); }
  told(value) { if (this.moved) this.tell({ id: this.moved.id, value }); this.moved = null; }                    // something newer came: it will never be heard
  // How far the sound's thread is behind. The browser asks for sound in turns that wait in line, and so do the messages of the page:
  // when the thread is behind, Pause or a new mix is heard that much later, and catching up takes long when it always works nearly all
  // of the time. Not behind means that it has nothing to do now and then; behind, one turn follows right after the other.
  behind() {
    const t = Date.now(), off = t - 1000 * currentTime;
    if (this.zero === null || off < this.zero) this.zero = off;
    this.rests = t - this.left >= 2 ? this.rests + 1 : Math.max(0, this.rests - 0.03);
    if (this.rests >= 3) { this.zero = off; this.rests = 0; }
    this.lag = off - this.zero;
  }
  // Only where the maker has no thread of its own. A phone's processor is slow for a moment now and then: when the work grows, or for no
  // reason we can see. Then the sound comes from the tape and less is made: 80% of the time at most is spent on it, 87% with less than
  // 3 s left, 92% as it runs out. When the thread falls behind (`lag`), much less, until it has caught up: when it was kept too busy, the
  // browser threw away sound that was already made (measured, 28 Dec 2026), could stay silent for seconds (29 Dec 2026), and Pause came
  // up to 8 s late (30 Dec 2026). Date.now counts whole milliseconds, which is right on average.
  work() {
    const m = this.maker, ms = 128000 / sampleRate, have = (this.made - this.at) / this.sec;
    const share = !this.runs ? 0.5 : have > 3 ? 0.8 : 0.92 - 0.05 * Math.min(1, have) ** 2;
    if (this.lag > 40) this.spare = Math.min(this.spare, 0);
    this.spare = Math.min(4, this.spare + share * Math.max(0.1, Math.min(1, 1.5 - this.lag / 60)) * ms);
    m.at = this.at;
    // Nothing left: then the next block is made at any price, as long as the thread isn't far behind yet.
    const must = () => this.runs && m.state === "make" && !this.fresh && this.made === this.at && this.dry === 1 && this.lag < 100;
    for (let k = 0; k < 3 && (this.spare > 0 || must()) && m.busy; k++) {
      const t = Date.now(), makes = m.state === "make";
      m.step((heard, time, beat, whole, told) => {
        if (told) this.hear({ k: "arrived", gen: m.gen, told });
        this.hear({ k: "made", gen: m.gen, n: 1, s: this.fresh ? heard.map((v) => v.slice()) : heard, at: [time, beat], whole: [whole], end: m.state === "end", cost: this.cost });
      });
      const took = Date.now() - t;
      this.spare = Math.max(-20, this.spare - took);
      if (makes) this.cost += (took / ms - this.cost) / 64;
    }
  }
  reserve(seconds) { return this.apart || this.cost > 0.4 ? Math.round(seconds * this.sec) : 1; }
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
    if (this.closed) return false;                                          // the browser may let go of it
    const n = out[0].length;
    if (this.file) {
      const m = this.maker; m.process(n);
      for (let c = 0; c < Math.min(2, out.length); c++) out[c].set(m.heard[c]);
      if (m.done) { this.tell(m.done); m.done = null; this.report(); }
    } else {
      this.behind();
      if (this.maker) this.work(); else if (this.runs && this.at % 16 === 0) this.say({ op: "tick" });
      if (this.fresh) this.adopt();
      const have = this.made - this.at, ended = this.phase === "end" && !this.fresh, plays = this.runs && have > 0 && (have >= this.dry || ended);
      if (plays) {
        const d = this.piece(this.at), i = this.at % this.sec * 128;
        for (let c = 0; c < out.length; c++) out[c].set(d.s[Math.min(c, 1)].subarray(i, i + n));
        this.at++; this.dry = 1;
        while (this.arrived.length && this.arrived[0].at < this.at) { const a = this.arrived.shift(); this.forget(a.at); this.top = a.top; this.whole = Math.max(this.whole, a.at); this.tell(a.told); this.report(); }
        if (!this.keeps || this.at - this.base > 90 * this.sec) this.forget(Math.max(this.base, this.at - (this.keeps ? 90 * this.sec : 0)));
      } else if (this.runs && !have) {
        if (ended || this.phase === "idle") this.runs = false;
        else this.dry = Math.max(this.dry, this.sounds && !this.fresh && this.made > this.base ? this.reserve(0.3) : 1);
      }
      this.soften(out, n, plays && (!ended || this.made > this.at));        // the last block may end halfway
    }
    if ((this.sinceReport += n) > sampleRate / 20) this.report();
    this.left = Date.now();
    return true;
  }
});
