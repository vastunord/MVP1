export const imageInputPermission = "guest-owned-render-v1";
export const renderConsentVersion = "render-processing-20261203-v1";
export const enquiryImproveVersion = "enquiry-prana-20261203-v1";
export const renderConsentText = {
  en: "I confirm I have the rights to any attached images and have removed all personal data. I allow VastuNord to store my files privately, use its tools to refine my brief, and share the inputs with third-party services to generate my render.",
  "nb-NO": "Jeg bekrefter at jeg har rettighetene til eventuelle vedlagte bilder, og at jeg har fjernet alle personopplysninger. Jeg gir VastuNord tillatelse til å lagre filene mine privat, bruke sine verktøy til å forbedre beskrivelsen min og dele materialet med tredjepartstjenester for å generere bildet mitt.",
} as const;

export type RenderConsentLocale = keyof typeof renderConsentText;
