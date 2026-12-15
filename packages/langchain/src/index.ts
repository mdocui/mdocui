import type { ActionEvent } from '@mdocui/core'

/** What pipeToRenderer writes to: useRenderer() and the <mdoc-ui> element both fit. */
export interface RendererSink {
	push(chunk: string): void
	done(): void
	reset(): void
}

// Finds the message in a stream item: a chunk from model.stream(); a LangGraph streamMode
// 'messages' item, also with several modes ([mode, payload]) or subgraphs ([namespace, ...]);
// or a @langchain/langgraph-sdk 'messages-tuple' event ({ event: 'messages', data }).
function messageOf(item: unknown): unknown {
	let x = item
	if (x && typeof x === 'object' && !Array.isArray(x) && 'event' in x && 'data' in x) {
		const event = String(x.event)
		x = event === 'messages' || event.startsWith('messages|') ? x.data : undefined
	}
	if (Array.isArray(x) && Array.isArray(x[0])) x = x.length === 2 ? x[1] : x.slice(1)
	if (Array.isArray(x) && typeof x[0] === 'string') x = x[0] === 'messages' ? x[1] : undefined
	return Array.isArray(x) ? x[0] : x
}

/** The LangGraph SDK reports a failed run as an { event: 'error' } item instead of throwing. */
function throwIfServerError(item: unknown): void {
	if (!item || typeof item !== 'object' || (item as { event?: unknown }).event !== 'error') return
	const data = (item as { data?: { message?: unknown } }).data
	throw new Error(typeof data?.message === 'string' ? data.message : 'LangGraph run failed')
}

// A LangChain message object, or the plain JSON one the LangGraph SDK streams.
interface AiMessageLike {
	type: string
	id?: string
	content?: unknown
	text?: unknown
	concat?: unknown
}

function isAiMessage(value: unknown): value is AiMessageLike {
	const type = typeof value === 'object' && value !== null && (value as AiMessageLike).type
	return type === 'ai' || type === 'AIMessageChunk'
}

// Text blocks only: reasoning, tool calls and media are not the answer.
function textOf(message: AiMessageLike): string {
	if (typeof message.text === 'string') return message.text
	const { content } = message
	if (typeof content === 'string') return content
	if (!Array.isArray(content)) return ''
	return content
		.map((block) =>
			typeof block === 'string'
				? block
				: block?.type === 'text' && typeof block.text === 'string'
					? block.text
					: '',
		)
		.join('')
}

/**
 * Streams the assistant text of a LangChain model or LangGraph run into a renderer.
 * Takes model.stream() chunks or graph.stream(input, { streamMode: 'messages' }) items.
 * Tool messages, tool calls and reasoning are skipped; separate model calls are joined
 * with a blank line. Calls done() at the end, and on an error before rethrowing it.
 */
export async function pipeToRenderer(
	stream: AsyncIterable<unknown>,
	sink: RendererSink,
): Promise<void> {
	sink.reset()
	let lastId: string | undefined
	let pushed = false
	const streamed = new Set<string>()
	try {
		for await (const item of stream) {
			throwIfServerError(item)
			const message = messageOf(item)
			if (!isAiMessage(message)) continue
			const id = message.id
			// LangChain chunk objects have concat(); serialized ones say so in their type.
			const isChunk = typeof message.concat === 'function' || message.type === 'AIMessageChunk'
			// A graph may also emit the finished message after streaming its chunks.
			if (!isChunk && id && streamed.has(id)) continue
			if (isChunk && id) streamed.add(id)
			const text = textOf(message)
			if (!text) continue
			if (pushed && id && lastId && id !== lastId) sink.push('\n\n')
			sink.push(text)
			pushed = true
			if (id) lastId = id
		}
	} finally {
		sink.done()
	}
}

/**
 * Turns a send action into the next user message, or null for other actions. The plain
 * { type: 'human', content } shape is taken by LangGraph graphs, LangChain models and the LangGraph SDK.
 */
export function sendAction(event: ActionEvent): { type: 'human'; content: string } | null {
	return event.type === 'send' ? { type: 'human', content: event.text } : null
}
