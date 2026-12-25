import type { Session } from '../auth';
import type { FirestoreClient } from '../firestore';

/** What every tool gets: the signed-in user and Firestore reads made as them. */
export interface ToolContext {
  session: Session;
  firestore: FirestoreClient;
}

/** A tool result as JSON text, which Claude reads directly. */
export function jsonResult(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}
