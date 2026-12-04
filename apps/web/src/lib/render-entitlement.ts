export const maxRenderInputs = 3;
export const maxRenderBatch = 5;
export const guestRenderRatios = ["Auto", "1:1", "16:9"] as const;
export const initialFreeRenderLimit = 5;

export function remainingRendersLabel(remaining: number, en: boolean) {
  if (remaining === 1) return en ? "1 render remaining" : "1 generering igjen";
  return en ? `${remaining} renders remaining` : `${remaining} genereringer igjen`;
}
