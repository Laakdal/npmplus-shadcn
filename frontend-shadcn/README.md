# NPMplus shadcn UI

A replacement web UI for [NPMplus](https://github.com/ZoeyVid/NPMplus), built with React, Tailwind and [shadcn](https://ui.shadcn.com/) components on [Base UI](https://base-ui.com/). It talks to the unchanged NPMplus backend, and `../Dockerfile.shadcn` puts it into the official NPMplus image.

It is being built in stages. Sign-in, the layout and Proxy Hosts work. The other pages say that they are not ready yet.

## Run it

You need Docker, Node 22 or newer, and pnpm 12. Run everything from this folder.

```sh
pnpm install
docker compose -f test/compose.yaml up -d --build --wait
```

| Address | What it is |
|---|---|
| https://localhost:8181 | This UI |
| https://localhost:8182 | The original NPMplus UI, for comparison |

Sign in with `admin@example.com` and `test-password-123`. Browsers warn about the self-signed certificate. Both addresses share cookies, so use a private window for one of them.

`docker compose -f test/compose.yaml down` stops both. Add `-v` to delete their data too.

## Change it

Run these in two terminals, then reload the page after each change:

```sh
pnpm build:watch
docker compose -f test/compose.yaml -f test/compose.watch.yaml up -d --wait
```

The Vite dev server is not used, because it skips the security policy that NPMplus serves the UI with.

## Test it

```sh
pnpm typecheck
pnpm lint
pnpm test:unit
pnpm test:e2e
```

The browser tests need both containers and Google Chrome. They test the built image, so rebuild it first. **They delete all proxy hosts, access lists and certificates in both test containers.**
