/** PostgREST returns objects for unique FKs, but arrays in some client shapes. */
export function one<T>(value: T | T[] | null | undefined): T | null {
  if (value === null || value === undefined) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}
