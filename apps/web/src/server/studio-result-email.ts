import sharp from "sharp";
import { productionAuthOrigin } from "./auth-readiness.ts";
import { billingMerchant } from "../lib/billing-merchant.ts";

export type MailAttachment = { filename: string; content: string; content_type: string; content_id?: string };
type EmailImage = { renderId: string; index: number; expiresAt: Date; managementToken:string; marked: Uint8Array };

// Resend's documented 40 MB limit includes Base64. Keep this digest comfortably
// below it, including MIME overhead, and give larger outputs a secure download.
const nativeAttachmentBudget = 4 * 1024 * 1024;
export const studioEmailLanguage = (language: unknown) => language === "en" ? "en" : "nb";

export function escapeMailHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));
}

export async function prepareEmailImage(image: EmailImage, remainingBytes: number) {
  const name = `VastuNord-${image.renderId.replace(/[^a-z0-9-]/gi, "").slice(0,64) || image.index + 1}`;
  const cid = `render-${image.index + 1}@vastunord`;
  const preview = await sharp(image.marked, {limitInputPixels: 64 * 1024 * 1024})
    .resize({width:560,height:480,fit:"inside",withoutEnlargement:true}).jpeg({ quality:78 }).toBuffer();
  const attachments: MailAttachment[] = [{filename:`${name}-preview.jpg`,content:preview.toString("base64"),content_type:"image/jpeg",content_id:cid}];
  const size = Math.ceil(image.marked.byteLength / 3) * 4;
  const attached = size <= remainingBytes;
  if (attached) attachments.push({filename:`${name}.webp`,content:Buffer.from(image.marked).toString("base64"),content_type:"image/webp"});
  return {cid, attachments, attached, remainingBytes:remainingBytes - (attached ? size : 0)};
}

type EmailItem = Omit<EmailImage,"marked"> & Awaited<ReturnType<typeof prepareEmailImage>>;
export type ResultEmailVersion = 1 | 2 | 3;

export function studioResultEmail(language: string, viewerToken: string, images: EmailItem[], version:Exclude<ResultEmailVersion,3> = 2) {
  if (!images.length || images.length > 5) throw new Error("Invalid result digest size");
  const en = studioEmailLanguage(language) === "en";
  const locale = en ? "en" : "nb";
  const expires = new Intl.DateTimeFormat(en ? "en-GB" : "nb-NO", {
    dateStyle:"long", timeStyle:"short", timeZone:"Europe/Oslo",
  });
  const subject = version === 2 && images.length > 1
    ? (en ? "Your VastuNord renders are ready" : "VastuNord-bildene dine er klare")
    : (en ? "Your VastuNord render is ready" : "VastuNord-bildet ditt er klart");
  const text = en
    ? ["Your private VastuNord Studio results", "Open the viewer and choose Download image for the full-resolution watermarked file."]
    : ["Dine private VastuNord Studio-resultater", "Åpne visningen og velg Last ned bilde for den vannmerkede filen i full oppløsning."];
  const view = en ? "View your render" : "Se bildet ditt";
  const manage = en ? "Manage this image" : "Administrer dette bildet";
  const caveat = en
    ? "VastuNord hosts private results and access links for up to 30 days. Withdrawing access cannot erase downloads, attachments or previews someone already has. Keep these links private."
    : "VastuNord oppbevarer private resultater og tilgangslenker i inntil 30 dager. Tilbaketrekking kan ikke slette nedlastinger, vedlegg eller forhåndsvisninger noen allerede har. Hold lenkene private.";
  const help = new URL(en ? "/en/contact" : "/contact",productionAuthOrigin).href;
  const cards = images.map(image => {
    const viewer = new URL(en ? "/en/guest-result" : "/guest-result", productionAuthOrigin);
    viewer.searchParams.set("image",String(image.index));
    viewer.searchParams.set("lang",locale);
    viewer.hash = viewerToken;
    const management = new URL("/guest-result/manage",productionAuthOrigin);
    management.searchParams.set("lang",locale);
    management.hash = image.managementToken;
    const id = `${en ? "Render ID" : "Bilde-ID"} ${image.renderId}`;
    const available = `${en ? "Available until" : "Tilgjengelig til"} ${expires.format(image.expiresAt)} (Oslo)`;
    const attachment = image.attached
      ? (en ? "The full-resolution watermarked WebP file is also attached." : "Den vannmerkede WebP-filen i full oppløsning er også vedlagt.")
      : (en ? "Download the full-resolution watermarked file in the viewer." : "Last ned den vannmerkede filen i full oppløsning i visningen.");
    text.push(`${id}\n${available}\n${view}: ${viewer.href}\n${attachment}\n${manage}: ${management.href}`);
    if (version === 2) return `<div style="margin:24px 0;padding:16px;border:1px solid #d9dfd1;border-radius:12px">
      <p style="margin:0 0 12px"><strong>${escapeMailHtml(id)}</strong><br>${escapeMailHtml(available)}</p>
      <p style="margin:0 0 16px"><a href="${escapeMailHtml(viewer.href)}" style="display:inline-block;padding:12px 18px;border-radius:8px;background:#3f513a;color:#ffffff;text-decoration:none;font-weight:700">${view}</a></p>
      <img src="cid:${escapeMailHtml(image.cid)}" alt="${en ? "Watermarked render preview" : "Vannmerket forhåndsvisning"}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border-radius:8px">
      <p>${escapeMailHtml(attachment)}</p>
      <p style="margin-bottom:0"><a href="${escapeMailHtml(management.href)}" style="color:#3f513a">${manage}</a></p>
    </div>`;
    return `<div style="margin:24px 0;padding:20px;border:1px solid #d9dfd1;border-radius:16px">
      <img src="cid:${escapeMailHtml(image.cid)}" alt="${escapeMailHtml(en ? "Watermarked render preview" : "Vannmerket forhåndsvisning")}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border-radius:10px">
      <p><strong>${escapeMailHtml(id)}</strong><br>${escapeMailHtml(available)}</p>
      <p><a href="${escapeMailHtml(viewer.href)}" style="display:inline-block;padding:12px 18px;border-radius:9px;background:#3f513a;color:#ffffff;text-decoration:none;font-weight:700">${view}</a></p>
      <p>${escapeMailHtml(attachment)}</p>
      <p><a href="${escapeMailHtml(management.href)}" style="color:#3f513a">${manage}</a></p>
    </div>`;
  });
  const contactLabel = en ? "Contact VastuNord" : "Kontakt VastuNord";
  const html = version === 2 ? `<!doctype html><html lang="${locale}"><body style="background:#f2f4ed;color:#262e24;margin:0;padding:0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4ed"><tr><td align="center" style="padding:12px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#fffdf8"><tr><td align="left" style="padding:20px;font:16px/1.55 Arial,sans-serif;color:#262e24">
        <p style="margin:0;color:#3f513a;font-size:20px;font-weight:700">VastuNord</p>
        <h1 style="font-size:26px;line-height:1.2">${escapeMailHtml(subject)}</h1><p>${escapeMailHtml(text[1])}</p>
        ${cards.join("")}<p>${escapeMailHtml(caveat)}</p>
        <p><a style="color:#3f513a" href="${escapeMailHtml(help)}">${contactLabel}</a><br><a style="color:#3f513a" href="mailto:${billingMerchant.supportEmail}">${billingMerchant.supportEmail}</a></p>
      </td></tr></table>
    </td></tr></table></body></html>` : `<!doctype html><html lang="${locale}"><body style="background:#f2f4ed;color:#262e24;font:16px/1.55 Arial,sans-serif;margin:0;padding:18px">
    <main style="background:#fffdf8;max-width:620px;margin:0 auto;padding:24px;border-radius:18px">
      <p style="font-size:20px;font-weight:700;color:#3f513a">VastuNord</p><h1 style="font-size:26px;line-height:1.2">${escapeMailHtml(text[0])}</h1><p>${escapeMailHtml(text[1])}</p>
      ${cards.join("")}<p>${escapeMailHtml(caveat)}</p><p><a style="color:#3f513a" href="${escapeMailHtml(help)}">${en ? "Contact VastuNord" : "Kontakt VastuNord"}</a></p>
    </main></body></html>`;
  text.push(caveat, `${en ? "Contact VastuNord" : "Kontakt VastuNord"}: ${help}`);
  if (version === 2) text.push(billingMerchant.supportEmail);
  return {subject,text:text.join("\n\n"),html,attachments:images.flatMap(image=>image.attachments)};
}

export async function prepareStudioResultEmail(language:string,viewerToken:string,images:AsyncIterable<EmailImage>,version:ResultEmailVersion = 2) {
  if (version === 3) {
    const {studioBookEmail}=await import("./studio-book-email.ts");
    return studioBookEmail(studioEmailLanguage(language)==="en",viewerToken,images);
  }
  let remainingBytes = nativeAttachmentBudget;
  const prepared: EmailItem[] = [];
  // Process one native file at a time and keep only bounded previews and attachments.
  for await (const {marked,...item} of images) {
    if (prepared.length >= 5) throw new Error("Invalid result digest size");
    const result = await prepareEmailImage({...item,marked},remainingBytes);
    remainingBytes = result.remainingBytes;
    prepared.push({...item,...result});
  }
  return studioResultEmail(language,viewerToken,prepared,version);
}
