// Tower Control's player in the browser. The same core as on the PC and Android (engine/core), so a mix sounds the same.
//   const p = await TcPlayer.create(audioContext, "engine/web/");
//   await p.track(0, bufferA); await p.track(1, bufferB); await p.mix(mixDefinition); p.play();
class TcPlayer {
  static async create(ctx, base = "", wasm = null) {
    const bytes = wasm || (await (await fetch(base + "dist/tc_engine.wasm")).arrayBuffer());
    const [module] = await Promise.all([WebAssembly.compile(bytes), ctx.audioWorklet.addModule(base + "worklet.js")]);
    return new TcPlayer(ctx, module);
  }
  constructor(ctx, module) {
    this.node = new AudioWorkletNode(ctx, "tc-engine", { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { module } });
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
  track(deck, buffer) {
    const l = buffer.getChannelData(0).slice(), r = buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1)).slice();
    return this.ask("track", [deck, l, r], [l.buffer, r.buffer]);
  }
  // from: when a deck holds only part of its song, the second of the song its first sample is ([A, B], default the start).
  async mix(definition, from = [0, 0]) {
    const d = JSON.parse(JSON.stringify(definition));
    d.a.loop.start_s -= from[0];
    d.b.start_s -= from[1];
    const s = JSON.stringify(d).replace(/[\u0080-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
    this.info = await this.ask("mix", [s]);
    // One mix on its own never goes over full scale, also when a quiet B was turned up to match A. No limiter.
    await this.gain(1 / (1 + Math.max(1, this.info.b_trim)));
    return this.info;
  }
  play() { return this.ask("play", [true]); }
  pause() { return this.ask("play", [false]); }
  seek(seconds) { return this.ask("seek", [seconds]); }
  gain(g) { return this.ask("gain", [g]); }
  close() { this.node.disconnect(); this.node.port.postMessage({ op: "close" }); }
}
if (typeof window !== "undefined") window.TcPlayer = TcPlayer;
