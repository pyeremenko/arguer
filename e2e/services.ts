import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { users } from "../src/db/schema";
import { databasePort, openRouterPort } from "./env";
import { userIds } from "./session";

// Started by Playwright: a database in memory, and a fake OpenRouter that never costs money.
// A word in the topic changes what the fake model does: SLOW, UNSAFE, SOURCES, BUSY.

type Body = { instructions: string; input: { content: string }[]; text?: unknown };
let calls = 0;
const busyTopics = new Set<string>();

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
    text(JSON.stringify({ reason: "Because.", firstSpeaker: "B", openingAngle: "What matters most?" }));
  } else {
    // The second replica fails one time.
    if (topic.includes("BUSY") && body.input.length === 2 && !busyTopics.has(topic)) {
      busyTopics.add(topic);
      return void response.writeHead(429).end("{}");
    }
    start();
    const reply = topic.includes("UNSAFE")
      ? "Safe <script>window.hacked = 1</script> ![pic](https://evil.test/x.png) [bad](javascript:alert(1)) [good](https://good.test) end"
      : `Reply ${++calls} with **strong** words`;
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
  await db.insert(users).values(Object.entries(userIds).map(([email, id]) => ({ email, id })));
  await new PGLiteSocketServer({ db: client, port: databasePort, host: "127.0.0.1", maxConnections: 20 }).start();
  fake.listen(openRouterPort, "127.0.0.1");
}
void main();
