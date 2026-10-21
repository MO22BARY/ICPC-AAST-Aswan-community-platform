// src/lib/api-error.ts
// Reads the payload our API routes return on a 4xx — either a plain string or
// a Zod `flatten()` shape ({ formErrors, fieldErrors }) — and turns it into one
// sentence an admin can act on. Rendering the object directly shows
// "[object Object]".

const FALLBACK = "The request could not be saved.";

export function apiErrorMessage(
  payload: unknown,
  fallback: string = FALLBACK,
  fieldLabels: Record<string, string> = {}
): string {
  const error = (payload as { error?: unknown } | null | undefined)?.error;

  if (typeof error === "string" && error.trim()) return error;

  if (error && typeof error === "object") {
    const { formErrors, fieldErrors } = error as {
      formErrors?: string[];
      fieldErrors?: Record<string, string[]>;
    };
    if (Array.isArray(formErrors) && formErrors.length > 0) {
      return formErrors.join(" ");
    }
    if (fieldErrors && typeof fieldErrors === "object") {
      const entry = Object.entries(fieldErrors).find(
        ([, messages]) => Array.isArray(messages) && messages.length > 0
      );
      if (entry) {
        const [field, messages] = entry;
        return `${fieldLabels[field] ?? field}: ${messages.join(" ")}`;
      }
    }
  }

  return fallback;
}
