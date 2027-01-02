# mdocUI — Implementation Skill for AI Agents

> This file teaches AI coding agents (Claude Code, Cursor, Copilot, etc.) how to implement with mdocUI.
> Install in Claude Code: copy this file to your project's `.claude/` directory or reference it in CLAUDE.md.

## What is mdocUI

mdocUI is a generative UI library for LLMs. It uses Markdoc `{% %}` tag syntax inline with markdown prose. The LLM writes natural markdown AND drops interactive UI components in the same stream.

**npm packages:**
- `@mdocui/core`: streaming parser, component registry, prompt generator
- `@mdocui/react`: React renderer, 24 theme-neutral components
- `@mdocui/web-components`: `<mdoc-ui>` custom element for any framework, or none
- `@mdocui/devtools`: `<mdoc-devtools>` panel to inspect and replay a streamed reply
- `@mdocui/ai-sdk`: `<MdocMessage>` for AI SDK `useChat` messages
- `@mdocui/ag-ui`: stream AG-UI agent runs into a renderer
- `@mdocui/langchain`: stream LangChain and LangGraph output into a renderer
- `@mdocui/cli`: scaffold (including a `useMdocStream` hook), generate system prompts, preview

## Installation

```bash
pnpm add @mdocui/core @mdocui/react
```

## Core Concepts

### 1. The LLM generates this syntax

```
Here are the results.

{% chart type="bar" labels=["Q1","Q2","Q3"] values=[100,150,200] title="Revenue" /%}

{% callout type="info" title="Note" %}
Revenue is trending up.
{% /callout %}

{% button action="send" label="Show details" /%}
```

Self-closing tags: `{% tagname attr="value" /%}`
Body tags: `{% tagname %} content {% /tagname %}`

### 2. System prompt is auto-generated

```typescript
import { createRegistry, defaultGroups, generatePrompt } from '@mdocui/core'

const registry = createRegistry()   // the 24 built-ins; pass your definitions to add them

const systemPrompt = generatePrompt(registry, {
  preamble: 'You are a helpful assistant.',      // your domain context
  groups: defaultGroups,                          // component organization
  additionalRules: ['Use charts for data'],       // domain-specific guidance
  examples: ['{% chart type="bar" ... /%}'],      // expected output format
  verbosity: 'default',                           // 'minimal' | 'default'
})
// Pass systemPrompt as the system message to your LLM
```

`createRegistry`, `allDefinitions` and `defaultGroups` are exported from both `@mdocui/core` and `@mdocui/react`. Server code should import them from `@mdocui/core`.

The prompt merges two layers:
- **Library layer** (auto): tag syntax, component signatures, composition rules
- **App layer** (yours): preamble, rules, examples, groups

The `verbosity` option controls prompt size: `minimal` (tag syntax and component signatures) or `default` (syntax rules, descriptions and examples).

### 3. Render with React

```tsx
import { Renderer, useRenderer } from '@mdocui/react'

function Chat() {
  const { nodes, meta, isStreaming, push, done, reset } = useRenderer()

  // Before each new reply: reset(). After done(), push() is ignored until you do
  // Feed LLM chunks: push(chunk)
  // When stream ends: done()
  // useRenderer automatically batches renders to at most one per frame (~60fps)

  return (
    <Renderer
      nodes={nodes}
      isStreaming={isStreaming}
      meta={meta}                        // enables shimmer placeholders for pending tags
      contextData={{ userId: '123' }}    // arbitrary data passed to all components
      classNames={{ button: 'bg-blue-600 text-white', card: 'border-zinc-700' }}
      onAction={(event) => {
        if (event.type === 'send') sendMessage(event.text)
      }}
      onError={(event) => {
        console.error(`Component <${event.componentName}> failed:`, event.error)
      }}
      renderProse={(text, key) => <ReactMarkdown key={key}>{text}</ReactMarkdown>}
      renderPendingComponent={(pendingTag) => <MyShimmer tag={pendingTag} />}  // or null to disable
    />
  )
}
```

### 4. Style with classNames (not in the library)

The library renders theme-neutral HTML. The app controls all colors. Keys are tag names, so hyphenated tags are quoted (`'button-group'`, `'code-block'`):

```tsx
<Renderer
  classNames={{
    button: 'bg-blue-600 text-white rounded-lg',
    card: 'border border-zinc-200 rounded-xl shadow-sm',
    callout: 'border-l-4 border-blue-500 bg-blue-50',
    chart: 'my-chart-class',
    'code-block': 'rounded-md bg-zinc-900',
  }}
/>
```

Or override via CSS targeting `data-mdocui-*` attributes:

```css
[data-mdocui-chart-bar] { background: #3b82f6 !important; }
[data-mdocui-chart-line], [data-mdocui-chart-point] { color: #3b82f6; }
[data-mdocui-button] { background: #0f172a; color: white; }
```

### 5. Custom components

Define a component once with `component()`; its props are typed from the schema. Pass a built-in's name to restyle it:

```tsx
import { createRegistry, defineComponent, generatePrompt } from '@mdocui/core'
import { component, Renderer, useRenderer } from '@mdocui/react'
import { z } from 'zod'

// definitions.ts imports only @mdocui/core, so server routes can use it
const weather = defineComponent({ name: 'weather', description: 'City weather',
  props: z.object({ city: z.string(), tempC: z.number() }), children: 'none' })

// Server (import createRegistry from @mdocui/core, never @mdocui/react)
const systemPrompt = generatePrompt(createRegistry([weather]))  // built-ins plus yours

// Client
const components = [
  component(weather, ({ props }) => <p>{props.city}: {props.tempC}°C</p>),
  component('button', MyButton),     // swap one built-in
  component('card', MyShadcnCard),   // use shadcn
]
const { nodes } = useRenderer({ components })
<Renderer nodes={nodes} components={components} />
```

Every component receives `ComponentProps`:

```typescript
interface ComponentProps<P = Record<string, unknown>> {
  name: string
  props: P
  children?: React.ReactNode
  className?: string
  onAction: ActionHandler
  isStreaming: boolean
  isOpen: boolean        // true until the closing tag arrives
}
```

Props are validated against the schema first: valid props arrive coerced with defaults filled, invalid props arrive raw (with a console warning after streaming). A custom button should fire `onAction(buttonEvent(props, action, label))` (from `@mdocui/core`) so `action="send"` still produces a `send` event.

## Renderer Props

```typescript
interface RendererProps {
  nodes: ASTNode[]                    // parsed AST from useRenderer
  components?: MdocComponent[]        // from component(); a built-in's name replaces it
  onAction?: ActionHandler            // single callback for all interactions
  onError?: (event: ComponentErrorEvent) => void  // catch component render errors
  isStreaming?: boolean               // true while LLM is still streaming
  meta?: ParseMeta                    // parser metadata (enables shimmer for pending tags)
  contextData?: Record<string, unknown>  // arbitrary data passed to all components
  renderProse?: (content: string, key: string) => React.ReactNode
  renderPendingComponent?: ((pendingTag?: string) => React.ReactNode) | null  // custom shimmer, or null to disable
  classNames?: Record<string, string> // per-component Tailwind/CSS classes
}

interface ComponentErrorEvent {
  componentName: string               // name of the component that failed
  error: Error                        // the thrown error
  props: Record<string, unknown>      // props that were passed to the component
}
```

## Available Components (24)

### Layout
- `stack`: flex container (direction, gap, align)
- `grid`: CSS grid (cols, gap)
- `card`: bordered container (title, variant)
- `divider`: horizontal line
- `accordion`: collapsible section (title, open)
- `tabs`: tabbed container (labels, active); children: tab only
- `tab`: tab panel (label)

### Interactive
- `button`: action button (action, label, variant, disabled); disables after click
- `button-group`: button row (direction); children: button only
- `input`: text field (name, label, placeholder, type: text|email|password|number|url|tel|date, value, required, minLength, maxLength, pattern, min, max, step)
- `textarea`: multi-line input (name, label, placeholder, rows, value, required, minLength, maxLength)
- `select`: dropdown (name, label, options, value, placeholder, required)
- `checkbox`: tick box (name, label, checked, required)
- `toggle`: switch (name, label, checked)
- `form`: form container (name, action); children: input, textarea, select, checkbox, toggle, button

### Data
- `chart`: visualization (type: bar|line|pie|donut, labels, values, title)
- `table`: data table (headers, rows, caption)
- `stat`: metric display (label, value, change, trend: up|down|neutral)
- `progress`: progress bar (value, label, max)

### Content
- `callout`: alert block (type: info|warning|error|success, title)
- `badge`: inline tag (label, variant)
- `image`: image (src, alt, width, height)
- `code-block`: code block (code, language, title)
- `link`: clickable link (action, label, url)

## Composition Patterns

Nest layout components to build rich dashboards:

```
{% card title="Dashboard" %}
  {% grid cols=3 %}
    {% stat label="Revenue" value="$12K" change="+8%" trend="up" /%}
    {% stat label="Orders" value="284" change="+12%" trend="up" /%}
    {% stat label="AOV" value="$43" change="-2%" trend="down" /%}
  {% /grid %}
{% /card %}

{% card title="Trends" %}
  {% chart type="bar" labels=["Mon","Tue","Wed"] values=[100,150,200] /%}
{% /card %}

{% tabs labels=["By Region","By Channel"] %}
  {% tab label="By Region" %}
    {% table headers=["Region","Revenue"] rows=[["US","$8K"],["EU","$4K"]] /%}
  {% /tab %}
  {% tab label="By Channel" %}
    {% chart type="pie" labels=["Direct","Social","Email"] values=[45,30,25] /%}
  {% /tab %}
{% /tabs %}
```

## Action Handling

```typescript
onAction={(event) => {
  // Narrow on event.type to read its fields:
  //   send          { text }                      button with action="send"
  //   button_click  { action, label, params? }
  //   form_submit   { action, formName, formState }
  //   select_change { action, name, value }
  //   link_click    { action, label, href? }
  if (event.type === 'send') sendMessage(event.text)
  if (event.type === 'form_submit') sendMessage(JSON.stringify(event.formState))
  if (event.type === 'link_click' && event.href) window.open(event.href, '_blank')
}}
```

## Error Handling

```typescript
onError={(event) => {
  // Fires when a component throws during render
  console.error(`Component <${event.componentName}> failed to render`)
  console.error('Error:', event.error)
  console.error('Props:', event.props)
  
  // After a successful render, the error boundary shows the last valid output.
  // On first-render failures, a simple error message is shown instead.
}}
```

To see parse errors and wrong props in the page during development, add the `<mdoc-devtools>` panel from `@mdocui/devtools`: https://mdocui.dev/docs/devtools.md

## Streaming API Route (Next.js)

```typescript
import { createRegistry, defaultGroups, generatePrompt } from '@mdocui/core'

const systemPrompt = generatePrompt(createRegistry(), { preamble: '...', groups: defaultGroups })

export async function POST(req: Request) {
  const { messages } = await req.json()
  // Pass systemPrompt as system message to any LLM
  // Stream response as text/plain — the client parser handles the rest
}
```

## Common Patterns

### Line breaks between components

The renderers skip the line breaks between children of `tabs`, `form`, `button-group`, `grid` and `stack`, so no workaround is needed. Don't hide `[data-mdocui-prose]` inside a grid or stack with CSS: that also hides real text.

### Images

Models make up image URLs that don't exist, even when told not to. Give them real URLs from a tool or your data, and swap in your own `image` component if you need to check the URL or show a fallback.

### Product card layout (PLP/PDP)

Compose existing components for shopping-style product cards:

```
{% grid cols=3 %}
{% card %}
{% image src="https://example.com/shoe.jpg" alt="Running Shoe" /%}

**Running Shoe Pro**

**$149.99** · 4.8★ · {% badge label="In Stock" variant="success" /%}

Lightweight mesh with responsive cushioning.

{% button action="send" label="View Running Shoe Pro" variant="primary" /%}
{% /card %}
{% /grid %}
```

Use prose for price/rating (not `stat` — it renders too large for product cards). Include the product name in button labels so follow-up messages have context.

### Styling via CSS data attributes

All components render `data-mdocui-*` attributes. Style them globally without classNames:

```css
[data-mdocui-card] { border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
[data-mdocui-stat][data-trend="up"] > div:last-child { color: #16a34a; }
[data-mdocui-stat][data-trend="down"] > div:last-child { color: #dc2626; }
[data-mdocui-callout][data-type="warning"] { background: #fffbeb; border-left-color: #d97706; }
[data-mdocui-badge][data-variant="success"] { background: #dcfce7; color: #15803d; }
```

### Disable shimmer flicker

The built-in shimmer flickers during streaming because `pendingTag` toggles rapidly as each tag opens/closes. Disable it and use a simple typing indicator instead:

```tsx
<Renderer renderPendingComponent={null} />
```

## Built-in Prose Rendering (SimpleMarkdown)

`SimpleMarkdown` is a zero-dependency markdown renderer for prose nodes. Supports:
- **Inline**: bold (`**`), italic (`*`), bold+italic (`***`), strikethrough (`~~`), inline code, links
- **Block**: headings (h1-h3), unordered lists (`-`/`*`), ordered lists (`1.`/`1)`), fenced code, tables, quotes, paragraphs

Headings and lists are detected line-by-line — no blank line separation required.

Override with a full markdown renderer if you need syntax colours, images, or nested lists:

```tsx
<Renderer
  renderProse={(text, key) => <ReactMarkdown key={key}>{text}</ReactMarkdown>}
/>
```

## Key Principles

1. **LLM generates structure, client handles styling** — never put colors in the system prompt
2. **Prose + components in one stream** — markdown flows naturally, {% %} tags add interactivity
3. **Single source of truth** — Zod schemas drive both validation AND prompt generation
4. **Theme-neutral defaults** — components use currentColor/inherit, app decides colors via classNames
5. **One-shot interactions** — buttons disable after click, forms lock after submit
6. **Consecutive buttons auto-group inline** — no layout work needed

## Links

- GitHub: https://github.com/mdocui/mdocui
- npm: https://www.npmjs.com/org/mdocui
- Docs: https://mdocui.dev/docs
- Examples: https://github.com/mdocui/examples
- Live Demo: https://mdocui.dev
