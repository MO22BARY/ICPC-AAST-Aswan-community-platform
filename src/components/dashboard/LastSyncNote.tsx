import { cairoDateString, labInputValue } from "@/lib/server-time";
import { formatCairoDay } from "@/lib/profile-fields";
import type { LastSync } from "@/lib/last-sync";

/** When Codeforces was last read for everybody, and which handles it failed on. */
export function LastSyncNote({ sync }: { sync: LastSync }) {
  const at = new Date(sync.finishedAt);
  const day = cairoDateString(at) === cairoDateString() ? "today" : formatCairoDay(at);
  const failed = sync.failures.length;
  const summary = [
    `Last sync ${day} at ${labInputValue(at).slice(11)}`,
    `${sync.done} ${sync.done === 1 ? "handle" : "handles"} read`,
    ...(sync.left > 0 ? [`${sync.left} left for the next one`] : []),
  ].join(" · ");

  if (failed === 0) return <p className="scenery-heading text-xs text-gray-500 dark:text-gray-400">{summary}</p>;
  return (
    <details className="scenery-heading text-xs text-gray-500 dark:text-gray-400">
      <summary className="cursor-pointer">
        {summary} · <b className="text-red-700 dark:text-red-400">{failed} failed</b>
      </summary>
      <ul className="mt-2 space-y-1 rounded-xl border border-gray-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
        {sync.failures.map(({ handle, error }) => (
          <li key={handle} className="break-words">
            <b className="font-mono text-gray-900 dark:text-gray-100">{handle}</b> {error}
          </li>
        ))}
      </ul>
    </details>
  );
}
