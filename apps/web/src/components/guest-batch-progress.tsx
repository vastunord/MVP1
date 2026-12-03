"use client";

import { useEffect, useRef, useState } from "react";
import { renderGallery } from "@/lib/render-gallery";
import { ResultViewer, studioReworkUrl, type RenderDisplayData } from "./render-result-viewer";

export type GuestBatchOutput = RenderDisplayData & {
  id: string;
  state: string;
  asset: string | null;
  source?: string | null;
  hasInput?: boolean;
  stage?: "preparing" | "generating" | "finishing";
};

const inspiration = renderGallery
  .filter(scene => scene.thumbnail && ["gallery-05", "gallery-11", "gallery-22", "gallery-40"].includes(scene.id))
  .map(scene => scene.thumbnail!);
const processing = (job: GuestBatchOutput) => job.state === "QUEUED" || job.state === "RUNNING";

function InspirationStrip({ en }: { en: boolean }) {
  const strip = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [offset, setOffset] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const images = inspiration.filter(image => !failed.includes(image));
  const moving = motion && visible && !paused && images.length > 3;

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    function synchronize() {
      setMotion(!preference.matches);
      setVisible(inView && document.visibilityState === "visible");
    }
    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio > 0;
      synchronize();
    });
    if (strip.current) intersection.observe(strip.current);
    preference.addEventListener("change", synchronize);
    document.addEventListener("visibilitychange", synchronize);
    synchronize();
    return () => {
      intersection.disconnect();
      preference.removeEventListener("change", synchronize);
      document.removeEventListener("visibilitychange", synchronize);
    };
  }, []);

  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setOffset(value => (value + 1) % images.length), 3900);
    return () => clearInterval(timer);
  }, [images.length, moving]);

  if (!images.length) return null;

  return (
    <div ref={strip} className="vn-inspiration">
      <div className="vn-inspiration-meta">
        <span>{en ? "Inspiration from the public gallery" : "Inspirasjon fra det åpne galleriet"}</span>
        {motion && images.length > 3 && <button type="button" onClick={() => setPaused(!paused)}>
          {paused ? (en ? "Play" : "Start") : (en ? "Pause" : "Sett på pause")}
        </button>}
      </div>
      <div className="vn-inspiration-filmstrip" data-moving={moving} aria-hidden="true">
        {images.slice(0, 3).map((_, slot) => {
          const image = images[(offset + slot) % images.length];
          /* eslint-disable-next-line @next/next/no-img-element -- approved gallery files already have pre-generated thumbnail variants */
          return <img key={image} src={image} alt="" width={144} height={96} loading="lazy" decoding="async"
            onError={() => setFailed(prior => prior.includes(image) ? prior : [...prior, image])} />;
        })}
      </div>
    </div>
  );
}

function assetUrl(batch: string, asset: string, options: { preview: string } | { download: string }) {
  return "/api/studio/batches?" + new URLSearchParams({ action: "asset", id: batch, asset, ...options });
}

function statusLabel(job: GuestBatchOutput, en: boolean) {
  if (job.asset) return en ? "Ready" : "Klar";
  if (job.state === "UNCERTAIN") return en ? "Awaiting provider confirmation" : "Avventer bekreftelse fra leverandøren";
  if (job.stage === "finishing") return en ? "Finishing your image" : "Ferdigstiller bildet";
  if (job.state === "RUNNING" || job.stage === "generating") return en ? "Generating your image" : "Genererer bildet";
  if (job.state === "QUEUED") return en ? "Preparing your render" : "Klargjør bildet";
  if (job.state === "CANCELLED") return en ? "Render cancelled" : "Generering avbrutt";
  if (job.state === "SUCCEEDED") return en ? "Image unavailable" : "Bildet er utilgjengelig";
  return en ? "Render did not finish" : "Genereringen ble ikke fullført";
}

function shortStatus(job: GuestBatchOutput, en: boolean) {
  if (job.state === "QUEUED") return en ? "Queued" : "I kø";
  if (job.state === "RUNNING") return en ? "Working" : "Pågår";
  if (job.state === "FAILED" || job.state === "CANCELLED") return en ? "Stopped" : "Stanset";
  return en ? "Check" : "Sjekk";
}

export function GuestBatchProgress({ jobs, batch, en }: {
  jobs: GuestBatchOutput[];
  batch?: string;
  en: boolean;
}) {
  const [selection, setSelection] = useState<string>();
  const ready = jobs.filter(job => job.asset);
  const pending = jobs.find(processing);
  const selected = jobs.find(job => job.id === selection) ?? ready[0] ?? jobs[0];
  const isWaiting = !jobs.length || Boolean(pending);
  const heading = !jobs.length
    ? (en ? "Preparing your render" : "Klargjør bildet")
    : (en ? ready.length + " of " + jobs.length + " images ready" : ready.length + " av " + jobs.length + " bilder klare");
  const status = pending ? statusLabel(pending, en) : heading;

  return (
    <section className="vn-render-progress" aria-label={en ? "Render progress and results" : "Fremdrift og resultater"}>
      <p className="vn-result-notice" role="status">{heading}</p>
      {batch && selected?.asset &&
        <ResultViewer key={selected.id} en={en} compact item={{
          ...selected,
          renderId: selected.id,
          previewUrl: assetUrl(batch, selected.asset, { preview: "1" }),
          downloadUrl: assetUrl(batch, selected.asset, { download: "1" }),
          inputUrl: selected.source && selected.hasInput !== false ? assetUrl(batch, selected.source, { preview: "1" }) : undefined,
          reworkUrl: studioReworkUrl(en, selected.id),
        }} />}
      {selected && !selected.asset && !processing(selected) &&
        <p className="vn-result-notice" role="status">{statusLabel(selected, en)}</p>}
      {jobs.length > 1 && <div className="vn-result-picker" role="group" aria-label={en ? "Choose a render" : "Velg et bilde"}>
        {jobs.map((job, index) => <button type="button" key={job.id} aria-pressed={selected === job}
          aria-label={(en ? "Image " : "Bilde ") + (index + 1) + " · " + statusLabel(job, en)} onClick={() => setSelection(job.id)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- bounded thumbnails are served by the private batch asset route */}
          {batch && job.asset && <img loading="lazy" decoding="async" referrerPolicy="no-referrer" src={assetUrl(batch, job.asset, { preview: "thumb" })} alt="" />}
          <span>{index + 1}</span>
          {!job.asset && <span>{shortStatus(job, en)}</span>}
        </button>)}
      </div>}
      {isWaiting && <div>
        {pending && <p className="vn-result-notice" role="status">{status}</p>}
        <progress aria-label={status}/>
        <InspirationStrip en={en}/>
      </div>}
    </section>
  );
}
