# Contributing to mdocUI

Thanks for your interest in contributing to mdocUI! This guide will help you get started.

## Getting Started

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone git@github.com:YOUR_USERNAME/mdocui.git
   cd mdocui
   ```
3. Install dependencies:
   ```bash
   pnpm install
   ```
4. Build all packages:
   ```bash
   pnpm build
   ```
5. Run tests to verify everything works:
   ```bash
   pnpm test
   ```
6. Set up the pre-commit hook (runs Biome lint before each commit):
   ```bash
   cp hooks/pre-commit .git/hooks/pre-commit
   chmod +x .git/hooks/pre-commit
   ```

## Development Workflow

This is a pnpm monorepo with these packages:

| Package | Path | Description |
|---------|------|-------------|
| `@mdocui/core` | `packages/core` | Streaming parser, registry, prompt generator |
| `@mdocui/react` | `packages/react` | React renderer, 24 components, useRenderer hook |
| `@mdocui/web-components` | `packages/web-components` | `<mdoc-ui>` custom element |
| `@mdocui/devtools` | `packages/devtools` | `<mdoc-devtools>` panel for inspecting and replaying a reply |
| `@mdocui/ai-sdk` | `packages/ai-sdk` | `<MdocMessage>` for AI SDK `useChat` messages |
| `@mdocui/ag-ui` | `packages/ag-ui` | AG-UI event stream adapter |
| `@mdocui/langchain` | `packages/langchain` | LangChain and LangGraph stream adapter |
| `@mdocui/cli` | `packages/cli` | CLI for scaffolding, preview, prompt generation |

### Commands

```bash
pnpm build          # Build all packages (via Turborepo)
pnpm test           # Run all tests
pnpm lint           # Lint with Biome
pnpm lint:fix       # Auto-fix lint issues
pnpm clean          # Remove dist/ from all packages
```

### Making Changes

1. Create a feature branch from `main`:
   ```bash
   git checkout -b feature/my-change
   ```

2. Make your changes — keep commits focused and descriptive

3. Add or update tests for your changes

4. Ensure everything passes:
   ```bash
   pnpm build && pnpm test && pnpm lint
   ```

5. Push and open a pull request against `main`

## Code Style

- We use [Biome](https://biomejs.dev/) for formatting and linting
- TypeScript strict mode is enabled
- No `any` types unless absolutely necessary
- Prefer explicit return types on exported functions

## Architecture Guidelines

### Core Package

- The parser is streaming-first — it processes chunks character by character
- All attribute parsing uses `Object.create(null)` to prevent prototype pollution
- Zod schemas in ComponentDefinition drive both runtime validation and prompt generation
- No external dependencies beyond Zod

### React Package

- All 24 components are theme-neutral — they use `currentColor` and `inherit`, never hardcoded colors
- Consumers style via `classNames` prop or `data-mdocui-*` CSS selectors
- The `components` prop is a list from `component()`; it adds to the built-ins, and an entry with a built-in's name replaces that one
- Built-in `SimpleMarkdown` handles basic prose; consumers can override with `renderProse`

### CLI Package

- Uses only Node.js built-ins (`node:http`, `node:fs`, `node:path`) — no Express or other server deps
- The `init` command detects frameworks by reading `package.json` dependencies
- The `preview` server is a self-contained HTML page with inline JS/CSS

## Adding a New Component

1. Define it in `packages/core/src/definitions.ts` with a Zod schema, and add it to `allDefinitions` and to the right group in `defaultGroups` in the same file. `createRegistry()` and the prompt pick it up from there.
2. If its markup has no state, describe it once as a pure function in `packages/core/src/components/` so both renderers share it.
3. Implement the React renderer under `packages/react/src/components/` and add it, keyed by tag name, to the built-in map in `packages/react/src/defaults.ts`. That map is internal; users replace built-ins with `component('<tag>', render)`.
4. Add it to `STATIC` or `INTERACTIVE` in `packages/web-components/src/render.ts`.
5. Add tests in `packages/react/tests/components.test.tsx` and `packages/web-components/tests/element.test.ts`.
6. Update the component count in READMEs and in the CLI's scaffold templates if it changes.

### Accessibility requirements

Every component must meet these before merge:

- Generate ids with `useId()`, never from a prop. The same `name` can appear
  twice in one stream, and duplicate ids break `<label for>`.
- Pair every control with a `<label htmlFor>`, or give it an `aria-label`.
- Reflect `isStreaming` as `disabled`/`aria-disabled` on interactive controls.
  Silently dropping the event leaves the control looking live.
- Prefer native elements (`<details>`, `<table>`, `<button>`). If you use an
  ARIA role, implement its full keyboard pattern — arrows, Home, End, and
  roving `tabIndex`. `Tabs` in `layout.tsx` is the reference.
- Anything conveying data must expose that data to assistive tech, not just a
  type name. `describeChart` in `packages/core/src/components/data.ts` is the reference.
- Never leave focusable content inside `aria-hidden`. Use `inert` as well;
  `pointer-events: none` stops the mouse but not the keyboard.

## Pull Request Guidelines

- Keep PRs focused — one feature or fix per PR
- Include tests for new functionality
- For user-facing features, update the package README, and the guides in [mdocui.github.io](https://github.com/mdocui/mdocui.github.io), which mdocui.dev shows
- All CI checks must pass (build, test, lint)
- Open an issue first for large changes to discuss the approach

## Reporting Issues

- Use [GitHub Issues](https://github.com/mdocui/mdocui/issues)
- Include reproduction steps and expected vs actual behavior
- For bugs, include your Node.js version and package versions

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
