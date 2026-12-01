import { tools } from "@vastunord/contracts/tools";
import type { PrismaClient } from "@/generated/prisma/client";
import type { ImageLibraryPage, LibraryImage } from "../lib/image-library";
import { ProjectError } from "./projects.ts";

const pageSize = 24;
const idPattern = /^[A-Za-z0-9_-]{1,128}$/;
const imageTypes = ["image/png", "image/jpeg", "image/webp"];
const toolNames = JSON.stringify(
  Object.fromEntries(tools.map((tool) => [tool.id, tool.name])),
);

function libraryFilters(params: URLSearchParams) {
  const q = (params.get("q") ?? "").trim();
  const project = params.get("project") || null;
  const asset = params.get("id") || null;
  const kind = params.get("kind") || "all";
  const sort = params.get("sort") || "newest";
  const days = params.get("days") || null;
  const page = Number(params.get("page") || 1);
  const locale = params.get("locale") || "nb-NO";
  const favorite = params.get("favorite") || "0";
  if (
    q.length > 120 ||
    (project && !idPattern.test(project)) ||
    (asset && !idPattern.test(asset)) ||
    !["upload", "result", "all"].includes(kind) ||
    !["newest", "oldest"].includes(sort) ||
    (days && !["7", "30", "90"].includes(days)) ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1_000_000 ||
    !["en", "nb-NO"].includes(locale) ||
    !["0", "1"].includes(favorite)
  ) {
    throw new ProjectError(400, "Invalid image filters");
  }
  return {
    q,
    project,
    asset,
    kind,
    newest: sort === "newest",
    days: days ? Number(days) : null,
    page,
    english: locale === "en",
    favorite: favorite === "1",
  };
}

export async function ownedImages(
  db: PrismaClient,
  userId: string,
  params: URLSearchParams,
): Promise<ImageLibraryPage> {
  const f = libraryFilters(params);
  const activeProjects = {
    workspace: { personalOwnerId: userId },
    archivedAt: null,
    deletedAt: null,
  };
  const [projects, rows] = await db.$transaction(
    [
      db.project.findMany({
        where: activeProjects,
        select: { id: true, name: true },
        orderBy: [{ name: "asc" }, { id: "asc" }],
      }),
      db.$queryRaw<
        (Omit<LibraryImage, "createdAt" | "id"> & {
          id: string | null;
          total: number;
          created: Date;
        })[]
      >`
      WITH owned AS (
        SELECT p.id,p.name,p."workspaceId" FROM "Project" p
        JOIN "Workspace" w ON w.id=p."workspaceId"
        WHERE w."personalOwnerId"=${userId} AND p."archivedAt" IS NULL AND p."deletedAt" IS NULL
          AND (${f.project}::text IS NULL OR p.id=${f.project})
      ), results AS (
        SELECT DISTINCT ON (j."projectId",j."outputAssetId")
          j."projectId",j."outputAssetId",j.id,j."toolId"
        FROM "RenderJob" j JOIN owned p ON p.id=j."projectId" AND p."workspaceId"=j."workspaceId"
        WHERE j.state='SUCCEEDED' AND j."outputAssetId" IS NOT NULL
        ORDER BY j."projectId",j."outputAssetId",j."createdAt" DESC,j.id DESC
      ), images AS (
        SELECT a.id, a."projectId", p.name AS "projectName", a."createdAt" AS created,
          a.width, a.height, a."mimeType", a."isFavorite" AS favorite, j.id AS "renderId", j."toolId",
          CASE WHEN j.id IS NULL THEN 'upload' ELSE 'result' END AS kind,
          concat_ws(' · ',CASE WHEN j.id IS NULL THEN ${f.english ? "Source photo" : "Kildebilde"}::text
            ELSE coalesce(${toolNames}::jsonb ->> j."toolId",${f.english ? "Saved result" : "Lagret resultat"}) END,
            p.name, upper(right(a.id, 8))) AS title
        FROM "Asset" a JOIN owned p ON p.id=a."projectId" AND p."workspaceId"=a."workspaceId"
        LEFT JOIN results j ON j."outputAssetId"=a.id AND j."projectId"=p.id
        WHERE a."ownerId"=${userId} AND a.origin='USER' AND a.state='VALIDATED'
 AND NOT EXISTS (SELECT FROM "AuditEvent" ready WHERE ready.id='studio-private-ready:'||a.id
          AND ready."occurredAt" <= (clock_timestamp() AT TIME ZONE 'UTC')-interval '30 days')
          AND a."mimeType" IN ('image/jpeg','image/png','image/webp')
          AND (${f.asset}::text IS NULL OR a.id=${f.asset})
          AND (NOT ${f.favorite} OR a."isFavorite")
          AND (${f.days}::int IS NULL OR a."createdAt" >= (now() AT TIME ZONE 'UTC') - make_interval(days => ${f.days}::int))
      ), matched AS (
        SELECT * FROM images WHERE (${f.kind}='all' OR kind=${f.kind})
          AND strpos(lower(title), lower(${f.q})) > 0
      ), list AS (
        SELECT * FROM matched ORDER BY CASE WHEN ${f.newest} THEN created END DESC, created ASC, id
        LIMIT ${pageSize} OFFSET ${(f.page - 1) * pageSize}
      )
      SELECT list.*, totals.total FROM (SELECT count(*)::int AS total FROM matched) totals
      LEFT JOIN list ON true ORDER BY CASE WHEN ${f.newest} THEN created END DESC, created ASC, id
    `,
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return {
    projects,
    total: rows[0]?.total ?? 0,
    page: f.page,
    pageSize,
    images: rows.flatMap((row) =>
      row.id === null
        ? []
        : [
            {
              id: row.id,
              title: row.title,
              kind: row.kind,
              favorite: row.favorite,
              projectId: row.projectId,
              projectName: row.projectName,
              renderId: row.renderId,
              toolId: row.toolId,
              createdAt: row.created.toISOString(),
              mimeType: row.mimeType,
              width: row.width,
              height: row.height,
            },
          ],
    ),
  };
}

export async function setImageFavorites(
  db: PrismaClient,
  userId: string,
  input: Record<string, unknown>,
) {
  const { ids, favorite } = input;
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.length > 100 ||
    typeof favorite !== "boolean" ||
    !ids.every(
      (id): id is string => typeof id === "string" && idPattern.test(id),
    )
  ) {
    throw new ProjectError(400, "Invalid image selection");
  }
  const selection = [...new Set(ids)];
  return db.$transaction(async (tx) => {
    const { count } = await tx.asset.updateMany({
      where: {
        id: { in: selection },
        ownerId: userId,
        origin: "USER",
        state: "VALIDATED",
        mimeType: { in: imageTypes },
        workspace: { personalOwnerId: userId },
        project: {
          workspace: { personalOwnerId: userId },
          archivedAt: null,
          deletedAt: null,
        },
      },
      data: { isFavorite: favorite },
    });
    // A stale or foreign member invalidates the whole batch. The transaction rolls back.
    if (count !== selection.length)
      throw new ProjectError(404, "Image unavailable");
    return { updated: count };
  });
}
