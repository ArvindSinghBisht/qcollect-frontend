import { isAccessor } from "@/lib/flow";

/** True when the active role may call accessor draft/submit APIs. */
export function canUseAccessorSubmissionControls(
  role?: string | null
): boolean {
  return isAccessor(role);
}

/** Prefer API formName, then a resolved map, never raw UUID as the title. */
export function getSubmissionDisplayTitle(
  submission: { formName?: string | null; formId?: string | null },
  formNames: Record<string, string> = {}
): string {
  const fromApi = submission.formName?.trim();
  if (fromApi) return fromApi;

  const formId = submission.formId?.trim();
  if (formId) {
    const resolved = formNames[formId]?.trim();
    if (resolved && resolved !== formId) return resolved;
  }

  return "Untitled form";
}
