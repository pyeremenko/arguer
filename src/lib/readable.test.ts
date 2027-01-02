import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { ADMIN_EMAIL } from "./access";
import { isReadableEmail } from "./readable";

test("the admin reads only the debates of people on the list, and their own", () => {
  const list = new Set([createHash("sha256").update("friend@example.com").digest("hex")]);
  assert.equal(isReadableEmail(" Friend@Example.com", list), true);
  assert.equal(isReadableEmail(ADMIN_EMAIL, list), true);
  for (const email of ["other@example.com", "friend@example.com.evil.com", ""]) assert.equal(isReadableEmail(email, list), false);
  assert.equal(isReadableEmail("friend@example.com"), false);
});
