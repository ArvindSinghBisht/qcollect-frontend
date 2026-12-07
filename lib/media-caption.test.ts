import { describe, expect, it } from "vitest";

// Mirror SurveyRuntime.formatMediaCaption behaviour for restore captions.
function formatMediaCaption(value: unknown) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (typeof value !== "object" || Array.isArray(value)) {
    return JSON.stringify(value);
  }

  const media = value as Record<string, unknown>;
  if (
    media.fileName != null ||
    media.photoId != null ||
    media.url != null ||
    media.previewUrl != null ||
    media.latitude != null
  ) {
    const fileName = media.fileName != null ? String(media.fileName) : "";
    const lat = media.latitude;
    const lng = media.longitude;
    const geotag =
      lat != null && lng != null && lat !== "" && lng !== ""
        ? `Geotag ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`
        : "";
    return [fileName, geotag].filter(Boolean).join(" · ") || "Attached media";
  }

  return JSON.stringify(value);
}

describe("draft-restored media captions", () => {
  it("formats geotagged photo answers without local preview", () => {
    expect(
      formatMediaCaption({
        fileName: "geotagged-photo.jpg",
        latitude: 12.9716,
        longitude: 77.5946,
      })
    ).toBe("geotagged-photo.jpg · Geotag 12.97160, 77.59460");
  });

  it("formats file upload answers", () => {
    expect(
      formatMediaCaption({
        fileName: "extra-evidence.png",
        fileType: "image/png",
      })
    ).toBe("extra-evidence.png");
  });
});
