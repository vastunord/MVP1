export const maxRenderInputs = 3;
export const maxRenderBatch = 5;
export const guestRenderRatios = ["Auto", "1:1", "16:9"] as const;
export const dailyFreeRenderLimit = 5;

export function remainingRendersLabel(remaining: number, en: boolean) {
  if (remaining === 1) return en ? "1 render remaining today" : "1 generering igjen i dag";
  return en
    ? `${remaining} of ${dailyFreeRenderLimit} renders remaining today`
    : `${remaining} av ${dailyFreeRenderLimit} genereringer igjen i dag`;
}
