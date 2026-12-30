// Tower Control's player in the browser. The same core as on the PC and Android (engine/core), so a mix sounds the same.
//   const p = await TcPlayer.create(audioContext, "engine/web/");
//   await p.track(0, bufferA); await p.track(1, bufferB); await p.mix(mixDefinition); p.play();
class TcPlayer {
  static async create(ctx, base = "", wasm = null) {
    const bytes = wasm || (await (await fetch(base + "dist/tc_engine.wasm")).arrayBuffer());
    const [module] = await Promise.all([WebAssembly.compile(bytes), ctx.audioWorklet.addModule(base + "worklet.js")]);
    const file = !!window.OfflineAudioContext && ctx instanceof OfflineAudioContext;
    return new TcPlayer(ctx, module, file ? null : await TcPlayer.maker(base, module, ctx.sampleRate));
  }
  // The heavy work gets a thread of its own, so it never keeps the sound waiting. Null when this page can't have one: then the sound's thread does it.
  static maker(base, module, rate) {
    return new Promise((yes) => {
      let w = null; const no = () => { if (w) w.terminate(); yes(null); }, late = setTimeout(no, 4000);
      try {
        w = new Worker(base + "worklet.js"); const c = new MessageChannel();
        w.onerror = () => { clearTimeout(late); no(); };
        w.onmessage = () => { clearTimeout(late); w.onerror = null; yes({ worker: w, port: c.port1 }); };
        w.postMessage({ module, rate, port: c.port2 }, [c.port2]);
      } catch (e) { clearTimeout(late); no(); }
    });
  }
  // The page's sound. Never faster than 48 kHz: a sound card set to 96 or 192 kHz would make the player do 2 to 16 times
  // the work for nothing (songs hold no more than 48 kHz here), which crackles. The browser converts on the way out.
  static context() {
    const C = window.AudioContext || window.webkitAudioContext, c = C ? new C() : null;
    if (!c || c.sampleRate <= 48000) return c;
    c.close();
    return new C({ sampleRate: 48000 });
  }
  constructor(ctx, module, maker = null) {
    this.node = new AudioWorkletNode(ctx, "tc-engine", { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { module, apart: !!maker, file: !!window.OfflineAudioContext && ctx instanceof OfflineAudioContext } });
    if (maker) { this.maker = maker.worker; this.node.port.postMessage({ op: "maker", port: maker.port }, [maker.port]); }
    this.time = this.beat = 0;
    this.playing = false;
    this.onupdate = null;
    this.info = null;
    this.waiting = new Map();
    this.next = 1;
    this.node.port.onmessage = ({ data }) => {
      if (data.id) {
        const w = this.waiting.get(data.id);
        this.waiting.delete(data.id);
        return data.error ? w.no(new Error(data.error)) : w.yes(data.value);
      }
      Object.assign(this, data);
      if (this.onupdate) this.onupdate(this);
    };
    this.node.connect(ctx.destination);
  }
  ask(op, args, transfer = []) {
    return new Promise((yes, no) => {
      const id = this.next++;
      this.waiting.set(id, { yes, no });
      this.node.port.postMessage({ id, op, args }, transfer);
    });
  }
  // deck 0 = the outgoing song, 1 = the incoming one. The buffer must be at the context's sample rate (decodeAudioData does that).
  // Only a stretch of the song so far: at = where the buffer's samples from `from` (to `to`) belong, length = of the whole song. What is
  // missing is silent until more() brings it. Resolves to what more() wants as `song`.
  track(deck, buffer, { from = 0, to = buffer.length, at = 0, length = buffer.length } = {}) {
    const [l, r] = this.cut(buffer, from, Math.min(to, from + length - at));
    return this.ask("track", [deck, l, r, at, length], [l.buffer, r.buffer]);
  }
  // The rest of a song, also while it plays: a little at a time, so the sound never waits for it. False when the deck holds another song by now.
  // Samples `from` to `to` of the buffer belong at `at` in the song.
  async more(deck, song, buffer, from, to, at = from) {
    for (let i = from; i < to; i += 16384) {
      const [l, r] = this.cut(buffer, i, Math.min(to, i + 16384));
      if (!await this.ask("more", [deck, song, l, r, at + i - from], [l.buffer, r.buffer])) return false;
    }
    return true;
  }
  cut(buffer, from, to) { return [0, 1].map((c) => buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1)).slice(from, to)); }
  // from: when a deck holds only part of its song, the second of the song its first sample is ([A, B], default the start).
  async mix(definition, from = [0, 0]) {
    this.info = await this.ask("mix", [this.text(definition, from)]);
    // One mix on its own never goes over full scale, also when a quiet B was turned up to match A. No limiter.
    await this.gain(null);
    return this.info;
  }
  // Another mix of the same two songs, without stopping: the old one plays on until the new one is ready and then takes
  // over from the same beat. Resolves to its info once it is heard, or to null when a newer one took its place.
  async change(definition, from = [0, 0]) {
    const info = await this.ask("change", [this.text(definition, from)]);
    if (info) this.info = info;
    return info;
  }
  text(definition, from) {
    const d = JSON.parse(JSON.stringify(definition));
    d.a.loop.start_s -= from[0];
    d.b.start_s -= from[1];
    return JSON.stringify(d).replace(/[\u0080-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  }
  play() { return this.ask("play", [true]); }
  pause() { return this.ask("play", [false]); }
  seek(seconds) { return this.ask("seek", [seconds]); }
  // Keep what was heard (up to 90 s, about 0.35 MB a second): playing it again starts at once and takes no work.
  keep(on = true) { return this.ask("keep", [on]); }
  // null: as loud as keeps the mix under full scale, worked out for each mix
  gain(g) { return this.ask("gain", [g]); }
  close() { this.node.disconnect(); this.node.port.postMessage({ op: "close" }); }
}
if (typeof window !== "undefined") window.TcPlayer = TcPlayer;
