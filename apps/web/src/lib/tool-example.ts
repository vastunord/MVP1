import { homeComparisons } from "./home-comparisons.ts";
import { signaturePair, type RevealPair } from "./signature-pair.ts";

const scenes: Record<string, string> = {
  "room-reimagination": "open-plan", "outdoor-visualization": "white-villa",
  "furniture-refresh": "city-living", "material-refinement": "stone-bath",
  "decor-redefinition": "bedroom-alcove", "pool-redesign": "courtyard-spa",
};
const illustrations: Record<string, readonly [string, string, string, string]> = {
  "seasonal-styling": ["Summer linen on the sofa", "Winter throws on the same sofa", "Sommerlin på sofaen", "Vinterpledd på samme sofa"],
  "visual-cleanup": ["Objects around the console", "The cleared console and floor", "Gjenstander ved konsollbordet", "Ryddet konsollbord og gulv"],
  "resolution-enhancement": ["Soft bookcase detail", "Sharper material detail", "Us­karp bokhylledetalj", "Skarpere materialdetalj"],
  "perspective-correction": ["Slanted corridor verticals", "Straightened corridor verticals", "Skrå linjer i gangen", "Opprettede linjer i gangen"],
  "object-placement": ["Empty console table", "Table with a spherical lamp", "Tomt konsollbord", "Bord med kulelampe"],
  "sky-transformation": ["Boathouse under an overcast sky", "Same boathouse at sunset", "Naust under overskyet himmel", "Samme naust ved solnedgang"],
  "seasonal-transformation": ["Porch and birch in summer", "Same porch and birch in snow", "Veranda og bjørk om sommeren", "Samme veranda og bjørk i snø"],
};
export function toolExample(toolId: string, en: boolean, sampleId?: string): RevealPair | undefined {
  const scene = homeComparisons.find(item => item.id === (sampleId ? sampleId.replace(/^hero-/, "") : scenes[toolId]));
  if (scene) return {before:scene.before, after:scene.after, beforeAlt:scene.beforeAlt[en ? 1 : 0], afterAlt:scene.afterAlt[en ? 1 : 0], ratio:scene.aspectRatio};
  if (sampleId) return;
  if (toolId === "virtual-home-staging") return signaturePair(en);
  if (toolId === "lighting-reimagination") return { before:"/media/signature/concept.webp", after:"/media/examples/practical-evening.webp", beforeAlt:en ? "Living room in daylight" : "Stue i dagslys", afterAlt:en ? "The same room under evening lighting" : "Samme stue med kveldsbelysning",ratio:1 };
  const labels = illustrations[toolId];
  if (labels) return {before:"/media/examples/"+toolId+"-before.webp",after:"/media/examples/"+toolId+"-after.webp",beforeAlt:labels[en ? 0 : 2],afterAlt:labels[en ? 1 : 3],ratio:326/400};
}

export type ComparisonExample = RevealPair & { id: string; title: string };

const studioScenes = [
  { id: "bedroom-corner", title: ["Soveromskrok", "Bedroom corner"], before: ["Seng og kommode mot en lys vegg.", "Bed and dresser against a pale wall."], after: ["Sengekrok med planter og innfelt lys.", "The bedroom with plants and recessed lighting."] },
  { id: "salon-wall", title: ["Stue med bildevegg", "Gallery-wall living room"], before: ["Sofa og salongbord foran en lys vegg.", "Sofa and coffee table against a pale wall."], after: ["Stuen med grønne vegger og innrammet kunst.", "The living room with green walls and framed art."] },
  { id: "garden-rotunda", title: ["Rundt hagerom", "Round garden room"], before: ["Sitteplass under et rundt takvindu.", "Seating beneath a round skylight."], after: ["Hagerommet med kunst, planter og nye sitteplasser.", "The garden room with artwork, plants and new seating."] },
] as const;

// Only reviewed, published derivatives belong here. Original owner folders and
// private customer images must never be exposed through a directory listing.
export function comparisonExamples(toolId: string, en: boolean, sampleId?: string): ComparisonExample[] {
  const collection: ComparisonExample[] = homeComparisons.map((scene) => ({
    id: "hero-" + scene.id,
    title: scene.title[en ? 1 : 0],
    before: scene.before,
    after: scene.after,
    beforeAlt: scene.beforeAlt[en ? 1 : 0],
    afterAlt: scene.afterAlt[en ? 1 : 0],
    ratio: scene.aspectRatio,
  }));
  for (const scene of studioScenes) {
    const language = en ? 1 : 0;
    collection.push({
      id: scene.id, title: scene.title[language], ratio: 1.5,
      before: "/media/examples/" + scene.id + "-before.webp",
      after: "/media/examples/" + scene.id + "-after.webp",
      beforeAlt: scene.before[language], afterAlt: scene.after[language],
    });
  }
  const preferred = toolExample(toolId, en, sampleId);
  if (!preferred) return collection;
  const existing = collection.find((item) => item.before === preferred.before && item.after === preferred.after);
  if (existing) return [existing, ...collection.filter((item) => item.id !== existing.id)];
  return [{ id: "workflow-" + toolId, title: en ? "This workflow" : "Dette verktøyet", ...preferred }, ...collection];
}
