# @mdocui/core

Framework-agnostic streaming parser, component registry, and system prompt generator for LLM generative UI. Parses Markdoc `{% %}` tag syntax from streamed LLM output into a typed AST that any renderer can consume.

Part of the [mdocui](https://github.com/mdocui/mdocui) monorepo.

## Install

```bash
npm install @mdocui/core
```

## Overview

`@mdocui/core` provides three things:

1. **Streaming parser** -- incrementally tokenizes and parses Markdoc tags from chunked text (e.g. an LLM response stream).
2. **Component registry** -- defines available components with Zod schemas so the parser can validate props and the prompt generator can describe them to the model.
3. **Prompt generator** -- turns a registry into a system prompt section that teaches an LLM how to emit mdocUI markup.

### How the parser separates prose from components

The LLM writes a single stream containing both standard markdown and `{% %}` component tags. The parser's job is to split that stream into two node types:

- **Prose nodes** -- everything outside `{% %}` delimiters. This is standard markdown (headings, bold, lists, code blocks, etc.) and is passed through as-is for a markdown renderer to handle.
- **Component nodes** -- everything inside `{% %}` delimiters. The parser extracts the tag name, parses attributes, and validates props against the registry's Zod schemas.

The `{%` sequence is rare in normal prose, so the tokenizer can detect tag boundaries character-by-character during streaming, without backtracking. When a model shows template syntax as code (`{% for %}` in backticks or a fence), tags that are not registered stay in the prose. Registered tags always render, even inside a fence.

---

## API Reference

### `Tokenizer`

Low-level character-by-character tokenizer that splits raw text into `Token` objects. Handles `{% tag %}` boundaries, string quoting, and escape sequences. Most users should use `StreamingParser` instead.

```ts
import { Tokenizer, TokenType } from '@mdocui/core'

const tokenizer = new Tokenizer()

const tokens = tokenizer.write('Hello {% button action="go" label="Click" /%}')
// tokens[0] => { type: 'PROSE', raw: 'Hello ' }
// tokens[1] => { type: 'TAG_SELF_CLOSE', raw: '{% button ... /%}', name: 'button', attrs: 'action="go" label="Click"' }

// Flush any remaining buffer when the stream ends
const remaining = tokenizer.flush()

// Reset for reuse
tokenizer.reset()
```

**Token types:** `PROSE`, `TAG_OPEN`, `TAG_SELF_CLOSE`, `TAG_CLOSE`

**Tokenizer states:** `IN_PROSE`, `IN_TAG`, `IN_STRING`

---

### `StreamingParser`

Incremental parser that converts a stream of text chunks into an `ASTNode[]` tree. Tags are matched by name, nested correctly, and force-closed on flush if unclosed.

```ts
import { StreamingParser } from '@mdocui/core'

const parser = new StreamingParser({
  knownTags: new Set(['card', 'button']),
  voidTags: new Set(['button']), // or registry.voidTags()
  dropUnknown: true, // default -- silently drops unknown tags
})

// Feed chunks as they arrive from the LLM
let newNodes = parser.write('Here is a card:\n{% card title="Hello" %}')
newNodes = parser.write('Card body content')
newNodes = parser.write('{% /card %}')

// Finalize -- force-closes any unclosed tags
const finalNodes = parser.flush()

// Access the full AST
const allNodes = parser.getNodes() // ASTNode[]

// While streaming: completed nodes plus components still open, marked open: true
const snapshot = parser.getSnapshot()

// Inspect errors and status
const meta = parser.getMeta() // ParseMeta

// Start over for a new response
parser.reset()
```

#### `ParserOptions`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `knownTags` | `Set<string>` | `new Set()` (allow all) | Tags the parser accepts. Empty set allows everything. |
| `voidTags` | `Set<string>` | `new Set()` | Tags that take no body. One written without its `/` is closed at the next component instead of swallowing it. |
| `dropUnknown` | `boolean` | `true` | When `true`, unknown tags are silently dropped. When `false`, they are emitted as prose. |

---

### `createRegistry`

The recommended way to build a registry: the 24 built-in components plus the definitions you pass. A definition with a built-in's name replaces that built-in. It also accepts anything carrying a `definition`, such as the result of `component()` from `@mdocui/react`.

```ts
import { createRegistry, defineComponent } from '@mdocui/core'
import { z } from 'zod'

const alert = defineComponent({
  name: 'alert',
  description: 'Displays a colored alert box',
  props: z.object({
    severity: z.enum(['info', 'warning', 'error']).describe('Alert severity'),
    title: z.string().optional().describe('Optional heading'),
  }),
  children: 'any',   // 'none' | 'any' | string[]
})

const registry = createRegistry([alert])        // built-ins plus alert
const strict = createRegistry([alert], { coerce: false })
```

---

### `ComponentRegistry`

Typed store of component definitions. Used to generate the `knownTags` set for the parser and the system prompt for the LLM. `new ComponentRegistry()` starts empty; use it directly only when you want a registry without the built-ins.

```ts
import { ComponentRegistry } from '@mdocui/core'

const registry = new ComponentRegistry()
  .register(alert)
  .registerAll([chartDef, cardDef])   // both return the registry

// Query
registry.has('alert')       // true
registry.get('alert')       // ComponentDefinition | undefined
registry.names()            // ['alert', ...]
registry.all()              // ComponentDefinition[]
registry.knownTags()        // Set<string>
registry.voidTags()         // Set<string>, components with children: 'none'
registry.whileOpen('alert') // 'progressive' | 'complete'

// Validate props against the Zod schema
const result = registry.validate('alert', { severity: 'info' })
// { valid: true, errors: [], props: { severity: 'info' } }

// The props to render with: parsed when valid, raw when invalid and coercing,
// null when invalid and not coercing. Unknown tags get their props unchanged.
registry.resolveProps('alert', { severity: 'info' })
```

#### `RegistryOptions`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `coerce` | `boolean` | `true` | When validation fails, still report the errors but return the raw props, so the component can render with them. Built-in definitions use `z.coerce.*` and case-insensitive enums, so most LLM output validates. Set to `false` to reject invalid props. |

---

### `defineComponent`

Identity helper that returns a `ComponentDefinition` unchanged. Provides type inference when defining components outside a registry.

```ts
import { defineComponent } from '@mdocui/core'
import { z } from 'zod'

export const myComponent = defineComponent({
  name: 'my-component',
  description: 'Does something useful',
  props: z.object({
    value: z.number().describe('A numeric value'),
  }),
  children: 'none',
  streaming: { value: true }, // mark props that can stream partial values
})
```

`PropsOf<typeof myComponent>` gives the props type inferred from the schema (`{ value: number }` here).

#### Always add `.describe()` to every prop

`generatePrompt()` sources prop descriptions directly from Zod's `.describe()`. **Without it, the generated prompt shows a blank description and the LLM will guess — producing hallucinated field names, wrong types, and malformed values at runtime.**

Always describe:
- **Array props** — type alone (`string[]`) tells the LLM nothing about element shape
- **Enum props** — add context for when each variant should be used
- **Any prop whose purpose isn't obvious from its name**

```ts
// ❌ LLM sees:  labels — string[]:
labels: z.array(z.string()),

// ✓ LLM sees:  labels — string[]: Category labels for the X-axis, e.g. ["Q1","Q2","Q3"]
labels: z.array(z.string()).describe('Category labels for the X-axis, e.g. ["Q1","Q2","Q3"]'),
```

The built-in definitions in `packages/core/src/definitions.ts` follow this convention throughout — use them as a reference.

---

### `generatePrompt`

Generates a complete system prompt from a registry. The prompt merges two layers:

**Library layer** (auto-generated from the registry):
- TAG SYNTAX reference — self-closing and body tag forms
- COMPONENTS list — all registered components with prop types and allowed children
- COMPOSITION rules — nesting examples showing card > grid > stat, form > inputs, etc.
- STREAMING GUIDELINE — prose-before-components rendering advice

**App layer** (your options):
- `preamble` — domain context ("You are an e-commerce assistant...")
- `groups` — organize components under headings with domain-specific notes
- `additionalRules` — domain rules ("Use stat inside grid for KPI dashboards")
- `examples` — domain examples showing expected output format

The final prompt structure:

```
[preamble]              ← your app context
## TAG SYNTAX            ← auto from library
## COMPONENTS            ← auto from registry + your groups
## COMPOSITION           ← auto from library
## STREAMING GUIDELINE   ← auto from library
## RULES                 ← your additionalRules
## EXAMPLE               ← your examples
```

You never write syntax docs or component signatures — `generatePrompt()` handles that from the registry. You only provide domain context and usage guidance.

```ts
import { createRegistry, generatePrompt } from '@mdocui/core'

const registry = createRegistry([alert]) // built-ins plus yours

const prompt = generatePrompt(registry, {
  preamble: 'You are a helpful assistant.',
  additionalRules: [
    'Always use a card for structured answers.',
    'Never nest more than 3 levels deep.',
  ],
  examples: [
    '{% card title="Weather" %}\nSunny, 72F\n{% /card %}',
  ],
  groups: [
    {
      name: 'Layout',
      components: ['stack', 'grid', 'card'],
      notes: ['Use stack for vertical/horizontal layouts'],
    },
  ],
})
```

#### `PromptOptions`

| Option | Type | Description |
|--------|------|-------------|
| `preamble` | `string` | Text prepended before the syntax section |
| `additionalRules` | `string[]` | Extra rules appended as a bullet list |
| `examples` | `string[]` | Example markup blocks appended at the end |
| `groups` | `ComponentGroup[]` | Groups components under named headings with optional notes |
| `verbosity` | `'minimal' \| 'default'` | Prompt detail level. `minimal` outputs only component signatures (~90% fewer tokens). Default includes syntax docs, composition examples, and streaming guidelines. `'detailed'` is deprecated: it gives the same prompt as `'default'` |

---

### `buttonEvent`

Builds the `ActionEvent` a button click reports, for custom button components: a `send` event with the label as `text` when `action` is `"send"`, otherwise `button_click` with any props other than `action`, `label`, `disabled` and `variant` as `params`.

```ts
import { buttonEvent } from '@mdocui/core'

buttonEvent({ action: 'send', label: 'Show Q4' }, 'send', 'Show Q4')
// { type: 'send', text: 'Show Q4' }

buttonEvent({ action: 'refund', label: 'Refund', orderId: '42' }, 'refund', 'Refund')
// { type: 'button_click', action: 'refund', label: 'Refund', params: { orderId: '42' } }
```

---

### `parseAttributes`

Parses the attribute string inside a `{% tag ... %}` into a key-value record. Handles quoted strings (with escape sequences), arrays via JSON `[...]`, bare booleans, numbers, and null. Prototype pollution keys (`__proto__`, `constructor`, `prototype`) are silently skipped.

```ts
import { parseAttributes } from '@mdocui/core'

parseAttributes('action="go" label="Click me" count=42 disabled')
// { action: 'go', label: 'Click me', count: 42, disabled: true }

parseAttributes('options=["a","b","c"] required=true')
// { options: ['a', 'b', 'c'], required: true }
```

---

### Prose parsing

Markdown parsing for prose nodes, with no rendering attached. Renderers walk the
result to build their own output, so nothing here emits markup and no renderer
needs `innerHTML` to display prose.

```ts
import { parseBlocks, parseInline, sanitizeHref } from '@mdocui/core'

parseBlocks('# Title\n\n- one\n- two')
// [{ type: 'heading', level: 1, content: 'Title' },
//  { type: 'ulist', items: ['one', 'two'] }]

parseInline('a **b** and [c](https://x.com)')
// [{ type: 'text', content: 'a ' },
//  { type: 'bold', content: 'b' },
//  { type: 'text', content: ' and ' },
//  { type: 'link', content: 'c', href: 'https://x.com' }]
```

`sanitizeHref` returns the href only if its scheme is safe to put in the DOM.
Renderers must pass link hrefs through it — `javascript:` and `data:` URLs come
back as `undefined`, meaning the link should render as plain text.

```ts
sanitizeHref('https://example.com') // 'https://example.com'
sanitizeHref('javascript:alert(1)') // undefined
```

Supports bold, italic, bold+italic, strikethrough, inline code, links, headings
(h1-h3), unordered and ordered lists, fenced code, tables, quotes, and paragraph
breaks. `@mdocui/react` renders this via `SimpleMarkdown`.

---

## Types

### `ASTNode`

```ts
type ASTNode = ProseNode | ComponentNode
```

### `ProseNode`

```ts
interface ProseNode {
  type: 'prose'
  content: string
}
```

### `ComponentNode`

```ts
interface ComponentNode {
  type: 'component'
  name: string
  props: Record<string, unknown>
  children: ASTNode[]
  selfClosing: boolean
  open?: true   // set by getSnapshot() while the closing tag has not arrived
}
```

### `ComponentDefinition`

```ts
interface ComponentDefinition<S extends z.core.$ZodShape = z.core.$ZodShape> {
  name: string
  description: string
  props: z.ZodObject<S>
  children?: 'none' | 'any' | string[]
  streaming?: Record<string, boolean>
  whileOpen?: 'progressive' | 'complete'  // render while streaming (default) or wait for the closing tag
}
```

### `ActionEvent`

Fired by interactive components in the renderer layer. Narrow on `type` to read its fields. A button with `action="send"` fires `send` with its label as `text`, so the user only ever posts what the button shows.

```ts
type ActionEvent =
  | { type: 'button_click'; action: string; label: string; params?: Record<string, unknown> }
  | { type: 'form_submit'; action: string; formName: string; formState: Record<string, unknown> }
  | { type: 'select_change'; action: string; name: string; value: string | boolean }
  | { type: 'link_click'; action: string; label: string; href?: string }
  | { type: 'send'; text: string }
```

### `ParseMeta`

Returned by `parser.getMeta()`.

```ts
interface ParseMeta {
  errors: ParseError[]
  nodeCount: number
  isComplete: boolean
  pendingTag?: string    // tag name being buffered (e.g. "chart")
  openTags?: string[]    // components opened but not closed, outermost first
  bufferLength?: number  // bytes buffered for the pending tag
}
```

### `ParseError`

```ts
interface ParseError {
  code: 'unknown_tag' | 'validation' | 'malformed' | 'unclosed'
  tagName: string
  message: string
  raw?: string
}
```

### `ValidationResult`

Returned by `registry.validate()`.

```ts
interface ValidationResult {
  valid: boolean
  errors: string[]
  props?: Record<string, unknown>
}
```

`props` is the parsed props when `valid` is true. When it is false and `coerce` is on, `props` is the raw props and `errors` says what was wrong.

---

## License

See the root [mdocui](https://github.com/mdocui/mdocui) repository for license details.
