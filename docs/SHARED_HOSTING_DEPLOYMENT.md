# AMMAMMA’S Shared Hosting Deployment

## Status

The deployment package is prepared for `https://ammammas.aruntechsolutions.com`. It is built from `ammammas-v2-experimental`, based on approved commit `b1a7e962838410a2d87e3b5337a8c3407ddbc6e5`, plus a separate deployment-specific commit for the portfolio footer and static-hosting support. The existing `v2.0-cinematic-final` tag remains at its approved commit.

**The site has not been published.** The selected Cloud environment reports no hosting secrets, runtime variables, outbound hosting identity, or cPanel/SFTP deployment connection. It only exposes the Cloud environment’s own SSH portal. A read-only HTTPS request to the requested domain was blocked by the environment proxy (`CONNECT` 403; curl exit 56), so current DNS, SSL and live-site state could not be checked. No hosting configuration or other site was changed, and no password was requested.

## Deployment package

The ready-to-upload archive is `/workspace/AMMAMMAS_V2_SHARED_HOSTING.zip`. It contains the production build output only: the HTML entry point, hashed JavaScript/CSS/fonts, V1 product media, all six V2 story clips and twelve posters, the retained V2 prototype frame sequences, `robots.txt`, and the root `.htaccess`. It excludes source files, dependencies, caches, Git data and development artifacts. The archive has no enclosing `dist/` directory; extract its contents directly into the subdomain document root.

The archive contains 372 ZIP entries (362 files plus directories), 42,609,316 bytes uncompressed and 42,253,337 bytes compressed. It includes 12 MP4s total (six V1 product clips and six V2 story clips), 12 V2 story posters, 290 prototype WebP frames, 323 WebP images total, and both WOFF and WOFF2 web fonts. `unzip -t` completed without errors. The deployment ZIP is outside the Git repository and should be downloaded separately from the workspace link.

## Local verification

- `npm run build` passed from the approved branch plus the deployment-specific source changes.
- `npm test` passed: 10 tests across 2 files.
- `npm run test:e2e` passed: 31 tests, including route coverage, all six scroll-controlled scenes, forward/reverse prototype scrolling, reduced motion, responsive overflow, product size and quantity controls, cart updates/removal, demo checkout, and the DIGITAL ARUN footer.
- `git diff --check` passed.
- The existing local Vite production preview returned HTTP 200 for `/`, `/v1`, `/v2`, and `/v2/prototype`. Sample MP4, WebP, WOFF2, and product image requests returned HTTP 200 with `video/mp4`, `image/webp`, and `font/woff2` content types as appropriate.
- The included `.htaccess` was inspected and packaged, but Apache rewrite, cache headers, HTTPS redirect, DNS, SSL, the live subdomain, and live desktop/mobile Lighthouse could not be verified from this environment.

## cPanel setup

1. In cPanel, open **Domains → Create A New Domain** (or **Subdomains** in older cPanel versions) and create `ammammas.aruntechsolutions.com`. Keep **Share document root** disabled. Set the document root to exactly `public_html/ammammas`. Do not edit the primary domain’s document root or any sibling domain/subdomain.
2. If cPanel does not create DNS automatically, add only the `ammammas` DNS record for `aruntechsolutions.com`. Use the IPv4 address shown by the hosting provider for the new subdomain. Add an AAAA record only if the provider supplies an IPv6 address. Do not reuse an address from another website. Wait for DNS to resolve before SSL issuance.
3. In **Security → SSL/TLS Status**, enable AutoSSL/Let’s Encrypt for `ammammas.aruntechsolutions.com` and wait until the certificate shows valid. The `.htaccess` leaves `/.well-known/acme-challenge/` available for HTTP certificate validation.
4. Open **File Manager → public_html/ammammas**. Enable **Show Hidden Files (dotfiles)**. Upload `AMMAMMAS_V2_SHARED_HOSTING.zip` and choose **Extract** in that same directory. Confirm `index.html` and `.htaccess` are directly in `public_html/ammammas`, alongside the `assets/`, `media/`, and `v2/` directories. Do not extract into a nested `dist/` or archive-name folder.
5. Keep ordinary permissions: directories `0755`, files `0644`. Do not change the parent `public_html` permissions.
6. The included `.htaccess` redirects the exact subdomain to HTTPS, enables React route fallback for `/`, `/v1`, `/v2`, and `/v2/prototype`, returns 404 for missing static assets, declares WebP/MP4/WOFF2 MIME types, avoids caching `index.html`, and caches Vite-hashed files for one year and unversioned public media for seven days. Its scope is only this subdomain’s document root.

## Verification after upload

After DNS and SSL are active and the archive is extracted, check:

- `https://ammammas.aruntechsolutions.com/` loads without a certificate warning, and HTTP redirects to HTTPS.
- `/v1`, `/v2`, and `/v2/prototype` load directly and after refresh.
- Browser Network panel reports `video/mp4` for clips, `image/webp` for posters, `font/woff2` for fonts, successful responses for all `/assets/`, `/media/`, `/v2/story/`, and `/v2/mango-transform/` files, and the configured `Cache-Control` headers.
- On desktop and mobile, scrolling advances and reverses the six story scenes; reduced-motion mode shows stills; the product size, quantity, bag, removal and demo checkout work.
- The footer shows the DIGITAL ARUN credit and opens the supplied WhatsApp link. No payment, inventory or order processing is present.
- Check browser console, links, and Lighthouse desktop/mobile against the live HTTPS URL.

These live checks remain pending because this task environment has no authorized connection to the shared hosting account and its proxy denied the target host. The local preview at `http://127.0.0.1:4173` is only available within the workspace; it is not the public deployment URL. The previously accepted Lighthouse results were Desktop Performance 100 and Mobile Performance 87 (LCP 3.613 s); no new live-domain Lighthouse run was possible.
