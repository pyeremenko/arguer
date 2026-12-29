/** Small amounts matter here, so up to a hundredth of a cent. */
export const usd = { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 } as const;
