import assert from "node:assert/strict";
import { test } from "node:test";
import { errorText } from "./log";

test("a database error does not show the query or the texts of the user", () => {
  const error = new Error("Failed query: insert ... params: secret text", { cause: new Error("connection refused") });
  assert.equal(errorText(error), "Database: connection refused");
  assert.equal(errorText(new Error("Failed query: secret")), "Database: query failed");
  assert.equal(errorText(new Error("Other")), "Other");
  assert.equal(errorText("text"), "text");
});
