import type { ComponentType } from "react";
import ProtectedPdfShowcase from "@/components/ProtectedPdfShowcase";
import SyncFolderShowcase from "@/components/SyncFolderShowcase";
import NewInterfaceShowcase, { NewInterfaceSteps } from "@/components/NewInterfaceShowcase";
import { RELEASE_NOTES } from "@/lib/releaseNotes";

/**
 * Animated visuals that stand in for a release note's text — in the one-time
 * "What's new" popup and above the note in the Updates feed. Keyed by release
 * version; a release without one simply shows its text.
 */
export interface ReleaseShowcase {
  /** Short headline shown with the visual instead of the note's title. */
  headline: string;
  /** One line under the headline (two-column popup only). */
  subtitle?: string;
  /** `bare`: drop the visual's own frame and captions (two-column popup). */
  Visual: ComponentType<{ bare?: boolean }>;
  /**
   * The visual's beats as a list, lit in time with it. A showcase that gives
   * this opens in the wide two-column popup: the bare visual on a
   * dashboard-style stage, the headline and these steps beside it.
   */
  Steps?: ComponentType;
}

const SHOWCASES: Record<string, ReleaseShowcase> = {
  "1.81": { headline: "Protected PDF quotations", Visual: ProtectedPdfShowcase },
  "1.82": { headline: "Your sync folder, laid out like the CRM", Visual: SyncFolderShowcase },
  "2.0": {
    headline: "New year, new interface",
    subtitle: "A calm, modern look in the MagicTech colours, across the whole app.",
    Visual: NewInterfaceShowcase,
    Steps: NewInterfaceSteps,
  },
};

/** The showcase for the release note with this title, if it has one. */
export function showcaseForTitle(title: string): ReleaseShowcase | null {
  const note = RELEASE_NOTES.find((n) => n.title === title);
  return (note && SHOWCASES[note.version]) || null;
}
