"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { StudioMailbox } from "./studio-mailbox";
import { StudioDictation } from "./studio-dictation";
import { StudioPrompt } from "./studio-prompt";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../lib/image-upload-policy";
import type { Locale } from "../lib/i18n";
import "./free-studio.css";

type Attachment = { id: string; file: File; basis: string; holder:string; restrictions:string };

const subscribeClipboard = () => () => {};
const clipboardAvailable = () => typeof navigator.clipboard?.read === "function";

function Preview({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const src = URL.createObjectURL(file);
    if (image.current) image.current.src = src;
    return () => URL.revokeObjectURL(src);
  }, [file]);
  // Local image previews must stay in the browser.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={image} alt="" />;
}

export function FreeStudio({ locale, improveEnabled, sitekey }: { locale: Locale; improveEnabled: boolean; sitekey?: string }) {
  const en = locale === "en";
  const [files, setFiles] = useState<Attachment[]>([]);
  const canPaste = useSyncExternalStore(subscribeClipboard,clipboardAvailable,() => false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [reading, setReading] = useState(false);
  const replacement = useRef<string | null>(null);
  const busy = useRef(false);
  const picker = useRef<HTMLInputElement>(null);
  async function add(input: File[], replaceId: string | null = null) {
    if (!input.length || busy.current) return;
    if ((replaceId && input.length !== 1) || files.length + input.length - (replaceId ? 1 : 0) > 5) {
      setNotice(en ? "Choose up to five images in total." : "Velg inntil fem bilder totalt.");
      return;
    }
    busy.current = true;
    setReading(true);
    try {
      for (const file of input) {
        if (!IMAGE_TYPES.some(type => type === file.type) || file.size > MAX_IMAGE_BYTES) throw Error();
        const bitmap = await createImageBitmap(file);
        const pixels = bitmap.width * bitmap.height;
        bitmap.close();
        if (pixels > 16000000) throw Error();
      }
      const added = input.map(file => ({ id: crypto.randomUUID(), file, basis: "", holder:"", restrictions:"" }));
      setFiles(list => replaceId ? list.map(item => item.id === replaceId ? added[0] : item) : [...list, ...added]);
      setNotice("");
    } catch {
      setNotice(en ? "Choose a readable JPG, PNG or WebP under 4 MiB and up to 16 megapixels." : "Velg et lesbart JPG-, PNG- eller WebP-bilde under 4 MiB og inntil 16 megapiksler.");
    } finally {
      busy.current = false;
      setReading(false);
    }
  }
  async function pasteImages() {
    try {
      const items = await navigator.clipboard.read();
      const selected: File[] = [];
      for (const item of items) {
        const type = IMAGE_TYPES.find(t => item.types.includes(t));
        if (!type) continue;
        const blob = await item.getType(type);
        selected.push(new File([blob], (en ? "Screenshot " : "Skjermbilde ") + (files.length + selected.length + 1), {type}));
      }
      if (selected.length) await add(selected);
      else setNotice(en ? "The clipboard contains no supported image." : "Utklippstavlen inneholder ingen støttede bilder.");
    } catch {
      setNotice(en ? "Paste into the workspace or choose an image file." : "Lim inn i arbeidsområdet eller velg en bildefil.");
    }
  }
  return <main id="main" className="free-studio" onPaste={event => {
    if (event.clipboardData.files.length) {
      event.preventDefault();
      void add(Array.from(event.clipboardData.files));
    }
  }}>
    <section className="free-studio-panel" aria-labelledby="studio-title">
      <h1 id="studio-title">{en ? "See what your space could become." : "Se hva rommet ditt kan bli."}</h1>
      <p>{en ? "Add up to five photos and describe your ideas. Your draft stays in this browser tab." : "Legg til inntil fem bilder og beskriv ideene dine. Utkastet blir i denne nettleserfanen."}</p>
      <div className="free-studio-drop" onDrop={event => { event.preventDefault(); void add(Array.from(event.dataTransfer.files)); }} onDragOver={event => event.preventDefault()}>
        <input ref={picker} type="file" hidden multiple accept={IMAGE_TYPES.join(",")} onChange={event => {
          const selected = Array.from(event.target.files || []);
          event.target.value = "";
          const replaceId = replacement.current;
          replacement.current = null;
          void add(selected, replaceId);
        }}/>
        <button className="button" disabled={reading || files.length === 5} onClick={() => { replacement.current = null; if (picker.current) { picker.current.multiple = true; picker.current.click(); } }}>{en ? "Add photos or screenshots" : "Legg til bilder eller skjermbilder"}</button>
        {canPaste && <button type="button" disabled={reading || files.length===5} onClick={pasteImages}>{en ? "Paste from clipboard" : "Lim inn fra utklippstavlen"}</button>}
        <small>{en ? "Drop or paste images here" : "Dra eller lim inn bilder her"} · {files.length}/5</small>
      </div>
      <p role="status">{notice}</p>
      {files.length > 0 && <ul className="free-studio-files">{files.map(({id, file, basis,holder,restrictions}, i) => <li key={id}>
        <Preview file={file}/><strong>{file.name || (en ? "Screenshot " : "Skjermbilde ") + (i+1)}</strong>
        <label>{en ? "Image rights" : "Bilderettigheter"}<select value={basis} onChange={event => {
          const next = event.target.value;
          setFiles(list => list.map(item => item.id === id ? {...item, basis:next, holder:"", restrictions:""} : item));
        }}>
          <option value="">{en ? "Choose source" : "Velg kilde"}</option>
          <option value="owned">{en ? "I created it" : "Jeg har laget filen selv"}</option>
          <option value="licensed">{en ? "I have permission or a licence" : "Jeg har tillatelse eller lisens"}</option>
          <option value="unknown">{en ? "I am not sure" : "Jeg er usikker"}</option>
        </select></label>
        <small>{en ? "Local preview · Private design exploration" : "Lokal forhåndsvisning · Privat designutforsking"}</small>
        {basis === "licensed" && <>
          <label>{en ? "Permission or licence from" : "Tillatelse eller lisens fra"}<input maxLength={160} value={holder}
            onChange={e => setFiles(list => list.map(item => item.id===id ? {...item,holder:e.target.value} : item))}/></label>
          <label>{en ? "Permitted uses and restrictions" : "Tillatt bruk og begrensninger"}<input maxLength={400} value={restrictions}
            onChange={e => setFiles(list => list.map(item => item.id===id ? {...item,restrictions:e.target.value} : item))}/></label>
        </>}
        {basis === "owned" && <small>{en ? "Check any third-party artwork, people or confidential plans in the image." : "Sjekk eventuelle tredjepartsverk, personer eller fortrolige tegninger i bildet."}</small>}
        {basis === "unknown" && <small>{en ? "Clarify permission or choose a different image." : "Avklar tillatelsen eller velg et annet bilde."}</small>}
        <button disabled={reading} onClick={() => {
          replacement.current = id;
          if (picker.current) { picker.current.multiple = false; picker.current.click(); }
        }}>{en ? "Replace" : "Bytt bilde"}</button>
        <button disabled={reading} onClick={() => setFiles(list => list.filter(item => item.id !== id))}>{en ? "Remove" : "Fjern"}</button>
      </li>)}</ul>}
      <StudioPrompt value={text} change={setText} locale={locale} enabled={improveEnabled}
        label={en ? "What would you like to change?" : "Hva ønsker du å endre?"}
        help={en ? "Describe the changes you have in mind." : "Beskriv endringene du ser for deg."}/>
      <StudioDictation en={en} append={words => setText(current => [current, words].filter(Boolean).join(" ").slice(0, 4000))}/>
      {sitekey && <StudioMailbox en={en} sitekey={sitekey}/>}
      <footer><span>{en ? "Model" : "Modell"} · Prajñā Lite v1.0</span>
        <button disabled>{en ? "Generate" : "Generer"} {files.length} {en ? (files.length === 1 ? "image" : "images") : (files.length === 1 ? "bilde" : "bilder")}</button>
      </footer>
      <small>{en ? "Rendering is currently unavailable." : "Generering er for tiden utilgjengelig."}</small>
    </section>
  </main>;
}
