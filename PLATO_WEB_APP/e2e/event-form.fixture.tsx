import { createRoot } from "react-dom/client";
import { OrgEventForm } from "@/app/(org)/org/events/event-form";
import { echoValues, type FormState } from "@/lib/forms";
import { eventFormSchema } from "@/modules/events/schemas";

async function submit(_: FormState, data: FormData): Promise<FormState> {
  const values = echoValues(data);
  const parsed = eventFormSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message, values };
  return { status: "success", message: JSON.stringify(values) };
}

createRoot(document.body).render(<OrgEventForm action={submit} defaults={{}} tzLabel="IST" isDraft />);
