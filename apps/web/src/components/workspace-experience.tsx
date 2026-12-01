import { fieldGuides } from "@/lib/field-guides";
import type { Locale } from "@/lib/i18n";
import { ExperienceView } from "./workspace-experience-view";
import { visualStudyCards } from "@/lib/visual-studies";

const sections = [
  "home-experience",
  "knowledge",
  "budget",
  "billing",
  "credits",
] as const;
export type ExperienceRoute = (typeof sections)[number];

export function isExperienceRoute(section: string): section is ExperienceRoute {
  return sections.some((candidate) => section === candidate);
}

export function WorkspaceExperience({
  section,
  locale,
}: {
  section: ExperienceRoute;
  locale: Locale;
}) {
  return <ExperienceView key={section} section={section} locale={locale}
    studyCards={section === "knowledge" ? [...visualStudyCards(locale), ...fieldGuides(locale)] : undefined} />;
}
