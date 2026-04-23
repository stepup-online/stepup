import { chatWithOllama, chatForJson as chatForJsonRaw } from "./ollama";
import type { OllamaMessage, ChatOptions } from "./ollama";

export async function chatWithLocalAi(messages: OllamaMessage[], options: ChatOptions = {}) {
  const result = await chatWithOllama(messages, options);
  return result.content;
}

export async function chatForJson<T>(messages: OllamaMessage[], fallback: T, options: ChatOptions = {}) {
  return chatForJsonRaw(messages, fallback, options);
}
