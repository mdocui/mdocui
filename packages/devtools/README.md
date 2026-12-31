# @mdocui/devtools

A browser panel for looking inside a streamed reply. It shows the parsed tree, what the parser is reading, and any parse errors or wrong props, and it can replay a reply chunk by chunk.

[Docs](https://mdocui.dev/docs/devtools) · [Try it in the playground](https://mdocui.dev/playground)

Part of the [mdocui](https://github.com/mdocui/mdocui) monorepo.

## Install

```bash
pnpm add -D @mdocui/devtools
```

## Quick Start

Importing the package registers `<mdoc-devtools>`. It floats over the page: click **mdocUI devtools** in the bottom right corner to open it, or [move it to another corner](#position). Put it at the end of `<body>` and feed it the same chunks as your renderer.

```html
<mdoc-ui></mdoc-ui>
<mdoc-devtools></mdoc-devtools>

<script type="module">
  import '@mdocui/web-components'
  import '@mdocui/devtools'

  const ui = document.querySelector('mdoc-ui')
  const devtools = document.querySelector('mdoc-devtools')

  for await (const chunk of response) {
    ui.push(chunk)
    devtools.push(chunk)
  }
  ui.done()
  devtools.done()
</script>
```

If your app holds the whole message instead of chunks, as with `useChat` in the Vercel AI SDK, pass the text so far each time it changes:

```js
devtools.replaceContent(text, { streaming: true })

// when the reply has ended
devtools.replaceContent(text)
```

### React

```tsx
// Devtools.tsx
import { createRegistry } from '@mdocui/core'
import '@mdocui/devtools'
import type { MdocDevtoolsElement } from '@mdocui/devtools'
import { type HTMLAttributes, type RefAttributes, useEffect, useRef } from 'react'
import { components } from './components' // the list you pass to useRenderer

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'mdoc-devtools': HTMLAttributes<HTMLElement> &
        RefAttributes<MdocDevtoolsElement> & { position?: string }
    }
  }
}

const registry = createRegistry(components)

export function Devtools({ text, streaming }: { text: string; streaming: boolean }) {
  const ref = useRef<MdocDevtoolsElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.registry = registry
  }, [])
  useEffect(() => {
    ref.current?.replaceContent(text, { streaming })
  }, [text, streaming])
  return <mdoc-devtools ref={ref} />
}
```

Render it at the end of your app, as shown next.

## Development only

Load the panel only in development, so your users never see it. In React, import the component above like this:

```tsx
import { lazy, Suspense } from 'react'

const Devtools =
  process.env.NODE_ENV === 'development'
    ? lazy(() => import('./Devtools').then((m) => ({ default: m.Devtools })))
    : null

// at the end of your app
{Devtools && (
  <Suspense>
    <Devtools text={text} streaming={isStreaming} />
  </Suspense>
)}
```

Without React, import it behind your bundler's development flag, and add the element there too. With Vite:

```js
if (import.meta.env.DEV) {
  await import('@mdocui/devtools')
  document.body.append(document.createElement('mdoc-devtools'))
}
```

## Position

The panel starts in the bottom right corner. If it covers something there, such as a Send button, open it and pick another corner under **Position**. Your browser remembers the choice.

To change where it starts for everyone, set `position` to `bottom-left`, `top-left` or `top-right`. A corner picked in the panel wins over this:

```html
<mdoc-devtools position="bottom-left"></mdoc-devtools>
```

## What it shows

Partway through this reply:

```
{% card title="Sales" %}Up on last year.{% stat label="Rev
```

the panel shows:

```
Status streaming  Nodes 1  Open card  Reading stat  Buffered 18  Errors 0  Invalid props 0

▼ card title="Sales" open
  "Up on last year."
```

| Field | Meaning |
|---|---|
| Status | `idle`, `streaming` or `done` |
| Nodes | Top-level nodes, counting one that is still open |
| Open | Tags waiting for their closing tag, outermost first |
| Reading | The tag being read right now |
| Buffered | Characters held until that tag is complete |
| Errors | Unknown, unclosed or mismatched tags, listed below the fields |
| Invalid props | Props that don't match the component's schema, shown beside the component |

Props are checked when the component closes. For `{% chart type="pizza" labels=["A"] values=[1] /%}` the panel shows:

```
chart type="pizza" labels=["A"] values=[1]
| type: Invalid option: expected one of "bar"|"line"|"pie"|"donut"
```

Rows you collapse stay collapsed while the reply streams.

## Replay

Some problems only show partway through a stream. When a reply has ended, use the controls at the top of the panel to go through it again:

| Control | What it does |
|---|---|
| Replay | What to play: the reply, or one of two samples. "Split delimiters" steps through tags cut in the middle, "Open body" ends without a closing tag |
| Play / Pause | Adds a chunk every 60 ms |
| Step | Adds one chunk |
| Restart | Goes back to the start |
| Chunk size | Characters in each chunk: 1, 2, 4, 8 or 16 |
| Slider | Jumps to any position, forward or back |

Replay happens in the panel only: your renderer keeps showing the finished reply. The controls are locked while a reply is arriving, so call `done()` when a reply is stopped early too. A new reply replaces the replay. If you use `push()`, call `reset()` before each new reply.

## API

| Member | Description |
|---|---|
| `push(chunk)` | Feed the next chunk |
| `replaceContent(text, { streaming })` | Show the whole text so far. Leave out `streaming` when the reply has ended |
| `done()` | Close the stream and flush |
| `reset()` | Clear and start again |
| `position` | Attribute: `bottom-right` (default), `bottom-left`, `top-right` or `top-left` |
| `registry` | A `ComponentRegistry`; defaults to the built-ins. Pass your renderer's registry so your own tags are recognized and checked. Setting it clears the panel |

The panel uses a shadow root, so page styles stay out. It follows the page's `color-scheme`.

Model output is shown as text, never as HTML. Importing the package during a server render does nothing. The only runtime dependency is `@mdocui/core`.

## License

MIT
