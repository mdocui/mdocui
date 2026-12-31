<p align="center">
  <img src="https://raw.githubusercontent.com/mdocui/.github/main/assets/logo.png" alt="mdocUI" width="400">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@mdocui/core"><img src="https://img.shields.io/npm/v/@mdocui/core?label=%40mdocui%2Fcore&color=blue" alt="npm core"></a>
  <a href="https://www.npmjs.com/package/@mdocui/react"><img src="https://img.shields.io/npm/v/@mdocui/react?label=%40mdocui%2Freact&color=blue" alt="npm react"></a>
  <a href="https://www.npmjs.com/package/@mdocui/cli"><img src="https://img.shields.io/npm/v/@mdocui/cli?label=%40mdocui%2Fcli&color=blue" alt="npm cli"></a>
  <a href="https://github.com/mdocui/mdocui/actions/workflows/ci.yml"><img src="https://github.com/mdocui/mdocui/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/mdocui/mdocui/actions/workflows/codeql.yml"><img src="https://github.com/mdocui/mdocui/actions/workflows/codeql.yml/badge.svg" alt="CodeQL"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-6.0-blue" alt="TypeScript"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node-%E2%89%A522-green" alt="Node"></a>
  <a href="#"><img src="https://img.shields.io/badge/Status-Beta-yellow" alt="Beta"></a>
  <a href="https://github.com/sponsors/pnutmath"><img src="https://img.shields.io/github/sponsors/pnutmath?style=flat-square&label=Sponsor" alt="Sponsor pnutmath"></a>
</p>

<p align="center">
  <a href="https://mdocui.dev/docs">Documentation</a> · <a href="https://mdocui.dev">Live Demo</a> · <a href="https://www.npmjs.com/org/mdocui">npm</a>
</p>

> **Beta** -- mdocUI is under active development. The API may change between minor versions. We follow [semver](https://semver.org/) and will reach 1.0 once the API stabilizes.

Open-source generative UI library for AI chat and apps. Works with React, or with any framework through web components.

The model writes normal markdown and adds charts, forms, tables, cards and buttons where they help, using [Markdoc](https://github.com/markdoc/markdoc) `{% %}` tags. mdocUI renders both as the reply streams in.

**Key features:** built-in prose rendering, component merging, CLI scaffolder, error boundaries, streaming animations, shimmer placeholders, prop validation, context data passthrough, configurable prompt verbosity, and accessible components.

<p align="center">
  <img src="https://raw.githubusercontent.com/mdocui/.github/main/assets/demo-ecommerce.gif" alt="mdocUI demo — streaming dashboard with charts, stats, and tables" width="800">
</p>

<table>
<tr><td align="center" width="50%"><a href="https://mdocui.dev/demo/analytics"><img src="https://raw.githubusercontent.com/mdocui/.github/main/assets/demo-analytics.gif" alt="mdocUI Product analytics demo: stat grids, charts and cohort tables" width="400"></a><br><sub><b>Product analytics</b>: stat grids, charts and cohort tables</sub></td><td align="center" width="50%"><a href="https://mdocui.dev/demo/booking"><img src="https://raw.githubusercontent.com/mdocui/.github/main/assets/demo-booking.gif" alt="mdocUI Booking assistant demo: forms, selects and availability badges" width="400"></a><br><sub><b>Booking assistant</b>: forms, selects and availability badges</sub></td></tr>
<tr><td align="center" width="50%"><a href="https://mdocui.dev/demo/trip"><img src="https://raw.githubusercontent.com/mdocui/.github/main/assets/demo-trip.gif" alt="mdocUI Trip planner demo: day-by-day cards, budget bars and links" width="400"></a><br><sub><b>Trip planner</b>: day-by-day cards, budget bars and links</sub></td><td align="center" width="50%"><a href="https://mdocui.dev/demo/code"><img src="https://raw.githubusercontent.com/mdocui/.github/main/assets/demo-code.gif" alt="mdocUI Code helper demo: code blocks, before and after tabs, callouts" width="400"></a><br><sub><b>Code helper</b>: code blocks, before and after tabs, callouts</sub></td></tr>
</table>

```
The Q4 results show strong growth across all segments.

{% chart type="bar" labels=["Jan","Feb","Mar"] values=[120,150,180] /%}

Revenue grew **12%** quarter-over-quarter.

{% callout type="info" title="Action Required" %}
Review the pipeline before end of quarter.
{% /callout %}

{% button action="send" label="Show by region" /%}
{% button action="send" label="Export as PDF" /%}
```

## Syntax: Markdown + Markdoc Tags

mdocUI combines two syntaxes in a single stream:

- **[Markdown](https://commonmark.org/)** -- the universal prose format created by John Gruber (2004), standardized by [CommonMark](https://github.com/commonmark/commonmark-spec). Handles headings, bold, italic, lists, links, code blocks -- everything an LLM already knows how to write.
- **[Markdoc](https://github.com/markdoc/markdoc) `{% %}` tags** -- the tag syntax from Stripe's Markdoc framework (2022, MIT). Markdoc extends Markdown with `{% %}` custom tags for structured content.

mdocUI borrows **only the `{% %}` tag syntax** from Markdoc. We do not use Markdoc's parser, runtime, compiler, schema system, or config layer. We built our own streaming parser from scratch, purpose-built for token-by-token LLM output.

### Tag forms

Self-closing (no body):

```
{% tagname attr="value" /%}
```

With body content:

```
{% tagname attr="value" %}
Body content here -- can include markdown or nested tags.
{% /tagname %}
```

### Why `{% %}` works for streaming

The character sequence `{%` has no meaning in standard markdown, so a streaming parser can spot a tag as it arrives.

The LLM writes both markdown **and** component tags in the same response. The parser separates them into prose nodes and component nodes as tokens arrive.

## Why mdocUI?

Tags sit directly in the markdown, so text and UI stay in the order the model wrote them. There is no separate code block or JSON to parse.

| | The model writes | Text and UI in one reply | Renderers |
|---|---|---|---|
| **mdocUI** | Markdown with `{% %}` tags | Yes, a tag goes anywhere in the text | React, web components |
| [OpenUI](https://github.com/thesysdev/openui) | OpenUI Lang | Yes, with `inlineMode`: the UI goes in a fenced code block | React, React Native, Vue, Svelte, Angular, SwiftUI, Jetpack Compose |
| [json-render](https://github.com/vercel-labs/json-render) | JSON patches | Yes, with inline mode: text first, then patches | React, React Native, Vue, Svelte, Solid |
| [AI SDK](https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces) | Text and tool calls | Yes, as separate message parts | React, Vue, Svelte, Angular |

The [full comparison](https://mdocui.dev/docs/mdocui-vs-openui-json-render-and-ai-sdk) shows the same reply in each format and when to pick which.

## Packages

| Package | Description | Status |
|---------|-------------|--------|
| [`@mdocui/core`](packages/core) | Streaming parser, tokenizer, component registry, prompt generator | Beta |
| [`@mdocui/react`](packages/react) | React renderer, 24 default components, `useRenderer` hook | Beta |
| [`@mdocui/ai-sdk`](packages/ai-sdk) | `<MdocMessage>` for Vercel AI SDK `useChat` messages | Beta |
| [`@mdocui/ag-ui`](packages/ag-ui) | Stream AG-UI agent runs into any mdocUI renderer | Beta |
| [`@mdocui/langchain`](packages/langchain) | Stream LangChain and LangGraph output into any mdocUI renderer | Beta |
| [`@mdocui/web-components`](packages/web-components) | `<mdoc-ui>` custom element — any framework, or none | Beta |
| [`@mdocui/cli`](packages/cli) | Scaffold, generate system prompts, preview | Beta |
| [`@mdocui/devtools`](packages/devtools) | `<mdoc-devtools>` panel: the parsed tree, parser state, errors and wrong props while a reply streams, with replay | Beta |

## Quick Start

```bash
pnpm add @mdocui/core @mdocui/react
```

### 1. Generate a system prompt

`generatePrompt()` merges two layers into one prompt: the **library layer** (tag syntax, component signatures, composition rules — auto-generated from the registry) and your **app layer** (preamble, domain rules, examples). You never write syntax docs manually.

```typescript
import { createRegistry, defaultGroups, generatePrompt } from '@mdocui/core'

const registry = createRegistry()
const systemPrompt = generatePrompt(registry, {
  preamble: 'You are a helpful assistant.',
  groups: defaultGroups,
})
// Pass systemPrompt to your LLM
```

### 2. Render streamed output

```tsx
import { Renderer, useRenderer } from '@mdocui/react'

function Chat() {
  const { nodes, meta, isStreaming, push, done, reset } = useRenderer()

  // Call reset() before each new reply; after done(), push() is ignored until you do
  // Call push(chunk) as tokens arrive from LLM
  // Call done() when stream ends
  // useRenderer batches renders to at most one per frame (~60fps) automatically

  return (
    <Renderer
      nodes={nodes}
      meta={meta} // shows a placeholder while a component is still arriving
      isStreaming={isStreaming}
      onAction={(event) => {
        if (event.type === 'send') {
          sendMessage(event.text)
        }
      }}
      onError={(event) => {
        console.error(`Component ${event.componentName} failed:`, event.error)
      }}
    />
  )
}
```

### 3. Handle actions and errors

Every interactive component fires through a single `onAction` callback:

```typescript
onAction={(event) => {
  switch (event.type) {
    case 'send':
      // Post event.text as the user's next message
      break
    case 'form_submit':
      // event.formState has all field values
      break
    case 'link_click':
      // event.href has the URL, when the link has one
      break
  }
}}
```

Catch component rendering errors with `onError`:

```typescript
onError={(event) => {
  console.error(`${event.componentName} failed to render:`, event.error)
  // event.props contains the props that caused the error
}}
```

### 4. Find out why a reply looks wrong

Add the [devtools](https://mdocui.dev/docs/devtools) panel while you develop. It shows the parsed tree, errors and wrong props, and replays a reply chunk by chunk. You can try it in the [playground](https://mdocui.dev/playground).

## Custom Components

Every component receives `ComponentProps` and can be swapped:

```typescript
interface ComponentProps<P = Record<string, unknown>> {
  name: string
  props: P
  children?: React.ReactNode
  className?: string
  onAction: ActionHandler
  isStreaming: boolean
  isOpen: boolean        // true until the component's closing tag arrives
}
```

Props are checked against the component's schema before they reach your component. Valid props arrive parsed, with values coerced (`"3"` becomes `3`) and defaults filled in. Invalid props still render, as the raw values the model wrote, and the renderer logs a warning once the stream ends.

### Add your own components

Define a component once: the schema the model is prompted with and the React
component that renders it, with props typed from the schema.

```tsx
// definitions.ts: imports only @mdocui/core, so server code can use it
import { defineComponent } from '@mdocui/core'
import { z } from 'zod'

export const weather = defineComponent({
  name: 'weather',
  description: 'Current weather for a city',
  props: z.object({ city: z.string(), tempC: z.number() }),
  children: 'none',
})
```

```ts
// Server: the prompt includes the built-ins plus yours
import { createRegistry, generatePrompt } from '@mdocui/core'
import { weather } from './definitions'

const systemPrompt = generatePrompt(createRegistry([weather]))
```

```tsx
// Client: pair the definition with its renderer; props are typed from the schema
import { component, Renderer, useRenderer } from '@mdocui/react'
import { weather } from './definitions'

const components = [
  component(weather, ({ props }) => <p>{props.city}: {props.tempC}°C</p>),
]

const { nodes } = useRenderer({ components })
<Renderer nodes={nodes} components={components} />
```

Keep the list at module level, outside your React component. A list created during render is new every time, so your components remount and users lose what they typed in them.

### Override built-in components

Pass a built-in's name to `component()` to restyle it:

```tsx
const components = [
  component('button', MyButton),     // swap just the button
  component('card', MyShadcnCard),   // use your shadcn card
]

<Renderer nodes={nodes} components={components} />
```

### Tailwind / className support

Pass per-component classes via `classNames`, keyed by tag name (`'button-group'`, `'code-block'`):

```tsx
<Renderer
  nodes={nodes}
  classNames={{
    button: 'bg-blue-500 hover:bg-blue-600 text-white rounded-lg px-4 py-2',
    card: 'border border-gray-200 rounded-xl p-6 shadow-sm',
    callout: 'border-l-4 pl-4 py-3',
    'code-block': 'rounded-md bg-zinc-900 text-zinc-100',
  }}
/>
```

### Bring your own components entirely

```tsx
import { buttonEvent } from '@mdocui/core'
import { component } from '@mdocui/react'

const shadcnComponents = [
  component('button', ({ props, onAction }) => (
    <Button onClick={() => onAction(buttonEvent(props, String(props.action), String(props.label)))}>
      {String(props.label)}
    </Button>
  )),
  component('card', ({ props, children }) => (
    <Card><CardHeader>{String(props.title)}</CardHeader><CardContent>{children}</CardContent></Card>
  )),
]

<Renderer nodes={nodes} components={shadcnComponents} />
```

`buttonEvent(props, action, label)` builds the event a built-in button would fire: `send` for `action="send"`, otherwise `button_click` with any extra props as `params`.

## Upgrading from 0.8

**Components are a list built with `component()`.** `defaultComponents`, `ComponentMap`, `createDefaultRegistry`, the `registry` option of `useRenderer` and the `registry` prop of `Renderer` are gone. The built-ins are always included; a component with a built-in's name replaces it.

```tsx
// 0.8
import { createDefaultRegistry, defaultComponents, Renderer, useRenderer } from '@mdocui/react'

const registry = createDefaultRegistry()
const { nodes } = useRenderer({ registry })
<Renderer nodes={nodes} components={{ ...defaultComponents, button: MyButton }} />

// 0.9
import { component, Renderer, useRenderer } from '@mdocui/react'

const components = [component('button', MyButton)]
const { nodes } = useRenderer({ components })
<Renderer nodes={nodes} components={components} />
```

**Build prompt registries with `createRegistry()` from `@mdocui/core`.** It returns the built-ins plus the definitions you pass. `ComponentRegistry` and `registerAll` still work if you need a registry without the built-ins.

```ts
// 0.8
const registry = new ComponentRegistry()
registry.registerAll(allDefinitions)
registry.register(weather)

// 0.9
const registry = createRegistry([weather])
```

**`ActionEvent` is a union; narrow on `type`.** `tagName` is gone, and each event carries only its own fields. A button with `action="send"` fires a `send` event whose `text` is the button's label. Regenerate your system prompt so the model writes `action="send"` buttons.

```ts
// 0.8
if (event.action === 'continue') sendMessage(event.label)

// 0.9
if (event.type === 'send') sendMessage(event.text)
```

| Event | Fields |
|-------|--------|
| `button_click` | `action`, `label`, `params?` |
| `form_submit` | `action`, `formName`, `formState` |
| `select_change` | `action`, `name`, `value` |
| `link_click` | `action`, `label`, `href?` |
| `send` | `text` |

**Custom buttons fire events with `buttonEvent()`.**

```tsx
// 0.8
onAction({ type: 'button_click', action: props.action, label: props.label, tagName: 'button' })

// 0.9
import { buttonEvent } from '@mdocui/core'
onAction(buttonEvent(props, String(props.action), String(props.label)))
```

**Components receive validated props.** Props are parsed against the schema (coerced, defaults filled) before rendering; invalid props are passed through raw. `ComponentProps` gains `isOpen`, and takes a type parameter for the props.

## Architecture

| Layer | Role |
|-------|------|
| **Tokenizer** | Character-by-character lexer, tracks `IN_PROSE` / `IN_TAG` / `IN_STRING` states |
| **StreamingParser** | Buffers incomplete tags, merges prose, emits `ASTNode[]` |
| **ComponentRegistry** | Validates tag names and props via Zod schemas |
| **Renderer** | Maps AST nodes to React components with error boundaries and animations |

The core is framework-agnostic. `@mdocui/react` is one adapter — Vue, Svelte, and Angular adapters can follow the same pattern.

## Available Components

### Layout
`stack` `grid` `card` `divider` `accordion` `tabs` `tab`

### Interactive
`button` `button-group` `input` `textarea` `select` `checkbox` `toggle` `form`

### Data
`chart` `table` `stat` `progress`

### Content
`callout` `badge` `image` `code-block` `link`

All components render theme-neutral semantic HTML with `data-mdocui-*` attributes. They use `currentColor` and `inherit` — no hardcoded colors. They adapt to any light or dark theme automatically. Style them with CSS, Tailwind `classNames`, or swap in your own components entirely.

## Development

```bash
# Install
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Lint
pnpm lint

# Run playground
pnpm playground
```

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for the full guide. [ACCESSIBILITY.md](ACCESSIBILITY.md) lists what works and what is still missing for people who use a keyboard or screen reader.

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/my-change`)
3. Make your changes with tests
4. Run `pnpm test && pnpm lint`
5. Open a pull request

## For AI Agents

- [SKILL.md](SKILL.md) — implementation guide for AI coding agents
- [llms.txt](https://mdocui.dev/llms.txt) — machine-readable project summary for LLM crawlers

**Install as a Claude Code skill:**

Project-level (current project only):
```bash
mkdir -p .claude/skills/mdocui
curl -o .claude/skills/mdocui/SKILL.md https://raw.githubusercontent.com/mdocui/mdocui/main/SKILL.md
```

Personal (available in all your projects):
```bash
mkdir -p ~/.claude/skills/mdocui
curl -o ~/.claude/skills/mdocui/SKILL.md https://raw.githubusercontent.com/mdocui/mdocui/main/SKILL.md
```

Then invoke with `/mdocui` in Claude Code.

## Roadmap

**Renderers**
- `@mdocui/vue` — Vue 3 renderer
- `@mdocui/svelte` — Svelte 5 renderer
- `@mdocui/solid` — SolidJS renderer

**Integrations**
- `@mdocui/nextjs` — App Router helpers, RSC-safe imports, route handler template

**Developer tools**
- VS Code extension — syntax highlighting and autocomplete for `{% %}` tags

**Milestone**
- v1.0.0 — stable API, frozen component props, CHANGELOG

Have an idea? [Open a suggestion issue](https://github.com/mdocui/mdocui/issues/new?labels=enhancement&title=Suggestion:+).

## License

[MIT](LICENSE)
