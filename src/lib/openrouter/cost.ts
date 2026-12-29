import { getModel } from "./models";
import type { ModelRequest } from "./types";

// One search with three short results has a known maximum. The default engine of OpenRouter does not.
export const search = { maxUses: 1, maxResults: 3, maxCharacters: 2000, priceUsd: 0.007 };

/** One token for two bytes. Real text needs less in every language we offer. */
const mostTokens = (text: string) => Math.ceil(Buffer.byteLength(text) / 2);

/** The highest cost that this call can have. */
export function highestCostUsd(request: ModelRequest): number {
  const model = getModel(request.model);
  const prompt =
    500 +
    mostTokens(request.instructions) +
    mostTokens(JSON.stringify(request.schema ?? "")) +
    request.input.reduce((sum, message) => sum + mostTokens(message.content) + 10, 0);
  // With a search the model reads the prompt twice: before the search, and after it with the results.
  const searchTokens = 500 + Math.ceil((search.maxResults * search.maxCharacters * 3) / 2);
  const input = request.webSearch ? 2 * prompt + searchTokens : prompt;
  const cost =
    (input * model.inputPrice + request.maxOutputTokens * model.outputPrice) / 1_000_000 +
    (request.webSearch ? search.maxUses * search.priceUsd : 0);
  return Math.ceil(cost * 1_000_000) / 1_000_000;
}
