import type { Source } from "@/db/schema";

export function Sources({ sources }: { sources: Source[] }) {
  return (
    <ul className="grid gap-1">
      {sources.map((source) => (
        <li key={source.url} className="wrap-anywhere">
          <a href={source.url} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">{source.title}</a>
        </li>
      ))}
    </ul>
  );
}
