export type ActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
} | null;

export function fieldText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function fieldOptional(formData: FormData, key: string): string | null {
  const value = fieldText(formData, key);
  return value === "" ? null : value;
}

export function fieldChecked(formData: FormData, key: string): boolean {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

/** Only relative paths are accepted, so ?next= cannot become an open redirect. */
export function safeNext(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  // Browsers may normalise a backslash to a slash, turning /\evil into //evil.
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

export function firstIssue(error: { issues: { path: (string | number)[]; message: string }[] }) {
  const issue = error.issues[0];
  return {
    error: issue?.message ?? "Please check the form and try again.",
    fieldErrors: Object.fromEntries(
      error.issues.map((item) => [String(item.path[0] ?? "form"), item.message]),
    ),
  };
}
