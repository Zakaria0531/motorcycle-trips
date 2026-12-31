/** Adds the dashes of a Dutch number plate: "12abc3" becomes "12-ABC-3".
 * Dashes go wherever letters meet digits, and a run of four splits into two
 * pairs, which covers every Dutch series. Anything that isn't six characters
 * long is only cleaned up, since its grouping is unknown. */
export function formatPlate(raw: string): string {
  const plate = raw.replace(/[^a-z0-9]/gi, "").toUpperCase();
  if (plate.length !== 6) return plate;
  const runs = plate.match(/[A-Z]+|\d+/g) ?? [];
  return runs.flatMap((run) => (run.length === 4 ? [run.slice(0, 2), run.slice(2)] : [run])).join("-");
}
