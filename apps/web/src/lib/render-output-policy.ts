// Saved at submission. Existing jobs without the policy keep their original delivery.
export const firstRenderWatermarkPolicy = "vastunord-diagonal-v1";
export const renderWatermarkPolicy = "vastunord-diagonal-v2";

export function hasRenderWatermark(settings: unknown) {
  return (
    typeof settings === "object" &&
    settings !== null &&
    "outputPolicy" in settings &&
    [firstRenderWatermarkPolicy, renderWatermarkPolicy].some(
      (policy) => settings.outputPolicy === policy,
    )
  );
}

export function currentRenderWatermark(settings: unknown) {
  return (
    typeof settings === "object" &&
    settings !== null &&
    "outputPolicy" in settings &&
    settings.outputPolicy === renderWatermarkPolicy
  );
}

export const renderMasterKey = (workspaceId: string, assetId: string) =>
  `private/${workspaceId}/${assetId}-master.webp`;
