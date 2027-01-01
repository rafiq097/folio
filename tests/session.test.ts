/** Sign-in and session cookie tests. */
import request from "supertest";
import { expect, test } from "vitest";
import { createTestApp } from "./helpers";

test("sign-in sets a signed, httpOnly cookie and sign-out ends the session", async () => {
  const { app, signIn } = await createTestApp();
  const response = await request(app).post("/api/session").send({ email: " Alice@Folio.test " }).expect(200);
  expect(response.headers["set-cookie"][0]).toMatch(/folio_session=s%3Aalice.*HttpOnly.*SameSite=Lax/);

  const alice = await signIn("alice");
  expect((await alice.get("/api/session")).body.user.name).toBe("Alice");
  await alice.delete("/api/session").expect(204);
  expect((await alice.get("/api/session")).body.user).toBeNull();
});

test("signed-out, unsigned and tampered cookies are refused", async () => {
  const { app } = await createTestApp();
  const future = Date.now() + 60_000;
  await request(app).get("/api/documents").expect(401);
  await request(app).get("/api/documents").set("Cookie", `folio_session=alice:${future}`).expect(401);
  await request(app).get("/api/documents").set("Cookie", `folio_session=s%3Aalice%3A${future}.forged`).expect(401);
});

test("unknown and malformed emails get useful messages", async () => {
  const { app } = await createTestApp();
  const unknown = await request(app).post("/api/session").send({ email: "dave@folio.test" }).expect(401);
  expect(unknown.body.error.message).toContain("No Folio user");
  const malformed = await request(app).post("/api/session").send({ email: "nope" }).expect(400);
  expect(malformed.body.error.message).toBe("Enter a valid email address.");
  await request(app).post("/api/session").expect(400);
});
