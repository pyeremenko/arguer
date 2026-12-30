import { runStep } from "@/lib/debate/engine";
import { streamWork } from "../../stream-work";

/** Makes the next replica or the next check of the moderator. */
export const POST = (request: Request, { params }: RouteContext<"/api/versions/[id]/next">) => streamWork(request, params, runStep);
