import type { Locale } from "./i18n";
import { studyPageSize, type KnowledgeState } from "./knowledge-state";
import { marketingResources } from "./marketing-resources";
import { visualStudyCards } from "./visual-studies";

export function findKnowledge(locale:Locale,state:KnowledgeState) {
  const {categories,articles}=marketingResources(locale);
  const studies=visualStudyCards(locale);
  const query=state.query.trim().toLocaleLowerCase(locale);
  const rows=[...articles,...studies].filter(item=>
    (state.topic<0||item.tags.includes(state.topic)) &&
    (!state.kind||(state.kind==="guide")===("body" in item)) &&
    (!query||[item.name,item.intro,...("body" in item?[item.body]:[]),...item.tags.map(i=>categories[i])]
      .join(" ").toLocaleLowerCase(locale).includes(query)));
  const page=Math.min(state.page,Math.max(0,Math.ceil(rows.length/studyPageSize)-1));
  return {categories,count:rows.length,page,results:rows.slice(page*studyPageSize,(page+1)*studyPageSize)
    .map(item=>({id:item.id,name:item.name,image:item.image,tags:item.tags,kind:"body" in item?"guide" as const:"study" as const}))};
}

export type KnowledgeResult = ReturnType<typeof findKnowledge>;
