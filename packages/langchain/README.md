# @mdocui/langchain

Stream [LangChain](https://js.langchain.com) and [LangGraph](https://langchain-ai.github.io/langgraphjs/) output into mdocUI renderers: the `<mdoc-ui>` element, `useRenderer()`, or anything with `push`, `done` and `reset`.

See it running, with the code: [a LangChain agent with a tool call](https://mdocui.dev/examples/langgraph-generative-ui).

## Install

```bash
npm install @mdocui/langchain @mdocui/web-components @langchain/langgraph-sdk
```

It has no runtime dependency on LangChain, so a browser app that only uses `@langchain/langgraph-sdk` doesn't bundle `@langchain/core`.

## Usage

In the browser, against a LangGraph server:

```ts
import { Client } from '@langchain/langgraph-sdk'
import { pipeToRenderer } from '@mdocui/langchain'
import { ACTION_EVENT, defineMdocUI } from '@mdocui/web-components'

defineMdocUI()
const client = new Client({ apiUrl: 'http://localhost:2024' })
const answer = document.createElement('mdoc-ui')
document.body.append(answer)

await pipeToRenderer(
  client.runs.stream(threadId, 'agent', {
    input: { messages: [{ type: 'human', content: 'How did Q4 go?' }] },
    streamMode: 'messages-tuple',
  }),
  answer,
)

// A send button posts its label as the next user message
answer.addEventListener(ACTION_EVENT, (e) => {
  const event = (e as CustomEvent).detail
  if (event.type === 'send') {
    // start the next run with sendAction(event), which is { type: 'human', content: event.text }
  }
})
```

In the same process as LangChain, pass a model or graph stream directly:

```ts
await pipeToRenderer(await model.stream(messages), sink)
await pipeToRenderer(await graph.stream({ messages }, { streamMode: 'messages' }), sink)
```

`sendAction(event)` turns a `send` action into `{ type: 'human', content }`, a message that LangGraph graphs, LangChain models and the LangGraph SDK all accept, and returns `null` for any other action.

## What it accepts

- Chunks from `model.stream()`.
- LangGraph `streamMode: 'messages'` items, also with several stream modes or `subgraphs: true`.
- `@langchain/langgraph-sdk` events from `streamMode: 'messages-tuple'`, including subgraph events.

## How it works

- `reset()` is called first, then `push(text)` for each piece of assistant text, then `done()`.
- Only assistant text is rendered. Tool messages, tool calls, reasoning and other stream modes are skipped.
- When an agent calls the model more than once, the answers are separated by a blank line.
- A finished message that was already streamed is not rendered twice.
- On a stream error, or an `error` event from a LangGraph server, `done()` is called and the error is thrown.
- One renderer shows one answer. If parallel graph nodes stream model calls at the same time, their text interleaves; filter the stream to one node first (each `messages` item's metadata has `langgraph_node`).

## License

MIT
