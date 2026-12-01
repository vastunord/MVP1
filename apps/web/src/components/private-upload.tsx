"use client";
import { StudioChoices } from "./studio-choices";
import { AssetSharingConsent } from "./asset-sharing-consent";
import { OwnedImagePicker } from "./owned-image-picker";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { publicHref, type Locale } from "@/lib/i18n";
import { studioAuthQuery, studioReturn } from "@/lib/studio-return";
import {
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MIB,
} from "@/lib/image-upload-policy";
import type { RenderSelection } from "@/lib/studio-render";
import type { ImageLibraryPage } from "@/lib/image-library";
import { mayaDraftKey } from "@/lib/maya-drafts";

type Project = { id: string; name: string };
type Asset = { id: string; createdAt: string; mimeType: string };
const isPhoto = (asset: Asset) =>
  ["image/jpeg", "image/png", "image/webp"].includes(asset.mimeType);

// The project list intentionally stops at its latest hundred entries. Revalidate
// an older saved selection by exact ID in the same owner's project library.
async function projectPhotos(rows: Asset[], projectId: string, pinned: string[]) {
  const photos = rows.filter(isPhoto);
  if (rows.length < 100) return photos;
  const missing = [...new Set(pinned)].filter(id => id && !photos.some(photo => photo.id === id)).slice(0, 3);
  const older = await Promise.all(missing.map(async id => {
    const params = new URLSearchParams({id, project:projectId});
    const response = await fetch("/api/account/images?" + params, {cache:"no-store"});
    if (!response.ok) throw Error("Image lookup unavailable");
    const result = await response.json() as ImageLibraryPage;
    return result.images.find(image => image.id === id && image.projectId === projectId && isPhoto(image));
  }));
  for (const image of older) if (image) photos.push(image);
  return photos;
}

export function RoomReferences({
  assets,
  locale,
  enabled,
  onChange,
  value,
}: {
  assets: Asset[];
  locale: Locale;
  enabled: boolean;
  onChange?: (ids: string[]) => void;
  value?: string[];
}) {
  const en = locale === "en";
  const [localReferences, setReferences] = useState(["", ""]);
  const references = value ? [value[0] ?? "", value[1] ?? ""] : localReferences;
  return (
    <details className="room-drawer room-reference">
      <summary>{en ? "Reference images" : "Referansebilder"}</summary>
      <div>
        <div className="room-reference-pair">
          {(en
            ? ["First reference", "Second reference"]
            : ["Første referanse", "Andre referanse"]
          ).map((label, index) => {
            const id = assets.some((asset) => asset.id === references[index])
              ? references[index]
              : "";
            return (
              <StudioChoices
                key={label}
                label={label}
                kind="reference"
                value={id}
                disabled={!enabled || !assets.length}
                choices={[
                  { value: "", label: en ? "None" : "Ingen" },
                  ...assets.map((asset, n) => ({
                    value: asset.id,
                    label: (en ? "Image " : "Bilde ") + (n + 1),
                    image:
                      "/api/assets/" +
                      encodeURIComponent(asset.id) +
                      "/download",
                    disabled: asset.id === references[1 - index],
                  })),
                ]}
                onChange={(v) => {
                  const next = references.map((item, slot) =>
                    slot === index ? v : item,
                  );
                  setReferences(next);
                  onChange?.(next);
                }}
              />
            );
          })}
        </div>
        {(!enabled || assets.length === 0) && (
          <p className="inspector-help">
            {enabled
              ? en
                ? "Save a project image to use it as a reference."
                : "Lagre et prosjektbilde for å bruke det som referanse."
              : en
                ? "Private project references are currently unavailable."
                : "Private prosjektreferanser er for øyeblikket utilgjengelige."}
          </p>
        )}
      </div>
    </details>
  );
}

export type SourceUploadState = "idle" | "saving" | "failed";

export function PrivateUpload({
  locale,
  enabled,
  onPreview,
  withRoomReferences = false,
  onSelection,
  uploadFormId,
  onUploadState,
  draftUserId,
  draftToolId,
}: {
  locale: Locale;
  enabled: boolean;
  onPreview: (url: string) => void;
  withRoomReferences?: boolean;
  onSelection?: (selection: RenderSelection) => void;
  uploadFormId?: string;
  onUploadState?: (state: SourceUploadState) => void;
  draftUserId?: string;
  draftToolId?: string;
}) {
  const en = locale === "en";
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState("");
  const [projectListReady, setProjectListReady] = useState(false);
  const [workspaceDrawerOpen, setWorkspaceDrawerOpen] = useState<boolean | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selectedAsset, setSelectedAsset] = useState("");
  const [referenceIds, setReferenceIds] = useState<string[]>([]);
  const selectionRevision = useRef(0);
  const hasLocalImage = useRef(false);
  const previewCallback = useRef(onPreview);
  useEffect(() => { previewCallback.current = onPreview; }, [onPreview]);
  const rememberMedia = useCallback((projectId: string, source: string, references: string[]) => {
    if (!draftUserId || !draftToolId || !projectId) return;
    try { sessionStorage.setItem(mayaDraftKey(draftUserId, projectId, draftToolId) + ":media", JSON.stringify({ version: 1, source, references })); } catch { /* Optional storage. */ }
  }, [draftUserId, draftToolId]);
  function rememberProject(projectId: string) {
    if (!draftUserId || !draftToolId) return;
    try { sessionStorage.setItem(mayaDraftKey(draftUserId, "project-selection", draftToolId), projectId); } catch { /* Optional storage. */ }
  }
  useEffect(() => {
    onSelection?.({
      projectId: project,
      sourceAssetId: selectedAsset,
      referenceIds: referenceIds.filter(
        (id) =>
          id && id !== selectedAsset && assets.some((asset) => asset.id === id),
      ),
    });
  }, [project, selectedAsset, referenceIds, assets, onSelection]);
  const [file, setFile] = useState<File | null>(null);
  const [sourceMode, setSourceMode] = useState<"upload" | "existing">("upload");
  const [localUrl, setLocalUrl] = useState("");
  const [operation, setOperation] = useState<"upload" | "delete" | null>(null);
  const busy = operation !== null;
  const [status, setStatus] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const editorPath = studioReturn(usePathname()) ?? "/app/library";
  const [projectName, setProjectName] = useState("");
  const [creating, setCreating] = useState(false);
  const createKey = useRef("");
  const independentKey = useRef("");
  const createInFlight = useRef(false);
  const uploadInput = useRef<HTMLInputElement>(null);
  const uploadInFlight = useRef(false);
  const focusUploadAfterCreate = useRef(false);
  const checkedReloadHint = useRef(false);
  const versionSourceApplied = useRef(false);
  const unsavedFileKey = draftUserId && draftToolId
    ? mayaDraftKey(draftUserId, "", draftToolId) + ":unsaved-file"
    : "vn-unsaved-studio-image";
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active || checkedReloadHint.current) return;
      checkedReloadHint.current = true;
      try {
        if (sessionStorage.getItem(unsavedFileKey) === "yes") {
          sessionStorage.removeItem(unsavedFileKey);
          setStatus(en ? "Your unsaved image was not retained. Choose it again." : "Det ulagrede bildet ble ikke beholdt. Velg det på nytt.");
        }
      } catch { /* Storage may be unavailable in private browsing. */ }
    });
    return () => { active = false; };
  }, [en, unsavedFileKey]);
  useEffect(() => {
    if (focusUploadAfterCreate.current && project && !creating) {
      focusUploadAfterCreate.current = false;
      uploadInput.current?.focus();
    }
  }, [project, creating]);
  async function createProject(independent = false) {
    const name = projectName.trim();
    if ((!independent && name.length < 2) || createInFlight.current || busy) return;
    createInFlight.current = true;
    setCreating(true);
    const key = independent ? independentKey : createKey;
    key.current ||= crypto.randomUUID();
    try {
      // A first-time user may not have a personal workspace yet. Create it
      // only after their explicit project action, using the idempotent API.
      if (!independent) {
        const workspace = await fetch("/api/workspaces/personal", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: en ? "My workspace" : "Mitt arbeidsområde" }),
        });
        if (workspace.status === 401) setNeedsSignIn(true);
        if (!workspace.ok) throw new Error("Workspace unavailable");
      }
      const response = await fetch(independent ? "/api/workspaces/independent" : "/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json", "idempotency-key": key.current },
        body: JSON.stringify(independent ? { locale } : { name }),
      });
      if (response.status === 401) setNeedsSignIn(true);
      if (!response.ok) throw new Error("Project creation failed");
      setNeedsSignIn(false);
      const created = await response.json() as Project;
      setProjects((items) => items.some((item) => item.id === created.id) ? items : [...items, created]);
      setAssets([]);
      setSelectedAsset("");
      setReferenceIds([]);
      if (!file) onPreview("");
      focusUploadAfterCreate.current = true;
      setProject(created.id);
      rememberProject(created.id);
      if (!independent) setProjectName("");
      key.current = "";
      setStatus(independent
        ? (en ? "Workspace ready. Choose an image." : "Arbeidsområdet er klart. Velg et bilde.")
        : (en ? "Project created. Choose an image." : "Prosjektet er opprettet. Velg et bilde."));
    } catch {
      setStatus(independent
        ? (en ? "Could not open the workspace. Try again." : "Kunne ikke åpne arbeidsområdet. Prøv igjen.")
        : (en ? "Could not create the project. Try again." : "Kunne ikke opprette prosjektet. Prøv igjen."));
    } finally { createInFlight.current = false; setCreating(false); }
  }
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetch("/api/projects")
      .then(async (response) => {
        if (response.status === 401 && active) setNeedsSignIn(true);
        if (response.status === 403) return [] as Project[];
        if (!response.ok) throw Error();
        return response.json() as Promise<Project[]>;
      })
      .then((rows) => {
        if (active) {
          setProjectListReady(true);
          setProjects((current) => [...rows, ...current.filter((item) => !rows.some((row) => row.id === item.id))]);
          let remembered = "";
          try { if (draftUserId && draftToolId) remembered = sessionStorage.getItem(mayaDraftKey(draftUserId, "project-selection", draftToolId)) ?? ""; } catch { /* Optional storage. */ }
          const requested = new URLSearchParams(window.location.search).get("project");
          setProject((current) => current || rows.find(row => row.id === requested)?.id ||
            rows.find((row) => row.id === remembered)?.id || rows[0]?.id || "");
        }
      })
      .catch(() => {
        if (active)
          setStatus(
            en ? "Could not load projects." : "Kunne ikke laste prosjekter.",
          );
      });
    return () => {
      active = false;
    };
  }, [enabled, en, draftUserId, draftToolId]);
  useEffect(() => {
    if (!enabled || !project) return;
    let active = true;
    const revision = selectionRevision.current;
    fetch(`/api/projects/${encodeURIComponent(project)}/assets`)
      .then(async (response) => {
        if (response.status === 401 && active) setNeedsSignIn(true);
        if (!response.ok) throw Error();
        return response.json() as Promise<Asset[]>;
      })
      .then(async (rows) => {
        if (active) {
          const query = new URLSearchParams(window.location.search);
          const requestedSource = query.get("project") === project ? query.get("source") : null;
          let stored: {source:string; references:string[]} | null = null;
          if (draftUserId && draftToolId) {
            try {
              const raw = sessionStorage.getItem(mayaDraftKey(draftUserId, project, draftToolId) + ":media");
              const saved = raw ? JSON.parse(raw) : null;
              if (saved?.version === 1 && typeof saved.source === "string" && Array.isArray(saved.references)) {
                stored = {source:saved.source, references:saved.references.filter((id: unknown) => typeof id === "string").slice(0, 2)};
              }
            } catch { /* Optional draft storage. */ }
          }
          const pins = requestedSource ? [requestedSource] : stored ? [stored.source, ...stored.references] : [];
          const accessible = await projectPhotos(rows, project, pins);
          if (!active) return;
          setAssets(accessible);
          if (draftUserId && draftToolId && revision === selectionRevision.current && !hasLocalImage.current) {
            if (!versionSourceApplied.current && requestedSource) {
              versionSourceApplied.current = true;
              if (accessible.some(asset => asset.id === requestedSource)) {
                setSelectedAsset(requestedSource);
                setReferenceIds([]);
                previewCallback.current(`/api/assets/${encodeURIComponent(requestedSource)}/download`);
                rememberMedia(project, requestedSource, []);
              } else {
                setStatus(en ? "That original is unavailable. Choose a project image to continue." : "Originalen er utilgjengelig. Velg et prosjektbilde for å fortsette.");
              }
              return;
            }
            if (stored) {
              const source = accessible.some((asset) => asset.id === stored.source) ? stored.source : "";
              const references = stored.references.filter(id => id !== source && accessible.some((asset) => asset.id === id));
              setSelectedAsset(source);
              setReferenceIds(references);
              if (source) previewCallback.current(`/api/assets/${encodeURIComponent(source)}/download`);
              if (stored.source && !source) setStatus(en ? "A previously selected image is no longer available. Choose another." : "Et tidligere valgt bilde er ikke lenger tilgjengelig. Velg et annet.");
            }
          }
        }
      })
      .catch(() => {
        if (active)
          setStatus(
            en
              ? "Could not load saved images."
              : "Kunne ikke laste lagrede bilder.",
          );
      });
    return () => {
      active = false;
    };
  }, [project, enabled, en, draftUserId, draftToolId, rememberMedia]);
  useEffect(
    () => () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    },
    [localUrl],
  );
  function choose(next: File | undefined) {
    if (!next) return;
    if (
      !IMAGE_TYPES.some((type) => type === next.type) ||
      next.size < 1 ||
      next.size > MAX_IMAGE_BYTES
    ) {
      setStatus(
        en
          ? `Choose a JPEG, PNG or WebP image up to ${MAX_IMAGE_MIB} MiB.`
          : `Velg et JPEG-, PNG- eller WebP-bilde på opptil ${MAX_IMAGE_MIB} MiB.`,
      );
      return;
    }
    const url = URL.createObjectURL(next);
    selectionRevision.current++;
    hasLocalImage.current = true;
    rememberMedia(project, "", referenceIds);
    try { sessionStorage.setItem(unsavedFileKey, "yes"); } catch { /* Optional reload hint only. */ }
    setSelectedAsset("");
    setLocalUrl(url);
    onPreview(url);
    setFile(next);
    onUploadState?.("idle");
    setStatus(en ? "Photo selected. Choose Upload image to save it privately." : "Bilde valgt. Velg Last opp bilde for å lagre det privat.");
  }
  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!busy && !creating) choose(event.dataTransfer.files[0]);
  }
  async function upload() {
    if (!file || !project || busy || creating || uploadInFlight.current) return;
    uploadInFlight.current = true;
    onUploadState?.("saving");
    setOperation("upload");
    setStatus(en ? "Uploading…" : "Laster opp…");
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(project)}/assets`,
        { method: "POST", headers: { "Content-Type": file.type }, body: file },
      );
      if (response.status === 401) setNeedsSignIn(true);
      if (!response.ok) throw Error();
      const result = (await response.json()) as { assetId: string };
      if (typeof result.assetId !== "string" || !result.assetId.trim()) throw Error();
      setSelectedAsset(result.assetId);
      selectionRevision.current++;
      hasLocalImage.current = false;
      rememberMedia(project, result.assetId, referenceIds);
      onPreview(`/api/assets/${encodeURIComponent(result.assetId)}/download`);
      try { sessionStorage.removeItem(unsavedFileKey); } catch { /* Optional reload hint only. */ }
      setFile(null);
      setLocalUrl("");
      setStatus(en ? "Saved privately." : "Lagret privat.");
      onUploadState?.("idle");
      try {
        const list = await fetch(`/api/projects/${encodeURIComponent(project)}/assets`);
        if (!list.ok) throw Error();
        setAssets(((await list.json()) as Asset[]).filter(isPhoto));
      } catch {
        setStatus(en ? "Photo saved and selected. The image list could not refresh." : "Bildet er lagret og valgt. Bildelisten kunne ikke oppdateres.");
      }
    } catch {
      onUploadState?.("failed");
      setStatus(
        en
          ? "Upload failed. Please try again."
          : "Opplastingen feilet. Prøv igjen.",
      );
    } finally {
      uploadInFlight.current = false;
      setOperation(null);
    }
  }
  async function remove() {
    if (
      !selectedAsset ||
      busy || creating ||
      !window.confirm(
        en ? "Delete this private image?" : "Slette dette private bildet?",
      )
    )
      return;
    setOperation("delete");
    try {
      const response = await fetch(
        `/api/assets/${encodeURIComponent(selectedAsset)}`,
        { method: "DELETE" },
      );
      if (response.status === 401) setNeedsSignIn(true);
      if (!response.ok) throw Error();
      setAssets((items) => items.filter((item) => item.id !== selectedAsset));
      setSelectedAsset("");
      selectionRevision.current++;
      rememberMedia(project, "", referenceIds.filter((id) => id !== selectedAsset));
      onPreview("");
      setStatus(en ? "Image deleted." : "Bildet er slettet.");
    } catch {
      setStatus(
        en
          ? "Deletion failed. Please try again."
          : "Slettingen feilet. Prøv igjen.",
      );
    } finally {
      setOperation(null);
    }
  }
  if (!enabled)
    return (
      <p className="small">
        {en
          ? "Private uploads are unavailable."
          : "Privat opplasting er ikke tilgjengelig."}
      </p>
    );
  return (
    <div
      className="upload-box"
      onDragOver={(event) => event.preventDefault()}
      onDrop={drop}
      onPaste={event => {
        if (busy || creating || !project || sourceMode !== "upload") return;
        const image = Array.from(event.clipboardData.files).find(item => item.type.startsWith("image/"));
        if (image) { event.preventDefault(); choose(image); }
      }}
    >
      <h2>{en ? "Private image" : "Privat bilde"}</h2>
      <details className="room-drawer" open={workspaceDrawerOpen ?? (projectListReady && !project)}>
      <summary onClick={event => {
        event.preventDefault();
        setWorkspaceDrawerOpen(!event.currentTarget.closest("details")?.open);
      }}>{en ? "Choose a workspace" : "Velg arbeidsområde"}</summary>
      <button type="button" disabled={busy || creating} onClick={() => createProject(true)}>
        {en ? "Start without a project" : "Start uten prosjekt"}
      </button>
      <StudioChoices
        label={en ? "Project" : "Prosjekt"}
        value={project}
        disabled={busy || creating || !projects.length}
        choices={projects.map((item) => ({ value: item.id, label: item.name }))}
        onChange={(id) => {
          selectionRevision.current++;
          rememberProject(id);
          setAssets([]);
          setProject(id);
          setSelectedAsset("");
          setReferenceIds([]);
          // An unsaved local image belongs to the draft, not the old project.
          // Saved assets, however, must be selected again in their own project.
          if (!file) onPreview("");
        }}
      />
      <details>
        <summary>{en ? "Create project" : "Opprett prosjekt"}</summary>
        <label>{en ? "Project name" : "Prosjektnavn"}
          <input disabled={creating} value={projectName} maxLength={100} onChange={(event) => { setProjectName(event.target.value); createKey.current = ""; }} />
        </label>
        <p className="small">{en ? "Use at least two characters." : "Bruk minst to tegn."}</p>
        <button type="button" disabled={projectName.trim().length < 2 || creating || busy} onClick={() => createProject()}>
          {creating ? (en ? "Creating…" : "Oppretter…") : (en ? "Create project and continue" : "Opprett prosjekt og fortsett")}
        </button>
      </details>
      </details>
      <div role="group" aria-label={en ? "Image source" : "Bildekilde"}>
        <button type="button" aria-pressed={sourceMode === "upload"} onClick={() => { selectionRevision.current++; setSourceMode("upload"); }}>
          {en ? "Upload new" : "Last opp nytt"}
        </button>
        <button type="button" aria-pressed={sourceMode === "existing"} onClick={() => setSourceMode("existing")}>
          {en ? "Use saved image" : "Bruk lagret bilde"}
        </button>
      </div>
      {sourceMode === "upload" && <>
      <label className="source-drop-area">
        {en ? "Choose or drop an image" : "Velg eller slipp et bilde"}
        <input
          ref={uploadInput}
          type="file"
          aria-label={en ? "Choose or drop an image" : "Velg eller slipp et bilde"}
          aria-describedby="private-upload-types"
          accept={IMAGE_TYPES.join(",")}
          disabled={busy || creating || !project}
          onChange={(event: ChangeEvent<HTMLInputElement>) =>
            choose(event.target.files?.[0])
          }
        />
        <small id="private-upload-types">JPEG, PNG, WebP · {MAX_IMAGE_MIB} MiB · {en ? "You can also paste an image here." : "Du kan også lime inn et bilde her."}</small>
      </label>
      {file && <p className="small">{file.name}</p>}
      <form id={uploadFormId} onSubmit={(event) => { event.preventDefault(); void upload(); }}>
        <button id="studio-upload-image" type="submit" className="button" disabled={!file || !project || busy || creating}>
          {operation === "upload" ? (en ? "Uploading…" : "Laster opp…") : (en ? "Upload image" : "Last opp bilde")}
        </button>
      </form>
      {operation === "upload" && <progress aria-label={en ? "Saving your private image" : "Lagrer det private bildet ditt"} />}
      </>}
      {status && <p role="status">{status}</p>}
      {needsSignIn && (
        <p><Link href={publicHref("/login", locale) + "?" + studioAuthQuery(false, editorPath)}>
          {en ? "Sign in again to return to Studio" : "Logg inn igjen for å gå tilbake til Studio"}
        </Link></p>
      )}
      {sourceMode === "existing" && <OwnedImagePicker locale={locale} selectedId={selectedAsset} onSelect={async image => {
        if (busy || creating) return;
        const revision = ++selectionRevision.current;
        try {
          const response = await fetch(`/api/projects/${encodeURIComponent(image.projectId)}/assets`, {cache:"no-store"});
          if (!response.ok) throw Error("Image unavailable");
          const rows = await projectPhotos(await response.json() as Asset[], image.projectId, [image.id]);
          if (revision !== selectionRevision.current) return;
          if (!rows.some(row => row.id === image.id)) throw Error("Image unavailable");
          hasLocalImage.current = false;
          setProject(image.projectId);
          rememberProject(image.projectId);
          setAssets(rows);
          setReferenceIds([]);
          setSelectedAsset(image.id);
          rememberMedia(image.projectId, image.id, []);
          onPreview("/api/assets/" + encodeURIComponent(image.id) + "/download");
          setFile(null);
          setLocalUrl("");
          setStatus(en ? `Saved image selected. New renders will be saved in ${image.projectName}.` : `Lagret bilde er valgt. Nye bilder lagres i ${image.projectName}.`);
          try { sessionStorage.removeItem(unsavedFileKey); } catch { /* Optional reload hint only. */ }
        } catch {
          if (revision === selectionRevision.current)
            setStatus(en ? "That image is unavailable. Try again." : "Bildet er utilgjengelig. Prøv igjen.");
        }
      }} />}
      {selectedAsset && (
        <button
          type="button"
          className="button"
          disabled={busy || creating}
          onClick={remove}
        >
          {en ? "Delete selected image" : "Slett valgt bilde"}
        </button>
      )}
      {selectedAsset && (
        <AssetSharingConsent
          key={selectedAsset}
          assetId={selectedAsset}
          locale={locale}
        />
      )}
      {withRoomReferences && (
        <RoomReferences
          key={project}
          assets={assets.filter((asset) => asset.id !== selectedAsset)}
          locale={locale}
          enabled={!busy && !creating}
          value={referenceIds}
          onChange={(ids) => { selectionRevision.current++; setReferenceIds(ids); rememberMedia(project, selectedAsset, ids); }}
        />
      )}
    </div>
  );
}
