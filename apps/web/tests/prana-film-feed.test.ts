import test from "node:test";
import assert from "node:assert/strict";
import { featuredFilm, filmChannelId } from "../src/lib/prana-film-feed.ts";
test("the verified channel's empty Atom feed, populated feed and foreign entries", () => {
  const tag = (id: string) => "<yt:channelId>" + id + "</yt:channelId>";
  const feed = (id: string, entry = "") =>
    "<feed xmlns='http://www.w3.org/2005/Atom'>" + tag(id) + entry + "</feed>";
  const video = (id: string) =>
    "<entry>" + tag(id) + "<yt:videoId>abc12345678</yt:videoId></entry>";
  assert.equal(featuredFilm(feed(filmChannelId.slice(2))), null);
  assert.equal(
    featuredFilm(feed(filmChannelId, video(filmChannelId.slice(2)))),
    "abc12345678",
  );
  assert.throws(() => featuredFilm(feed("other", video(filmChannelId))));
  assert.throws(() => featuredFilm(feed(filmChannelId, video("other"))));
});
