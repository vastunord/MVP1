import { studyLessons, type StudyLens } from "./visual-study-lessons.ts";
import { fieldNotes } from "./field-notes-data.ts";
import type { Locale } from "./i18n";

const methods = {
  renovation: {
    tag:0, tool:"material-refinement", title:["Oppussingsnotat","Renovation notebook"],
    compare:["Legg to alternativer ved siden av hverandre på samme utskrift: én endring du kan reversere, og én som krever håndverkere. Marker det du helst vil beholde.","Lay two options beside the same print: one reversible adjustment and one change that needs a trade. Mark the part of the existing space you would keep."],
    limitation:["Et foto kan skjule ujevne flater, rør og fuktskader. Før du velger utførelse, la en fagperson undersøke de delene som blir berørt.","A photograph can hide uneven surfaces, pipework and moisture damage. Have the affected area inspected before committing to a construction detail."],
    next:["Fest en fysisk materialprøve der du vil gjøre endringen. Sjekk den morgen og kveld, noter målene og legg begge observasjonene ved forespørselen.","Place a physical finish sample where the change would happen. Check it in morning and evening light, then attach your measurements and both observations to the enquiry."],
  },
  staging: {
    tag:1, tool:"virtual-home-staging",title:["Styling til visning","Staging for a viewing"],
    compare:["Fotografer først rommet slik en besøkende ser det fra døren. Flytt én løs gjenstand og fotografer fra samme sted. Hvilken versjon gjør rommets bruk lettest å forstå?","Photograph the room as a visitor sees it from the doorway. Move one loose object and repeat from the same spot. Which version makes the room’s purpose easier to read?"],
    limitation:["Perspektivet kan få møbler til å se mindre ut. Bruk faktiske mål, behold faste elementer synlige og merk en digitalt stylet illustrasjon tydelig.","Perspective can make furniture look smaller. Work from real measurements, keep permanent features visible and identify a digitally staged illustration clearly."],
    next:["Lag en kort liste med det du vil flytte, låne eller beholde. Prøv møbleringen fysisk og ta et nytt bilde før du velger foto til visningen.","Make a short list of what you would move, borrow or retain. Walk the arrangement in person and take a fresh photograph before selecting a viewing image."],
  },
  workflow: {
    tag:3,tool:"room-reimagination",title:["Studioverksted","Studio workshop"],
    compare:["Skriv én setning om det som skal endres, og én om det som skal ligge fast. Sammenlign to utkast i samme utsnitt, og se etter endringer du aldri ba om.","Write one sentence describing the change and one describing what must stay. Compare two drafts in the same crop, checking for alterations you did not request."],
    limitation:["En vellykket formulering beskriver hensikten, men låser ikke hvert bildepunkt. Sjekk vinduer, dører og ganglinjer mot originalbildet.","A clear brief communicates intent without locking every pixel. Check windows, doors and circulation against your original before keeping a version."],
    next:["Ta vare på originalfotoet, teksten og ett valgt forslag. Skriv ned hva du vil teste neste gang, slik at du slipper å gjette hvilken endring som virket.","Keep the source photo, the brief and one selected version together. Write down the next thing to test so you can trace which change made the difference."],
  },
  innovation: {
    tag:8,tool:"lighting-reimagination",title:["Designforsøk","Design experiment"],
    compare:["Formuler en hypotese om det øyet legger merke til først. Dekk til én del av motivet og be en annen person beskrive det. Sammenlign observasjonene.","Make a prediction about what catches the eye first. Cover one part of the scene and ask someone else to describe it. Compare the two observations."],
    limitation:["En illustrasjon dokumenterer verken materialytelse eller lysstyrke. Skill mellom det du faktisk kan observere og det som må prøves i et virkelig rom.","An illustration measures neither material performance nor illuminance. Separate what you can observe from what still needs a physical trial in the room."],
    next:["Gjenta forsøket med et foto av ditt eget rom. Noter lysforhold, synsvinkel og hva du ville justere før du prøver en ny visualisering.","Repeat the experiment with a photograph of your own room. Record the light, viewpoint and adjustment you would make before trying a new visualization."],
  },
} as const;

export function fieldGuides(locale:Locale) {
  const i = locale==="en"?1:0;
  return fieldNotes.map(note=>{
    const method=methods[note.method], lesson=studyLessons[note.lens as StudyLens];
    const image="field-notes/"+note.id;
    return {id:note.id, tags:[method.tag], tool:method.tool, image, detailImage:image,
      name:method.title[i]+" · "+note.title[i], intro:note.observation[i],
      body:note.observation[i]+" "+lesson.exercise[i], compare:method.compare[i]+" "+lesson.check[i],
      limitation:method.limitation[i],nextStep:method.next[i]};
  });
}
