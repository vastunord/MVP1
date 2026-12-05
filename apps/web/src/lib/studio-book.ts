export const bookCopy = (en: boolean) => ({
  title: en ? "Your design catalogue" : "Din designkatalog",
  imprint: "VastuNord Studio",
  intro: en ? "Explore the ideas for your space, one page at a time." : "Utforsk ideene til rommet ditt, én side om gangen.",
  contents: en ? "Contents" : "Innhold",
  nextSteps: en ? "Bring the idea to life" : "Gjør ideen til virkelighet",
  nextStepsBody: en ? "Tell us which concept you prefer and what you want to build. We can discuss materials, measurements and the next step together." : "Fortell oss hvilket konsept du foretrekker og hva du vil bygge. Sammen kan vi snakke om materialer, mål og neste steg.",
  disclosure: en ? "AI-generated design concept. Confirm actual dimensions and materials before building." : "KI-generert designkonsept. Kontroller faktiske mål og materialer før du bygger.",
  concept: (index: number) => (en ? "Design concept " : "Designkonsept ") + (index + 1),
  previous: en ? "Previous page" : "Forrige side",
  next: en ? "Next page" : "Neste side",
  page: (index: number, total: number) => en ? `Page ${index+1} of ${total}` : `Side ${index+1} av ${total}`,
});
