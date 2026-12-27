// One scanner, away from the page: the steps are player/scan.js, the network is Beat This! small, on the graphics chip or on
// one processor core. scanner.js starts it, and stops it to pause.
importScripts("../../player/scan.js");
const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
let net = null;
async function load(gpu) {
  importScripts(ORT + (gpu ? "ort.webgpu.min.js" : "ort.wasm.min.js"));
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = ORT;
  const q = await fetch("beat-small.onnx"); if (!q.ok) throw new Error("model file " + q.status);
  net = await ort.InferenceSession.create(new Uint8Array(await q.arrayBuffer()), { executionProviders: [gpu ? "webgpu" : "wasm"] });
  if (gpu) await infer(new Float32Array(1500 * 128), 1500);        // the first run is slow, and shows whether the chip can do it
}
async function infer(x, len) {
  const r = await net.run({ input_spectrogram: new ort.Tensor("float32", x, [1, len, 128]) }), a = { beat: await r.beat.getData(), downbeat: await r.downbeat.getData() };
  r.beat.dispose(); r.downbeat.dispose(); return a;
}
onmessage = async ({ data: d }) => {
  try { if (d.load) { await load(d.gpu); postMessage({ ready: true }); } else postMessage({ result: await scan(d.y, infer, (what, p) => postMessage({ what, p }), d.tag) }); }
  catch (e) { postMessage({ error: String(e) }); }
};
