# Light Mode Only, Local DM Sans, and Scoped Ultracite/Biome

We decided to ship a single refined Light Mode, bundle DM Sans locally via `@fontsource/dm-sans`, and add Ultracite with Biome (`ultracite/biome/core` and `ultracite/biome/react`) scoped via `biome.jsonc` without overwriting `AGENTS.md`. A single Light Mode avoids broken contrast states across dense financial tables and Recharts visualizations; local font bundling guarantees offline reliability on the hospital intranet; and writing `biome.jsonc` manually preserves existing Laravel Boost agent guidelines while enforcing consistent React/JSX hygiene across redesigned files.

## Consequences

- `npm run lint` (`ultracite check`) excludes legacy untouched folders such as `public/`, `vendor/`, `docs/`, `e2e/`, and the vendored `thinking-loader-clean.jsx` affectUI component so checks stay fast and focused on owned source files.
- If Dark Mode is ever requested later, CSS variables in `:root` are already structured to support adding a verified `.dark` theme deliberately.
