// Saved at submission. Existing jobs without the policy keep their original delivery.
export const firstRenderWatermarkPolicy = "vastunord-diagonal-v1";
export const previousRenderWatermarkPolicy = "vastunord-diagonal-v2";
export const disclosureV3 = "vastunord-disclosure-v3";
export const renderWatermarkPolicy = "vastunord-olive-glass-v4";
export const galleryWatermarkPolicy = "vastunord-gallery-glass-qr-v5";
export const paidRenderPolicy = "vastunord-paid-clean-v1";
export const galleryExportTransform = "vastunord-gallery-glass-qr-v6";
export const renderMasterTransform = "normalized-webp-v1";

export function hasRenderWatermark(settings: unknown) {
  return (
    typeof settings === "object" &&
    settings !== null &&
    "outputPolicy" in settings &&
    [firstRenderWatermarkPolicy, previousRenderWatermarkPolicy, disclosureV3, renderWatermarkPolicy, galleryWatermarkPolicy].some(
      (policy) => settings.outputPolicy === policy,
    )
  );
}

export function currentRenderWatermark(settings: unknown) {
  return (
    typeof settings === "object" &&
    settings !== null &&
    "outputPolicy" in settings &&
    (settings.outputPolicy === previousRenderWatermarkPolicy || requiresRenderDisclosure(settings))
  );
}

export function requiresRenderDisclosure(settings: unknown) {
  return typeof settings === "object" && settings !== null &&
    "outputPolicy" in settings && (settings.outputPolicy === disclosureV3 || settings.outputPolicy === renderWatermarkPolicy || settings.outputPolicy === galleryWatermarkPolicy);
}

export const legacyRenderMasterKey = (workspaceId: string, assetId: string) =>
  `private/${workspaceId}/${assetId}-master.webp`;
export const renderMasterKey = (workspaceId: string, assetId: string) =>
  `private/render-masters/${workspaceId}/${assetId}.webp`;
export const correctedRenderKey = (workspaceId: string, assetId: string) =>
  `private/${workspaceId}/${assetId}-marked-v3.webp`;

export function isRenderMasterKey(key: string, workspaceId: string, assetId: string) {
  return key === renderMasterKey(workspaceId, assetId) || key === legacyRenderMasterKey(workspaceId, assetId);
}

export const renderMasterIntentId = (asset: string) => "studio-render-master-intent:" + asset;
export const renderMasterReadyId = (asset: string) => "studio-render-master-ready:" + asset;
