import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { discussions, users, versions } from "../src/db/schema";
import { adminEmail, brokenEmail, databasePort, openRouterPort, unlistedEmail } from "./env";
import { brokenDiscussionId, userIds } from "./session";

// Started by Playwright: a database in memory, and a fake OpenRouter that never costs money.
// A word in the topic changes what the fake model does: SLOW, UNSAFE, SOURCES, AGREE.
// BUSY, GONE, NOCREDIT and BROKEN make the second replica fail one time.

type Body = { instructions: string; input: { role: string; content: string }[]; text?: { format: { name: string } } };
let calls = 0;
const failedTopics = new Set<string>();
const failures = { BUSY: 429, GONE: 404, NOCREDIT: 402, BROKEN: 0 };

const fake = createServer(async (request, response) => {
  if (request.url === "/health") return void response.end("ok");
  let raw = "";
  for await (const chunk of request) raw += chunk;
  const body = JSON.parse(raw) as Body;
  const topic = /Topic: (.*)/.exec(body.instructions + body.input[0].content)?.[1] ?? "";
  const send = (event: object) => response.write(`data: ${JSON.stringify(event)}\n\n`);
  const text = (delta: string) => send({ type: "response.output_text.delta", delta });
  const start = () => response.writeHead(200, { "Content-Type": "text/event-stream" });

  if (body.text) {
    start();
    if (topic.includes("SLOW")) await sleep(400);
    const point = (words: string, ...replicas: number[]) => ({ text: words, replicas });
    text(JSON.stringify({
      opening: { reason: "Because.", firstSpeaker: "B", openingAngle: "What matters most?" },
      check: { reason: "Both say the same.", verdict: topic.includes("AGREE") ? "agreement" : "go_on" },
      outcome: {
        moreConvincing: { persona: "B", ...point("Better examples.", 1) },
        agreements: [point("Both like facts.", 1, 2)], openPoints: [], strongestA: point("A strong point.", 2),
        strongestB: point("Another strong point.", 1), weakClaims: [point("A weak claim.", 1)],
        likelyOutcome: point("It depends.", 1, 2), confidence: "low", confidenceReason: "Few facts.",
      },
      claims: { claims: [{ text: "Coffee is a drink.", replicas: [1, 2] }, { text: "Tea is a rock.", replicas: [2] }] },
      suggestion: {
        first: { name: "Eva", role: "Nurse", pointOfView: "Yes, it helps." },
        second: { name: "Max", role: "Farmer", pointOfView: "No, it costs too much." },
      },
    }[body.text.format.name]));
  } else if (body.instructions.startsWith("You check one factual claim")) {
    start();
    text(body.input[0].content.includes("Tea") ? "REFUTED\nTea is a plant." : "SUPPORTED\nMany sources say so.");
    send({ type: "response.output_text.annotation.added", annotation: { type: "url_citation", url: "https://source.test/claim", title: "A claim source" } });
  } else {
    // The second replica fails one time.
    const failure = Object.entries(failures).find(([word]) => topic.includes(word));
    if (failure && body.input.length === 2 && !failedTopics.has(topic)) {
      failedTopics.add(topic);
      if (failure[1]) return void response.writeHead(failure[1]).end("{}");
      start();
      text("Half of a reply");
      await sleep(100);
      return void response.destroy();
    }
    start();
    // Repeats what the listener said since the last words of this persona.
    const mine = body.input.findLastIndex((message) => message.role === "assistant");
    const heard = body.input.slice(mine + 1)
      .flatMap(({ content }) => /^The listener says:\s+(.*)/.exec(content)?.[1] ?? []).join(" and ");
    const reply = topic.includes("UNSAFE")
      ? "Safe <script>window.hacked = 1</script> ![pic](https://evil.test/x.png) [bad](javascript:alert(1)) [good](https://good.test) end"
      : `Reply ${++calls} with **strong** words${heard ? ` about ${heard}` : ""}`;
    for (const word of reply.split(/(?<= )/)) {
      text(word);
      await sleep(topic.includes("SLOW") ? 400 : 10);
    }
    if (topic.includes("SOURCES")) {
      send({ type: "response.output_text.annotation.added", annotation: { type: "url_citation", url: "https://source.test/a", title: "A source" } });
    }
  }
  send({ type: "response.completed", response: { usage: { cost: 0.01, input_tokens: 10, output_tokens: 10 } } });
  response.end("data: [DONE]\n\n");
});

async function main() {
  const client = await PGlite.create();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "drizzle" });
  await db.insert(users).values(Object.entries(userIds).map(([email, id]) => ({ email, id, hasAccess: email !== unlistedEmail && email !== adminEmail })));
  const id = brokenDiscussionId;
  await db.insert(discussions).values({ id, ownerId: userIds[brokenEmail], title: "Broken" });
  await db.insert(versions).values({
    discussionId: id, number: 1, topic: "Broken", language: "en", personas: [null, null] as never,
    maxWords: 100, pauseAfter: 2, costLimitUsd: 1,
  });
  await new PGLiteSocketServer({ db: client, port: databasePort, host: "127.0.0.1", maxConnections: 20 }).start();
  fake.listen(openRouterPort, "127.0.0.1");
}
void main();
