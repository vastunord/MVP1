import type { RevealPair } from "./signature-pair.ts";

type Bilingual = readonly [string, string];
type ComparisonStudy = {
  id: string; aspectRatio: number; before: string; after: string;
  title: Bilingual; beforeAlt: Bilingual; afterAlt: Bilingual;
  presentation?: RevealPair["presentation"];
};

// Visually matched from the owner-supplied BeforeAfter collection. Language order is Norwegian, English.
export const homeComparisons: readonly ComparisonStudy[] = [
  {
    "id": "city-living",
    "aspectRatio": 1668 / 943,
    "before": "/media/hero/city-living-before.webp",
    "after": "/media/hero/city-living-after.webp",
    "title": [
      "Nordisk bystue",
      "Nordic city living"
    ],
    "beforeAlt": [
      "Stue med brun sofa, lavt bord og lyse vegger.",
      "Living room with a brown sofa, low table and light walls."
    ],
    "afterAlt": [
      "Stuen med lys sofa, flere planter og grå vegg.",
      "Living room with a pale sofa, plants and a grey feature wall."
    ]
  },
  {
    "id": "forest-living",
    "aspectRatio": 1536 / 1024,
    "before": "/media/hero/forest-living-before.webp",
    "after": "/media/hero/forest-living-after.webp",
    "title": [
      "Stue i skogkanten",
      "Forest-edge living room"
    ],
    "beforeAlt": [
      "Stue med to sofaer ved et stort vindu mot skogen.",
      "A pair of sofas at a large window overlooking a forest."
    ],
    "afterAlt": [
      "Stuen med veggpanel, bilder og planter rundt sitteplassen.",
      "Timber panelling, framed art and plants around the seating area."
    ]
  },
  {
    "id": "vaulted-living",
    "aspectRatio": 1536 / 1024,
    "before": "/media/hero/vaulted-living-before.webp",
    "after": "/media/hero/vaulted-living-after.webp",
    "title": [
      "Stue under buede trebjelker",
      "Vaulted timber living room"
    ],
    "beforeAlt": [
      "Gråtonet stue med høyt skråtak og utsikt gjennom gavlen.",
      "Muted living room beneath a vaulted roof and tall gable window."
    ],
    "afterAlt": [
      "Stuen med opplyste trebuer og peisvegg i stein.",
      "The living room with illuminated timber arches and a stone fireplace wall."
    ]
  },
  {
    "id": "white-villa",
    "aspectRatio": 1536 / 1024,
    "before": "/media/hero/white-villa-before.webp",
    "after": "/media/hero/white-villa-after.webp",
    "title": [
      "Villa sett ovenfra",
      "Villa from above"
    ],
    "beforeAlt": [
      "Villa med flatt tak og lyse murflater sett ovenfra.",
      "An overhead view of a flat-roof villa with muted masonry."
    ],
    "afterAlt": [
      "Villaen med hvite fasader, terrasse og tydelige skygger.",
      "The villa with white façades, a terrace and defined shadows."
    ]
  },
  {
    "id": "forest-garage",
    "aspectRatio": 1536 / 1024,
    "before": "/media/hero/forest-garage-before.webp",
    "after": "/media/hero/forest-garage-after.webp",
    "title": [
      "Sykkelgarasje i skogkanten",
      "Forest-edge bicycle garage"
    ],
    "beforeAlt": [
      "Sykler på lys garasjevegg ved siden av en åpen hylle.",
      "Bikes on a pale garage wall beside open shelves."
    ],
    "afterAlt": [
      "Garasjen med trepanel og utstyr samlet i hyllene.",
      "The timber-lined garage with equipment neatly arranged on shelves."
    ]
  },
  {
    "id": "compact-living",
    "aspectRatio": 1672 / 941,
    "before": "/media/hero/compact-living-before.webp",
    "after": "/media/hero/compact-living-after.webp",
    "title": [
      "Kompakt stue og kjøkken",
      "Compact living room and kitchen"
    ],
    "beforeAlt": [
      "Åpen stue med eldre TV, spisekrok og lyst kjøkken.",
      "Open living room with an older television, dining nook and light kitchen."
    ],
    "afterAlt": [
      "Rommet med vegghengt TV, sofa og grå kjøkkenøy.",
      "The room with a wall-mounted television, sofa and a grey kitchen island."
    ]
  },
  {
    "id": "courtyard-spa",
    "aspectRatio": 1672 / 941,
    "before": "/media/hero/courtyard-spa-before.webp",
    "after": "/media/hero/courtyard-spa-after.webp",
    "title": [
      "Bad med gårdshage",
      "Courtyard spa"
    ],
    "beforeAlt": [
      "Lyst flislagt bad mot en liten innglasset gårdshage.",
      "Light tiled bathroom facing a small glazed courtyard."
    ],
    "afterAlt": [
      "Badet med innfelt basseng og belyst servantsone.",
      "The spa with a recessed pool and an illuminated vanity."
    ]
  },
  {
    "id": "open-plan",
    "aspectRatio": 1668 / 943,
    "before": "/media/hero/open-plan-before.webp",
    "after": "/media/hero/open-plan-after.webp",
    "title": [
      "Åpen stue og spiseplass",
      "Open-plan living and dining"
    ],
    "beforeAlt": [
      "Stue med brun sofa og spisebord ved kjøkkenet.",
      "Living room with a brown sofa and dining table beside the kitchen."
    ],
    "afterAlt": [
      "Stuen med grå sofa, nytt spisebord og skinnebelysning.",
      "The room with a grey sofa, dining table and track lighting."
    ]
  },
  {
    "id": "stone-bath",
    "aspectRatio": 1668 / 943,
    "before": "/media/hero/stone-bath-before.webp",
    "after": "/media/hero/stone-bath-after.webp",
    "title": [
      "Bad i steintoner",
      "Stone bathroom"
    ],
    "beforeAlt": [
      "Hvitt flislagt bad med badekar, dusj og servantskap.",
      "A white tiled bathroom with a built-in bath, shower and vanity."
    ],
    "afterAlt": [
      "Badet med grå steinflater og frittstående badekar.",
      "The bathroom with grey stone surfaces and a freestanding tub."
    ]
  },
  {
    "id": "bedroom-alcove",
    "aspectRatio": 1668 / 943,
    "before": "/media/hero/bedroom-alcove-before.webp",
    "after": "/media/hero/bedroom-alcove-after.webp",
    "title": [
      "Soverom med innfelte hyller",
      "Bedroom with recessed shelves"
    ],
    "beforeAlt": [
      "Soverom med trehodegavl, åpne hyller og beige vegger.",
      "Bedroom with a wooden headboard, open shelves and beige walls."
    ],
    "afterAlt": [
      "Soverommet med grå fondvegg, innrammet kunst og grønne planter.",
      "The bedroom with a grey feature wall, framed artwork and green plants."
    ]
  },
  {
    "id": "timber-loft",
    "aspectRatio": 1535 / 1024,
    "before": "/media/hero/timber-loft-before.webp",
    "after": "/media/hero/timber-loft-after.webp",
    "title": [
      "Loftsstue i tre",
      "Timber loft living room"
    ],
    "beforeAlt": [
      "Stue med trevegger, sofa foran vinduene og lenestol.",
      "A timber living room with a sofa at the windows and an armchair."
    ],
    "afterAlt": [
      "Stuen med møblert sittegruppe, innrammet kunst og varm belysning.",
      "The living room with grouped seating, framed art and warm lighting."
    ]
  },
  {
    id: "bedroom-corner", aspectRatio: 1.5, presentation: "paired",
    before: "/media/examples/bedroom-corner-before.webp", after: "/media/examples/bedroom-corner-after.webp",
    title: ["Soveromskrok", "Bedroom corner"],
    beforeAlt: ["Seng med tregavl ved en lav TV-benk mot en lys vegg.", "Wooden bed beside a low TV cabinet against a pale wall."],
    afterAlt: ["Soverommet med planter, innrammet kunst og lys langs taket.", "Bedroom concept with plants, framed prints and soft ceiling lighting."],
  },
  {
    id: "salon-wall", aspectRatio: 1.5, presentation: "paired",
    before: "/media/examples/salon-wall-before.webp", after: "/media/examples/salon-wall-after.webp",
    title: ["Stue med bildevegg", "Gallery-wall living room"],
    beforeAlt: ["Sofa og salongbord foran en lys vegg mellom døren og vinduet.", "Sofa and coffee table against a pale wall between the door and window."],
    afterAlt: ["Lys sofa mot en mørkegrønn bildevegg ved et høyt vindu.", "Pale sofa against a dark green gallery wall beside a tall window."],
  },
  {
    id: "garden-rotunda", aspectRatio: 1.5,
    before: "/media/examples/garden-rotunda-before.webp", after: "/media/examples/garden-rotunda-after.webp",
    title: ["Rundt hagerom", "Round garden room"],
    beforeAlt: ["Lav benk og salongbord under et rundt takvindu.", "Low bench and coffee table beneath a round skylight."],
    afterAlt: ["Hagerommet med en bildevegg, planter og lave sitteplasser.", "Garden room with a gallery wall, plants and low seating."],
  },
];

export function localizeComparison(scene: ComparisonStudy, english: boolean): RevealPair {
  const language = english ? 1 : 0;
  return { before: scene.before, after: scene.after, ratio: scene.aspectRatio, presentation: scene.presentation,
    beforeAlt: scene.beforeAlt[language], afterAlt: scene.afterAlt[language] };
}
