import { type BaseEvent, EventType, type UserMessage } from '@ag-ui/core'
import type { ActionEvent } from '@mdocui/core'

/** What connectAgUi writes to: useRenderer() and the <mdoc-ui> element both fit. */
export interface RendererSink {
	push(chunk: string): void
	done(): void
	reset(): void
}

type Role = 'assistant' | 'user' | 'system' | 'developer'
type TextEvent = BaseEvent & { messageId?: string; delta?: string; role?: Role; message?: string }

/** An RxJS-style Observable, such as the one an AG-UI agent's run() returns. */
export interface EventObservable {
	subscribe(observer: {
		next(event: BaseEvent): void
		error(err: unknown): void
		complete(): void
	}): { unsubscribe(): void }
}

/**
 * Streams the assistant text messages of an AG-UI run into renderers, one sink per message.
 * Takes an async iterable of events or an Observable such as agent.run(input). Resolves when
 * the stream ends; on RUN_ERROR or a stream error, marks every open message done and rejects.
 */
// Routes events to one sink per assistant message. handle() throws on RUN_ERROR.
function createRouter(sinkFor: (messageId: string) => RendererSink) {
	const open = new Map<string, RendererSink>()
	// The message that TEXT_MESSAGE_CHUNK events without an id continue.
	let chunkId: string | undefined

	const begin = (id: string) => {
		if (open.has(id)) return
		const sink = sinkFor(id)
		open.set(id, sink)
		sink.reset()
	}
	const finish = (id: string) => {
		open.get(id)?.done()
		open.delete(id)
	}
	const finishAll = () => {
		for (const id of [...open.keys()]) finish(id)
		chunkId = undefined
	}

	// Throws on RUN_ERROR.
	const handle = (raw: BaseEvent) => {
		const event = raw as TextEvent
		switch (event.type) {
			case EventType.TEXT_MESSAGE_START:
				// A new message ends one streamed in chunks.
				if (chunkId && chunkId !== event.messageId) finish(chunkId)
				chunkId = undefined
				if (event.messageId && (event.role ?? 'assistant') === 'assistant') begin(event.messageId)
				break
			case EventType.TEXT_MESSAGE_CONTENT:
				if (event.messageId && event.delta) open.get(event.messageId)?.push(event.delta)
				break
			case EventType.TEXT_MESSAGE_END:
				if (event.messageId) finish(event.messageId)
				if (chunkId === event.messageId) chunkId = undefined
				break
			case EventType.TEXT_MESSAGE_CHUNK: {
				const id = event.messageId ?? chunkId
				if (!id) break
				if (id !== chunkId) {
					if (chunkId) finish(chunkId)
					chunkId = id
					if ((event.role ?? 'assistant') === 'assistant') begin(id)
				}
				if (event.delta) open.get(id)?.push(event.delta)
				break
			}
			case EventType.RUN_FINISHED:
				finishAll()
				break
			case EventType.RUN_ERROR:
				throw new Error(event.message ?? 'Agent run failed')
		}
	}

	return { handle, finishAll }
}

export function connectAgUi(
	events: AsyncIterable<BaseEvent> | EventObservable,
	sinkFor: (messageId: string) => RendererSink,
): Promise<void> {
	const { handle, finishAll } = createRouter(sinkFor)

	if (Symbol.asyncIterator in events) {
		return (async () => {
			try {
				for await (const event of events) handle(event)
			} finally {
				finishAll()
			}
		})()
	}

	return new Promise((resolve, reject) => {
		let settled = false
		let subscription: { unsubscribe(): void } | undefined
		let stopNow = false
		const settle = (err?: unknown) => {
			if (settled) return
			settled = true
			finishAll()
			if (err === undefined) {
				resolve()
				return
			}
			// subscribe() may not have returned yet when an event arrives synchronously.
			if (subscription) subscription.unsubscribe()
			else stopNow = true
			reject(err)
		}
		try {
			subscription = events.subscribe({
				next(event) {
					if (settled) return
					try {
						handle(event)
					} catch (err) {
						settle(err)
					}
				},
				error: (err) => settle(err ?? new Error('Agent run failed')),
				complete: () => settle(),
			})
		} catch (err) {
			settle(err)
			return
		}
		if (stopNow) subscription.unsubscribe()
	})
}

/**
 * An AgentSubscriber for agent.runAgent(params, subscriber): renders the run's assistant
 * messages, and lets the agent keep its own message history and error handling.
 */
export function agUiSubscriber(sinkFor: (messageId: string) => RendererSink) {
	const { handle, finishAll } = createRouter(sinkFor)
	return {
		onEvent({ event }: { event: BaseEvent }): void {
			try {
				handle(event)
			} catch {
				// RUN_ERROR: runAgent() rejects with it; here the open messages only need closing.
				finishAll()
			}
		},
		onRunFailed(): void {
			finishAll()
		},
		onRunFinalized(): void {
			finishAll()
		},
	}
}

/** Turns a send action into the user message to add to the agent, or null for other actions. */
export function sendAction(event: ActionEvent): UserMessage | null {
	if (event.type !== 'send') return null
	return { id: uuid(), role: 'user', content: event.text }
}

// crypto.randomUUID exists only in secure contexts; getRandomValues works everywhere.
function uuid(): string {
	if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
	const b = crypto.getRandomValues(new Uint8Array(16))
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
