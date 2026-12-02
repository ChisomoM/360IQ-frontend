// Where a type-specific view of proposal content plugs in. A type that is not listed uses
// the generic field list (ContentView).

import type { ComponentType } from "react";
import type { EditorHints } from "./contentEdit";
import { CONTACT_HINTS, FIELD_HINTS, NOTE_HINTS, PEP_HINTS, PERSON_HINTS, SIGNAL_HINTS } from "./researchLabels";
import {
  ResearchContactEditingContext,
  ResearchContactView,
  ResearchFieldView,
  ResearchNoteEditingContext,
  ResearchNoteView,
  ResearchPepView,
  ResearchPersonView,
  ResearchSignalView,
  type ProposalViewProps,
} from "./ResearchViews";

export interface ProposalRenderer {
  /** Replaces the generic field list. Must render the content as text, never as HTML. */
  View: ComponentType<ProposalViewProps>;
  /** Shown above the editor, with the content as it is being typed. */
  EditingContext?: ComponentType<ProposalViewProps>;
  /** The view compares with the company's values today, so the company is needed. */
  needsCompany?: boolean;
  /** Labels, order and allowed values for the field editor. */
  editor?: EditorHints;
  /** Set when approving needs a note from the reviewer. */
  approvalNote?: { title: string; description: string };
}

/** Keyed by proposal type. */
export const PROPOSAL_RENDERERS: ReadonlyMap<string, ProposalRenderer> = new Map<string, ProposalRenderer>([
  ["research.field", { View: ResearchFieldView, editor: FIELD_HINTS, needsCompany: true }],
  ["research.note", { View: ResearchNoteView, EditingContext: ResearchNoteEditingContext, editor: NOTE_HINTS, needsCompany: true }],
  ["research.person", { View: ResearchPersonView, editor: PERSON_HINTS }],
  ["research.contact", { View: ResearchContactView, EditingContext: ResearchContactEditingContext, editor: CONTACT_HINTS }],
  ["research.signal", { View: ResearchSignalView, editor: SIGNAL_HINTS }],
  [
    "research.pep",
    {
      View: ResearchPepView,
      editor: PEP_HINTS,
      approvalNote: {
        title: "Record your decision",
        description:
          "Approving records your decision and your note. It does not change the company profile or add a signal. This is only a possible match, so say what you checked and why you are approving it.",
      },
    },
  ],
]);
