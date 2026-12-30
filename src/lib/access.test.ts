import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedEmail, isOwnerEmail, maySignIn } from "./access";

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

test("an empty list allows nobody", () => {
  for (const empty of ["", " , "]) assert.equal(isAllowedEmail("one@example.com", empty), false);
});

test("needs a verified email", () => {
  const email = "one@example.com";
  assert.equal(maySignIn({ email, email_verified: true }, list), true);
  assert.equal(maySignIn({ email, email_verified: false }, list), false);
  assert.equal(maySignIn({ email }, list), false);
  assert.equal(maySignIn(undefined, list), false);
});

test("the first email is the owner", () => {
  assert.equal(isOwnerEmail("ONE@example.com", list), true);
  assert.equal(isOwnerEmail("two@example.com", list), false);
  for (const empty of ["", " , "]) assert.equal(isOwnerEmail("", empty), false);
});
