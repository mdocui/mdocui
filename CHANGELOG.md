# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- `{% chart type="line" %}` draws a line. It used to draw bars. To color it, style `[data-mdocui-chart-line]` and `[data-mdocui-chart-point]`.

## [0.13.0] - 2027-01-02

### Added

- `input`, `textarea` and `select` take a starting `value`.
- `input` accepts `type="tel"`.
- Code blocks and markdown tables can be scrolled with the keyboard.

### Fixed

- A tag that ends in `>` or `}` instead of `%}` no longer hides the field or component after it.
- React: a submitted form keeps showing what was sent.
- Web components: typed text, focus and the open tab are kept while a reply arrives.
- Web components: custom components that return a fragment or nothing render correctly.
- A list inside quotes, such as `options='["S", "M"]'`, is read as a list.
- Number fields with a decimal `min` accept any number.

## [0.12.0] - 2026-12-31

This release shows more of the markdown AI models write, and tells you when something is set up wrong.

**Do I need to change anything?** Only if you pass `verbosity: 'detailed'` to `generatePrompt()`. Remove it: the default prompt is the same. If you style replies with your own CSS, check how code blocks, tables and quotes look, because they used to show as plain text.

Two types also changed, for code that uses them directly:
- `parseBlocks()` can return blocks of type `code`, `table` and `quote`. A table has `headers` and `rows` instead of `content`.
- If you replaced the built-in `input`, its `min` and `max` can now be a date string as well as a number, and `type` can be `date`.

### Added
- Fenced code blocks, tables and quotes in a reply now show as code blocks, tables and quotes, in React and web components.
- `@mdocui/react` warns in development when text arrives after `done()` without a `reset()`, when a component is missing from `useRenderer` or `Renderer`, and when a click or form submit has no `onAction`. Each warning shows once.
- `{% input %}` accepts `type="date"` and shows the browser's date picker. `min` and `max` can be dates, such as `min="2027-01-31"`.
- `unhandledAction` (`@mdocui/react`), for wrappers around `Renderer` that want the same warning. `<MdocMessage>` and the code from `mdocui init` use it.

### Removed
- **Breaking**: `verbosity: 'detailed'`, deprecated in 0.11.0. TypeScript now reports it as an error.

### Fixed
- A code fence that a model puts around components by mistake no longer shows up as stray backticks.
- `verbosity: 'minimal'` in `generatePrompt()` now includes the tag syntax. Without it, models answered in HTML or JSX and no components showed.
- The prompt describes the fields of object props, such as `items — {"name": string, "price": number}[]`, instead of leaving them blank.
- A prop whose schema is an object can be written as `owner={"id": 7}`.
- React: text typed into a form, and the open tab or accordion, are no longer lost when the reply finishes.
- React: a new reply no longer starts with its form already submitted.
- React: text pushed while a component mounts shows right away in StrictMode.
- Progress bars show their value. The bar and its track used to be the same color.
- Web components: text fields no longer stick out of their container.
- Numbered lists keep their numbers when something sits between the steps, instead of starting again at 1.

## [0.11.0] - 2026-12-31

This release adds a devtools panel for finding out why a reply looks wrong.

**Do I need to change anything?** No. If you pass `verbosity: 'detailed'` to `generatePrompt()`, change it to `'default'` before 0.12.0. The prompt stays the same.

### Added
- `@mdocui/devtools`: a `<mdoc-devtools>` panel that floats over your page. It shows the parsed tree, parser state and errors while a reply streams, and wrong props beside the component they belong to. It can also replay a finished reply chunk by chunk, and sit in any corner of the page. Thanks to @Shanvit7, whose replay work for the CLI preview (#32) this builds on.

### Deprecated
- `verbosity: 'detailed'` in `generatePrompt()`. It has always given the same prompt as `'default'`, and will be removed in 0.12.0.

### Fixed
- An invalid props message about several props at once, such as `minLength must be <= maxLength`, no longer starts with a stray `: `.

## [0.10.1] - 2026-12-29

### Fixed
- Chart bars are in proportion to their values. The tallest bars used to be cut to the same height.
- Charts with values below 1 use the full height, and one value that is not a number no longer flattens every bar. It shows as a dash.
- Charts with many bars scroll sideways instead of overflowing a narrow container.
- Long chart labels stay on one line and end in "…", so all bars start at the same height. Charts styled with your own class are not cut.
- Importing `@mdocui/web-components` during a server render no longer throws.

### Changed
- New npm descriptions, and links to the docs and examples at [mdocui.dev](https://mdocui.dev).

## [0.10.0] - 2026-12-23

This release handles the small mistakes AI models make when they write components.

**Do I need to change anything?** Only if you create a `StreamingParser` yourself. Pass it `voidTags: registry.voidTags()` to get the two fixes marked with *.

### Added
- Checkboxes can be `required`, so a form can't be submitted until the box is ticked. Useful for "I agree" boxes.

### Fixed
- Forgetting the `/` in a tag like `{% input name="email" %}` no longer hides the components after it.*
- Code written between `{% code-block %}` and `{% /code-block %}` now shows up instead of an empty box.*
- Template code in an answer, such as a Jinja `{% for %}` example, no longer disappears from the text.
- Line breaks written as `\n` in a value now show as line breaks, and patterns like `\d+` keep their backslash.
- Values written the JavaScript way, such as `values={[1, 2]}` or text in backticks, now work.
- Text around an unknown tag stays together instead of being split into two pieces.

## [0.9.2] - 2026-12-18

### Changed
- Updated project status from Alpha to Beta across documentation.
- Added npm `keywords` to `@mdocui/react`, `@mdocui/cli`, `@mdocui/ai-sdk`, `@mdocui/ag-ui`, and `@mdocui/langchain`.

### Fixed
- `StreamingParser.getMeta().isComplete` (`@mdocui/core`) now reports `false` while a `{` split across chunks is held, instead of reporting complete one chunk early ([#39](https://github.com/mdocui/mdocui/pull/39), thanks @Shanvit7).
- Resolved `vitest`'s `vite` peer dependency to `^8.4.4` in root `devDependencies` and removed the `vite` override from `pnpm-workspace.yaml`.

## [0.9.1] - 2026-12-15

### Fixed
- Skip whitespace-only prose nodes between children in `tabs`, `grid`, and `stack` across `@mdocui/core` (`ComponentRegistry.skipsBlankText()`), `@mdocui/react`, and `@mdocui/web-components`.

## [0.9.0] - 2026-12-15

### Added
- **`@mdocui/ai-sdk`**: `<MdocMessage>` adapter for Vercel AI SDK 7 `useChat` messages.
- **`@mdocui/langchain`**: Stream LangChain and LangGraph (`messages` / `messages-tuple`) output into mdocUI renderers, with no runtime dependency on `@langchain/core`.
- **`@mdocui/ag-ui`**: `agUiSubscriber` and `connectAgUi` adapters for streaming AG-UI agent runs.
- **`component()` API (`@mdocui/react`)**: Pair `defineComponent()` definitions with React renderers with props inferred from Zod schemas, or override built-ins by name.
- **`createRegistry()` (`@mdocui/core`)**: Helper returning the built-in definitions plus any custom definitions.
- **`buttonEvent()` helper (`@mdocui/core`)**: Emit typed button actions from custom button components.
- **`isOpen` prop (`ComponentProps`)**: Exposes whether a container component is still streaming.

### Changed
- **Breaking**: `ActionEvent` is now a discriminated union narrowed on `event.type` (`send`, `button_click`, `form_submit`, `select_change`, `link_click`); buttons with `action="send"` emit `{ type: 'send', text }`.
- Props are parsed, coerced, and defaulted against each component's Zod schema before rendering.
- Updated `@mdocui/cli` `init` scaffolder to generate 0.9 typed definitions, `useMdocStream()`, and `<MdocMessage />`.

## [0.8.1] - 2026-09-05

### Fixed
- Eliminated streaming flicker in `@mdocui/web-components` by patching only the streaming tail instead of replacing settled DOM nodes.
- Added placeholder rendering while components are still streaming in.

## [0.8.0] - 2026-09-05

### Added
- **`@mdocui/web-components`**: Zero-framework Light DOM `<mdoc-ui>` custom element renderer.
- Shared component layer across renderers.

### Fixed
- Streaming parser and renderer fixes for incremental updates.

## [0.7.3] - 2026-09-05

### Fixed
- Accessibility fixes across `@mdocui/react` components and documented accessibility guarantees (unique per-instance IDs, disabled controls while streaming, ARIA tabs keyboard navigation, screen-reader chart summaries, and `inert` submitted forms).

## [0.7.2] - 2026-04-11

### Fixed
- Unwrap `ZodEffects` in `formatComponent` before reading `.shape` (`@mdocui/core`).

## [0.7.1] - 2026-04-11

### Fixed
- Guard last-valid snapshot in `@mdocui/react` error boundary against re-throw loops.

## [0.7.0] - 2026-04-07

### Added
- `onError` callback on `Renderer` for structured component error reporting (`@mdocui/react`).
- Error boundary fallback showing the last valid rendered output when a component throws mid-stream (`@mdocui/react`).
- `requestAnimationFrame` batching for `useRenderer().push()` during fast streaming (`@mdocui/react`).
- HTML5 validation attributes on `input` and `textarea` components.

### Fixed
- Security hardening: `href` sanitization, ReDoS-safe regexes in `prose.tsx`, controlled `checkbox`, and multi-value `form` handling.

## [0.6.12] - 2026-04-06

### Fixed
- Forward extra props on `button` as `params` in `onAction` and allow passthrough props in its schema.

## [0.6.11] - 2026-04-01

### Added
- `coerce` mode in `@mdocui/core` for LLM-friendly Zod schema coercion.
- `streaming` option on `replaceContent()` in `@mdocui/react`.

### Fixed
- Parse multiline component tags from LLM output.
- Skip decorative inline styles when a `classNames` theme is provided.
- Accept `'flat'` and `'stable'` as `trend` aliases for `'neutral'` in `stat`.

## [0.6.10] - 2026-03-31

### Fixed
- Parser immutability, flush merging, CLI preview server security, and `replaceContent()` auto-done handling.

## [0.6.8] - 2026-03-30

### Fixed
- Coerce LLM types during validation and fix duplicate React keys.

## [0.6.7] - 2026-03-30

### Fixed
- `SimpleMarkdown` block parsing, ordered lists, and strikethrough rendering.

## [0.6.6] - 2026-03-30

### Fixed
- Zod 4 descriptions, nullable types, `toggle` accessibility, `tabs` keyboard support, image URL sanitization, and renderer key stability.

## [0.6.5] - 2026-03-30

### Added
- Optional prop validation via `ComponentRegistry`.
- `contextData` passthrough on `Renderer`.
- `verbosity` prompt modes (`minimal`, `default`, `detailed`) in `generatePrompt()`.

## [0.6.4] - 2026-03-30

### Added
- Pending tag metadata (`meta`) and built-in `ComponentShimmer` placeholder while tags buffer during streaming.

### Fixed
- Increased chart bar opacity for readability.

## [0.6.3] - 2026-03-29

### Added
- `replaceContent()` method on `useRenderer()`.

### Fixed
- Prevented incremental `push()` from fragmenting streaming prose nodes.

## [0.6.2] - 2026-03-29

### Fixed
- Server-side import compatibility in Next.js App Router and React key warnings.

## [0.6.1] - 2026-03-29

### Added
- Per-component error boundaries, accessibility improvements, streaming animations, and expanded test coverage.

## [0.6.0] - 2026-03-28

### Added
- Built-in markdown prose renderer, component merging, `@mdocui/cli` `init` scaffolder and `preview` server, and `CONTRIBUTING.md`.

## [0.5.1] - 2026-03-28

### Fixed
- Duplicate React keys in streaming renderer.

## [0.5.0] - 2026-03-28

### Added
- GitHub Actions CI/CD workflows, `SKILL.md` for AI coding agents, and stable renderer keys.

## [0.4.0] - 2026-03-28

### Added
- Theme-neutral default styles, `classNames` support, composition rules, `textarea` and `toggle` (24 built-in components), inline button auto-grouping, and `data-mdocui-*` CSS attributes (`0.4.0`–`0.4.3`).

## [0.3.0] - 2026-03-28

### Added
- **`@mdocui/cli`**: CLI for generating system prompts from component registries.

## [0.2.0] - 2026-03-28

### Added
- Type-aware system prompt generation and one-shot interactive component actions.

## [0.1.0] - 2026-03-27

### Added
- Initial release of **`@mdocui/core`** (streaming Markdoc parser, component registry, prompt generator) and **`@mdocui/react`** (React renderer with built-in components).

[Unreleased]: https://github.com/mdocui/mdocui/compare/v0.12.0...HEAD
[0.12.0]: https://github.com/mdocui/mdocui/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/mdocui/mdocui/compare/v0.10.1...v0.11.0
[0.10.1]: https://github.com/mdocui/mdocui/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/mdocui/mdocui/compare/v0.9.2...v0.10.0
[0.9.2]: https://github.com/mdocui/mdocui/compare/v0.9.1...v0.9.2
[0.9.1]: https://github.com/mdocui/mdocui/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/mdocui/mdocui/compare/v0.8.1...v0.9.0
[0.8.1]: https://github.com/mdocui/mdocui/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/mdocui/mdocui/compare/v0.7.3...v0.8.0
[0.7.3]: https://github.com/mdocui/mdocui/compare/v0.7.2...v0.7.3
[0.7.2]: https://github.com/mdocui/mdocui/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/mdocui/mdocui/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/mdocui/mdocui/compare/v0.6.12...v0.7.0
[0.6.12]: https://github.com/mdocui/mdocui/compare/v0.6.11...v0.6.12
[0.6.11]: https://github.com/mdocui/mdocui/compare/v0.6.10...v0.6.11
[0.6.10]: https://github.com/mdocui/mdocui/compare/v0.6.8...v0.6.10
[0.6.8]: https://github.com/mdocui/mdocui/compare/v0.6.7...v0.6.8
[0.6.7]: https://github.com/mdocui/mdocui/compare/v0.6.6...v0.6.7
[0.6.6]: https://github.com/mdocui/mdocui/compare/v0.6.5...v0.6.6
[0.6.5]: https://github.com/mdocui/mdocui/compare/v0.6.4...v0.6.5
[0.6.4]: https://github.com/mdocui/mdocui/compare/v0.6.3...v0.6.4
[0.6.3]: https://github.com/mdocui/mdocui/compare/v0.6.2...v0.6.3
[0.6.2]: https://github.com/mdocui/mdocui/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/mdocui/mdocui/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/mdocui/mdocui/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/mdocui/mdocui/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/mdocui/mdocui/releases/tag/v0.5.0
