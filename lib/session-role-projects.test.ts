import { describe, expect, it } from "vitest";
import {
  distinctMultiRoles,
  projectsForSessionRole,
} from "@/lib/flow";

const multiRoleMemberships = [
  { projectId: "p1", role: "ACCESSOR" },
  { projectId: "p2", role: "ACCESSOR" },
  { projectId: "p1", role: "QUALITY_CHECKER" },
  { projectId: "p3", role: "PROJECT_ADMIN" },
];

describe("projectsForSessionRole", () => {
  it("keeps the full list when no session role is chosen", () => {
    expect(projectsForSessionRole(multiRoleMemberships, null)).toHaveLength(4);
    expect(distinctMultiRoles(multiRoleMemberships)).toEqual([
      "ACCESSOR",
      "QUALITY_CHECKER",
      "PROJECT_ADMIN",
    ]);
  });

  it("filters to Accessor projects so select-project does not see mixed roles", () => {
    const accessorOnly = projectsForSessionRole(
      multiRoleMemberships,
      "ACCESSOR"
    );

    expect(accessorOnly).toEqual([
      { projectId: "p1", role: "ACCESSOR" },
      { projectId: "p2", role: "ACCESSOR" },
    ]);
    expect(distinctMultiRoles(accessorOnly)).toEqual(["ACCESSOR"]);
  });

  it("filters QC and PA the same way", () => {
    expect(
      projectsForSessionRole(multiRoleMemberships, "QUALITY_CHECKER")
    ).toEqual([{ projectId: "p1", role: "QUALITY_CHECKER" }]);
    expect(
      projectsForSessionRole(multiRoleMemberships, "PROJECT_ADMIN")
    ).toEqual([{ projectId: "p3", role: "PROJECT_ADMIN" }]);
  });
});
