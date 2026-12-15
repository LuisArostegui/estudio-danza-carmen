import { defineConfig } from "astro/config";
import { seoFiles } from "./scripts/seo-files.mjs";

/** Canonical host: the current site already redirects www here. */
const site = "https://carmendanza.es";

export default defineConfig({
  site,
  integrations: [seoFiles(site)],
  // Fixture builds (scripts/verify-courses-page.mjs) use their own cache so
  // their content never leaks into the normal build's content store.
  ...(process.env.CARMEN_CACHE_DIR
    ? { cacheDir: process.env.CARMEN_CACHE_DIR }
    : {}),
});
