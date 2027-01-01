export interface NoteBudSettings {
	llmModel: string;
	modelUrl: string;
}

export const DEFAULT_SETTINGS: NoteBudSettings = {
	llmModel: 'gemma4:e4b-it-qat',
	modelUrl: 'http://localhost:11434/v1',
};

export interface ChunkData {
	id: string;
	content: string;
	file: string; // filename for the file this chunk belongs to
	embedding?: number[]; // optional embedding vector
}

export interface ConnectionOutput {
	editorial: string[];
	connections: Array<{
		source_id: string;
		connection: string;
	}>;
}
