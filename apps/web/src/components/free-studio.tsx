"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { StudioMailbox } from "./studio-mailbox";
import { StudioDictation } from "./studio-dictation";
import { HomeComposer } from "./home-composer";
import { StudioPrompt } from "./studio-prompt";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../lib/image-upload-policy";
import { maxRenderInputs } from "../lib/render-entitlement";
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

export function FreeStudio({ locale, improveEnabled, intakeEnabled, sitekey, member, guestRendering = false, controlled = false, home = false, renderOnly = false }: { locale: Locale; improveEnabled: boolean; intakeEnabled:boolean; sitekey?: string; member?: boolean; guestRendering?: boolean; controlled?: boolean; home?: boolean; renderOnly?:boolean }) {
  const en = locale === "en";
  const limit = maxRenderInputs;
  const [priorCount,setPriorCount]=useState(0);
  const [files, setFiles] = useState<Attachment[]>([]);
  const canPaste = useSyncExternalStore(subscribeClipboard,clipboardAvailable,() => false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [saved,setSaved] = useState<Record<string,string>>({});
  const [declaration,setDeclaration] = useState("");
  const owned = files.filter(item=>item.basis==="owned" && !saved[item.id]);
  const selection = owned.map(item=>item.id).join(",");
  const [reading, setReading] = useState(false);
  const replacement = useRef<string | null>(null);
  const busy = useRef(false);
  const picker = useRef<HTMLInputElement>(null);
  async function add(input: File[], replaceId: string | null = null) {
    if (!input.length || busy.current) return;
    if ((replaceId && input.length !== 1) || priorCount + files.length + input.length - (replaceId ? 1 : 0) > limit) {
      setNotice(en ? `Choose up to ${limit} images.` : `Velg inntil ${limit} bilder.`);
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
  async function saveSelected() {
    if (!selection || declaration!==selection || busy.current) return;
    busy.current=true;
    setReading(true);
    try {
      const manifest=await Promise.all(owned.map(async item=>{
        const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",await item.file.arrayBuffer()));
        return {basis:"owned",digest:Array.from(hash,b=>b.toString(16).padStart(2,"0")).join(""),size:item.file.size,type:item.file.type};
      }));
      const prepared=await fetch("/api/studio/sources",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({files:manifest,declaration:"private-intake-v1"})});
      if (prepared.status===401) {
        setNotice(en?"Verify your email before saving private images.":"Bekreft e-posten din før du lagrer private bilder.");
        return;
      }
      if (!prepared.ok) throw Error();
      const {ids}=await prepared.json();
      for (const [index,item] of owned.entries()) {
        const result=await fetch("/api/studio/sources?id="+encodeURIComponent(ids[index]),{
          method:"POST",headers:{"Content-Type":item.file.type},body:item.file});
        if (!result.ok) throw Error();
        const received=await result.json();
        if (received.id!==ids[index]) throw Error();
        setSaved(list=>({...list,[item.id]:received.id}));
      }
      setNotice(en?"Your selected images were saved privately for up to 24 hours.":"De valgte bildene er lagret privat i inntil 24 timer.");
    } catch {
      setNotice(en?"Upload did not finish. Your draft is still here.":"Opplastingen ble ikke fullført. Utkastet ditt er bevart.");
    } finally {busy.current=false;setReading(false);}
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
  const Shell = home ? "div" : "main";
  function chooseImages() {
    replacement.current = null;
    if (picker.current) { picker.current.multiple = true; picker.current.click(); }
  }
  const input = <input ref={picker} type="file" hidden multiple accept={IMAGE_TYPES.join(",")} onChange={event => {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    const replaceId = replacement.current;
    replacement.current = null;
    void add(selected, replaceId);
  }}/>;
  return <Shell id={home ? "home-composer" : "main"} className={home ? "free-studio home-composer" : "free-studio"}
    onDragOver={home ? event => event.preventDefault() : undefined}
    onDrop={home ? event => {event.preventDefault(); void add(Array.from(event.dataTransfer.files));} : undefined} onPaste={event => {
    if (event.clipboardData.files.length) {
      event.preventDefault();
      void add(Array.from(event.clipboardData.files));
    }
  }}>
    <section className="free-studio-panel" aria-label={home ? (en ? "Image composer" : "Bildeverktøy") : undefined} aria-labelledby={home ? undefined : "studio-title"}>
      {input}
      {!home && <>
      <h1 id="studio-title">{en ? "See what your space could become." : "Se hva rommet ditt kan bli."}</h1>
      <p>{en ? "Add up to three photos and describe your ideas. Your draft stays in this browser tab." : "Legg til inntil tre bilder og beskriv ideene dine. Utkastet blir i denne nettleserfanen."}</p>
      <div className="free-studio-drop" onDrop={event => { event.preventDefault(); void add(Array.from(event.dataTransfer.files)); }} onDragOver={event => event.preventDefault()}>
        <button className="button" disabled={reading || files.length === limit} onClick={chooseImages}>{en ? "Add photos or screenshots" : "Legg til bilder eller skjermbilder"}</button>
        {canPaste && <button type="button" disabled={reading || files.length===limit} onClick={pasteImages}>{en ? "Paste from clipboard" : "Lim inn fra utklippstavlen"}</button>}
        <small>{en ? "Drop or paste images here" : "Dra eller lim inn bilder her"} · {files.length}/{limit}</small>
      </div>
      </>}
      {home && <HomeComposer locale={locale} renderOnly={renderOnly} controlled={controlled} value={text} change={setText} chooseImages={chooseImages}
        limit={limit}
        renderFiles={guestRendering ? files.map(item => item.file) : undefined} guestSitekey={guestRendering ? sitekey : undefined} mailboxSitekey={sitekey}
        images={files.map(item => item.file.name)} attachmentKeys={files.map(item=>item.id)} setPriorCount={setPriorCount}
        reading={reading} improveEnabled={improveEnabled}
        thumbnails={files.length > 0 && <ul className="home-thumbnails">{files.map(({id,file},i) => <li key={id}>
          <Preview file={file}/>
          <button type="button" disabled={reading} aria-label={(en ? "Remove image " : "Fjern bilde ") + (i + 1)}
            onClick={() => setFiles(list => list.filter(item => item.id !== id))}>×</button>
        </li>)}</ul>}/>}
      {notice && <p role="status">{notice}</p>}
      {!home && files.length > 0 && <ul className="free-studio-files">{files.map(({id, file, basis,holder,restrictions}, i) => <li key={id}>
        <Preview file={file}/><strong>{file.name || (en ? "Screenshot " : "Skjermbilde ") + (i+1)}</strong>
        <label>{en ? "Image rights" : "Bilderettigheter"}<select disabled={reading || Boolean(saved[id])} value={basis} onChange={event => {
          const next = event.target.value;
          setFiles(list => list.map(item => item.id === id ? {...item, basis:next, holder:"", restrictions:""} : item));
        }}>
          <option value="">{en ? "Choose source" : "Velg kilde"}</option>
          <option value="owned">{en ? "I created it" : "Jeg har laget filen selv"}</option>
          <option value="licensed">{en ? "I have permission or a licence" : "Jeg har tillatelse eller lisens"}</option>
          <option value="unknown">{en ? "I am not sure" : "Jeg er usikker"}</option>
        </select></label>
        <small>{saved[id] ? (en ? "Saved privately" : "Lagret privat") : en ? "Local preview · Private design exploration" : "Lokal forhåndsvisning · Privat designutforsking"}</small>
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
      {!home && <>
      <StudioPrompt value={text} change={setText} locale={locale} enabled={improveEnabled}
        label={en ? "What would you like to change?" : "Hva ønsker du å endre?"}
        help={en ? "Describe the changes you have in mind." : "Beskriv endringene du ser for deg."}/>
      <StudioDictation en={en} append={words => setText(current => [current, words].filter(Boolean).join(" ").slice(0, 4000))}/>
      </>}
      {!guestRendering && (sitekey || member) && <StudioMailbox en={en} sitekey={sitekey} member={member}/>}
      {!home && sitekey && intakeEnabled && owned.length>0 && <fieldset disabled={reading}>
        <legend>{en?"Private design exploration":"Privat designutforsking"}</legend>
        <label><input type="checkbox" checked={declaration===selection} onChange={e=>setDeclaration(e.target.checked?selection:"")}/>
          {en ? "I created the selected images and authorize VastuNord to store and validate them privately for 24 hours." :
            "Jeg har laget de valgte bildene og gir VastuNord tillatelse til å lagre og validere dem privat i 24 timer."}</label>
        <button type="button" disabled={declaration!==selection}
          onClick={saveSelected}>{en ? "Save my selected images privately" : "Lagre mine valgte bilder privat"} ({owned.length})</button>
        {files.some(item=>item.basis!=="owned") && <p>{en ? "Only images marked “I created it” are included. Other images stay in this tab." :
          "Bare bilder merket «Jeg har laget filen selv» er med. Andre bilder blir i denne fanen."}</p>}
      </fieldset>}
      {!home && <><footer><span>{en ? "Model" : "Modell"} · Prajñā Lite v1.0</span>
        <button disabled>{en ? "Generate" : "Generer"} {files.length} {en ? (files.length === 1 ? "image" : "images") : (files.length === 1 ? "bilde" : "bilder")}</button>
      </footer>
      <small>{en ? "Rendering is currently unavailable." : "Generering er for tiden utilgjengelig."}</small></>}
    </section>
  </Shell>;
}
