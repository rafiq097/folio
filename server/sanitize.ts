/** Cleans HTML before it is stored. Every write, including imports, goes through here. */
import sanitizeHtml from "sanitize-html";

/** Exactly what the editor toolbar can produce. Anything else loses its tag but keeps its text. */
const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "h1", "h2", "h3", "ul", "ol", "li", "strong", "em", "u"],
  allowedAttributes: {},
  transformTags: { b: "strong", i: "em", ins: "u", h4: "h3", h5: "h3", h6: "h3" },
};

/** Returns HTML with only supported tags and no attributes. Script and style content is removed. */
export function cleanHtml(html: string): string {
  return sanitizeHtml(html, SANITIZE_OPTIONS).trim();
}

/** True when the HTML has any visible text. Used to reject files that import as blank. */
export function hasVisibleText(html: string): boolean {
  const text = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} });
  return text.replace(/&nbsp;|\s/g, "").length > 0;
}
