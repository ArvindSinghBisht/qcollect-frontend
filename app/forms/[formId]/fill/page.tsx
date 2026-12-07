"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { SkeletonLines } from "@/components/common/State";
import SurveyRuntime, { type RuntimePhoto } from "@/components/survey/SurveyRuntime";
import { getMobileSurvey, getPublishedForm } from "@/services/form.service";
import {
  createSubmission,
  getSubmissionSurvey,
  saveAnswers,
  submitSubmission,
  uploadPhoto,
} from "@/services/submission.service";
import { getErrorMessage, unwrapApiData } from "@/lib/api-response";
import { getEffectiveRole, normalizeRole, roleLabel } from "@/lib/flow";
import { canUseAccessorSubmissionControls } from "@/lib/submission-display";
import { validateSurveyAnswers } from "@/lib/survey/validationEngine";
import { useAuthStore } from "@/store/auth.store";
import { safeParseSurveySchema } from "@/types/survey";
import type { PublishedSurveyResponse } from "@/types/form";
import type { SubmissionSurveyResponse } from "@/types/submission";
import type { SurveySchema } from "@/types/survey";

/**
 * Accessors load assigned surveys via /mobile/forms/{id}.
 * Project Admin / other roles preview via /forms/{id}/published (mobile returns
 * 404 when the user is not assigned as Accessor).
 */
async function loadPublishedSurveyPayload(
  formId: string,
  role?: string | null
) {
  if (normalizeRole(role) === "ACCESSOR") {
    return getMobileSurvey(formId);
  }

  try {
    return await getPublishedForm(formId);
  } catch (publishedError) {
    try {
      return await getMobileSurvey(formId);
    } catch {
      throw publishedError;
    }
  }
}

export default function FillFormPage() {
  const params = useParams();
  const router = useRouter();
  const formId = params.formId as string;
  const systemRole = useAuthStore(
    (state) => state.systemRole || state.user?.systemRole || state.user?.role
  );
  const selectedProjectRole = useAuthStore((state) => state.selectedProjectRole);
  const role = getEffectiveRole(systemRole, selectedProjectRole) || systemRole;
  const normalizedRole = normalizeRole(role);

  const [survey, setSurvey] = useState<PublishedSurveyResponse | null>(null);
  const [schema, setSchema] = useState<SurveySchema | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<RuntimePhoto[]>([]);
  const [submissionId, setSubmissionId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const uploadedPhotoKeys = useRef<Set<string>>(new Set());
  const [coords, setCoords] = useState<{ latitude: number; longitude: number }>({
    latitude: 0,
    longitude: 0,
  });

  useEffect(() => {
    let cancelled = false;

    async function loadSurvey() {
      try {
        setLoading(true);
        const response = await loadPublishedSurveyPayload(formId, role);
        if (cancelled) return;

        const data = unwrapApiData<PublishedSurveyResponse | null>(response, null);

        setSurvey(data);
        setSchema(
          safeParseSurveySchema(data?.surveyJson, data?.formName || "Assigned form")
        );

        const draftSubmissionId =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("submissionId") || ""
            : "";

        if (draftSubmissionId) {
          setSubmissionId(draftSubmissionId);
          try {
            const draftResponse = await getSubmissionSurvey(draftSubmissionId);
            if (cancelled) return;
            const draft = unwrapApiData<SubmissionSurveyResponse | null>(
              draftResponse,
              null
            );
            setAnswers(parseAnswers(draft?.answersJson));
          } catch (draftError) {
            if (!cancelled) {
              toast.error(
                getErrorMessage(draftError, "Failed to restore draft answers")
              );
            }
          }
        }
      } catch (error) {
        if (cancelled) return;
        toast.error(
          getErrorMessage(
            error,
            "Failed to load published form. Please ensure this form is published."
          )
        );
        setSurvey(null);
        setSchema(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    function requestLocation() {
      if (!navigator.geolocation) return;

      navigator.geolocation.getCurrentPosition(
        (position) =>
          setCoords({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }),
        () => undefined,
        { enableHighAccuracy: true, maximumAge: 0 }
      );
    }

    loadSurvey();
    requestLocation();

    return () => {
      cancelled = true;
    };
  }, [formId, role]);

  async function ensureSubmission() {
    if (submissionId) return submissionId;

    const response = await createSubmission(formId, coords);
    const submission = unwrapApiData<{ id?: string }>(response, {});

    if (!submission.id) {
      throw new Error("Submission ID was not returned by backend");
    }

    setSubmissionId(submission.id);
    return submission.id;
  }

  function clearFieldError(fieldId: string) {
    setErrors((current) => {
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
  }

  function buildAnswersJson(submitted = false) {
    return JSON.stringify({
      answers,
      schemaVersion: survey?.version || schema?.version || 1,
      savedAt: new Date().toISOString(),
      submittedAt: submitted ? new Date().toISOString() : undefined,
    });
  }

  async function uploadCapturedPhotos(id: string) {
    for (const photo of photos) {
      const uploadKey = `${id}:${photo.fieldId}:${photo.file.name}:${photo.file.size}:${photo.file.lastModified}`;

      if (uploadedPhotoKeys.current.has(uploadKey)) {
        continue;
      }

      await uploadPhoto(
        id,
        photo.file,
        photo.latitude ?? coords.latitude,
        photo.longitude ?? coords.longitude
      );

      uploadedPhotoKeys.current.add(uploadKey);
    }
  }

  async function handleSaveDraft() {
    try {
      setSaving(true);
      const id = await ensureSubmission();

      await saveAnswers(id, buildAnswersJson(false));
      await uploadCapturedPhotos(id);

      toast.success("Draft saved");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save draft"));
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    if (!schema) return;

    const result = validateSurveyAnswers(schema, answers);
    setErrors(result.errors);

    if (!result.valid) {
      const firstError = Object.values(result.errors)[0];
      toast.error(firstError || "Please fix validation issues before submitting.");
      return;
    }

    try {
      setSaving(true);
      const id = await ensureSubmission();

      await saveAnswers(id, buildAnswersJson(true));
      await uploadCapturedPhotos(id);
      await submitSubmission(id);

      toast.success("Form submitted for Quality Checker review");
      setAnswers({});
      setPhotos([]);
      setSubmissionId("");
      uploadedPhotoKeys.current.clear();
      router.push("/my/submissions");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to submit form"));
    } finally {
      setSaving(false);
    }
  }

  function requestLocation() {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) =>
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 0 }
    );
  }

  if (loading) {
    return (
      <div className="p-6">
        <SkeletonLines count={6} />
      </div>
    );
  }

  if (!schema) {
    return (
      <div className="p-6 text-sm text-slate-500">
        No published survey schema available.
      </div>
    );
  }

  const canSubmitAsAccessor = canUseAccessorSubmissionControls(role);
  const backHref = canSubmitAsAccessor ? "/my/forms" : "/forms";
  const eyebrow = canSubmitAsAccessor
    ? "Accessor Flow"
    : `${roleLabel(role)} Flow`;

  return (
    <div className="space-y-8">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-sm font-semibold text-teal-600"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Forms
      </Link>

      <PageHeader
        eyebrow={eyebrow}
        title={survey?.formName || schema.title}
        description={
          canSubmitAsAccessor
            ? "Fill the published form and submit it for Quality Checker review."
            : "Preview the published form. Only Accessors can save drafts or submit responses."
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_.32fr]">
        <SurveyRuntime
          schema={schema}
          answers={answers}
          errors={errors}
          onAnswersChange={setAnswers}
          onErrorClear={clearFieldError}
          onPhotosChange={setPhotos}
        />

        <Card className="h-fit rounded-xl">
          <CardHeader>
            <CardTitle>
              {canSubmitAsAccessor ? "Submission Control" : "Preview"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900">
              <p className="font-semibold">GPS</p>
              <p>
                {coords.latitude || "-"}, {coords.longitude || "-"}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2 rounded-xl"
                onClick={requestLocation}
              >
                Refresh location
              </Button>
            </div>

            {Object.keys(errors).length ? (
              <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
                <p className="font-semibold">Validation issues</p>
                <p>{Object.keys(errors).length} field(s) need correction.</p>
              </div>
            ) : null}

            {canSubmitAsAccessor && submissionId ? (
              <div className="break-all rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900">
                Draft ID: {submissionId}
              </div>
            ) : null}

            {canSubmitAsAccessor ? (
              <>
                <Button
                  variant="outline"
                  className="w-full rounded-lg font-semibold"
                  disabled={saving}
                  onClick={handleSaveDraft}
                >
                  Save Draft
                </Button>

                <Button
                  className="w-full rounded-lg font-semibold"
                  disabled={saving}
                  onClick={handleSubmit}
                >
                  Submit for QC
                </Button>
              </>
            ) : (
              <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                Active role is {roleLabel(role) || normalizedRole || "not Accessor"}.
                Switch to Accessor to save a draft or submit this form.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function parseAnswers(raw?: string): Record<string, unknown> {
  if (!raw) return {};

  try {
    const parsed: unknown = JSON.parse(raw);

    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      "answers" in parsed
    ) {
      const nested = (parsed as { answers?: unknown }).answers;
      if (nested && typeof nested === "object" && !Array.isArray(nested)) {
        return nested as Record<string, unknown>;
      }
    }

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }

    return {};
  } catch {
    return {};
  }
}
