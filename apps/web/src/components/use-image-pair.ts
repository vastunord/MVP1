"use client";
import { useState } from "react";

/** Associate intrinsic proportions with the exact files that finished loading. */
type Size = { width: number; height: number };
export function useImagePair(source?: string | null, result?: string | null, sourceSize?: Size, resultSize?: Size) {
  const [original, setOriginal] = useState<{ id: string; ratio: number }>();
  const [generated, setGenerated] = useState<{ id: string; ratio: number }>();
  const originalRatio = sourceSize ? sourceSize.width / sourceSize.height : original?.id === source ? original?.ratio : undefined;
  const generatedRatio = resultSize ? resultSize.width / resultSize.height : generated?.id === result ? generated?.ratio : undefined;
  const different = Boolean(originalRatio && generatedRatio && Math.abs(originalRatio / generatedRatio - 1) > 0.005);
  return {
    different,
    measureSource(image: HTMLImageElement) {
      if (source && image.naturalHeight) setOriginal({ id: source, ratio: image.naturalWidth / image.naturalHeight });
    },
    measureResult(image: HTMLImageElement) {
      if (result && image.naturalHeight) setGenerated({ id: result, ratio: image.naturalWidth / image.naturalHeight });
    },
  };
}
