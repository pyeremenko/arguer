import { runOutcome } from "@/lib/debate/engine";
import { streamWork } from "../../stream-work";

/** Estimates the outcome of the debate. */
export const POST = (_: Request, { params }: RouteContext<"/api/versions/[id]/outcome">) =>
  streamWork(params, runOutcome);
