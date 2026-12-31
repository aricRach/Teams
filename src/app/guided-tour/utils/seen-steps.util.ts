const SEEN_STEPS_STORAGE_KEY = 'guidedTourSeenSteps';

/** The ids of the tips already seen in this browser. */
export function readSeenStepIds(): Set<string> {
  try {
    const savedIds = JSON.parse(localStorage.getItem(SEEN_STEPS_STORAGE_KEY) ?? '[]');
    return new Set(Array.isArray(savedIds) ? savedIds : []);
  } catch {
    return new Set();
  }
}

export function saveSeenStepIds(seenStepIds: Set<string>) {
  try {
    localStorage.setItem(SEEN_STEPS_STORAGE_KEY, JSON.stringify([...seenStepIds]));
  } catch {} // storage is blocked: the tips will show again next time
}
