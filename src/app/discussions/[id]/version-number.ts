/** undefined: the newest version. A wrong value gives a number that no version has. */
export function readVersionNumber(value: string | string[] | undefined): number | undefined {
  if (value === undefined) return undefined;
  return /^[1-9]\d{0,5}$/.test(String(value)) ? Number(value) : 0;
}
