import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(appDir, "dist");
const ssrDir = path.join(appDir, "dist-ssr");
const origin = process.env.SITE_ORIGIN ?? "https://kampanykorut.hu";

const { window } = new JSDOM("<!doctype html><html><body></body></html>", {
  url: `${origin}/`,
});
for (const key of [
  "window",
  "document",
  "navigator",
  "location",
  "localStorage",
  "sessionStorage",
]) {
  Object.defineProperty(globalThis, key, {
    value: window[key],
    configurable: true,
  });
}

const readJSON = async (file) => JSON.parse(await readFile(file, "utf-8"));

// Campaign data is read from the built static files; when campaigns move to
// campaign-api, only these two loaders need to switch to API calls.
const loadCampaigns = () =>
  readJSON(path.join(distDir, "assets/jsons/campaigns.json"));
const loadElectionConfig = (route) =>
  readJSON(path.join(distDir, "campaigns", route, "election_config.json"));

async function writePage(urlPath, html) {
  const file = path.join(distDir, `${urlPath}.html`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
}

const buildDate = new Date().toISOString().slice(0, 10);

function sitemapEntry(urlPath, priority, lastmod = buildDate) {
  return `  <url>
    <loc>${origin}${urlPath}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>
  </url>`;
}

const {
  buildCampaignPageData,
  campaignPagePath,
    renderAboutPage,
  renderCampaignPage,
    renderCampaignsHubPage,
  renderLandingPage,
} = await import(pathToFileURL(path.join(ssrDir, "entry-server.js")).href);

const template = await readFile(path.join(distDir, "index.html"), "utf-8");
const campaigns = (await loadCampaigns()).filter(
  (c) => c.status === "published",
);
const sitemapEntries = [];
const hubItems = [];

for (const campaign of campaigns) {
  const electionConfig = await loadElectionConfig(campaign.route);
    const campaignData = buildCampaignPageData(
        campaign,
        electionConfig,
        undefined,
        campaigns,
    );
    hubItems.push({
        campaign,
        sides: campaignData.sides,
        facts: campaignData.facts,
    });
  const pages = [
    campaignData,
    ...campaignData.sides.map((side) => ({ ...campaignData, side })),
  ];
    const lastmod = campaign.addedAt ?? buildDate;
  for (const data of pages) {
    const urlPath = campaignPagePath(campaign.id, data.side?.id);
    await writePage(urlPath, await renderCampaignPage(template, data, origin));
        sitemapEntries.push(
            sitemapEntry(urlPath, data.side ? "0.7" : "0.8", lastmod),
        );
  }
}

await writePage(
    "/landing",
    await renderLandingPage(template, campaigns, origin),
);
await writePage(
    "/campaigns",
    await renderCampaignsHubPage(template, hubItems, origin),
);
await writePage(
    "/about-the-game",
    await renderAboutPage(template, campaigns, origin),
);

const staticPages = [
    {
        path: "/about",
        title: "A játékról – Kampánykörút",
        description:
            "A Kampánykörút rövid ismertetése és letölthető PDF-tájékoztatója.",
        robots: "noindex, follow",
    },
    {
        path: "/privacy",
        title: "Adatkezelési tájékoztató – Kampánykörút",
        description:
            "A Kampánykörút adatkezelési tájékoztatója: helyi mentés, analitika és adatvédelem.",
        robots: "index, follow",
    },
];

for (const page of staticPages) {
  const url = `${origin}${page.path}`;
  const html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${page.title}</title>`)
        .replace(/(name="robots"\s+content=")[^"]*/, `$1${page.robots}`)
        .replace(/(name="description"\s+content=")[^"]*/, `$1${page.description}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
    .replace(/(property="og:url"\s+content=")[^"]*/, `$1${url}`)
    .replace(/(property="og:title"\s+content=")[^"]*/, `$1${page.title}`)
        .replace(
            /(property="og:description"\s+content=")[^"]*/,
            `$1${page.description}`,
        )
        .replace(/(name="twitter:title"\s+content=")[^"]*/, `$1${page.title}`)
        .replace(
            /(name="twitter:description"\s+content=")[^"]*/,
            `$1${page.description}`,
        );
  await writePage(page.path, html);
}

const sitemapFile = path.join(distDir, "sitemap.xml");
const sitemap = (await readFile(sitemapFile, "utf-8")).replace(
    /(<loc>[^<]+<\/loc>)/g,
    `$1\n    <lastmod>${buildDate}</lastmod>`,
);
await writeFile(
  sitemapFile,
  sitemap.replace("</urlset>", `${sitemapEntries.join("\n")}\n</urlset>`),
);
await rm(ssrDir, { recursive: true, force: true });

console.log(
    `Prerendered landing, campaigns hub, about-the-game, and ${sitemapEntries.length} campaign pages`,
);
