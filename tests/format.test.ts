/** Saved time wording, including the change of day and year. */
import { expect, test } from "vitest";
import { formatSavedTime } from "../client/src/format";

test("names today and yesterday, and shows only the date before that", () => {
  const now = new Date(2027, 0, 1, 0, 30);
  expect(formatSavedTime(new Date(2027, 0, 1, 0, 5).toISOString(), now)).toMatch(/^Today, /);
  expect(formatSavedTime(new Date(2026, 11, 31, 23, 59).toISOString(), now)).toMatch(/^Yesterday, /);
  expect(formatSavedTime(new Date(2026, 11, 30, 23, 59).toISOString(), now)).toContain("2026");
});
