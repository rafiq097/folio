/** Date text for the document list and the conflict dialog. */
const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

/** "Today, 10:32 AM" or "Yesterday, 10:32 AM" for recent saves, and only the date for older ones. */
export function formatSavedTime(isoTime: string, now = new Date()): string {
  const savedAt = new Date(isoTime);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (savedAt.toDateString() === now.toDateString()) return `Today, ${timeFormat.format(savedAt)}`;
  if (savedAt.toDateString() === yesterday.toDateString()) return `Yesterday, ${timeFormat.format(savedAt)}`;
  return dateFormat.format(savedAt);
}
