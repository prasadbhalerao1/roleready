/**
 * @file Drawer wrapper that shows SkillPanel for the selected skill (shared by Dashboard and Roadmap).
 * Owns: open/close wiring and the drawer title.
 * Does not: own the selection (the page passes `skillId`).
 * A11y: Drawer provides the focus trap, Escape and focus return to the control that opened it.
 */
import type { Knowledge } from "@roleready/shared/knowledge";
import type { Profile } from "@roleready/shared/schemas/profile";
import { Drawer } from "../../components/ui/Overlay.tsx";
import type { DerivedProfile } from "../profile/derive.ts";
import { SkillPanel } from "./SkillPanel.tsx";

/** Drawer props. */
export interface SkillDrawerProps {
  skillId: string | null;
  onClose: () => void;
  view: DerivedProfile;
  knowledge: Knowledge;
  profile: Profile;
}

/**
 * Skill detail drawer.
 * @param props - Drawer props.
 */
export function SkillDrawer({ skillId, onClose, view, knowledge, profile }: SkillDrawerProps) {
  const name = skillId ? (knowledge.skills.get(skillId)?.name ?? "Skill") : "Skill";
  return (
    <Drawer
      open={skillId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={name}
    >
      {skillId ? (
        <SkillPanel skillId={skillId} view={view} knowledge={knowledge} profile={profile} />
      ) : null}
    </Drawer>
  );
}
