# Static deployment

## Build

```sh
npm ci --no-audit --no-fund --cache /tmp/ammamma-npm-cache
npm run build
```

The deployable site is the `dist/` directory. It is a static frontend with no server-side routes, API, database or payment credentials. Anchor navigation is local to the page; no SPA route rewrite is needed.

## Base path

The asset helper uses Vite's `BASE_URL`. For a domain root, leave the default `/`. For a path prefix, set a leading and trailing slash:

```sh
VITE_BASE_PATH=/brand/ npm run build
```

The HTML metadata, hero preload, logo, images and video paths follow that base. Deploy the contents of `dist/` at the matching root or path prefix.

## Caching and verification

- Serve `index.html` with revalidation or a short cache lifetime so new deployments are picked up.
- Hashed JavaScript and CSS under `dist/assets/` can use long-lived immutable caching.
- Media under `dist/media/` uses stable filenames; use a moderate cache lifetime or purge those paths when media changes.
- Verify the hero, all six chapter images/videos, story image and product image return successfully.
- Test desktop and phone widths, cart persistence, and demo checkout after deployment.
- The checkout is explicitly a demonstration and must not be represented as accepting real orders or payments.
