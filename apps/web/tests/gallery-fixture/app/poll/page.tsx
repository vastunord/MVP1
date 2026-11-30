"use client";
import { tools } from "@vastunord/contracts/tools";
import { StudioRenderAction } from "../../../../src/components/studio-render-action";
import { StudioCanvas } from "../../../../src/components/studio-canvas";
import "../../../../src/components/studio-tools.css";
import { useCallback, useState } from "react";
import type { StudioResult } from "../../../../src/lib/studio-render";

export default function PollFixture() {
  const [project, setProject] = useState("project");
  const [result, setResult] = useState<StudioResult | null>(null);
  const onResult = useCallback((value: StudioResult | null) => setResult(value), []);
  const tool = tools.find(item => item.id === "room-reimagination")!;
  const url = (id: string) => "/api/assets/" + encodeURIComponent(id) + "/download";
  return <main>
    <button onClick={() => { setProject("other"); setResult(null); }}>Switch project</button>
    <output data-testid="result">{result?.output ?? ""}</output>
    <StudioRenderAction key={project} tool={tool} values={{}} engine="fast" prompt="Synthetic room" avoid="" locale="en" enabled submissionEnabled workflow="design" selection={{ projectId: project, sourceAssetId: "source", referenceIds: [] }} onResult={onResult} />
    {result && <StudioCanvas tool={tool} locale="en" preview={result.source ? url(result.source) : ""}
      output={url(result.output)} outputMedia={result.media} guides={false} manual={false} values={{}}
      savedResult={{jobId:result.jobId, projectId:project, sourceId:result.source}} />}
  </main>;
}
