// People see points. The database, the engine and OpenRouter count in dollars.
const pointsPerDollar = 100;

/** Small amounts matter here, so up to a hundredth of a point. Never "-0". */
export const toPoints = (usd: number) => Math.round(usd * pointsPerDollar * 100) / 100 || 0;
export const toUsd = (points: number) => points / pointsPerDollar;
