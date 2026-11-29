import { featuredFilm, filmChannelId } from "../../../../lib/prana-film-feed.ts";
const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${filmChannelId}`;

export async function GET() {
  try {
    const response = await fetch(feedUrl, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Channel feed unavailable");
    const xml = await response.text();
    return Response.json(
      { videoId: featuredFilm(xml) },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600",
        },
      },
    );
  } catch {
    return Response.json(
      { videoId: null },
      {
        status: 503,
        headers: { "Cache-Control": "public, s-maxage=60" },
      },
    );
  }
}
