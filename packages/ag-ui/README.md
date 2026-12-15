# @mdocui/ag-ui

Stream [AG-UI](https://docs.ag-ui.com) agent runs into mdocUI renderers: the `<mdoc-ui>` element, `useRenderer()`, or anything with `push`, `done` and `reset`.

## Install

```bash
npm install @mdocui/ag-ui @ag-ui/core @ag-ui/client
```

## Usage

```ts
import { HttpAgent } from '@ag-ui/client'
import { connectAgUi, sendAction } from '@mdocui/ag-ui'
import { defineMdocUI } from '@mdocui/web-components'

defineMdocUI()
const agent = new HttpAgent({ url: '/api/agent' })
const chat = document.getElementById('chat') as HTMLElement

// One <mdoc-ui> per assistant message
const sinkFor = (messageId: string) => {
  const el = document.createElement('mdoc-ui')
  el.id = messageId
  chat.append(el)
  return el
}

await connectAgUi(agent.run({ threadId, runId, messages: agent.messages, tools: [], context: [], state: {}, forwardedProps: {} }), sinkFor)

// A send button posts its text as the next user message
chat.addEventListener('action', (e) => {
  const message = sendAction((e as CustomEvent).detail)
  if (message) agent.addMessage(message)
})
```

`connectAgUi` takes either an Observable, such as `agent.run(input)`, or an async iterable of AG-UI events.

## How it works

- `TEXT_MESSAGE_START` calls `sinkFor(messageId)` and `reset()`, `TEXT_MESSAGE_CONTENT` calls `push(delta)`, and `TEXT_MESSAGE_END` calls `done()`.
- `TEXT_MESSAGE_CHUNK` events are followed too; a chunk without a `messageId` continues the previous one.
- Only assistant messages are rendered. Tool calls, state and other events are ignored.
- `RUN_FINISHED` marks every open message done. On `RUN_ERROR` or a stream error, every open message is marked done and the promise rejects. A message the stream left open is marked done when it ends.
- `sendAction(event)` returns a user message with an id for a `send` action, and `null` for any other action.

## License

MIT
