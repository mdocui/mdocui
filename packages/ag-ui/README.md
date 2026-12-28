# @mdocui/ag-ui

Stream [AG-UI](https://docs.ag-ui.com) agent runs into mdocUI renderers: the `<mdoc-ui>` element, `useRenderer()`, or anything with `push`, `done` and `reset`.

See it running, with the code: [an AG-UI agent and the page that draws its answers](https://mdocui.dev/examples/ag-ui-generative-ui).

## Install

```bash
npm install @mdocui/ag-ui @mdocui/web-components @ag-ui/core @ag-ui/client
```

## Usage

```ts
import { HttpAgent } from '@ag-ui/client'
import { agUiSubscriber, sendAction } from '@mdocui/ag-ui'
import { ACTION_EVENT, defineMdocUI } from '@mdocui/web-components'

defineMdocUI()
const agent = new HttpAgent({ url: '/api/agent' })
const chat = document.getElementById('chat') as HTMLElement

// One <mdoc-ui> per assistant message
const subscriber = agUiSubscriber((messageId) => {
  const el = document.createElement('mdoc-ui')
  el.id = messageId
  chat.append(el)
  return el
})

// runAgent() resolves even when the agent reports an error, so show it yourself
agent.subscribe({
  onRunErrorEvent: ({ event }) => showError(event.message),
})

await agent.runAgent({}, subscriber)

// A send button posts its text as the next user message and runs the agent again
chat.addEventListener(ACTION_EVENT, (e) => {
  const message = sendAction((e as CustomEvent).detail)
  if (!message) return
  agent.addMessage(message)
  agent.runAgent({}, subscriber)
})
```

`agUiSubscriber` works with `agent.runAgent()`, which keeps `agent.messages` up to date. When the agent sends `RUN_ERROR`, the subscriber marks every open message done, but `runAgent()` still resolves: listen for `onRunErrorEvent` to tell the user. To render a raw event stream instead, use `connectAgUi(events, sinkFor)`: it takes an Observable such as `agent.run(input)` or an async iterable of AG-UI events, and returns a promise that rejects on `RUN_ERROR` or a stream error.

In React, give each message its own renderer: `sinkFor` must return a sink right away, so look up a per-message sink you have already created rather than calling a hook inside it.

## How it works

- `TEXT_MESSAGE_START` calls `sinkFor(messageId)` and `reset()`, `TEXT_MESSAGE_CONTENT` calls `push(delta)`, and `TEXT_MESSAGE_END` calls `done()`.
- `TEXT_MESSAGE_CHUNK` events are followed too; a chunk without a `messageId` continues the previous one.
- Only assistant messages are rendered. Tool calls, state and other events are ignored.
- `RUN_FINISHED` marks every open message done. On `RUN_ERROR` or a stream error, every open message is marked done, and `connectAgUi` rejects. A message the stream left open is marked done when it ends.
- `sendAction(event)` returns a user message with an id for a `send` action, and `null` for any other action.

## License

MIT
