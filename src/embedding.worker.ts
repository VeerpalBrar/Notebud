import { pipeline, env, FeatureExtractionPipeline } from '@huggingface/transformers';

const EMBEDDING_MODEL_ID = 'onnx-community/embeddinggemma-300m-ONNX';

// Allow remote models so the library can download from Hugging Face on first run.
// Results are cached in the browser's Cache API for offline use after that.
env.allowRemoteModels = true;
env.useBrowserCache = true;

// Single-threaded: avoids SharedArrayBuffer requirement.
if (env.backends?.onnx?.wasm) {
    env.backends.onnx.wasm.numThreads = 1;
}

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

function getExtractor(): Promise<FeatureExtractionPipeline> {
    if (!extractorPromise) {
        extractorPromise = pipeline(
            'feature-extraction',
            EMBEDDING_MODEL_ID,
            { dtype: 'q8', device: 'cpu' }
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
            error: error instanceof Error ? error.message : String(error),
        });
    }
};
