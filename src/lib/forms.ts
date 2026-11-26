/** Shape returned by server actions used with useActionState. */
export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Echo of submitted (non-secret) values so the form can re-render them. */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

/** Non-secret string fields from FormData, for re-rendering after an error. */
export function echoValues(formData: FormData, omit: string[] = []): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION") || omit.includes(key) || typeof value !== "string") continue;
    out[key] = value;
  }
  return out;
}
