import { env } from "../config/env";

type MessageRole = "system" | "user" | "assistant" | "tool";

export type OllamaMessage = {
  role: MessageRole;
  content: string;
  tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[];
};

export type OllamaModelInfo = {
  name: string;
  model: string;
  size: number;
  digest: string;
  details?: {
    family?: string;
    families?: string[] | null;
    parameter_size?: string;
    quantization_level?: string;
  };
};

export type EmbeddingResult = {
  embedding: number[];
};

function getBaseUrl() {
  return env.OLLAMA_HOST.replace(/\/$/, "");
}

export async function listOllamaModels(): Promise<OllamaModelInfo[]> {
  const res = await fetch(`${getBaseUrl()}/api/tags`, { method: "GET" });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Ollama list models failed (${res.status}). ${body}`);
  }
  const payload = (await res.json()) as { models?: OllamaModelInfo[] };
  return payload.models ?? [];
}

export async function pullOllamaModel(model: string) {
  const res = await fetch(`${getBaseUrl()}/api/pull`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: model, stream: false })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Ollama pull failed (${res.status}). ${body}`);
  }
  return res.json();
}

export async function deleteOllamaModel(model: string) {
  const res = await fetch(`${getBaseUrl()}/api/delete`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: model })
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Ollama delete failed (${res.status}). ${body}`);
  }
  return true;
}

export async function ollamaHealthCheck(): Promise<{ ok: boolean; version?: string; error?: string }> {
  try {
    const res = await fetch(`${getBaseUrl()}/api/version`, { method: "GET", signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const payload = (await res.json()) as { version?: string };
    return { ok: true, version: payload.version };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export type ChatOptions = {
  model?: string;
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  tools?: { type: "function"; function: { name: string; description: string; parameters: unknown } }[];
  stream?: boolean;
};

export async function chatWithOllama(messages: OllamaMessage[], options: ChatOptions = {}) {
  const model = options.model ?? env.OLLAMA_MODEL;
  const body: Record<string, unknown> = {
    model,
    stream: options.stream ?? false,
    messages
  };

  if (typeof options.temperature === "number") {
    body.options = { ...(body.options as object), temperature: options.temperature };
  }
  if (typeof options.topP === "number") {
    body.options = { ...(body.options as object), top_p: options.topP };
  }
  if (typeof options.maxTokens === "number") {
    body.options = { ...(body.options as object), num_predict: options.maxTokens };
  }
  if (options.tools && options.tools.length > 0) {
    body.tools = options.tools;
  }

  const response = await fetch(`${getBaseUrl()}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Ollama chat failed (${response.status}). ${text || "Check OLLAMA_HOST and model availability."}`);
  }

  const payload = (await response.json()) as {
    message?: {
      content?: string;
      tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[];
    };
    done?: boolean;
    eval_count?: number;
    prompt_eval_count?: number;
  };

  const content = payload.message?.content?.trim() ?? "";
  const toolCalls = payload.message?.tool_calls ?? [];

  return {
    content,
    toolCalls,
    metrics: {
      promptTokens: payload.prompt_eval_count ?? 0,
      completionTokens: payload.eval_count ?? 0
    }
  };
}

export async function chatForJson<T>(
  messages: OllamaMessage[],
  fallback: T,
  options: ChatOptions = {}
): Promise<T> {
  try {
    const result = await chatWithOllama(messages, options);
    const fencedMatch = result.content.match(/```json\s*([\s\S]*?)```/i);
    const raw = fencedMatch?.[1] ?? result.content;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function generateEmbeddings(texts: string[], options: { model?: string; concurrency?: number } = {}): Promise<number[][]> {
  const model = options.model ?? "nomic-embed-text";
  const concurrency = options.concurrency ?? 10;
  const embeddings: number[][] = new Array(texts.length);

  let index = 0;

  const worker = async () => {
    while (index < texts.length) {
      const currentIndex = index++;
      const text = texts[currentIndex];

      const res = await fetch(`${getBaseUrl()}/api/embeddings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt: text })
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`Ollama embeddings failed (${res.status}). ${body}`);
      }

      const payload = (await res.json()) as EmbeddingResult;
      embeddings[currentIndex] = payload.embedding;
    }
  };

  const workers = Array.from(
    { length: Math.min(concurrency, texts.length) },
    () => worker()
  );

  await Promise.all(workers);

  return embeddings;
}

export async function generateEmbedding(text: string, options: { model?: string } = {}) {
  const results = await generateEmbeddings([text], options);
  return results[0];
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function ollamaChat(prompt: string, options?: { model?: string; system?: string }): Promise<string> {
  const model = options?.model ?? env.OLLAMA_MODEL;
  const body: Record<string, unknown> = {
    model,
    prompt,
    stream: false
  };
  if (options?.system) {
    body.system = options.system;
  }

  const response = await fetch(`${getBaseUrl()}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Ollama generate failed (${response.status}). ${text || "Check OLLAMA_HOST and model availability."}`);
  }

  const payload = (await response.json()) as {
    response?: string;
  };

  const answer = payload.response?.trim();
  if (!answer) {
    throw new Error("Ollama returned an empty response.");
  }
  return answer;
}

export async function ollamaEmbed(text: string): Promise<number[]> {
  const response = await fetch(`${getBaseUrl()}/api/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.OLLAMA_MODEL,
      prompt: text
    })
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Ollama embeddings request failed (${response.status}). ${body || "Check OLLAMA_HOST, OLLAMA_MODEL, and that Ollama is running."}`);
  }

  const payload = (await response.json()) as {
    embedding?: number[];
  };

  if (!payload.embedding || !Array.isArray(payload.embedding)) {
    throw new Error("Ollama returned an invalid embedding.");
  }

  return payload.embedding;
}

export async function ollamaIsAvailable(): Promise<boolean> {
  const health = await ollamaHealthCheck();
  return health.ok;
}

export const ollamaService = {
  chat: ollamaChat,
  isAvailable: ollamaIsAvailable,
  embed: ollamaEmbed,
  listModels: listOllamaModels,
  pullModel: pullOllamaModel,
  deleteModel: deleteOllamaModel,
  healthCheck: ollamaHealthCheck,
  chatStructured: chatForJson
};
