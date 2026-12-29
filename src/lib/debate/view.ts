import type { Persona, Source } from "../../db/schema";

/** Why a debate does not run. The texts are in messages/*.json, under "debate.reasons". */
export const statusReasons = [
  "turn_limit", "cost_limit", "user",
  "model_busy", "model_no_credit", "model_unavailable", "model_timeout", "model_cut", "model_failed",
] as const;
export type StatusReason = (typeof statusReasons)[number];

export type ReplicaView = {
  id: string;
  number: number;
  author: "persona_a" | "persona_b" | "user";
  text: string;
  sources: Source[];
  model: string | null;
  status: "streaming" | "complete" | "failed";
  costUsd: number;
  /** The real cost is unknown, so this is the highest possible cost. */
  costIsEstimate: boolean;
};

/** Everything the debate page shows. */
export type DebateView = {
  versionId: string;
  versionNumber: number;
  title: string;
  topic: string;
  language: string;
  personas: [Persona, Persona];
  maxWords: number;
  pauseAfter: number;
  costLimitUsd: number;
  spentUsd: number;
  status: "ready" | "running" | "paused" | "ended";
  statusReason: StatusReason | null;
  /** A model works now. */
  busy: boolean;
  openingAngle: string | null;
  openingReason: string | null;
  replicas: ReplicaView[];
};

export type StepEvent = { type: "view"; view: DebateView } | { type: "text"; text: string };
