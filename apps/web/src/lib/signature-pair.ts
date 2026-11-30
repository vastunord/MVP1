export type RevealPair = { before: string; after: string; beforeAlt: string; afterAlt: string; ratio: number; focus?: string; presentation?: "paired" };
export function signaturePair(en: boolean): RevealPair {
  return { before: "/media/signature/original.webp", after: "/media/signature/concept.webp", ratio: 1,
    beforeAlt: en ? "Unfinished living room with a full-height window overlooking birch trees." : "Uinnredet stue med et gulvhøyt vindu mot bjørketrær.",
    afterAlt: en ? "The same room with a linen sofa, reading chair and oak coffee table." : "Samme stue med linsofa, lesestol og salongbord i eik." };
}
