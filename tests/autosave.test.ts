/** Autosave queue tests: timing, ordering, failures and the conflict choices. */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "../client/src/api";
import { AUTOSAVE_DELAY_MS, AutosaveQueue } from "../client/src/editor/autosave";
import type { FolioDocument } from "../shared/types";

const savedAs = (version: number) => ({ version }) as FolioDocument;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("sends one save after typing pauses, with every changed field", async () => {
  const save = vi.fn().mockResolvedValue(savedAs(2));
  const queue = new AutosaveQueue(1, save);
  queue.queue({ contentHtml: "a" });
  queue.queue({ title: "T" });
  queue.queue({ contentHtml: "ab" });
  expect(queue.getState().status).toBe("saving");
  expect(save).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
  expect(save.mock.calls).toEqual([[1, { contentHtml: "ab", title: "T" }]]);
  expect(queue.getState().status).toBe("saved");
});

test("never overlaps saves, and the second uses the new version", async () => {
  let finishFirst = (_document: FolioDocument) => {};
  const save = vi
    .fn()
    .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
    .mockResolvedValue(savedAs(3));
  const queue = new AutosaveQueue(1, save);
  queue.queue({ contentHtml: "a" });
  await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
  queue.queue({ contentHtml: "ab" });
  await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
  expect(save).toHaveBeenCalledTimes(1);
  finishFirst(savedAs(2));
  await vi.advanceTimersByTimeAsync(0);
  expect(save).toHaveBeenLastCalledWith(2, { contentHtml: "ab" });
  expect(queue.getState().status).toBe("saved");
});

test("a failed save keeps the edit, and retrying sends it again", async () => {
  const save = vi.fn().mockRejectedValueOnce(new ApiError("offline", "No connection")).mockResolvedValue(savedAs(2));
  const queue = new AutosaveQueue(1, save);
  queue.queue({ contentHtml: "a" });
  expect(await queue.flush()).toBe(false);
  expect(queue.getState()).toEqual({ status: "error", message: "No connection" });
  expect(await queue.flush()).toBe(true);
  expect(save).toHaveBeenLastCalledWith(1, { contentHtml: "a" });
});

test("a conflict stops autosave until the user keeps their version", async () => {
  const conflict = new ApiError("version_conflict", "Newer version", savedAs(5));
  const save = vi.fn().mockRejectedValueOnce(conflict).mockResolvedValue(savedAs(6));
  const queue = new AutosaveQueue(1, save);
  queue.queue({ contentHtml: "mine" });
  await queue.flush();
  expect(queue.getState()).toEqual({ status: "conflict", latest: savedAs(5) });

  queue.queue({ contentHtml: "mine 2" });
  await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2);
  expect(await queue.flush()).toBe(false);
  expect(save).toHaveBeenCalledTimes(1);

  expect(await queue.keepMine({ title: "T", contentHtml: "mine 2" })).toBe(true);
  expect(save).toHaveBeenLastCalledWith(5, { title: "T", contentHtml: "mine 2" });
});
