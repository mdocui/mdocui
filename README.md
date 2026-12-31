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

On your server, generate the part of the system prompt that explains the tags and components:

```typescript
import { createRegistry, defaultGroups, generatePrompt } from '@mdocui/core'

const registry = createRegistry()
const systemPrompt = generatePrompt(registry, {
  preamble: 'You are a helpful assistant.',
  groups: defaultGroups,
})
// Pass systemPrompt to your LLM
```

In the browser, render the reply as it streams in:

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

The [quick start](https://mdocui.dev/docs/quick-start) covers form submits, links and errors.

## Documentation

- [Syntax](https://mdocui.dev/docs/syntax): how markdown and `{% %}` tags work together
- [Components](https://mdocui.dev/docs/components): the built-in components
- [Custom components](https://mdocui.dev/docs/custom-components): add your own, replace a built-in, or style with Tailwind
- [Devtools](https://mdocui.dev/docs/devtools): find out why a reply looks wrong, or try it in the [playground](https://mdocui.dev/playground)
- [Architecture](https://mdocui.dev/docs/architecture): how a stream becomes UI
- [Comparison](https://mdocui.dev/docs/mdocui-vs-openui-json-render-and-ai-sdk): mdocUI, OpenUI, json-render and AI SDK side by side
- [Examples](https://github.com/mdocui/examples): the code behind the demos
- [Roadmap](https://mdocui.dev/docs#roadmap): what is planned

Each package README lists its full API.

## For AI Agents

[SKILL.md](SKILL.md) teaches a coding agent to use mdocUI. To install it as a Claude Code skill:

```bash
mkdir -p .claude/skills/mdocui
curl -o .claude/skills/mdocui/SKILL.md https://raw.githubusercontent.com/mdocui/mdocui/main/SKILL.md
```

[llms.txt](https://mdocui.dev/llms.txt) is a short summary of the project for AI tools.

## Upgrading from 0.8

See the [upgrade guide](https://mdocui.dev/docs/upgrading). The [changelog](CHANGELOG.md) lists the changes in each version.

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

## License

[MIT](LICENSE)
