export const streamTestWords = 120;

/** Two words closer than this arrived together: the server leaves a full second between them. */
const togetherMs = 200;

export type StreamVerdict =
  | { kind: "live"; longest: number }
  | { kind: "buffered"; together: number }
  | { kind: "interrupted"; count: number };

/** arrivals: the time of each word in milliseconds. */
export function judgeStream(arrivals: number[], total: number): StreamVerdict {
  if (arrivals.length < total) return { kind: "interrupted", count: arrivals.length };
  const gaps = arrivals.slice(1).map((time, i) => time - arrivals[i]);
  const together = gaps.filter((gap) => gap < togetherMs).length;
  // A few close pairs are normal network noise.
  if (together > total * 0.05) return { kind: "buffered", together };
  return { kind: "live", longest: Math.round(Math.max(0, ...gaps) / 100) / 10 };
}
