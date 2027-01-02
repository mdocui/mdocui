# @mdocui/react

React adapter for [mdocui](https://github.com/mdocui/mdocui) — streaming `Renderer` component, `useRenderer` hook, and 24 theme-neutral UI components for LLM generative UI powered by Markdoc `{% %}` tag syntax.

Part of the [mdocui](https://github.com/mdocui/mdocui) monorepo.

## Install

```bash
npm install @mdocui/react @mdocui/core
```

Requires React 19 or later. Upgrading from 0.8? See [Upgrading from 0.8](https://github.com/mdocui/mdocui#upgrading-from-08).

## Quick Start

```tsx
import { Renderer, useRenderer } from '@mdocui/react'

function Chat() {
  const { nodes, meta, isStreaming, push, done, reset } = useRenderer()

  // Feed chunks from your LLM stream
  async function onStream(reader: ReadableStreamDefaultReader<string>) {
    reset() // before each new reply; after done(), push() is ignored until you do
    while (true) {
      const { value, done: streamDone } = await reader.read()
      if (streamDone) break
      push(value)
    }
    done()
  }

  return (
    <Renderer
      nodes={nodes}
      meta={meta}
      isStreaming={isStreaming}
      onAction={(event) => console.log('action:', event)}
    />
  )
}
```

---

## `useRenderer`

Hook that wraps `@mdocui/core`'s `StreamingParser`. Manages parse state in React and returns reactive AST nodes. Automatically batches renders to at most one per frame (~60fps) for smooth streaming performance.

```ts
const { nodes, meta, isStreaming, push, done, reset } = useRenderer({ components })
```

### Options

| Option | Type | Description |
|--------|------|-------------|
| `components` | `MdocComponent[]` | Your components from `component()`, so their tags are recognized. Built-ins are always included. Optional. |
| `initialContent` | `string` | Content shown from the first render, so it is in server-rendered HTML and hydrates cleanly. Optional. |
| `initialStreaming` | `boolean` | Treat `initialContent` as still streaming, so later `replaceContent(..., { streaming: true })` calls only parse the new text. Optional. |

### Return value (`UseRendererReturn`)

| Field | Type | Description |
|-------|------|-------------|
| `nodes` | `ASTNode[]` | Current parsed AST |
| `meta` | `ParseMeta` | Parse errors, node count, completion status |
| `isStreaming` | `boolean` | `true` between the first `push` and `done` |
| `push(chunk)` | `(chunk: string) => void` | Feed a text chunk from the LLM stream. Renders are batched via requestAnimationFrame for efficient updates. |
| `replaceContent(content, options?)` | `(content: string, options?: ReplaceContentOptions) => void` | Replace all content at once. Pass `{ streaming: true }` to keep shimmer/pendingTag active (for AG-UI style transports that provide accumulated content). Call `done()` when finished. If you change the text of a finished reply, other than adding to the end, it counts as a new reply and its forms start empty. |
| `done()` | `() => void` | Signal the stream has ended; flushes the parser and performs final render |
| `reset()` | `() => void` | Clear all state for a new conversation turn |

---

## `Renderer`

Renders an `ASTNode[]` tree into React elements with the 24 built-ins plus your components.

```tsx
<Renderer
  nodes={nodes}
  components={components}
  onAction={handleAction}
  isStreaming={isStreaming}
  renderProse={(content, key) => <Markdown key={key}>{content}</Markdown>}
/>
```

### Props (`RendererProps`)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `nodes` | `ASTNode[]` | required | AST from `useRenderer` or `StreamingParser` |
| `components` | `MdocComponent[]` | — | Your components from `component()`; one with a built-in's name replaces it (see below) |
| `onAction` | `ActionHandler` | warns in development | Callback for interactive events |
| `onError` | `(event: ComponentErrorEvent) => void` | — | Callback when a component throws during render. Receives `{ componentName, error, props }` |
| `isStreaming` | `boolean` | `false` | Whether the LLM is still streaming |
| `meta` | `ParseMeta` | — | Parse metadata from `useRenderer` — enables shimmer for pending components |
| `renderProse` | `(content: string, key: string) => ReactNode` | built-in `SimpleMarkdown` | Custom renderer for prose nodes (see below) |
| `renderPendingComponent` | `((tag?: string) => ReactNode) \| null` | built-in `ComponentShimmer` | Custom shimmer during streaming. Pass `null` to disable |
| `contextData` | `Record<string, unknown>` | — | App-level data accessible to all components via `useMdocUI()` |
| `classNames` | `Record<string, string>` | — | Per-component CSS class overrides, keyed by tag name (`'button-group'`, `'code-block'`). When a className is provided, decorative inline styles are omitted so your CSS has full control via `[data-mdocui-*]` selectors |

---

## Prop Validation

The Renderer checks props against each component's schema before rendering. Valid props reach the component parsed: values coerced (`cols="3"` becomes `3`) and defaults filled in. Invalid props are passed through raw, so the component still renders, and a `console.warn` is logged once streaming ends:

```
[mdocui] <chart> invalid props: <prop path>: <schema error>
```

Each node is resolved once, so re-renders do not validate again. Write components to tolerate unexpected values, since raw props carry no type guarantee.

---

## Development Warnings

These mistakes used to fail silently. Each now logs one `console.warn` in development, and nothing in production:

| Warning | Fix |
|---------|-----|
| `push() after done() is ignored` | Call `reset()` before each new reply |
| `Unknown component "weather" was left out` | Add it to the `components` you pass to `useRenderer`. If it isn't yours, the model made up a tag |
| `Renderer has no component for "weather"` | Pass `Renderer` the same `components` list |
| `Nothing handled a "button_click" action` | Pass `onAction` |

If you wrap `Renderer` and handle only some actions, pass the rest to `unhandledAction` to keep the last warning.

---

## Streaming Shimmer

When a component tag is being buffered during streaming, the Renderer shows a skeleton placeholder. Pass `meta` from `useRenderer` to enable it:

```tsx
const { nodes, meta, isStreaming } = useRenderer()

<Renderer nodes={nodes} isStreaming={isStreaming} meta={meta} />
```

Override the shimmer globally:

```tsx
<Renderer
  renderPendingComponent={(tag) => <MyShimmer tagName={tag} />}
/>
```

Disable it:

```tsx
<Renderer renderPendingComponent={null} />
```

---

## Prose Rendering

By default, prose nodes are rendered with the built-in `SimpleMarkdown` component which handles **bold**, *italic*, `inline code`, [links](url), headings (h1-h3), lists, fenced code blocks, tables, quotes, and paragraph breaks — no external dependencies required.

Nested lists show as one level, and code has no syntax colours. For those, or full GFM support, override with `renderProse`:

```tsx
import ReactMarkdown from 'react-markdown'

<Renderer
  nodes={nodes}
  renderProse={(content, key) => <ReactMarkdown key={key}>{content}</ReactMarkdown>}
/>
```

Any markdown library works -- `react-markdown`, `marked`, `markdown-it`, etc.

---

## Components (24)

All 24 are always available. `createRegistry()` from `@mdocui/core` returns them, plus any definitions you pass, for `generatePrompt()`.

### Layout (7)

| Component | Tag | Description |
|-----------|-----|-------------|
| Stack | `stack` | Vertical or horizontal flex container. Props: `direction?`, `gap?`, `align?` |
| Grid | `grid` | CSS grid layout. Props: `cols?`, `gap?` |
| Card | `card` | Bordered container. Props: `title?`, `variant?` |
| Divider | `divider` | Horizontal separator line. Self-closing. |
| Accordion | `accordion` | Collapsible section. Props: `title`, `open?` |
| Tabs | `tabs` | Tabbed container. Props: `labels`, `active?` |
| Tab | `tab` | Single tab panel inside `tabs`. Props: `label` |

### Interactive (8)

| Component | Tag | Description |
|-----------|-----|-------------|
| Button | `button` | Action button. Props: `action`, `label`, `variant?`, `disabled?` |
| ButtonGroup | `button-group` | Row of buttons. Props: `direction?` |
| Input | `input` | Text input field. Props: `name`, `label?`, `placeholder?`, `type?`, `value?`, `required?` |
| Textarea | `textarea` | Multi-line text input. Props: `name`, `label?`, `placeholder?`, `rows?`, `value?`, `required?` |
| Select | `select` | Dropdown select. Props: `name`, `label?`, `options`, `value?`, `placeholder?`, `required?` |
| Checkbox | `checkbox` | Toggle checkbox. Props: `name`, `label`, `checked?`, `required?` |
| Toggle | `toggle` | On/off switch. Props: `name`, `label`, `checked?` |
| Form | `form` | Groups inputs; submits collected state. Props: `name`, `action?` |

### Data (4)

| Component | Tag | Description |
|-----------|-----|-------------|
| Chart | `chart` | Bar, line, pie, or donut chart. Props: `type`, `labels`, `values`, `title?` |
| Table | `table` | Data table. Props: `headers`, `rows`, `caption?` |
| Stat | `stat` | Key metric display. Props: `label`, `value`, `change?`, `trend?` |
| Progress | `progress` | Progress bar. Props: `value`, `label?`, `max?` |

### Content (5)

| Component | Tag | Description |
|-----------|-----|-------------|
| Callout | `callout` | Alert / notice block. Props: `type`, `title?`. Accepts body content. |
| Badge | `badge` | Inline label. Props: `label`, `variant?` |
| Image | `image` | Inline image. Props: `src`, `alt`, `width?`, `height?` |
| CodeBlock | `code-block` | Code with an optional title. Props: `language?`, `title?`, `code` |
| Link | `link` | Action link. Props: `action`, `label`, `url?` |

---

## `ComponentProps`

Every component receives the same props interface. With `component()`, `P` is inferred from the schema:

```ts
interface ComponentProps<P = Record<string, unknown>> {
  name: string                       // tag name, e.g. "button"
  props: P                           // parsed attributes from the tag
  children?: React.ReactNode         // rendered child nodes (for body tags)
  className?: string                 // from the Renderer's classNames, by tag name
  onAction: ActionHandler            // fire an ActionEvent
  isStreaming: boolean               // whether the LLM is still streaming
  isOpen: boolean                    // true until the component's closing tag arrives
}
```

---

## `onAction` Event Handling

Interactive components fire `ActionEvent` objects through the `onAction` callback:

```ts
type ActionEvent =
  | { type: 'button_click'; action: string; label: string; params?: Record<string, unknown> }
  | { type: 'form_submit'; action: string; formName: string; formState: Record<string, unknown> }
  | { type: 'select_change'; action: string; name: string; value: string | boolean }
  | { type: 'link_click'; action: string; label: string; href?: string }
  | { type: 'send'; text: string }
```

```tsx
function handleAction(event: ActionEvent) {
  switch (event.type) {
    case 'send':
      // Post event.text, the button's label, as the user's next message.
      break
    case 'form_submit':
      console.log(event.formName, event.formState)
      break
  }
}

<Renderer nodes={nodes} onAction={handleAction} />
```

---

## Error Handling

The `<Renderer>` includes built-in error boundaries that catch component render failures. Use `onError` to log or report errors:

```typescript
interface ComponentErrorEvent {
  componentName: string
  error: Error
  props: Record<string, unknown>
}
```

```tsx
<Renderer
  nodes={nodes}
  onError={(event) => {
    console.error(`Component <${event.componentName}> failed:`, event.error)
    // event.props contains the props that triggered the error
  }}
/>
```

**Error Recovery Behavior:**

- **After successful render**: If a component throws after rendering at least once, the error boundary shows the last successfully rendered output instead of an error message, providing graceful degradation.
- **On first-render failure**: If a component fails on its initial render, a simple error message is shown.
- **Re-throw safe**: The last-valid snapshot is rendered through an inner error boundary. If the snapshot also throws, the inner boundary catches it and shows the error fallback instead of looping.

This keeps the UI stable during streaming and component updates.

---

## Accessibility

The built-in components are keyboard and screen-reader ready out of the box:

- Labels are tied to their control, with ids generated per instance so repeated
  field names in one stream cannot cross-wire them
- Controls that emit actions — `button`, `toggle`, `checkbox`, `select` — are
  disabled while streaming rather than silently ignoring input. `input` and
  `textarea` stay editable, so a form can be filled while the rest arrives
- `tabs` implements the full ARIA tab pattern — arrows, Home, End, and a roving
  tab stop; `accordion` uses native `<details>`
- `chart` announces its data, not just its type: "Revenue — bar chart, 3 data
  points: Jan 120, Feb 150, Mar 180". Series longer than 12 points are
  summarised by count and range
- A submitted `form` is removed from the tab order, not just dimmed

If you replace a built-in with your own component, these guarantees are yours to
maintain. See CONTRIBUTING.md for the checklist.

## Custom Components

Define a component once with `component()`: the schema the model is prompted with, and the React component that renders it. Props are typed from the schema.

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

To restyle a built-in, pass its name instead of a definition. All other built-ins still work:

```tsx
import { component, type ComponentProps } from '@mdocui/react'

function MyCard({ props, children }: ComponentProps) {
  return (
    <div className="my-card">
      {props.title && <h3>{props.title as string}</h3>}
      {children}
    </div>
  )
}

const components = [component('card', MyCard)]

<Renderer nodes={nodes} components={components} />
```

---

## Context Data

Pass app-level data to components without prop drilling. Useful for brand colors, account info, router, or any data the LLM doesn't generate:

```tsx
<Renderer
  nodes={nodes}
  contextData={{ brandColor: '#E8845C', accountName: 'Acme Corp' }}
/>
```

Components access it via `useMdocUI()`:

```tsx
function MyChart({ props }: ComponentProps) {
  const { contextData } = useMdocUI()
  const color = (contextData?.brandColor as string) ?? 'currentColor'
  return <div style={{ color }}>{/* chart */}</div>
}
```

---

## Context

`useMdocUI()` provides the renderer context from inside any component in the tree:

```ts
import { useMdocUI } from '@mdocui/react'

function MyComponent() {
  const { onAction, isStreaming, contextData } = useMdocUI()
  // ...
}
```

Must be used inside a `<Renderer />`.

---

## License

See the root [mdocui](https://github.com/mdocui/mdocui) repository for license details.
