# Static hosting

GitHub Pages documents a soft bandwidth limit of 100 GB per month and a maximum published site size of 1 GB. See [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## Moving to a CDN host

1. Build with `npm ci` and `npm run build`. Set `ASSEMBLIES_BASE_PATH=/` for a custom-domain root, or use the mount path with trailing slash. Set `VITE_SHARE_PAGE_URL` to the public origin plus its path for canonical and share URLs. The default Pages deployment path is `/Assemblies/`. HTML and script assets use relative URLs, so an existing build can be served at a different mount point. Rebuild if the canonical domain or path changes.
2. Publish `dist` to Cloudflare Pages or Netlify. Keep directory indexes and the generated 404 page. Keep the output at the configured mount path. Do not add a catch-all that intercepts the generated HTML entries.
3. Use the generated `_headers` file where supported. Content-hashed assets are immutable for one year. HTML, the sitemap and robots are revalidated. GitHub Pages ignores this file and supplies its own caching headers.
4. Configure HTTPS and verify the homepage, a canonical lesson URL and a cold hash entry. Run `npm run perf:live` with `PERF_URL` set to the new site.
5. For the old GitHub Pages site, publish a small redirect page that maps paths from `/Assemblies/` to the new root and preserves the query and hash in `location.replace`. Keep a visible link to the new site for visitors with scripts disabled. Check both old canonical paths and old hash links. Redirects that depend on the fragment require a client-side step because the browser does not send fragments to the server.

Progress is saved in origin-local storage. Visitors changing origins start with a fresh store.
