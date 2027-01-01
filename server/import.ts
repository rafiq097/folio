/** Turns an uploaded .txt, .md or .docx file into clean editor HTML. Used by the import route. */
import path from "node:path";
import mammoth from "mammoth";
import { Marked } from "marked";
import { DEFAULT_TITLE, IMPORT_EXTENSIONS, TITLE_MAX_LENGTH, type ImportExtension } from "../shared/types.js";
import { HttpError } from "./errors.js";
import { cleanHtml, hasVisibleText } from "./sanitize.js";

/** Mammoth ignores underline unless told otherwise, and has no default for the Title style. */
const DOCX_STYLE_MAP = ["u => u", "p[style-name='Title'] => h1:fresh"];

/** A .docx is a zip. This cap stops a tiny file from unpacking into something huge. */
const DOCX_MAX_UNPACKED_BYTES = 30 * 1024 * 1024;
const ZIP_ENTRY_SIGNATURE = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
const ZIP_ENTRY_HEADER_BYTES = 46;
const ZIP_UNPACKED_SIZE_OFFSET = 24;

const damagedFile = (message: string) => new HttpError(400, "damaged_file", message);

/** Escapes text so it can be placed inside HTML. */
function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// The editor has no tables or code blocks, so they become plain lines instead of run-together text.
const markdown = new Marked({
  gfm: true,
  renderer: {
    code: ({ text }) => `<p>${escapeHtml(text).replace(/\n/g, "<br>")}</p>`,
    image: ({ text }) => escapeHtml(text),
    table({ header, rows }) {
      return [header, ...rows]
        .map((cells) => `<p>${cells.map((cell) => this.parser.parseInline(cell.tokens)).join(" | ")}</p>`)
        .join("");
    },
  },
});

/** Decodes text files strictly, so binary data is rejected instead of importing as garbage. */
function decodeText(buffer: Buffer): string {
  const isUtf16 = buffer[0] === 0xff && buffer[1] === 0xfe;
  try {
    const text = new TextDecoder(isUtf16 ? "utf-16le" : "utf-8", { fatal: true }).decode(buffer);
    if (!text.includes("\0")) return text.replace(/\r\n?/g, "\n");
  } catch {
    // Falls through to the shared error below.
  }
  throw damagedFile("This file is not readable text. Save it as UTF-8 and try again.");
}

/** Blank lines separate paragraphs. Single line breaks are kept inside a paragraph. */
function plainTextToHtml(text: string): string {
  return text
    .split(/\n\s*\n/)
    .filter((paragraph) => paragraph.trim())
    .map((paragraph) => `<p>${escapeHtml(paragraph.replace(/^\n+|\n+$/g, "")).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Adds up the unpacked sizes listed in the zip's table of contents. */
function unpackedSize(buffer: Buffer): number {
  let total = 0;
  let position = buffer.indexOf(ZIP_ENTRY_SIGNATURE);
  while (position !== -1 && position + ZIP_ENTRY_HEADER_BYTES <= buffer.length) {
    total += buffer.readUInt32LE(position + ZIP_UNPACKED_SIZE_OFFSET);
    position = buffer.indexOf(ZIP_ENTRY_SIGNATURE, position + ZIP_ENTRY_HEADER_BYTES);
  }
  return total;
}

/** Converts a Word file, rejecting anything mammoth cannot open. */
async function docxToHtml(buffer: Buffer): Promise<string> {
  if (unpackedSize(buffer) > DOCX_MAX_UNPACKED_BYTES) {
    throw new HttpError(413, "file_too_large", "This Word file is too large once unpacked.");
  }
  try {
    const result = await mammoth.convertToHtml({ buffer }, { styleMap: DOCX_STYLE_MAP });
    return result.value;
  } catch {
    throw damagedFile("This .docx file is damaged or is not a real Word file.");
  }
}

const CONVERTERS: Record<ImportExtension, (buffer: Buffer) => string | Promise<string>> = {
  ".txt": (buffer) => plainTextToHtml(decodeText(buffer)),
  ".md": (buffer) => markdown.parse(decodeText(buffer), { async: false }),
  ".docx": docxToHtml,
};

/** True for the file types Folio can import. */
function isSupported(extension: string): extension is ImportExtension {
  return (IMPORT_EXTENSIONS as readonly string[]).includes(extension);
}

/** Converts an upload to a title and clean HTML, or throws an error the user can act on. */
export async function importFile(
  fileName: string,
  buffer: Buffer,
): Promise<{ title: string; contentHtml: string }> {
  const { name, ext } = path.parse(fileName);
  const extension = ext.toLowerCase();
  if (!isSupported(extension)) {
    throw new HttpError(
      415,
      "unsupported_type",
      "This file type is not supported. Choose a .txt, .md or .docx file.",
    );
  }
  const contentHtml = buffer.length === 0 ? "" : cleanHtml(await CONVERTERS[extension](buffer));
  if (!hasVisibleText(contentHtml)) {
    throw new HttpError(400, "empty_file", "This file has no text in it. Choose another file.");
  }
  return { title: name.trim().slice(0, TITLE_MAX_LENGTH) || DEFAULT_TITLE, contentHtml };
}
