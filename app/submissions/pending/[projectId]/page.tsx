"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, SkeletonLines } from "@/components/common/State";
import { StatusBadge } from "@/components/common/StatusBadge";
import { resolveFormNames } from "@/lib/form-names";
import { getPendingSubmissions } from "@/services/submission.service";
import { getErrorMessage, unwrapApiData } from "@/lib/api-response";
import type { Submission } from "@/types/submission";

export default function PendingSubmissionsPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [formNames, setFormNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadSubmissions() {
      try {
        setLoading(true);
        const response = await getPendingSubmissions(projectId);
        const next = unwrapApiData<Submission[]>(response, []);
        if (cancelled) return;
        setSubmissions(next);
        const names = await resolveFormNames(next.map((item) => item.formId));
        if (!cancelled) setFormNames(names);
      } catch (error) {
        if (!cancelled) {
          toast.error(getErrorMessage(error, "Failed to load pending submissions"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSubmissions();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  return (
    <div className="space-y-8">
      <Link
        href={`/projects/${projectId}`}
        className="inline-flex items-center gap-2 text-sm font-semibold text-teal-600"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Project
      </Link>
      <PageHeader
        eyebrow="Quality Checker Flow"
        title="Pending Submissions"
        description="Review submitted answers and photos, approve/reject and add remarks."
      />
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-teal-600" />
            Review Queue
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <SkeletonLines count={5} />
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
                      <p className="mt-2 text-sm text-slate-500">
                        Accessor:{" "}
                        {submission.accessorName || submission.accessorId || "-"}
                      </p>
                    </div>
                    <Link href={`/submissions/${submission.id}`}>
                      <Button className="rounded-lg font-semibold">Review</Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No pending submissions"
              description="Submissions will appear here after Accessors submit forms."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
