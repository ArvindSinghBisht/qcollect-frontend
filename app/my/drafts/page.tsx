"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClipboardCheck, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, SkeletonLines } from "@/components/common/State";
import { StatusBadge } from "@/components/common/StatusBadge";
import { resolveFormNames } from "@/lib/form-names";
import { isDraftStatus } from "@/lib/submission-status";
import { getErrorMessage, unwrapApiData } from "@/lib/api-response";
import { getMyDraftSubmissions, getMySubmissions } from "@/services/submission.service";
import type { Submission } from "@/types/submission";

export default function MyDraftsPage() {
  const [drafts, setDrafts] = useState<Submission[]>([]);
  const [formNames, setFormNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadDrafts() {
      try {
        setLoading(true);
        let next: Submission[] = [];
        try {
          const response = await getMyDraftSubmissions();
          next = unwrapApiData<Submission[]>(response, []);
        } catch {
          const response = await getMySubmissions();
          const all = unwrapApiData<Submission[]>(response, []);
          next = all.filter((item) => isDraftStatus(item.status));
        }
        if (cancelled) return;
        setDrafts(next);
        const names = await resolveFormNames(next.map((item) => item.formId));
        if (!cancelled) setFormNames(names);
      } catch (error) {
        if (!cancelled) {
          toast.error(getErrorMessage(error, "Failed to load drafts"));
          setDrafts([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDrafts();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Accessor Flow"
        title="Drafts"
        description="Server-saved draft submissions from forms you started filling."
      >
        <Link href="/my/forms">
          <Button className="rounded-lg font-semibold">
            <FileText className="h-4 w-4" /> Fill New Response
          </Button>
        </Link>
      </PageHeader>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-teal-600" />
            Saved Drafts
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonLines count={5} />
          ) : drafts.length ? (
            <div className="space-y-3">
              {drafts.map((draft) => {
                const formTitle =
                  draft.formName ||
                  (draft.formId && formNames[draft.formId]) ||
                  "Untitled form";

                return (
                  <div
                    key={draft.id}
                    className="flex flex-col gap-4 rounded-xl border bg-white p-5 shadow-sm dark:bg-slate-900 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{formTitle}</p>
                        <StatusBadge status={draft.status || "DRAFT"} />
                      </div>
                      <p className="mt-1 break-all text-xs text-slate-500">
                        Draft: {draft.id}
                      </p>
                      {draft.updatedAt ? (
                        <p className="mt-1 text-xs text-slate-400">
                          Updated: {new Date(draft.updatedAt).toLocaleString()}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {draft.formId ? (
                        <Link href={`/forms/${draft.formId}/fill?submissionId=${draft.id}`}>
                          <Button className="rounded-lg font-semibold">
                            Continue
                          </Button>
                        </Link>
                      ) : null}
                      <Link href={`/submissions/${draft.id}`}>
                        <Button variant="outline" className="rounded-lg font-semibold">
                          View
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No drafts yet"
              description="Save a draft from the form fill page and it will appear here."
            >
              <Link href="/my/forms">
                <Button>Open My Forms</Button>
              </Link>
            </EmptyState>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
