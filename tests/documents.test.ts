/** Document tests: create, edit, rename, delete, versions, sanitizing and validation. */
import { expect, test } from "vitest";
import { prepareDatabase } from "../server/database";
import { createDocument, createTestApp, listDocuments } from "./helpers";

const FORMATTED_HTML =
  "<h1>One</h1><h2>Two</h2><h3>Three</h3><p><strong>bold</strong> <em>italic</em> <u>underline</u><br />next</p>" +
  "<ul><li><p>bullet</p></li></ul><ol><li><p>number</p></li></ol>";

test("formatting survives save and reopen", async () => {
  const { signIn } = await createTestApp();
  const alice = await signIn("alice");
  const { id } = await createDocument(alice);
  await alice.patch(`/api/documents/${id}`).send({ contentHtml: FORMATTED_HTML, baseVersion: 1 }).expect(200);

  const aliceLater = await signIn("alice");
  const reopened = await aliceLater.get(`/api/documents/${id}`).expect(200);
  expect(reopened.body).toMatchObject({ contentHtml: FORMATTED_HTML, version: 2, role: "owner" });
});

test("a document can be renamed without touching its content, then deleted", async () => {
  const { signIn } = await createTestApp();
  const alice = await signIn("alice");
  const { id } = await createDocument(alice);
  await alice.patch(`/api/documents/${id}`).send({ contentHtml: "<p>Body</p>", baseVersion: 1 }).expect(200);
  const renamed = await alice.patch(`/api/documents/${id}`).send({ title: " New name ", baseVersion: 2 }).expect(200);
  expect(renamed.body).toMatchObject({ title: "New name", contentHtml: "<p>Body</p>", version: 3 });

  await alice.delete(`/api/documents/${id}`).expect(204);
  await alice.get(`/api/documents/${id}`).expect(404);
});

test("a stale save returns 409 with the latest version and changes nothing", async () => {
  const { signIn } = await createTestApp();
  const alice = await signIn("alice");
  const bob = await signIn("bob");
  const { id, version } = (await listDocuments(alice)).owned[0];
  await bob.patch(`/api/documents/${id}`).send({ contentHtml: "<p>Bob</p>", baseVersion: version }).expect(200);

  const stale = await alice.patch(`/api/documents/${id}`).send({ contentHtml: "<p>Alice</p>", baseVersion: version });
  expect(stale.status).toBe(409);
  expect(stale.body.error.code).toBe("version_conflict");
  expect(stale.body.latest).toMatchObject({ contentHtml: "<p>Bob</p>", version: 2, updatedByName: "Bob" });
  expect((await alice.get(`/api/documents/${id}`)).body.contentHtml).toBe("<p>Bob</p>");

  // "Keep mine" is a second save based on the version the user was just shown.
  await alice.patch(`/api/documents/${id}`).send({ contentHtml: "<p>Alice</p>", baseVersion: 2 }).expect(200);
});

test("only one of several simultaneous saves wins", async () => {
  const { signIn } = await createTestApp();
  const alice = await signIn("alice");
  const { id } = await createDocument(alice);
  const responses = await Promise.all(
    ["a", "b", "c", "d"].map((text) =>
      alice.patch(`/api/documents/${id}`).send({ contentHtml: `<p>${text}</p>`, baseVersion: 1 }),
    ),
  );
  expect(responses.map((response) => response.status).sort()).toEqual([200, 409, 409, 409]);
});

test("scripts, event handlers and unsupported tags are removed on save", async () => {
  const { signIn } = await createTestApp();
  const alice = await signIn("alice");
  const { id } = await createDocument(alice);
  const contentHtml =
    '<p onclick="steal()" style="color:red">Hi<script>alert(1)</script></p><img src=x onerror=alert(1)>' +
    '<a href="javascript:alert(1)">link</a><iframe src="//evil.test"></iframe><svg><script>alert(2)</script></svg>';
  const saved = await alice.patch(`/api/documents/${id}`).send({ contentHtml, baseVersion: 1 }).expect(200);
  expect(saved.body.contentHtml).toBe("<p>Hi</p>link");
});

test("invalid input is rejected with a useful message", async () => {
  const { signIn } = await createTestApp();
  const alice = await signIn("alice");
  const { id } = await createDocument(alice);
  const messageFor = async (body: object) =>
    (await alice.patch(`/api/documents/${id}`).send(body).expect(400)).body.error.message;

  expect(await messageFor({ title: "  ", baseVersion: 1 })).toBe("The title cannot be empty.");
  expect(await messageFor({ title: "x".repeat(201), baseVersion: 1 })).toContain("at most 200");
  expect(await messageFor({ title: "No version" })).toContain("baseVersion");
  expect(await messageFor({ baseVersion: 1 })).toBe("There is nothing to save.");
  const broken = await alice.post("/api/documents").set("Content-Type", "application/json").send("{oops");
  expect(broken.status).toBe(400);
  expect(broken.body.error.code).toBe("invalid_json");
});

test("a deleted sample document does not come back on restart", async () => {
  const { database, signIn } = await createTestApp();
  const alice = await signIn("alice");
  const sample = (await listDocuments(alice)).owned[0];
  await alice.delete(`/api/documents/${sample.id}`).expect(204);
  await prepareDatabase(database);
  expect((await listDocuments(alice)).owned).toEqual([]);
});

test("the home page preview is short, valid HTML even when the cut lands inside a tag", async () => {
  const { signIn } = await createTestApp();
  const alice = await signIn("alice");
  const { id } = await createDocument(alice);
  // The preview is cut at 1500 characters, which is in the middle of this <strong> tag.
  const contentHtml = `<p>${"a".repeat(1493)}<strong>bold</strong></p><p>later</p>`;
  await alice.patch(`/api/documents/${id}`).send({ contentHtml, baseVersion: 1 }).expect(200);
  const listed = (await listDocuments(alice)).owned.find((document) => document.id === id);
  expect(listed?.previewHtml).toBe(`<p>${"a".repeat(1493)}</p>`);
});
