import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { LibraryImage } from "../../src/lib/image-library";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
function records(): LibraryImage[] {
  return Array.from({ length: 26 }, (_, i) => ({
    id: "image-" + i,
    title: i % 2 ? "Oak study " + i : "Room photo " + i,
    kind: i % 2 ? "result" : "upload",
    projectId: i < 24 ? "a" : "b",
    projectName: i < 24 ? "House" : "Cabin",
    renderId: i % 2 ? "render-" + i : null,
    toolId: i % 2 ? "room-reimagination" : null,
    createdAt: new Date(Date.UTC(2026, 10, i + 1)).toISOString(),
    mimeType: "image/png",
    width: 1,
    height: 1,
    favorite: false,
  }));
}
async function library(page: Page, rows = records()) {
  const writes: string[] = [];
  await page.route("**/api/assets/**", (route) => {
    const attachment = new URL(route.request().url()).searchParams.has(
      "attachment",
    );
    return route.fulfill({
      contentType: "image/png",
      body: png,
      headers: attachment
        ? { "Content-Disposition": 'attachment; filename="room.png"' }
        : {},
    });
  });
  await page.route("**/api/account/images*", async (route) => {
    if (route.request().method() === "PATCH") {
      const { ids, favorite } = route.request().postDataJSON();
      writes.push(...ids);
      for (const row of rows) if (ids.includes(row.id)) row.favorite = favorite;
      return route.fulfill({ json: { updated: ids.length } });
    }
    const p = new URL(route.request().url()).searchParams;
    const q = p.get("q")?.toLowerCase() ?? "";
    const filtered = rows.filter(
      (r) =>
        (p.get("kind") === "all" || r.kind === p.get("kind")) &&
        (!p.get("project") || r.projectId === p.get("project")) &&
        (!p.get("favorite") || r.favorite) &&
        (r.title + r.projectName).toLowerCase().includes(q),
    );
    if (p.get("sort") === "newest") filtered.reverse();
    const n = Number(p.get("page"));
    return route.fulfill({
      json: {
        images: filtered.slice((n - 1) * 24, n * 24),
        projects: [
          { id: "a", name: "House" },
          { id: "b", name: "Cabin" },
        ],
        total: filtered.length,
        page: n,
        pageSize: 24,
      },
    });
  });
  return writes;
}

test("My Studio searches the whole account, combines filters and opens the correct saved result", async ({
  page,
}) => {
  await library(page);
  await page.goto("/my-studio");
  await expect(page.getByText("26 images", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Room photo 0" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Generated results", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Project", exact: true })
    .selectOption("b");
  await page.getByLabel("Search images").fill("Oak");
  await page
    .getByRole("combobox", { name: "Date", exact: true })
    .selectOption("30");
  await page
    .getByRole("combobox", { name: "Sort by", exact: true })
    .selectOption("oldest");
  await expect(page.getByText("1 image", { exact: true })).toBeVisible();
  const detail = page
    .getByRole("heading", { name: "Oak study 25" })
    .getByRole("link");
  await expect(detail).toHaveAttribute(
    "href",
    "/app/renders?project=b&render=render-25",
  );
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.locator(".ms-list .ms-image")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("26 images", { exact: true })).toBeVisible();
});

test("Select this page targets only visible images and removing the final favorite on a page returns to results", async ({
  page,
}) => {
  const rows = records()
    .slice(0, 25)
    .map((row) => ({ ...row, favorite: true }));
  const writes = await library(page, rows);
  await page.goto("/my-studio");
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("button", { name: "Select this page" }).click();
  await expect(page.getByText("24 selected")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("0 selected")).toBeVisible();
  await page.getByRole("button", { name: "Select this page" }).click();
  await expect(page.getByText("1 selected")).toBeVisible();
  await page.getByRole("button", { name: "Remove from favorites" }).click();
  await expect(page.locator(".ms-image")).toHaveCount(24);
  expect(writes).toEqual(["image-0"]);
});

test("My Studio batch selection restores for its owner, updates favorites and downloads original bytes", async ({
  page,
}) => {
  const writes = await library(page, records().slice(0, 3));
  await page.goto("/my-studio");
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("checkbox", { name: "Select Room photo 0" }).check();
  await page.getByRole("checkbox", { name: "Select Oak study 1" }).check();
  await page.reload();
  await expect(page.getByText("2 selected")).toBeVisible();
  await page.getByRole("button", { name: "Download selected" }).click();
  const panel = page.getByRole("dialog", { name: "Download selected images" });
  await expect(panel.getByRole("link")).toHaveCount(2);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    panel.getByRole("link", { name: "Download · Oak study 1" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("room.png");
  const path = await download.path();
  if (!path) throw new Error("Browser did not create the image file");
  expect(await readFile(path)).toEqual(png);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Download selected" }),
  ).toBeFocused();
  await page.goto("/my-studio?other=1");
  await expect(page.getByText("3 images", { exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page.goto("/my-studio");
  await page.getByRole("button", { name: "Add to favorites" }).click();
  await expect(page.getByText("Saved to favorites.")).toBeVisible();
  expect(writes.sort()).toEqual(["image-0", "image-1"]);
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await expect(page.getByText("2 images", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Select this page" }).click();
  await page.getByRole("button", { name: "Remove from favorites" }).click();
  await expect(
    page.getByRole("heading", { name: "No matching images" }),
  ).toBeVisible();
});

test("My Studio restores source preview focus and handles image, library and sign-in failures", async ({
  page,
}) => {
  await library(page, records().slice(0, 1));
  await page.route("**/api/assets/image-0/download", (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.goto("/my-studio");
  const preview = page
    .getByRole("button", { name: "Room photo 0", exact: true })
    .first();
  await expect(page.getByText("Preview unavailable")).toBeVisible();
  await preview.click();
  await expect(
    page.getByRole("dialog").getByRole("link", { name: "Download original" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();
  let status = 503;
  await page.route("**/api/account/images*", (route) =>
    route.fulfill({ status }),
  );
  await page.reload();
  await expect(
    page.getByRole("region", { name: "My Studio" }).getByRole("alert"),
  ).toContainText("could not be loaded");
  status = 401;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/en/login?returnTo=%2Fapp%2Fmy-studio",
  );
  await expect(page.locator(".ms-image")).toHaveCount(0);
});

test("My Studio reflows both languages and themes with keyboard, list and reduced motion", async ({
  page,
}, info) => {
  await library(page, records().slice(0, 4));
  // Owned API records are fixtures. Locally bundled editorial studies stand in for a
  // real account's media so visual review includes varied image ratios and colors.
  const studies = [
    "room-reimagination",
    "virtual-home-staging",
    "material-refinement",
    "decor-redefinition",
  ];
  for (const [index, study] of studies.entries()) {
    const path = resolve(
      dirname(info.file),
      "../../public/media/workflow-studies",
      study + ".webp",
    );
    await page.route("**/api/assets/image-" + index + "/download", (route) =>
      route.fulfill({ path, contentType: "image/webp" }),
    );
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, locale, dark] of [
    [320, "no", true],
    [390, "en", false],
    [768, "no", false],
    [1024, "en", true],
    [1440, "no", true],
    [1920, "en", false],
  ] as const) {
    await page.setViewportSize({ width, height: 824 });
    await page.goto(
      "/my-studio?no=" +
        (locale === "no" ? "1" : "") +
        "&dark=" +
        (dark ? "1" : ""),
    );
    await expect(page.locator(".ms-image")).toHaveCount(4);
    const thumb = page.locator(".ms-image img").first();
    await thumb.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        thumb.evaluate((node) => (node as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(1);
    await expect(thumb).toHaveCSS("object-fit", "contain");
    await expect(page.locator(".ms-image").first()).toHaveCSS(
      "animation-name",
      "none",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width === 390 || width === 1440) {
      const filename = "my-studio-fixture-" + width + ".png";
      const path = info.outputPath(filename);
      await page.screenshot({ path, fullPage: true });
      await info.attach(filename, { path, contentType: "image/png" });
    }
    await page
      .getByRole("button", {
        name: locale === "no" ? "Liste" : "List",
        exact: true,
      })
      .click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(page.locator(".ms-list")).toBeVisible();
  }
});
