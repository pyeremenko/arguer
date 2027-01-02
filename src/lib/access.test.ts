import assert from "node:assert/strict";
import { test } from "node:test";
import { ADMIN_EMAIL, isAdminEmail, maySignIn } from "./access";

test("every verified Google email may sign in", () => {
  const email = "nobody@example.com";
  assert.equal(maySignIn({ email, email_verified: true }), true);
  assert.equal(maySignIn({ email, email_verified: false }), false);
  assert.equal(maySignIn({ email }), false);
  assert.equal(maySignIn({ email_verified: true }), false);
  assert.equal(maySignIn(undefined), false);
});

test("only one email is the admin", () => {
  assert.equal(isAdminEmail(` ${ADMIN_EMAIL.toUpperCase()}`), true);
  for (const email of ["one@example.com", `x${ADMIN_EMAIL}`, ""]) assert.equal(isAdminEmail(email), false);
});
