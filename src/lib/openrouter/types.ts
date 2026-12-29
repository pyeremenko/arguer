import type { Source } from "../../db/schema";

export type Message = { role: "user" | "assistant"; content: string };

export type ModelRequest = {
  model: string;
  instructions: string;
  input: Message[];
  maxOutputTokens: number;
  webSearch?: boolean;
  /** Asks for JSON that fits this schema. */
  schema?: { name: string; schema: Record<string, unknown> };
};

export type ModelAnswer = {
  text: string;
  sources: Source[];
  inputTokens: number | null;
  outputTokens: number | null;
  searches: number;
  /** null: OpenRouter did not say. */
  costUsd: number | null;
};

export type ModelErrorKind = "busy" | "no_credit" | "unavailable" | "timeout" | "cut" | "failed";

export class ModelError extends Error {
  constructor(
    readonly kind: ModelErrorKind,
    message: string,
    /** What came before the error, also the cost if it is known. */
    readonly partial: ModelAnswer,
  ) {
    super(message);
    this.name = "ModelError";
  }
}

export type CallOptions = { onText?: (piece: string) => void; timeoutMs: number };
/** Throws only ModelError. */
export type CallModel = (request: ModelRequest, options: CallOptions) => Promise<ModelAnswer>;

export const emptyAnswer = (): ModelAnswer => ({
  text: "", sources: [], inputTokens: null, outputTokens: null, searches: 0, costUsd: null,
});
