export const filmChannelId = "UCT5ZBjxVTjTGmgvERQPZF9A";
function matchesChannel(xml: string) {
  const id = xml.match(/<yt:channelId>([A-Za-z0-9_-]+)<\/yt:channelId>/)?.[1];
  return id === filmChannelId || id === filmChannelId.slice(2);
}
export function featuredFilm(xml: string) {
  const entryStart = xml.indexOf("<entry>");
  const channel = entryStart < 0 ? xml : xml.slice(0, entryStart);
  if (!/<feed(?:\s|>)/.test(channel) || !matchesChannel(channel))
    throw Error("Unexpected channel feed");
  if (entryStart < 0) return null;
  const first = xml.slice(entryStart).match(/^<entry>[^]*?<\/entry>/)?.[0];
  const videoId = first?.match(
    /<yt:videoId>([A-Za-z0-9_-]{11})<\/yt:videoId>/,
  )?.[1];
  if (!first || !matchesChannel(first) || !videoId)
    throw Error("Unexpected channel entry");
  return videoId;
}
