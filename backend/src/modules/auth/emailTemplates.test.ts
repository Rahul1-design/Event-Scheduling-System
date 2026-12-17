import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeHtml, verificationEmail } from "./emailTemplates";

describe("verificationEmail", () => {
  it("puts the code in the subject, text and html", () => {
    const email = verificationEmail("Rahul", "042917");
    assert.ok(email.subject.includes("042917"));
    assert.ok(email.text.includes("042917"));
    assert.ok(email.html.includes("042917"));
  });

  it("escapes a malicious name in the html version", () => {
    const email = verificationEmail('<script>alert("x")</script>', "123456");
    assert.ok(!email.html.includes("<script>"));
    assert.ok(email.html.includes("&lt;script&gt;"));
  });
});

describe("escapeHtml", () => {
  it("escapes the five dangerous characters", () => {
    assert.equal(escapeHtml(`<a href="x">Tom & 'Jerry'</a>`), "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;");
  });
});
