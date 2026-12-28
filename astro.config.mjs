// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';

export default defineConfig({
    site: 'https://yozuryu.github.io',
    base: '/savepoint-site',
    trailingSlash: 'always',
    // The page was at /v2/ for its first minutes
    redirects: { '/v2/': '/savepoint-site/v27/' },
    integrations: [react(), mdx(), sitemap()],
});
