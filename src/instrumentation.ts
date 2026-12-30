import type { Instrumentation } from "next";
import { errorText, log } from "@/lib/log";

/** Every server error that nobody caught. */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  log("ERROR", `${request.method} ${context.routePath} (${context.routeType}): ${errorText(error)}`);
};
