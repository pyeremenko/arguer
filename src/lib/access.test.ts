import assert from "node:assert/strict";
import { test } from "node:test";
import { ADMIN_EMAIL, isAdminEmail, isAllowedEmail, maySignIn } from "./access";

const list = " One@Example.com, two@example.com ,";

test("ignores case and spaces", () => {
  assert.equal(isAllowedEmail("ONE@example.com", list), true);
  assert.equal(isAllowedEmail("two@example.com", list), true);
});

test("refuses other emails and parts of emails", () => {
  for (const email of ["three@example.com", "one@example.com.evil.com", "example.com", "", null, undefined]) {
    assert.equal(isAllowedEmail(email, list), false);
  }
});

test("an empty list allows only the admin", () => {
  for (const empty of ["", " , "]) {
    assert.equal(isAllowedEmail("one@example.com", empty), false);
    assert.equal(isAllowedEmail(ADMIN_EMAIL, empty), true);
  }
});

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
