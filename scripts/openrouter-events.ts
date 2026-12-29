/** What the probe learns from one answer, whichever OpenRouter API made it. */
export type Answer = {
  text: string;
  sources: { url: string; title: string }[];
  /** null: OpenRouter did not say. */
  cost: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  error: string | null;
  /** How often each kind of event came. */
  events: Record<string, number>;
  /** The first event that carried a source, as it came. */
  sourceExample: unknown;
};

export function emptyAnswer(): Answer {
  return {
    text: "", sources: [], cost: null, inputTokens: null, outputTokens: null,
    error: null, events: {}, sourceExample: null,
  };
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null;

/** Finds sources at any depth, because the live format is not documented. */
function findSources(value: unknown, found: { url: string; title: string }[] = []) {
  if (Array.isArray(value)) for (const item of value) findSources(item, found);
  else if (isObject(value)) {
    if (value.type === "url_citation") {
      const citation = isObject(value.url_citation) ? value.url_citation : value;
      if (typeof citation.url === "string") {
        found.push({ url: citation.url, title: String(citation.title ?? "") });
      }
    } else for (const item of Object.values(value)) findSources(item, found);
  }
  return found;
}

export function addEvent(answer: Answer, data: string): void {
  if (data === "[DONE]") return;
  let event: Json;
  try {
    event = JSON.parse(data) as Json;
  } catch {
    answer.error = "An event is not JSON";
    return;
  }
  const response = isObject(event.response) ? event.response : undefined;
  const choice = Array.isArray(event.choices) ? (event.choices[0] as Json | undefined) : undefined;
  const delta = isObject(choice?.delta) ? choice.delta : undefined;

  const type = String(event.type ?? event.object ?? "unknown");
  answer.events[type] = (answer.events[type] ?? 0) + 1;

  if (typeof delta?.content === "string") answer.text += delta.content;
  if (type === "response.output_text.delta" && typeof event.delta === "string") answer.text += event.delta;

  const sources = findSources(event);
  if (sources.length) answer.sourceExample ??= event;
  for (const source of sources) {
    if (!answer.sources.some((known) => known.url === source.url)) answer.sources.push(source);
  }

  const usage = event.usage ?? response?.usage;
  if (isObject(usage)) {
    const number = (...keys: string[]) =>
      (keys.map((key) => usage[key]).find((v) => typeof v === "number") as number | undefined) ?? null;
    answer.cost = number("cost") ?? answer.cost;
    answer.inputTokens = number("input_tokens", "prompt_tokens") ?? answer.inputTokens;
    answer.outputTokens = number("output_tokens", "completion_tokens") ?? answer.outputTokens;
  }

  const error = event.error ?? response?.error;
  if (isObject(error)) answer.error = String(error.message ?? "unknown error");
  else if (type === "error") answer.error = String(event.message ?? "unknown error");
}
