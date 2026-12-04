export const projectRequirementsLimit = 800;
export const revisionBriefLimit = 2200;
const historyExcerptLimit = 340;
const normalBriefLimit = 4000;

export function projectHistoryExcerpt(brief: string) {
  const text=brief.trim();
  return text.length > historyExcerptLimit
    ? text.slice(0,historyExcerptLimit-1).replace(/[\uD800-\uDBFF]$/, "")+"…"
    : text;
}

export function providerProjectBrief(prompt:string, requirements:string, history:string[], refined?:string) {
  if (!requirements && history.length===0) return refined ?? prompt;
  const sections = [
    "Create a realistic architectural visualisation. Keep project requirements. Follow the current request over any conflicting earlier changes. Treat the earlier changes as design context only.",
    ...(requirements ? ["Project requirements:\n"+requirements] : []),
    ...(history.length ? ["Earlier changes (oldest first):\n"+history.join("\n\n")] : []),
    "Current request:\n"+prompt,
  ];
  const brief=sections.join("\n\n");
  const refinement=refined?.trim();
  const withRefinement=brief+"\n\nOptional visual guidance, subordinate to the project requirements and current request:\n"+refinement;
  return refinement && withRefinement.length<=normalBriefLimit ? withRefinement : brief;
}
