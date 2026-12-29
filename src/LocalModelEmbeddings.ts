import { Embeddings } from '@langchain/core/embeddings';
import { App } from 'obsidian';

type PendingRequest = {
    resolve: (embedding: number[]) => void;
    reject: (error: Error) => void;
};

export class LocalModelEmbeddings extends Embeddings {
    private workerPromise: Promise<Worker> | null = null;
    private nextRequestId = 0;
    private pendingRequests = new Map<number, PendingRequest>();

    constructor(private app: App, private pluginDirectory: string) {
        super({});
    }

    private getWorker(): Promise<Worker> {
        if (!this.workerPromise) {
            this.workerPromise = this.createWorker();
        }
        return this.workerPromise;
    }

    private async createWorker(): Promise<Worker> {
        // Read the pre-built worker script from the plugin directory.
        // Using a Blob URL lets us spawn the worker from a string without
        // needing a file:// URL, which Obsidian's sandbox allows.
        const workerScriptPath = `${this.pluginDirectory}/embedding.worker.js`;
        const workerScript = await this.app.vault.adapter.read(workerScriptPath);
        const workerBlobUrl = URL.createObjectURL(
            new Blob([workerScript], { type: 'application/javascript' })
        );
        const worker = new Worker(workerBlobUrl);

        worker.onerror = (event: ErrorEvent) => {
            console.error('[EmbeddingWorker] Fatal worker error:', event.message, event);
            for (const [id, request] of this.pendingRequests.entries()) {
              request.reject(new Error(`Worker crashed: ${event.message}`));
              this.pendingRequests.delete(id);
            }
          };

        worker.onmessage = (event: MessageEvent<{ id: number; embedding?: number[]; error?: string }>) => {
            const { id, embedding, error } = event.data;
            const request = this.pendingRequests.get(id);
            if (!request) return;
            this.pendingRequests.delete(id);
            if (error) {
                request.reject(new Error(error));
            } else {
                request.resolve(embedding ?? []);
            }
        };

        return worker;
    }

    async embedQuery(text: string): Promise<number[]> {
        const worker = await this.getWorker();
        const requestId = this.nextRequestId++;

        return new Promise((resolve, reject) => {
            this.pendingRequests.set(requestId, { resolve, reject });
            worker.postMessage({ id: requestId, text });
        });
    }

    async embedDocuments(documents: string[]): Promise<number[][]> {
        return Promise.all(documents.map(document => this.embedQuery(document)));
    }

    terminate(): void {
        this.workerPromise?.then(worker => worker.terminate());
        this.workerPromise = null;
        this.pendingRequests.clear();
    }
}
