import studies from "./visual-study-index.json";
import type { Locale } from "./i18n";
import { studyLessons, type StudyLens } from "./visual-study-lessons";

export type StudyCard = {
  id: string;
  name: string;
  intro: string;
  image: string;
  tags: number[];
  body?: string;
};

const records = new Map(studies.map((study) => [study.slug, study]));
export const studySlugs = [...records.keys()];

const imageExercises: Record<string, readonly [string, string]> = {
  "place-exercise-equipment-outside-the-walking-line": [
    "Følg den lyse stripen fra vinduet forbi manualene. Tegn inn hvor den første treningsmatten kan ligge mens veien til døren holdes fri.",
    "Trace the sunlit strip past the weights. Mark where you could unroll a mat while keeping the route to the door clear.",
  ],
  "study-courtyard-shadows-along-the-steps": [
    "Se på det nederste trinnet og det neste. Dekk til skyggen ved kanten. Hvilket nivåskifte er fremdeles lett å lese?",
    "Look at the lowest step and the one above it. Cover the shadow along the edge. Which change of level is still easy to read?",
  ],
  "check-the-silhouette-of-an-instrument-by-glass": [
    "Følg konturen av instrumentet foran glassveggen. Sammenlign den med den mørke delen av rommet. Hvor blir kanten borte?",
    "Trace the instrument against the glazing, then against the darker part of the room. Where does its outline disappear?",
  ],
  "align-a-low-platform-with-a-mountain-window": [
    "Følg kanten av det fremste trinnet mot vinduet. Sammenlign den med kanten av sengen. Forsøk å forskyve bare sengen på en skisse.",
    "Follow the front platform edge towards the window and compare it with the bed frame. In a sketch, move only the bed and see which alignment you lose.",
  ],
};

function studyWorkflow(lens: string) {
  if (["glow", "shadow", "task", "contrast"].includes(lens)) return "lighting-reimagination";
  if (["texture", "grain", "accent", "mirror"].includes(lens)) return "material-refinement";
  if (["zone", "figure", "empty"].includes(lens)) return "furniture-refresh";
  return "room-reimagination";
}

// Resolve only public editorial records. A study can never stand in for a saved private upload.
export function editorialSample(id: unknown) {
  if (typeof id !== "string" || !id.startsWith("study-")) return;
  const record = records.get(id.slice(6));
  if (!record) return;
  return { id, name: [record.title[0], record.title[1]] as const,
    sampleAlt: [record.observation[0], record.observation[1]] as const,
    image: "/reference/studies/" + record.image + ".webp", sampleTool: studyWorkflow(record.lens) };
}

function details(record: (typeof studies)[number], locale: Locale) {
  const i = locale === "en" ? 1 : 0;
  const lesson = studyLessons[record.lens as StudyLens];
  return {
    id: record.slug,
    name: record.title[i],
    intro: record.observation[i],
    image: "studies/" + record.image,
    tags: [lesson.tag],
    topic: lesson.name[i],
    exercise: (imageExercises[record.slug] ?? lesson.exercise)[i],
    check: lesson.check[i],
    palette: record.palette,
    light: record.light,
    lens: record.lens,
    tool: studyWorkflow(record.lens),
  };
}

export function visualStudy(slug: string, locale: Locale) {
  const record = records.get(slug);
  return record ? details(record, locale) : undefined;
}

export function visualStudyCards(locale: Locale): StudyCard[] {
  return studies.map((record) => {
    const { id, name, intro, image, tags } = details(record, locale);
    return { id, name, intro, image, tags };
  });
}

export function relatedVisualStudies(slug: string, locale: Locale) {
  const index = studySlugs.indexOf(slug);
  if (index === -1) return [];
  const source = studies[index];
  const ordered = [...studies.slice(index + 1), ...studies.slice(0, index)];
  return ordered
    .filter((record) => record.lens === source.lens)
    .slice(0, 2)
    .map((record) => details(record, locale));
}
