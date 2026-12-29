import { readEvents } from "../sse";
import { search } from "./cost";
import { getModel } from "./models";
import {
  emptyAnswer, ModelError, type CallModel, type ModelAnswer, type ModelErrorKind, type ModelRequest,
} from "./types";

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null;

export function requestBody(request: ModelRequest) {
  const { inputPrice, outputPrice } = getModel(request.model);
  return {
    model: request.model,
    instructions: request.instructions,
    input: request.input,
    stream: true,
    max_output_tokens: request.maxOutputTokens,
    reasoning: { effort: "low" },
    provider: {
      max_price: { prompt: String(inputPrice), completion: String(outputPrice) },
      ...(request.schema && { require_parameters: true }),
    },
    ...(request.schema && {
      text: { format: { type: "json_schema", strict: true, ...request.schema } },
    }),
    ...(request.webSearch && {
      tools: [{
        type: "openrouter:web_search",
        parameters: {
          engine: "exa",
          max_uses: search.maxUses,
          max_results: search.maxResults,
          max_total_results: search.maxResults,
          max_characters: search.maxCharacters,
        },
      }],
      max_tool_calls: search.maxUses,
    }),
  };
}

function kindOfStatus(status: number): ModelErrorKind {
  if (status === 402) return "no_credit";
  if (status === 408 || status === 504) return "timeout";
  if (status === 429 || status === 502 || status === 503 || status === 529) return "busy";
  if (status === 404) return "unavailable";
  return "failed";
}

/** The code is a number or a word, depending on where the error comes from. */
function kindOfCode(code: unknown): ModelErrorKind {
  if (Number(code)) return kindOfStatus(Number(code));
  return code === "rate_limit_exceeded" || code === "server_error" ? "busy" : "failed";
}

function addSource(answer: ModelAnswer, annotation: unknown) {
  if (!isObject(annotation) || annotation.type !== "url_citation") return;
  const url = URL.parse(String(annotation.url));
  if (!url || !/^https?:$/.test(url.protocol)) return;
  if (answer.sources.some((known) => known.url === url.href)) return;
  answer.sources.push({ url: url.href, title: String(annotation.title || url.hostname).slice(0, 300) });
}

function addUsage(answer: ModelAnswer, usage: unknown) {
  if (!isObject(usage)) return;
  const number = (value: unknown) => (typeof value === "number" && value >= 0 ? value : null);
  answer.costUsd = number(usage.cost);
  answer.inputTokens = number(usage.input_tokens);
  answer.outputTokens = number(usage.output_tokens);
}

export function createClient(
  apiKey: string,
  baseUrl = "https://openrouter.ai/api/v1",
): CallModel {
  return async (request, { onText, timeoutMs }) => {
    const answer = emptyAnswer();
    const signal = AbortSignal.timeout(timeoutMs);
    const fail = (kind: ModelErrorKind, message: string) => new ModelError(kind, message, answer);
    try {
      const response = await fetch(`${baseUrl}/responses`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(requestBody(request)),
        signal,
      });
      if (!response.ok || !response.body) {
        // OpenRouter does not charge for a request that it refuses.
        answer.costUsd = 0;
        throw fail(kindOfStatus(response.status), `HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`);
      }

      let ended = false;
      for await (const data of readEvents(response.body)) {
        if (data === "[DONE]") break;
        const event = JSON.parse(data) as Json;
        const result = isObject(event.response) ? event.response : {};
        switch (event.type) {
          case "response.output_text.delta":
            answer.text += String(event.delta);
            onText?.(String(event.delta));
            break;
          case "response.output_text.annotation.added":
            addSource(answer, event.annotation);
            break;
          case "response.output_item.done":
            if (isObject(event.item) && /web_search/.test(String(event.item.type))) answer.searches++;
            break;
          case "response.completed":
            addUsage(answer, result.usage);
            ended = true;
            break;
          case "response.incomplete":
            addUsage(answer, result.usage);
            throw fail("cut", `Incomplete: ${JSON.stringify(result.incomplete_details ?? null)}`);
          case "response.failed": {
            addUsage(answer, result.usage);
            const error = isObject(result.error) ? result.error : {};
            throw fail(kindOfCode(error.code), String(error.message ?? "failed"));
          }
          case "error":
            throw fail(kindOfCode(event.code), String(event.message ?? "error"));
        }
      }
      if (!ended) throw fail("failed", "The answer ended without a final event");
      if (!answer.text.trim()) throw fail("cut", "The answer is empty");
      return answer;
    } catch (error) {
      if (error instanceof ModelError) throw error;
      if (signal.aborted) throw fail("timeout", `No full answer in ${timeoutMs} ms`);
      throw fail("failed", (error as Error).message);
    }
  };
}
