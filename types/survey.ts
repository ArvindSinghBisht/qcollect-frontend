export type SurveyFieldType =
  | "Text"
  | "Long text"
  | "Email"
  | "Number"
  | "Dropdown"
  | "Checkbox"
  | "Radio group"
  | "Date"
  | "File upload"
  | "Signature"
  | "Rating"
  | "NPS score"
  | "Address"
  | "Currency"
  | "Matrix"
  | "Repeater"
  | "Live location"
  | "Geotagged photo"
  | "Heading"
  | "Paragraph"
  | "Divider"
  | "Columns"
  | "Section"
  | "Tabs";

export type FieldWidth = "25%" | "33%" | "50%" | "66%" | "75%" | "100%";

export type ValidationType =
  | "required"
  | "minLength"
  | "maxLength"
  | "minValue"
  | "maxValue"
  | "regex"
  | "email"
  | "mobile"
  | "number"
  | "datePast"
  | "dateFuture"
  | "fileType"
  | "fileSize"
  | "gpsRequired"
  | "photoRequired"
  | "signatureRequired";

export type LogicOperator =
  | "equals"
  | "notEquals"
  | "contains"
  | "notContains"
  | "greaterThan"
  | "lessThan"
  | "isEmpty"
  | "isNotEmpty";

export type LogicAction =
  | "show"
  | "hide"
  | "enable"
  | "disable"
  | "require"
  | "optional"
  | "setValue";

export interface SurveyValidationRule {
  id: string;
  type: ValidationType;
  enabled: boolean;
  value?: string | number | boolean;
  message?: string;
}

export interface SurveyLogicRule {
  id: string;
  enabled: boolean;

  sourceFieldId: string;
  operator: LogicOperator;
  value?: string | number | boolean;

  action: LogicAction;
  targetFieldId: string;
  targetValue?: string | number | boolean;
}

export interface MatrixRow {
  id: string;
  label: string;
}

export interface MatrixColumn {
  id: string;
  label: string;
}

export interface SurveyField {
  id: string;
  type: SurveyFieldType | string;

  label: string;
  placeholder?: string;

  // Existing field name kept for compatibility
  help?: string;

  // New readable alias, useful for future UI
  helpText?: string;

  required?: boolean;
  readOnly?: boolean;
  hidden?: boolean;

  width?: FieldWidth | string;

  defaultValue?: unknown;

  // Options for Dropdown, Checkbox, Radio
  options?: string[];

  // Text validations
  minLength?: number;
  maxLength?: number;
  regex?: string;

  // Number / Currency validations
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;

  // Date validations
  minDate?: string;
  maxDate?: string;
  disablePastDates?: boolean;
  disableFutureDates?: boolean;

  // File upload
  allowedFileTypes?: string[];
  maxFileSizeMB?: number;
  multipleFiles?: boolean;

  // Rating / NPS
  ratingScale?: number;
  npsMinLabel?: string;
  npsMaxLabel?: string;

  // Matrix
  matrixRows?: MatrixRow[];
  matrixColumns?: MatrixColumn[];

  // Repeater
  repeaterFields?: SurveyField[];
  minRepeats?: number;
  maxRepeats?: number;

  // Location
  highAccuracy?: boolean;
  continuousTracking?: boolean;

  // Geotagged photo
  geotagRequired?: boolean;
  includeTimestamp?: boolean;
  allowGalleryUpload?: boolean;
  requireCameraOnly?: boolean;

  // Validation and logic
  validations?: SurveyValidationRule[];
  logic?: SurveyLogicRule[];

  // UI / design
  fieldWidth?: FieldWidth | string;
  cssClass?: string;
  backgroundColor?: string;
  textColor?: string;

    // Layout settings
    sectionStyle?: "plain" | "card" | "highlight";
    columnCount?: number;
    columnGap?: number;
    columnLabels?: string[];
    tabLabels?: string[];
    defaultActiveTab?: string;
    children?: SurveyField[];
    columnChildren?: Record<string, SurveyField[]>;
    tabChildren?: Record<string, SurveyField[]>;
}

export interface SurveyPage {
  id: string;
  title: string;
  description?: string;
  fields: SurveyField[];
}

export interface SurveySchema {
  title: string;
  description?: string;
  pages: SurveyPage[];
  version?: number;
  logic?: SurveyLogicRule[];
}

export interface SurveyAnswerPayload {
  answers: Record<string, unknown>;
  submittedAt?: string;
  savedAt?: string;
  schemaVersion?: number;
}

export function createDefaultSurveySchema(
  title = "Untitled form",
  description = ""
): SurveySchema {
  return {
    title,
    description,
    version: 1,
    pages: [
      {
        id: "page-1",
        title: "Page 1",
        description: "",
        fields: [
          {
            id: `heading-${Date.now()}`,
            type: "Heading",
            label: title || "Untitled form",
            help: description || "Start building your assessment form.",
            width: "100%",
            required: false,
            readOnly: false,
            hidden: false,
          },
        ],
      },
    ],
  };
}

/** SurveyJS page/element payloads may arrive alongside QCollect `fields`. */
type SurveyJsChoice = string | { value?: string | number; text?: string; label?: string };
type LooseSurveyField = Partial<SurveyField> & {
  name?: string;
  title?: string;
  isRequired?: boolean;
  readOnly?: boolean | string;
  choices?: SurveyJsChoice[];
  inputType?: string;
  description?: string;
  elements?: LooseSurveyField[];
  templateElements?: LooseSurveyField[];
};

type LooseSurveyPage = Partial<SurveyPage> & {
  name?: string;
  elements?: LooseSurveyField[];
};

const SURVEYJS_TYPE_MAP: Record<string, SurveyFieldType> = {
  text: "Text",
  comment: "Long text",
  email: "Email",
  number: "Number",
  dropdown: "Dropdown",
  checkbox: "Checkbox",
  tagbox: "Checkbox",
  radiogroup: "Radio group",
  boolean: "Checkbox",
  date: "Date",
  file: "File upload",
  signaturepad: "Signature",
  rating: "Rating",
  nps: "NPS score",
  multipletext: "Address",
  matrix: "Matrix",
  matrixdropdown: "Matrix",
  matrixdynamic: "Matrix",
  paneldynamic: "Repeater",
  html: "Paragraph",
  expression: "Paragraph",
  image: "Paragraph",
  panel: "Section",
};

function mapSurveyFieldType(
  type?: string,
  inputType?: string
): SurveyFieldType | string {
  const raw = (type || "Text").trim();
  if (!raw) return "Text";

  // Already a QCollect display type (e.g. "Long text", "Radio group").
  if (/[A-Z\s]/.test(raw) && !SURVEYJS_TYPE_MAP[raw.toLowerCase()]) {
    return raw;
  }

  const lowered = raw.toLowerCase();
  if (lowered === "text") {
    const input = (inputType || "").toLowerCase();
    if (input === "email") return "Email";
    if (input === "number") return "Number";
    if (input === "date" || input === "datetime" || input === "datetime-local") {
      return "Date";
    }
    if (input === "tel" || input === "phone") return "Text";
    return "Text";
  }

  return SURVEYJS_TYPE_MAP[lowered] || raw;
}

function normalizeChoiceOptions(raw?: SurveyJsChoice[] | string[]): string[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((choice) => {
      if (typeof choice === "string" || typeof choice === "number") {
        return String(choice);
      }
      if (choice && typeof choice === "object") {
        const value = choice.text ?? choice.label ?? choice.value;
        return value == null ? "" : String(value);
      }
      return "";
    })
    .filter(Boolean);
}

function pageFieldSource(page: LooseSurveyPage): LooseSurveyField[] {
  if (Array.isArray(page.fields) && page.fields.length > 0) {
    return page.fields as LooseSurveyField[];
  }
  if (Array.isArray(page.elements)) {
    return page.elements;
  }
  if (Array.isArray(page.fields)) {
    return page.fields as LooseSurveyField[];
  }
  return [];
}

export function normalizeSurveyField(
  field: LooseSurveyField,
  index = 0
): SurveyField {
  const mappedType = mapSurveyFieldType(
    typeof field.type === "string" ? field.type : undefined,
    field.inputType
  );
  const isRepeater =
    mappedType === "Repeater" ||
    String(field.type || "").toLowerCase() === "paneldynamic";

  const nestedChildren =
    field.children ||
    field.elements ||
    (isRepeater ? undefined : field.templateElements) ||
    [];

  const choiceOptions = Array.isArray(field.options)
    ? field.options
    : normalizeChoiceOptions(field.choices);

  const repeaterSource = Array.isArray(field.repeaterFields)
    ? field.repeaterFields
    : isRepeater && Array.isArray(field.templateElements)
      ? field.templateElements
      : [];

  return {
    id: field.id || field.name || `field-${Date.now()}-${index}`,
    type: mappedType,
    label: field.label || field.title || field.name || "Untitled field",
    placeholder: field.placeholder || "",
    help: field.help || field.helpText || field.description || "",
    helpText: field.helpText || field.help || field.description || "",
    required: field.required ?? field.isRequired ?? false,
    readOnly: Boolean(field.readOnly),
    hidden: field.hidden ?? false,
    width: field.width || field.fieldWidth || "100%",
    fieldWidth: field.fieldWidth || field.width || "100%",
    options: choiceOptions,
    validations: Array.isArray(field.validations) ? field.validations : [],
    logic: Array.isArray(field.logic) ? field.logic : [],
    sectionStyle: field.sectionStyle || "card",
    columnCount: field.columnCount || 2,
    columnGap: field.columnGap || 12,
    columnLabels: field.columnLabels || ["Column 1", "Column 2"],
    tabLabels: field.tabLabels || ["Tab 1", "Tab 2"],
    defaultActiveTab: field.defaultActiveTab || "Tab 1",

    children: Array.isArray(nestedChildren)
      ? nestedChildren.map((child, childIndex) =>
          normalizeSurveyField(child, childIndex)
        )
      : [],

    columnChildren: field.columnChildren
      ? Object.keys(field.columnChildren).reduce<Record<string, SurveyField[]>>(
          (result, columnKey) => {
            result[columnKey] = Array.isArray(field.columnChildren?.[columnKey])
              ? field.columnChildren[columnKey].map((child, childIndex) =>
                  normalizeSurveyField(child, childIndex)
                )
              : [];

            return result;
          },
          {}
        )
      : {},

    tabChildren: field.tabChildren
      ? Object.keys(field.tabChildren).reduce<Record<string, SurveyField[]>>(
          (result, tabKey) => {
            result[tabKey] = Array.isArray(field.tabChildren?.[tabKey])
              ? field.tabChildren[tabKey].map((child, childIndex) =>
                  normalizeSurveyField(child, childIndex)
                )
              : [];

            return result;
          },
          {}
        )
      : {},

    minLength: field.minLength,
    maxLength: field.maxLength,
    regex: field.regex,

    min: field.min,
    max: field.max,
    step: field.step,
    prefix: field.prefix,
    suffix: field.suffix,

    minDate: field.minDate,
    maxDate: field.maxDate,
    disablePastDates: field.disablePastDates ?? false,
    disableFutureDates: field.disableFutureDates ?? false,

    allowedFileTypes: field.allowedFileTypes || [],
    maxFileSizeMB: field.maxFileSizeMB,
    multipleFiles: field.multipleFiles ?? false,

    ratingScale: field.ratingScale || 5,
    npsMinLabel: field.npsMinLabel || "Not likely",
    npsMaxLabel: field.npsMaxLabel || "Very likely",

    matrixRows: field.matrixRows || [],
    matrixColumns: field.matrixColumns || [],

    repeaterFields: repeaterSource.map((child, childIndex) =>
      normalizeSurveyField(child, childIndex)
    ),
    minRepeats: field.minRepeats,
    maxRepeats: field.maxRepeats,

    highAccuracy: field.highAccuracy ?? false,
    continuousTracking: field.continuousTracking ?? false,
    geotagRequired: field.geotagRequired ?? false,
    includeTimestamp: field.includeTimestamp ?? false,
    allowGalleryUpload: field.allowGalleryUpload ?? false,
    requireCameraOnly: field.requireCameraOnly ?? false,

    defaultValue: field.defaultValue,
    cssClass: field.cssClass,
    backgroundColor: field.backgroundColor,
    textColor: field.textColor,
  };
}

export function safeParseSurveySchema(
  value?: string | null,
  fallbackTitle = "Untitled form"
): SurveySchema {
  if (!value) return createDefaultSurveySchema(fallbackTitle);

  try {
    // Avoid `Partial<SurveySchema> & { pages?: LooseSurveyPage[] }` — TS intersects
    // `pages` back to `SurveyPage[]` and drops the legacy `name` field used below.
    const parsed = JSON.parse(value) as {
      title?: string;
      description?: string;
      version?: number;
      logic?: SurveyLogicRule[];
      pages?: LooseSurveyPage[];
    };

    if (!parsed || !Array.isArray(parsed.pages)) {
      return createDefaultSurveySchema(fallbackTitle);
    }

    return {
      title: parsed.title || fallbackTitle,
      description: parsed.description || "",
      version: parsed.version || 1,
      logic: Array.isArray(parsed.logic) ? parsed.logic : [],
      pages: parsed.pages.map((page, pageIndex) => ({
        id: page.id || page.name || `page-${pageIndex + 1}`,
        title: page.title || page.name || `Page ${pageIndex + 1}`,
        description: page.description || "",
        fields: pageFieldSource(page).map((field, fieldIndex) =>
          normalizeSurveyField(field, fieldIndex)
        ),
      })),
    };
  } catch {
    return createDefaultSurveySchema(fallbackTitle);
  }
}

export function serializeSurveySchema(schema: SurveySchema): string {
  return JSON.stringify(schema);
}

export function allSurveyFields(schema: SurveySchema): SurveyField[] {
  return schema.pages.flatMap((page) => page.fields || []);
}

export function findFieldById(schema: SurveySchema, fieldId: string): SurveyField | undefined {
  return allSurveyFields(schema).find((field) => field.id === fieldId);
}

export function fieldIcon(name: string) {
  return (
    {
      Text: "T",
      "Long text": "≡",
      Email: "@",
      Number: "#",
      Dropdown: "⌄",
      Checkbox: "✓",
      "Radio group": "◉",
      Date: "▣",
      "File upload": "↑",
      Signature: "✎",
      Rating: "★",
      "NPS score": "10",
      Address: "⌖",
      Currency: "₹",
      Matrix: "▦",
      Repeater: "↻",
      "Live location": "⌖",
      "Geotagged photo": "◉",
      Heading: "H",
      Paragraph: "¶",
      Divider: "—",
      Columns: "▥",
      Section: "□",
      Tabs: "⊞",
    }[name] || "+"
  );
}