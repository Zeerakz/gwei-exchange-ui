# GWEI Exchange — UI Showcase

This repository contains only the **frontend / UI** of the GWEI Exchange project.
It is published for design review and community contributions — backend
integrations, API keys, and internal docs are intentionally not included.

You are welcome to fork, redesign, refactor, or rebuild any part of the UI.

## Tech Stack

- [Next.js 16](https://nextjs.org/) (App Router) + React 19
- TypeScript
- Tailwind CSS + Radix UI primitives
- Turnkey SDK (auth/wallet) — keys not included
- Prisma (schema only; bring your own DB)
- pnpm package manager

## Getting Started

```bash
# 1. Install dependencies
pnpm install

# 2. Copy env template and fill in values you have
cp .env.example .env.local

# 3. (Optional) For UI-only work without real keys, add this line to .env.local:
#    SKIP_ENV_VALIDATION=true

# 4. Start the dev server
pnpm dev
```

Open <http://localhost:3000> in your browser.

## Notes

- This is a **UI snapshot** — backend endpoints, signing flows, and external
  integrations require credentials you must obtain yourself (Turnkey, Alchemy,
  Pimlico, etc.).
- Some pages will not function fully without those keys — that is expected.
- Feel free to strip out any feature you don't need.

## License

See [LICENSE](LICENSE).
