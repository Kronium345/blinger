/**
 * The optional "Add photos" step runs straight after onboarding saves the profile (uploads need a
 * profile). In memory only: set when onboarding finishes, taken once by the tabs layout.
 */
let pending = false;

export function queuePhotoStep() {
  pending = true;
}

export function takePhotoStep(): boolean {
  const was = pending;
  pending = false;
  return was;
}
