import type { AppStep } from "../types";

export interface WorkflowStep {
  id: AppStep;
  /** Short label for navigation. */
  label: string;
}

/** The six steps of the workflow, in order. */
export const WORKFLOW_STEPS: WorkflowStep[] = [
  { id: "capture", label: "Capture" },
  { id: "validate", label: "Validate" },
  { id: "measure", label: "Measure" },
  { id: "reconstruct", label: "Reconstruct" },
  { id: "preview", label: "Preview" },
  { id: "export", label: "Export" },
];

export function stepLabel(id: AppStep): string {
  return WORKFLOW_STEPS.find((s) => s.id === id)?.label ?? id;
}

export function previousStep(id: AppStep): AppStep {
  const i = WORKFLOW_STEPS.findIndex((s) => s.id === id);
  return WORKFLOW_STEPS[Math.max(0, i - 1)].id;
}

export function nextStep(id: AppStep): AppStep {
  const i = WORKFLOW_STEPS.findIndex((s) => s.id === id);
  return WORKFLOW_STEPS[Math.min(WORKFLOW_STEPS.length - 1, i + 1)].id;
}
