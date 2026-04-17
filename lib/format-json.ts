/** Recursively sort object keys so nested JSON prints in a stable, readable order. */
function sortKeysDeep(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  const obj = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort((a, b) => a.localeCompare(b))) {
    sorted[key] = sortKeysDeep(obj[key]);
  }
  return sorted;
}

/**
 * Pretty-print JSON with 2-space indentation and alphabetically sorted keys at each level.
 */
export function formatPrettyJson(value: unknown, indent = 2): string {
  try {
    return `${JSON.stringify(sortKeysDeep(value), null, indent)}\n`;
  } catch {
    return String(value);
  }
}
