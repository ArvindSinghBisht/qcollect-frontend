"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bell, Building2, CheckCircle2, ClipboardCheck, FileText, FolderKanban, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { MetricCard } from "@/components/common/MetricCard";
import { RoleBadge } from "@/components/common/RoleBadge";
import { useAuthStore } from "@/store/auth.store";
import { getEffectiveRole, normalizeRole, roleLabel } from "@/lib/flow";
import { unwrapApiData } from "@/lib/api-response";
import { normalizeSubmissionStatus } from "@/lib/submission-status";
import {
  getCounts,
  getProjectAdminDashboard,
  getQualityDashboard,
  getTrend,
} from "@/services/dashboard.service";
import { getForms, getMyForms } from "@/services/form.service";
import { getProjects } from "@/services/project.service";
import {
  getMySubmissions,
  getPendingSubmissions,
  getReviewedSubmissions,
} from "@/services/submission.service";
import type { Form, MobileFormResponse } from "@/types/form";
import type { Project } from "@/types/project";
import type { Submission } from "@/types/submission";

type DashboardMetricCounts = {
  projects: number;
  forms: number;
  pending: number;
  approved: number;
  rejected: number;
};

function countByStatus(items: Submission[], status: string) {
  return items.filter(
    (item) => normalizeSubmissionStatus(item.status) === status
  ).length;
}

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const systemRole = useAuthStore((state) => state.systemRole || state.user?.systemRole || state.user?.role);
  const selectedProjectRole = useAuthStore((state) => state.selectedProjectRole);
  const selectedProjectId = useAuthStore((state) => state.selectedProjectId);
  const role = getEffectiveRole(systemRole, selectedProjectRole) || systemRole;
  const normalizedRole = normalizeRole(role);
  const [projects, setProjects] = useState<Project[]>([]);
  const [counts, setCounts] = useState<DashboardMetricCounts>({
    projects: 0,
    forms: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [trend, setTrend] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        setLoading(true);

        const membershipIds = new Set(
          (user?.projects || [])
            .map((project) => project.projectId)
            .filter(Boolean)
        );

        const [projectsResponse, countsResponse, trendResponse] =
          await Promise.allSettled([getProjects(), getCounts(), getTrend()]);

        if (cancelled) return;

        let nextProjects =
          projectsResponse.status === "fulfilled"
            ? unwrapApiData<Project[]>(projectsResponse.value, [])
            : [];

        // Acc / QC / PA memberships: prefer selected project, else login memberships.
        if (
          normalizedRole === "ACCESSOR" ||
          normalizedRole === "QUALITY_CHECKER" ||
          normalizedRole === "PROJECT_ADMIN"
        ) {
          if (selectedProjectId) {
            nextProjects = nextProjects.filter(
              (project) => project.id === selectedProjectId
            );
            if (!nextProjects.length) {
              const membership = (user?.projects || []).find(
                (project) => project.projectId === selectedProjectId
              );
              if (membership) {
                nextProjects = [
                  {
                    id: membership.projectId,
                    name: membership.projectName || membership.name || "Project",
                  },
                ];
              }
            }
          } else if (membershipIds.size) {
            nextProjects = nextProjects.filter((project) =>
              membershipIds.has(project.id)
            );
          }
        }

        const baseCounts =
          countsResponse.status === "fulfilled"
            ? unwrapApiData<Record<string, number>>(countsResponse.value, {})
            : {};

        const nextCounts: DashboardMetricCounts = {
          projects: nextProjects.length || Number(baseCounts.projects || 0),
          forms: Number(baseCounts.forms || 0),
          pending: Number(
            baseCounts.pending ||
              baseCounts.pendingSubmissions ||
              baseCounts.submitted ||
              0
          ),
          approved: Number(
            baseCounts.approved || baseCounts.approvedSubmissions || 0
          ),
          rejected: Number(
            baseCounts.rejected || baseCounts.rejectedSubmissions || 0
          ),
        };

        if (normalizedRole === "ACCESSOR") {
          const [mineResult, formsResult] = await Promise.allSettled([
            getMySubmissions(),
            getMyForms(),
          ]);
          if (cancelled) return;

          const mine =
            mineResult.status === "fulfilled"
              ? unwrapApiData<Submission[]>(mineResult.value, [])
              : [];
          const myForms =
            formsResult.status === "fulfilled"
              ? unwrapApiData<MobileFormResponse[]>(formsResult.value, [])
              : [];

          nextCounts.forms = myForms.length;
          nextCounts.pending = countByStatus(mine, "SUBMITTED");
          nextCounts.approved = countByStatus(mine, "APPROVED");
          nextCounts.rejected = countByStatus(mine, "REJECTED");
        } else if (normalizedRole === "QUALITY_CHECKER") {
          const [pendingResult, qualityResult, reviewedResult] =
            await Promise.allSettled([
              getPendingSubmissions(),
              getQualityDashboard(),
              getReviewedSubmissions(),
            ]);
          if (cancelled) return;

          const pending =
            pendingResult.status === "fulfilled"
              ? unwrapApiData<Submission[]>(pendingResult.value, [])
              : [];
          nextCounts.pending = pending.length;

          if (qualityResult.status === "fulfilled") {
            const quality = unwrapApiData<Record<string, number>>(
              qualityResult.value,
              {}
            );
            nextCounts.pending = Number(
              quality.pendingReviews ?? nextCounts.pending
            );
            nextCounts.approved = Number(quality.approved || 0);
            nextCounts.rejected = Number(quality.rejected || 0);
          } else if (reviewedResult.status === "fulfilled") {
            // Fallback when role dashboard is unavailable but reviewed list works.
            const reviewed = unwrapApiData<Submission[]>(
              reviewedResult.value,
              []
            );
            nextCounts.approved = countByStatus(reviewed, "APPROVED");
            nextCounts.rejected = countByStatus(reviewed, "REJECTED");
          }

          if (selectedProjectId) {
            try {
              const formsResponse = await getForms(selectedProjectId);
              if (!cancelled) {
                nextCounts.forms = unwrapApiData<Form[]>(formsResponse, []).length;
              }
            } catch {
              // keep baseline forms count
            }
          }
        } else if (normalizedRole === "PROJECT_ADMIN") {
          const [adminResult, formsResult, pendingResult] =
            await Promise.allSettled([
              getProjectAdminDashboard(),
              selectedProjectId
                ? getForms(selectedProjectId)
                : Promise.reject(new Error("no project")),
              selectedProjectId
                ? getPendingSubmissions(selectedProjectId)
                : Promise.reject(new Error("no project")),
            ]);
          if (cancelled) return;

          if (adminResult.status === "fulfilled") {
            const admin = unwrapApiData<Record<string, number>>(
              adminResult.value,
              {}
            );
            nextCounts.forms = Number(admin.forms || nextCounts.forms);
            nextCounts.pending = Number(
              admin.submitted || admin.pending || nextCounts.pending
            );
            nextCounts.approved = Number(admin.approved || 0);
            nextCounts.rejected = Number(admin.rejected || 0);
          }

          if (formsResult.status === "fulfilled") {
            nextCounts.forms = unwrapApiData<Form[]>(formsResult.value, []).length;
          }
          if (pendingResult.status === "fulfilled") {
            nextCounts.pending = unwrapApiData<Submission[]>(
              pendingResult.value,
              []
            ).length;
          }
        }

        setProjects(nextProjects);
        setCounts(nextCounts);

        if (trendResponse.status === "fulfilled") {
          setTrend(
            unwrapApiData<Array<Record<string, unknown>>>(trendResponse.value, [])
          );
        }
      } catch (error) {
        console.error(error);
        toast.error("Dashboard loaded with limited data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [normalizedRole, selectedProjectId, user?.projects]);

  const chartData = useMemo(() => {
    if (trend.length) {
      return trend.map((item, index) => ({
        name: String(item.date || item.month || item.label || `Day ${index + 1}`),
        submissions: Number(item.count || item.total || item.submissions || 0),
      }));
    }

    return [
      { name: "Pending", submissions: counts.pending },
      { name: "Approved", submissions: counts.approved },
      { name: "Rejected", submissions: counts.rejected },
    ];
  }, [trend, counts]);

  const actions = {
    SUPER_ADMIN: [
      { title: "Create Tenant", href: "/tenants", icon: Building2 },
      { title: "Create Tenant Admin", href: "/tenants", icon: Users },
    ],
    TENANT_ADMIN: [
      { title: "Create Project", href: "/projects", icon: FolderKanban },
      { title: "Create Project Admin", href: "/projects", icon: Users },
    ],
    PROJECT_ADMIN: [
      { title: "Manage Forms", href: "/forms", icon: FileText },
      { title: "Create Accessor/QC", href: "/projects", icon: Users },
    ],
    ACCESSOR: [
      { title: "My Forms", href: "/my/forms", icon: FileText },
      { title: "Drafts", href: "/my/drafts", icon: ClipboardCheck },
    ],
    QUALITY_CHECKER: [
      { title: "Pending Reviews", href: "/submissions/pending", icon: ClipboardCheck },
      { title: "Notifications", href: "/notifications", icon: Bell },
    ],
  } as const;

  const quickActions = actions[normalizedRole as keyof typeof actions] || actions.TENANT_ADMIN;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Workspace overview"
        title={`Welcome${user?.firstName ? `, ${user.firstName}` : ""}`}
        description={`You are working as ${roleLabel(role)}. Track your projects, submissions and review activity.`}
      >
        <RoleBadge role={normalizedRole} />
      </PageHeader>

      <div className="metrics-strip grid md:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Projects" value={counts.projects} icon={<FolderKanban className="h-5 w-5" />} hint="Scoped to your workspace" />
        <MetricCard label="Forms" value={counts.forms} icon={<FileText className="h-5 w-5" />} hint="Dynamic forms" />
        <MetricCard label="Pending" value={counts.pending} icon={<ClipboardCheck className="h-5 w-5" />} hint="Awaiting review" />
        <MetricCard label="Approved" value={counts.approved} icon={<CheckCircle2 className="h-5 w-5" />} hint="Accepted submissions" />
        <MetricCard label="Rejected" value={counts.rejected} icon={<ClipboardCheck className="h-5 w-5" />} hint="Needs correction" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_.7fr]">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Submission activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="submissions" fill="var(--primary)" maxBarSize={42} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link key={action.title} href={action.href}>
                  <div className="flex items-center justify-between rounded-lg border p-4 transition hover:bg-slate-50 dark:hover:bg-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-teal-50 p-2 text-teal-600"><Icon className="h-4 w-4" /></div>
                      <div className="font-semibold">{action.title}</div>
                    </div>
                    <Button variant="outline" size="sm">Open</Button>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle>Recent projects</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-sm text-slate-500">Loading...</div>
          ) : projects.length ? (
            <div className="recent-project-list">
              {projects.slice(0, 6).map((project) => (
                <Link key={project.id} href={`/projects/${project.id}`}>
                  <div className="recent-project-row p-4 transition">
                    <p className="font-semibold">{project.name}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-500">{project.description || "No description"}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-lg bg-slate-50 p-5 text-sm text-slate-500 dark:bg-slate-900">
              No projects available yet. Use the next step for your role to start the workflow.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
