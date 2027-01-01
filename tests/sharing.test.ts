/** Sharing and access control tests. */
import { expect, test } from "vitest";
import { createDocument, createTestApp, listDocuments } from "./helpers";

test("the sample is owned by Alice, shared with Bob as editor and hidden from Carol", async () => {
  const { signIn } = await createTestApp();
  const [alice, bob, carol] = await Promise.all([signIn("alice"), signIn("bob"), signIn("carol")]);
  const sample = (await listDocuments(alice)).owned[0];
  expect(await listDocuments(bob)).toMatchObject({ owned: [], shared: [{ id: sample.id, role: "editor", ownerName: "Alice" }] });
  expect(await listDocuments(carol)).toEqual({ owned: [], shared: [] });
  await carol.get(`/api/documents/${sample.id}`).expect(404);
});

test("Alice shares with Bob, Bob can open it, Carol gets 404 everywhere", async () => {
  const { signIn } = await createTestApp();
  const [alice, bob, carol] = await Promise.all([signIn("alice"), signIn("bob"), signIn("carol")]);
  const { id } = await createDocument(alice);
  await bob.get(`/api/documents/${id}`).expect(404);
  await alice.put(`/api/documents/${id}/shares`).send({ email: "bob@folio.test", role: "viewer" }).expect(200);
  expect((await bob.get(`/api/documents/${id}`).expect(200)).body.role).toBe("viewer");

  await carol.get(`/api/documents/${id}`).expect(404);
  await carol.patch(`/api/documents/${id}`).send({ title: "Mine", baseVersion: 1 }).expect(404);
  await carol.delete(`/api/documents/${id}`).expect(404);
  await carol.get(`/api/documents/${id}/shares`).expect(404);
  await carol.put(`/api/documents/${id}/shares`).send({ email: "carol@folio.test", role: "editor" }).expect(404);
  await carol.delete(`/api/documents/${id}/shares/bob`).expect(404);
});

test("a viewer cannot edit, and changing the role or removing access takes effect at once", async () => {
  const { signIn } = await createTestApp();
  const [alice, bob] = await Promise.all([signIn("alice"), signIn("bob")]);
  const { id } = await createDocument(alice);
  const save = () => bob.patch(`/api/documents/${id}`).send({ contentHtml: "<p>Hi</p>", baseVersion: 1 });

  await alice.put(`/api/documents/${id}/shares`).send({ email: "bob@folio.test", role: "viewer" }).expect(200);
  await save().expect(403);
  const shares = await alice.put(`/api/documents/${id}/shares`).send({ email: "bob@folio.test", role: "editor" });
  expect(shares.body).toMatchObject([{ user: { id: "bob" }, role: "editor" }]);
  await save().expect(200);
  expect((await alice.delete(`/api/documents/${id}/shares/bob`).expect(200)).body).toEqual([]);
  await save().expect(404);
  expect((await listDocuments(bob)).shared.map((document) => document.id)).not.toContain(id);
});

test("only the owner can share, manage access or delete", async () => {
  const { signIn } = await createTestApp();
  const [alice, bob] = await Promise.all([signIn("alice"), signIn("bob")]);
  const { id } = (await listDocuments(alice)).owned[0];
  await bob.get(`/api/documents/${id}/shares`).expect(403);
  await bob.put(`/api/documents/${id}/shares`).send({ email: "carol@folio.test", role: "viewer" }).expect(403);
  await bob.delete(`/api/documents/${id}/shares/bob`).expect(403);
  await bob.delete(`/api/documents/${id}`).expect(403);
  await alice.get(`/api/documents/${id}`).expect(200);
});

test("bad share requests explain what is wrong", async () => {
  const { signIn } = await createTestApp();
  const alice = await signIn("alice");
  const { id } = await createDocument(alice);
  const share = (body: object) => alice.put(`/api/documents/${id}/shares`).send(body).expect(400);
  expect((await share({ email: "dave@folio.test", role: "viewer" })).body.error.code).toBe("unknown_user");
  expect((await share({ email: "alice@folio.test", role: "viewer" })).body.error.code).toBe("already_owner");
  expect((await share({ email: "bob@folio.test", role: "owner" })).body.error.message).toContain("viewer or editor");
});
