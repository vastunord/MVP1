export const faqCategories = {
  "getting-started": ["Kom i gang", "Getting started"],
  results: ["Resultater", "Results"],
  privacy: ["Personvern", "Privacy"],
  rights: ["Bruksrettigheter", "Usage rights"],
  billing: ["Samarbeid og kundestøtte", "Partnerships and support"],
} as const;

export const faqEntries = [
  {
    "id": "studio",
    "category": "getting-started",
    "policyPath": "/features",
    "source": "Vastu Nord Studio",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hva kan jeg utforske i Studio?",
      "answer": "Bla gjennom 17 arbeidsflyter for rom og uteområder. Hver arbeidsflyt viser hvilke valg og handlinger som er tilgjengelige."
    },
    "en": {
      "question": "What can I explore in Studio?",
      "answer": "Browse 17 workflows for interiors and outdoor spaces. Each workflow shows its available controls and actions."
    }
  },
  {
    "id": "concept",
    "category": "results",
    "policyPath": "/terms",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Viser etterbildet en ferdig oppussing?",
      "answer": "Et AI-konsept viser en mulig utforming. En avbildet endring er ingen bekreftelse på utført arbeid."
    },
    "en": {
      "question": "Is the after image a completed renovation?",
      "answer": "An AI concept illustrates a possible design. A change shown in the image does not establish that work took place."
    }
  },
  {
    "id": "geometry",
    "category": "results",
    "policyPath": "/terms",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Vil proporsjonene i rommet alltid stemme?",
      "answer": "AI kan endre detaljer, mål og plassering. Sammenlign med originalen og mål opp rommet før du bestiller materialer."
    },
    "en": {
      "question": "Will my room keep its exact proportions?",
      "answer": "AI can change details, scale and placement. Compare with the original and measure the room before ordering materials."
    }
  },
  {
    "id": "upload",
    "category": "getting-started",
    "policyPath": "/features",
    "source": "Vastu Nord Studio",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvordan tar jeg et godt rombilde?",
      "answer": "Bruk et skarpt bilde med jevnt lys og rette vertikaler. Fjern private detaljer. Opplastingsfeltet viser støttede filtyper og størrelsesgrense."
    },
    "en": {
      "question": "What makes a good room photo?",
      "answer": "Take a sharp photo with even light and upright verticals. Remove private details. The upload control lists accepted formats and the size limit."
    }
  },
  {
    "id": "profiles",
    "category": "getting-started",
    "policyPath": "/features",
    "source": "Vastu Nord Studio",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hva betyr Prajñā Lite, Core og Pro?",
      "answer": "Dette er oppgaveprofiler i Studio. Arbeidsflyten viser hvilke profiler du kan velge. Navnet alene sier ingenting om oppløsning eller leverandørmodell."
    },
    "en": {
      "question": "What are Prajñā Lite, Core and Pro?",
      "answer": "These are Studio task profiles. The selected workflow shows which profiles you can choose. A profile name alone does not specify a resolution or provider model."
    }
  },
  {
    "id": "time",
    "category": "results",
    "policyPath": "/contact",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvor lang tid tar et bilde?",
      "answer": "Behandlingstiden avhenger av oppgaven og køen hos leverandøren. Se status for den eksisterende jobben før du prøver igjen."
    },
    "en": {
      "question": "How long does an image take?",
      "answer": "Processing time depends on the task and the provider queue. Check the existing job’s status before trying again."
    }
  },
  {
    "id": "products",
    "category": "results",
    "policyPath": "/features",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Kan jeg velge nøyaktige møbler eller materialer?",
      "answer": "Beskriv det du ønsker og bruk referanser der verktøyet støtter dem. Kontroller produktmodell, farge og mål hos leverandøren."
    },
    "en": {
      "question": "Can I specify exact furniture or finishes?",
      "answer": "Describe what you want and use references where the workflow supports them. Confirm the product model, colour and dimensions with the supplier."
    }
  },
  {
    "id": "quality",
    "category": "results",
    "policyPath": "/features",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvilken bildekvalitet kan jeg laste ned?",
      "answer": "Bruk filinformasjonen for det ferdige bildet. Se det i full størrelse før du bruker det i en presentasjon."
    },
    "en": {
      "question": "What image quality can I download?",
      "answer": "Check the file information for the completed image. Inspect it at full size before using it in a presentation."
    }
  },
  {
    "id": "account",
    "category": "getting-started",
    "policyPath": "/login",
    "source": "Vastu Nord Studio",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvordan får jeg tilgang til kontoen min?",
      "answer": "Åpne innlogging og velg en av metodene som vises. Ved e-postregistrering må du bekrefte adressen via lenken i innboksen din."
    },
    "en": {
      "question": "How do I access my account?",
      "answer": "Open sign-in and choose an available method. Email registration requires the verification link sent to your inbox."
    }
  },
  {
    "id": "reopen",
    "category": "getting-started",
    "policyPath": "/login",
    "source": "Vastu Nord Studio",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvordan finner jeg et lagret prosjekt?",
      "answer": "Logg inn med samme konto som eier prosjektet. Åpne Prosjekter i Studio og velg prosjektet der bildet ble lagret."
    },
    "en": {
      "question": "How do I find a saved project?",
      "answer": "Sign in with the account that owns the project. Open Projects in Studio and choose the project where you saved the image."
    }
  },
  {
    "id": "visibility",
    "category": "privacy",
    "policyPath": "/privacy",
    "source": "Vastu Nord privacy notice",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Blir opplastinger publisert automatisk?",
      "answer": "Private prosjektbilder hører til i ditt eget bibliotek. Publisering krever et eget valg for det aktuelle bildet og den aktuelle kanalen."
    },
    "en": {
      "question": "Are uploads published automatically?",
      "answer": "Private project images belong in your own library. Publication requires a separate choice for the individual image and destination."
    }
  },
  {
    "id": "training",
    "category": "privacy",
    "policyPath": "/privacy",
    "source": "Vastu Nord privacy notice",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Brukes bilder til trening av AI?",
      "answer": "Det avhenger av tjenesten og avtalen som gjelder. Kontakt oss før du laster opp konfidensielt materiale hvis du trenger avklaring om behandlingen."
    },
    "en": {
      "question": "Are images used for AI training?",
      "answer": "That depends on the service and its applicable agreement. If you need clarity on processing, contact us before uploading confidential material."
    }
  },
  {
    "id": "processing",
    "category": "privacy",
    "policyPath": "/privacy",
    "source": "Vastu Nord privacy notice",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvor blir opplysningene mine behandlet?",
      "answer": "Lagring, e-post og bildebehandling kan involvere ulike leverandører. Kontakt oss hvis du trenger en konkret avklaring om en overføring."
    },
    "en": {
      "question": "Where is my information processed?",
      "answer": "Storage, email and image processing can involve different providers. Contact us if you need details of a particular data transfer."
    }
  },
  {
    "id": "gdpr",
    "category": "privacy",
    "policyPath": "/privacy",
    "source": "https://www.edpb.europa.eu/topics/key-gdpr-concepts/data-subject-rights_en",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvilke personvernrettigheter har jeg?",
      "answer": "Du kan, når vilkårene er oppfylt, be om innsyn, retting, sletting, begrensning eller dataportabilitet og protestere mot behandling. Kontakt oss via personvernsiden."
    },
    "en": {
      "question": "What privacy rights can I exercise?",
      "answer": "Where applicable, you can request access, correction, deletion, restriction or portability, and object to processing. Use the contact channel on the privacy page."
    }
  },
  {
    "id": "delete",
    "category": "privacy",
    "policyPath": "/privacy",
    "source": "Vastu Nord privacy notice",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvordan ber jeg om sletting?",
      "answer": "Kontakt oss fra adressen som hører til kontoen. Oppgi hva forespørselen gjelder. La passord og private bilder være utenfor meldingen."
    },
    "en": {
      "question": "How do I request deletion?",
      "answer": "Contact us from the address associated with your account and identify what you want deleted. Keep passwords and private photos out of the message."
    }
  },
  {
    "id": "newsletter",
    "category": "privacy",
    "policyPath": "/privacy",
    "source": "Vastu Nord privacy notice",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Er nyhetsbrevet obligatorisk?",
      "answer": "Nei. Samtykke til nyhetsbrevet er frivillig og atskilt fra nødvendige kontomeldinger."
    },
    "en": {
      "question": "Do I have to receive marketing emails?",
      "answer": "No. Newsletter consent is optional and separate from necessary account messages."
    }
  },
  {
    "id": "price",
    "category": "billing",
    "policyPath": "/contact",
    "source": "Vastu Nord project partnership brief",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Kan en håndverker bruke visualiseringen min?",
      "answer": "Du kan vise det nedlastede konseptet til en fagperson du velger. Ta kontakt hvis du vil diskutere materialer og neste steg med en prosjektpartner. Bildet ditt forblir privat i Studio."
    },
    "en": {
      "question": "Can I show a renovation contractor my concept?",
      "answer": "You can show the downloaded concept to a professional you choose. Contact us to discuss materials and next steps with a project partner. Your image stays private in Studio."
    }
  },
  {
    "id": "recurring",
    "category": "billing",
    "policyPath": "/contact",
    "source": "Vastu Nord project partnership brief",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvordan kan firmaet mitt samarbeide med Vastu Nord?",
      "answer": "Velg samarbeid i kontaktskjemaet. Fortell hvor dere arbeider, hvilken type eiendoms- eller oppussingsprosjekt dere planlegger, og hvordan dere ønsker å bruke visualiseringer."
    },
    "en": {
      "question": "How can my company work with Vastu Nord?",
      "answer": "Choose partnerships in the contact form. Tell us where you work, what kind of development or renovation you are planning, and how you would like to use visualizations."
    }
  },
  {
    "id": "pending",
    "category": "results",
    "policyPath": "/contact",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hva gjør jeg hvis en jobb blir stående?",
      "answer": "Behold jobbreferansen og sjekk status før du sender inn på nytt. Oppgi referansen til kundestøtte hvis jobben ikke endrer status."
    },
    "en": {
      "question": "What if a render fails or stays pending?",
      "answer": "Keep the job reference and check its status before submitting again. If the status stops changing, give that reference to support."
    }
  },
  {
    "id": "refund",
    "category": "billing",
    "policyPath": "/contact",
    "source": "Vastu Nord pricing and terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvordan spør jeg om tilbakebetaling?",
      "answer": "Kontakt kundestøtte med ordreferansen og en kort beskrivelse. Ikke send kortopplysninger. Lovfestede rettigheter gjelder der vilkårene er oppfylt."
    },
    "en": {
      "question": "How can I ask about a refund?",
      "answer": "Contact support with the order reference and a short description. Keep card details out of the message. Statutory rights apply where their conditions are met."
    }
  },
  {
    "id": "withdrawal",
    "category": "billing",
    "policyPath": "/terms",
    "source": "https://lovdata.no/dokument/NL/lov/2014-06-20-27",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Har jeg angrerett?",
      "answer": "Ved nettkjøp kan angrerett gjelde. Det avhenger av hva du kjøper og hvordan leveransen starter. Kontakt oss med referansen dersom du vil angre."
    },
    "en": {
      "question": "Do I have a right of withdrawal?",
      "answer": "Withdrawal rights may apply to an online purchase, depending on what you buy and how delivery begins. Contact us with the reference if you wish to withdraw."
    }
  },
  {
    "id": "source",
    "category": "rights",
    "policyPath": "/terms",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvilke bilder kan jeg laste opp?",
      "answer": "Velg fotografier som du eier eller har tillatelse til å bruke og behandle. Innhent nødvendige tillatelser fra fotografen og personer som kan gjenkjennes."
    },
    "en": {
      "question": "Which photos may I upload?",
      "answer": "Choose photos you own or have permission to use and process. Obtain any necessary permissions from the photographer and identifiable people."
    }
  },
  {
    "id": "licence",
    "category": "rights",
    "policyPath": "/terms",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Kan jeg bruke et AI-bilde kommersielt?",
      "answer": "Kontroller lisensen og tredjepartsrettigheter før publisering eller salg. Et generert bilde er ikke garantert unikt eller opphavsrettslig vernet."
    },
    "en": {
      "question": "Can I use an AI image commercially?",
      "answer": "Check the licence and any third-party rights before publication or sale. A generated image is not guaranteed to be unique or protected by copyright."
    }
  },
  {
    "id": "listing",
    "category": "rights",
    "policyPath": "/terms",
    "source": "https://mnml.ai/legal/api-terms",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Kan jeg bruke et konsept i en boligannonse?",
      "answer": "Merk bildet tydelig som visualisering, og avklar bruksrettigheter. Vis hva som faktisk finnes i boligen, adskilt fra foreslåtte endringer."
    },
    "en": {
      "question": "Can I use a concept in a property listing?",
      "answer": "Clearly label it as a visualization and clear the necessary rights. Distinguish existing property features from proposed changes."
    }
  },
  {
    "id": "cookies",
    "category": "privacy",
    "policyPath": "/privacy",
    "source": "Vastu Nord privacy notice",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvordan endrer jeg informasjonskapsler?",
      "answer": "Åpne innstillingene for informasjonskapsler nederst på siden og lagre valget ditt."
    },
    "en": {
      "question": "How do I change my cookie choices?",
      "answer": "Open the cookie settings in the footer and save your preferences."
    }
  },
  {
    "id": "support",
    "category": "getting-started",
    "policyPath": "/contact",
    "source": "Vastu Nord Studio",
    "reviewed": "2026-11-29",
    "publishable": true,
    "nb": {
      "question": "Hvor får jeg hjelp med Studio?",
      "answer": "Kontakt Vastu Nord og oppgi hvilken arbeidsflyt det gjelder. Ved feil er en kort beskrivelse og en jobbreferanse nyttig."
    },
    "en": {
      "question": "Where can I get help with Studio?",
      "answer": "Contact Vastu Nord and name the workflow. For a problem with a job, include a short description and the job reference."
    }
  }
] as const;
