export type FormWizardStep = {
  id: string;
  title: string;
  description?: string;
  optional?: boolean;
};

export type FormWizardBaseProps = {
  label: string;
  steps: readonly FormWizardStep[];
  currentStep: number;
  canAdvance?: boolean;
  previousLabel?: string;
  nextLabel?: string;
  completeLabel?: string;
  summary?: string;
};

export const FORM_WIZARD_PARTS = {
  root: "acme-form-wizard",
  header: "acme-form-wizard__header",
  progress: "acme-form-wizard__progress",
  steps: "acme-form-wizard__steps",
  step: "acme-form-wizard__step",
  stepIndex: "acme-form-wizard__step-index",
  stepTitle: "acme-form-wizard__step-title",
  body: "acme-form-wizard__body",
  heading: "acme-form-wizard__heading",
  description: "acme-form-wizard__description",
  content: "acme-form-wizard__content",
  summary: "acme-form-wizard__summary",
  footer: "acme-form-wizard__footer",
  previous: "acme-form-wizard__previous",
  next: "acme-form-wizard__next",
  complete: "acme-form-wizard__complete",
} as const;

export function clampWizardStep(step: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(Math.trunc(step), total - 1));
}
