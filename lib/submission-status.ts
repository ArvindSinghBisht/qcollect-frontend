const TERMINAL = new Set(["APPROVED", "REJECTED"]);

export function normalizeSubmissionStatus(status?: string | null): string {
  return (status || "").trim().toUpperCase();
}

export function isTerminalReviewStatus(status?: string | null): boolean {
  return TERMINAL.has(normalizeSubmissionStatus(status));
}

export function isDraftStatus(status?: string | null): boolean {
  return normalizeSubmissionStatus(status) === "DRAFT";
}
