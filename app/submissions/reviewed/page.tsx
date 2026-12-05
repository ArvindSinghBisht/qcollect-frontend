"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, SkeletonLines } from "@/components/common/State";
import { StatusBadge } from "@/components/common/StatusBadge";
import { resolveFormNames } from "@/lib/form-names";
import { getErrorMessage, unwrapApiData } from "@/lib/api-response";
import { getReviewedSubmissions } from "@/services/submission.service";
import type { Submission } from "@/types/submission";

export default function ReviewedSubmissionsPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [formNames, setFormNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSubmissions() {
      try {
        setLoading(true);
        setUnavailable(false);
        const response = await getReviewedSubmissions();
        const next = unwrapApiData<Submission[]>(response, []);
        if (cancelled) return;
        setSubmissions(next);
        const names = await resolveFormNames(next.map((item) => item.formId));
        if (!cancelled) setFormNames(names);
      } catch (error) {
        if (!cancelled) {
          setUnavailable(true);
          setSubmissions([]);
          toast.error(
            getErrorMessage(
              error,
              "Reviewed list is unavailable from the server right now."
            )
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSubmissions();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Quality Checker Flow"
        title="Reviewed Submissions"
        description="Approved and rejected submissions from your Quality Checker queue."
      />
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-teal-600" />
            Reviewed Queue
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonLines count={5} />
          ) : unavailable ? (
            <EmptyState
              title="Reviewed list unavailable"
              description="The server could not return reviewed submissions. Pending reviews still work from the Pending queue."
            >
              <Link href="/submissions/pending">
                <Button>Open Pending Reviews</Button>
              </Link>
            </EmptyState>
          ) : submissions.length ? (
            <div className="space-y-3">
              {submissions.map((submission) => {
                const formTitle =
                  submission.formName ||
                  (submission.formId && formNames[submission.formId]) ||
                  "Untitled form";

                return (
                  <div
                    key={submission.id}
                    className="flex flex-col gap-4 rounded-xl border bg-white p-5 shadow-sm dark:bg-slate-900 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{formTitle}</p>
                        <StatusBadge status={submission.status} />
                      </div>
                      <p className="mt-1 break-all text-xs text-slate-500">
                        Submission: {submission.id}
                      </p>
                      {submission.accessorName || submission.accessorId ? (
                        <p className="mt-2 text-sm text-slate-500">
                          Accessor:{" "}
                          {submission.accessorName || submission.accessorId}
                        </p>
                      ) : null}
                      {submission.remarks ? (
                        <p className="mt-2 text-sm text-slate-500">
                          Remarks: {submission.remarks}
                        </p>
                      ) : null}
                    </div>
                    <Link href={`/submissions/${submission.id}`}>
                      <Button variant="outline" className="rounded-lg font-semibold">
                        View
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No reviewed submissions yet"
              description="Approved and rejected items will appear here after you finish a review."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
