const cadFormatter = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});

/**
 * Format a number as Canadian dollars, e.g. formatCAD(1234.5) -> "$1,234.50".
 * Negative amounts render with a leading minus: formatCAD(-12.5) -> "-$12.50".
 */
export function formatCAD(amount: number): string {
  return cadFormatter.format(amount);
}

