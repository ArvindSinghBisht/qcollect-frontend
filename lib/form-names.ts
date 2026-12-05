import { unwrapApiData } from "@/lib/api-response";
import { getForm } from "@/services/form.service";
import type { Form } from "@/types/form";

/** Resolve display names for form IDs (best-effort; falls back to the id). */
export async function resolveFormNames(
  formIds: Array<string | null | undefined>
): Promise<Record<string, string>> {
  const unique = Array.from(
    new Set(formIds.filter((id): id is string => Boolean(id)))
  );

  const entries = await Promise.all(
    unique.map(async (formId) => {
      try {
        const response = await getForm(formId);
        const form = unwrapApiData<Form | null>(response, null);
        return [formId, form?.name || formId] as const;
      } catch {
        return [formId, formId] as const;
      }
    })
  );

  return Object.fromEntries(entries);
}
