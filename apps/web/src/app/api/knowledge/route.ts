import { findKnowledge } from "@/lib/knowledge-results";
import { readKnowledgeState } from "@/lib/knowledge-state";

export function GET(request:Request) {
  const url=new URL(request.url);
  const locale=url.searchParams.get("lang")==="en"?"en":"nb-NO";
  return Response.json(findKnowledge(locale,readKnowledgeState(url.search)),{
    headers:{"Cache-Control":"public, max-age=0, s-maxage=120","X-Robots-Tag":"noindex"},
  });
}
