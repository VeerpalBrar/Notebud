import { pipeline, env, FeatureExtractionPipeline } from '@huggingface/transformers';

const EMBEDDING_MODEL_ID = 'onnx-community/embeddinggemma-300m-ONNX';

env.allowRemoteModels = true;
env.useBrowserCache = true;
env.useWasmCache = true;

const HF_DIST = 'https://cdn.' + 'jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/';
const ORT_DIST = 'https://cdn.' + 'jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/';

if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.wasmPaths = {
    mjs: HF_DIST + 'ort-wasm-simd-threaded.jsep.mjs',
    wasm: ORT_DIST + 'ort-wasm-simd-threaded.jsep.wasm',
  };
}

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

function getExtractor(): Promise<FeatureExtractionPipeline> {
  if (!extractorPromise) {
    extractorPromise = pipeline(
      'feature-extraction',
      EMBEDDING_MODEL_ID,
      { dtype: 'q8', device: 'wasm' }
    ) as Promise<FeatureExtractionPipeline>;
  }
  return extractorPromise;
}

self.onmessage = async (event: MessageEvent<{ id: number; text: string }>) => {
  const { id, text } = event.data;
  try {
    const extractor = await getExtractor();
    const output = await extractor(text, { pooling: 'mean', normalize: true });
    self.postMessage({ id, embedding: Array.from(output.data as Float32Array) });
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? (error.stack || error.message) : String(error),
    });
  }
};
