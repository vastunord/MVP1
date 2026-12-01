// Saved at submission. Existing jobs without the policy keep their original delivery.
export const firstRenderWatermarkPolicy = "vastunord-diagonal-v1";
export const previousRenderWatermarkPolicy = "vastunord-diagonal-v2";
export const renderWatermarkPolicy = "vastunord-disclosure-v3";

export function hasRenderWatermark(settings: unknown) {
  return (
    typeof settings === "object" &&
    settings !== null &&
    "outputPolicy" in settings &&
    [firstRenderWatermarkPolicy, previousRenderWatermarkPolicy, renderWatermarkPolicy].some(
      (policy) => settings.outputPolicy === policy,
    )
  );
}

export function currentRenderWatermark(settings: unknown) {
  return (
    typeof settings === "object" &&
    settings !== null &&
    "outputPolicy" in settings &&
    (settings.outputPolicy === previousRenderWatermarkPolicy || settings.outputPolicy === renderWatermarkPolicy)
  );
}

export function requiresRenderDisclosure(settings: unknown) {
  return typeof settings === "object" && settings !== null &&
    "outputPolicy" in settings && settings.outputPolicy === renderWatermarkPolicy;
}

export const renderMasterKey = (workspaceId: string, assetId: string) =>
  `private/${workspaceId}/${assetId}-master.webp`;
