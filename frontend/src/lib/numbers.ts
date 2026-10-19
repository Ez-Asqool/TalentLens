// Numbers in screen text use a fixed English format, for example "5,000" (D-28).
export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}
