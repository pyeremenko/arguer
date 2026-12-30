/**
 * The short list of models. "npm run setup:check" compares it with OpenRouter.
 * The prices are the highest that we accept, in USD for one million tokens.
 */
export type Model = { id: string; name: string; inputPrice: number; outputPrice: number };

const sonnet = { id: "anthropic/claude-sonnet-5.6", name: "Claude Sonnet 5.6", inputPrice: 2, outputPrice: 10 };
const sol = { id: "openai/gpt-6.2-sol", name: "GPT-6.2 Sol", inputPrice: 2, outputPrice: 10 };

/** Models that a persona can use. */
export const personaModels: Model[] = [
  sonnet,
  sol,
  { id: "google/gemini-4-hydrogen", name: "Gemini 4 Hydrogen", inputPrice: 1.5, outputPrice: 7.5 },
  { id: "qwen/qwen4-max", name: "Qwen4 Max", inputPrice: 1.5, outputPrice: 4.5 },
  // Its cheapest host trains on our texts, and the privacy setting of OpenRouter blocks that one.
  // So the limit must fit the private host, which costs more.
  { id: "mistralai/mistral-5-flash", name: "Mistral 5 Flash", inputPrice: 0.21, outputPrice: 0.6 },
  { id: "deepseek/deepseek-v4.1-flash-1214", name: "DeepSeek V4.1 Flash", inputPrice: 0.1, outputPrice: 0.4 },
];

export const defaultPersonaModels = [sonnet.id, sol.id] as const;

/** Opens and checks the debate, suggests personas and checks claims. Small and cheap. */
export const moderatorModel: Model = {
  id: "openai/gpt-6.1-terra", name: "GPT-6.1 Terra", inputPrice: 1, outputPrice: 5,
};

/** Estimates the outcome (P2.4). */
export const outcomeModel: Model = {
  id: "anthropic/claude-opus-5.6", name: "Claude Opus 5.6", inputPrice: 4, outputPrice: 20,
};

export const allModels = [...personaModels, moderatorModel, outcomeModel];

export function getModel(id: string): Model {
  const model = allModels.find((m) => m.id === id);
  if (!model) throw new Error(`Unknown model: ${id}`);
  return model;
}

/** Old debates can name a model that is not on the list any more. */
export const modelName = (id: string) => allModels.find((m) => m.id === id)?.name ?? id;
