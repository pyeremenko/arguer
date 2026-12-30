import type { Persona, Source } from "../../db/schema";
import type { ClaimsResult } from "./claims";
import type { InputChange } from "./inputs";
import type { OutcomeResult } from "./moderator";

/** Why a debate does not run. The texts are in messages/*.json, under "debate.reasons". */
export const statusReasons = [
  "turn_limit", "cost_limit", "user_limit", "user", "edited", "other_running",
  "moderator_agreement", "moderator_dead_end", "moderator_repetition",
  "model_busy", "model_no_credit", "model_unavailable", "model_timeout", "model_cut", "model_failed",
] as const;
export type StatusReason = (typeof statusReasons)[number];

export type ReplicaView = {
  id: string;
  number: number;
  author: "persona_a" | "persona_b" | "user";
  text: string;
  /** Set only when the user has edited the replica. */
  originalText: string | null;
  sources: Source[];
  model: string | null;
  status: "streaming" | "complete" | "failed";
  costUsd: number;
  /** The real cost is unknown, so this is the highest possible cost. */
  costIsEstimate: boolean;
};

export type OutcomeView = {
  id: string;
  lastReplicaNumber: number;
  model: string;
  /** A replica that it read was edited or removed later. */
  outdated: boolean;
  result: OutcomeResult;
};

export type ClaimCheckView = Omit<OutcomeView, "result"> & { result: ClaimsResult };

/** Everything the debate page shows. */
export type DebateView = {
  discussionId: string;
  versionId: string;
  versionNumber: number;
  /** Numbers of all versions of the discussion. */
  versionNumbers: number[];
  /** Inputs that differ from the version before. */
  changes: InputChange[];
  title: string;
  topic: string;
  language: string;
  personas: [Persona, Persona];
  maxWords: number;
  pauseAfter: number;
  costLimitUsd: number;
  spentUsd: number;
  /** All versions of the discussion together. */
  discussionSpentUsd: number;
  status: "ready" | "running" | "paused" | "ended";
  statusReason: StatusReason | null;
  /** A model works now. */
  busy: boolean;
  /** What the model does now. */
  working: "opening" | "replica" | "check" | "outcome" | "claims" | "suggest" | null;
  /** Why the moderator proposes to end the debate. */
  proposal: string | null;
  openingAngle: string | null;
  openingReason: string | null;
  replicas: ReplicaView[];
  /** The newest is first. */
  outcomes: OutcomeView[];
  /** The newest is first. */
  claimChecks: ClaimCheckView[];
};

export type StepEvent =
  | { type: "view"; view: DebateView }
  | { type: "text"; text: string }
  /** No outcome estimate or claim check was made. */
  | { type: "refused"; reason: StatusReason };
