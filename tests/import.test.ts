/** File import tests, using the same sample files that ship in samples/. */
import { readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";
import { IMPORT_MAX_BYTES } from "../shared/types";
import { createTestApp, type Agent } from "./helpers";

let alice: Agent;
beforeAll(async () => {
  alice = await (await createTestApp()).signIn("alice");
});

const upload = (content: Buffer | string, fileName: string) =>
  alice.post("/api/documents/import").attach("file", Buffer.from(content), fileName);
const uploadSample = (fileName: string) => upload(readFileSync(`samples/${fileName}`), fileName);

test("imports .txt with paragraphs, line breaks and symbols intact", async () => {
  const { body } = await uploadSample("plain-notes.txt").expect(201);
  expect(body.title).toBe("plain-notes");
  expect(body.contentHtml).toBe(
    "<p>Plain text import keeps paragraphs.</p><p>This paragraph has a line break<br />right in the middle of it.</p>" +
      "<p>Symbols such as &lt;b&gt; and &amp; stay as typed.</p>",
  );
  await alice.get(`/api/documents/${body.id}`).expect(200);
});

test("imports .md with headings, lists and inline formatting", async () => {
  const { contentHtml } = (await uploadSample("meeting-notes.md").expect(201)).body;
  for (const expected of [
    "<h1>Meeting notes</h1>",
    "<h2>Decisions</h2>",
    "<h3>Follow ups</h3>",
    "<strong>Markdown</strong>",
    "<em>italic</em>",
    "<u>underlined</u>",
    "<li>Keep the scope small</li>",
    "<li>Share the draft</li>",
    "<p>Alice | Draft</p>",
  ]) {
    expect(contentHtml).toContain(expected);
  }
  expect(contentHtml).toMatch(/<ol>[\s\S]*<ul>/);
});

test("imports .docx with headings, lists, bold, italic and underline", async () => {
  const { body } = await uploadSample("project-brief.docx").expect(201);
  expect(body.title).toBe("project-brief");
  expect(body.contentHtml).toBe(
    "<h1>Project brief</h1><p>This Word file has <strong>bold</strong>, <em>italic</em> and <u>underlined</u> text.</p>" +
      "<h2>Goals</h2><ul><li>Import cleanly</li><li>Stay editable</li></ul>" +
      "<h3>Steps</h3><ol><li>Upload</li><li>Review</li></ol>",
  );
});

test("removes scripts from imported Markdown and keeps accented file names", async () => {
  const { body } = await upload("Hello <script>alert(1)</script><b onclick='x()'>there</b>", "Résumé.MD").expect(201);
  expect(body.title).toBe("Résumé");
  expect(body.contentHtml).toBe("<p>Hello <strong>there</strong></p>");
});

test.each([
  ["a wrong type", "%PDF-1.7", "report.pdf", 415, "unsupported_type"],
  ["an old Word file", "text", "report.doc", 415, "unsupported_type"],
  ["an empty text file", "", "empty.txt", 400, "empty_file"],
  ["an empty Word file", "", "empty.docx", 400, "empty_file"],
  ["a blank file", " \n\n ", "blank.md", 400, "empty_file"],
  ["a fake Word file", "not a zip", "fake.docx", 400, "damaged_file"],
  ["binary data named .txt", Buffer.from([0x89, 0x50, 0xff, 0x00, 0xfe]), "image.txt", 400, "damaged_file"],
  ["a file over 2 MB", Buffer.alloc(IMPORT_MAX_BYTES + 1, "a"), "big.txt", 413, "file_too_large"],
])("rejects %s", async (_label, content, fileName, status, code) => {
  const response = await upload(content, fileName);
  expect(response.status).toBe(status);
  expect(response.body.error.code).toBe(code);
});

test("rejects a cut-off Word file, a Word file that unpacks too large, and a missing file", async () => {
  const wordFile = readFileSync("samples/project-brief.docx");
  const cutOff = await upload(wordFile.subarray(0, wordFile.length / 2), "cut.docx").expect(400);
  expect(cutOff.body.error.code).toBe("damaged_file");

  // Edits the first unpacked size in the zip's table of contents to claim 1 GB.
  const inflated = Buffer.from(wordFile);
  inflated.writeUInt32LE(1024 ** 3, inflated.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 24);
  await upload(inflated, "bomb.docx").expect(413);

  expect((await alice.post("/api/documents/import").expect(400)).body.error.code).toBe("no_file");
});

test("accepts a file of exactly 2 MB", async () => {
  await upload(Buffer.alloc(IMPORT_MAX_BYTES, "a"), "limit.txt").expect(201);
});
