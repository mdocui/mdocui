# @mdocui/ai-sdk

Render [Vercel AI SDK](https://ai-sdk.dev) `useChat` messages as mdocUI generative UI.

See it running, with the code: [a `useChat` app with a tool call](https://mdocui.dev/examples/vercel-ai-sdk-generative-ui).

## Install

```bash
npm install @mdocui/ai-sdk @mdocui/react @mdocui/core ai @ai-sdk/react
```

Requires React 19 and AI SDK 7.

## Usage

```tsx
'use client'
import { useChat } from '@ai-sdk/react'
import { MdocMessage } from '@mdocui/ai-sdk'

export function Chat() {
  const { messages, status, sendMessage } = useChat()

  return messages.map((message, i) =>
    message.role === 'assistant' ? (
      <MdocMessage
        key={message.id}
        message={message}
        // Only the newest message is still being written
        status={i === messages.length - 1 ? status : undefined}
        sendMessage={sendMessage}
      />
    ) : (
      <p key={message.id}>
        {message.parts.map((part) => (part.type === 'text' ? part.text : null))}
      </p>
    ),
  )
}
```

On the server, give the model the mdocUI prompt as its instructions:

```ts
import { createRegistry, defaultGroups, generatePrompt } from '@mdocui/core'
import { convertToModelMessages, streamText } from 'ai'

const instructions = generatePrompt(createRegistry(), { groups: defaultGroups })

export async function POST(req: Request) {
  const { messages } = await req.json()
  const result = streamText({ model, instructions, messages: await convertToModelMessages(messages) })
  return result.toUIMessageStreamResponse()
}
```

## How it works

- The message's text parts are joined and parsed; other parts (reasoning, tools, files) are skipped.
- While `status` is `submitted` or `streaming`, only new text is parsed on each update, and components show as soon as they open.
- A button with `action="send"` posts its text through `sendMessage({ text })`. Every other action goes to `onAction`.

## Props

| Prop | Type | Description |
|------|------|-------------|
| `message` | `UIMessage` | A message from `useChat()` |
| `status` | `ChatStatus` | `useChat()`'s status, for the message being generated. Defaults to `'ready'`. |
| `sendMessage` | `({ text }) => unknown` | `useChat()`'s `sendMessage`. Leave it out to render a saved message, for example from a server component |
| `onAction` | `ActionHandler` | Every other action, and `send` when there is no `sendMessage` |
| `components` | `MdocComponent[]` | Your components from `component()` (see `@mdocui/react`) |

Every other `Renderer` prop (`classNames`, `renderProse`, `renderPendingComponent`, `contextData`, `onError`) is passed through.

## License

MIT
