"use client";

/** Only when the layout itself fails, so there are no translations and no styles. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "sans-serif", padding: "2rem" }}>
        <title>Arguer</title>
        <h1>Something went wrong</h1>
        <p lang="ru">Что-то пошло не так.</p>
        <button onClick={() => retry()}>Try again / Попробовать ещё раз</button>
      </body>
    </html>
  );
}
