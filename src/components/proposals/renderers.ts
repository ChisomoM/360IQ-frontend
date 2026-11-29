// Where a type-specific view of proposal content plugs in. No proposal type exists yet, so
// the list is empty and every type uses the generic field list (ContentView).

import type { ComponentType } from "react";

export interface ProposalRenderer {
  /** Replaces the generic field list. Must render the content as text, never as HTML. */
  View: ComponentType<{ content: unknown }>;
}

/** Keyed by proposal type, for example "research.person_role". */
export const PROPOSAL_RENDERERS: ReadonlyMap<string, ProposalRenderer> = new Map<string, ProposalRenderer>();
