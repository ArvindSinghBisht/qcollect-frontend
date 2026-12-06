import { describe, expect, it } from "vitest";
import {
  canUseAccessorSubmissionControls,
  getSubmissionDisplayTitle,
} from "./submission-display";

describe("canUseAccessorSubmissionControls", () => {
  it("allows ACCESSOR only", () => {
    expect(canUseAccessorSubmissionControls("ACCESSOR")).toBe(true);
    expect(canUseAccessorSubmissionControls("accessor")).toBe(true);
  });

  it("hides draft/submit for PA and other roles", () => {
    expect(canUseAccessorSubmissionControls("PROJECT_ADMIN")).toBe(false);
    expect(canUseAccessorSubmissionControls("QUALITY_CHECKER")).toBe(false);
    expect(canUseAccessorSubmissionControls("TENANT_ADMIN")).toBe(false);
    expect(canUseAccessorSubmissionControls(null)).toBe(false);
    expect(canUseAccessorSubmissionControls(undefined)).toBe(false);
  });
});

describe("getSubmissionDisplayTitle", () => {
  it("prefers formName from the API", () => {
    expect(
      getSubmissionDisplayTitle({
        formName: "Site Inspection",
        formId: "547e0894-aaaa-bbbb-cccc-ddddeeeeffff",
      })
    ).toBe("Site Inspection");
  });

  it("uses resolved form names instead of UUID labels", () => {
    const formId = "547e0894-aaaa-bbbb-cccc-ddddeeeeffff";
    expect(
      getSubmissionDisplayTitle({ formId }, { [formId]: "Road Site Check" })
    ).toBe("Road Site Check");
  });

  it("does not use a bare UUID as the title", () => {
    const formId = "547e0894-aaaa-bbbb-cccc-ddddeeeeffff";
    expect(getSubmissionDisplayTitle({ formId }, { [formId]: formId })).toBe(
      "Untitled form"
    );
    expect(getSubmissionDisplayTitle({ formId: formId })).toBe("Untitled form");
    expect(getSubmissionDisplayTitle({})).toBe("Untitled form");
  });
});
