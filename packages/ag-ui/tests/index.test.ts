import { type BaseEvent, EventType } from '@ag-ui/core'
import { describe, expect, it } from 'vitest'
import { agUiSubscriber, connectAgUi, type RendererSink, sendAction } from '../src'

function recorder() {
	const log: string[] = []
	const sinks = new Map<string, RendererSink>()
	const sinkFor = (id: string): RendererSink => {
		let sink = sinks.get(id)
		if (!sink) {
			sink = {
				push: (chunk) => log.push(`${id} push ${chunk}`),
				done: () => log.push(`${id} done`),
				reset: () => log.push(`${id} reset`),
			}
			sinks.set(id, sink)
		}
		return sink
	}
	return { log, sinkFor }
}

async function* stream(events: BaseEvent[], error?: Error) {
	for (const event of events) yield event
	if (error) throw error
}

const start = (messageId: string, role?: 'assistant' | 'user'): BaseEvent =>
	({ type: EventType.TEXT_MESSAGE_START, messageId, ...(role && { role }) }) as BaseEvent
const content = (messageId: string, delta: string): BaseEvent =>
	({ type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta }) as BaseEvent
const end = (messageId: string): BaseEvent =>
	({ type: EventType.TEXT_MESSAGE_END, messageId }) as BaseEvent
const chunk = (delta: string, messageId?: string): BaseEvent =>
	({ type: EventType.TEXT_MESSAGE_CHUNK, delta, ...(messageId && { messageId }) }) as BaseEvent

describe('connectAgUi', () => {
	it("routes deltas to the message's sink", async () => {
		const { log, sinkFor } = recorder()
		await connectAgUi(
			stream([start('a'), content('a', 'Hi '), content('a', 'there'), end('a')]),
			sinkFor,
		)
		expect(log).toEqual(['a reset', 'a push Hi ', 'a push there', 'a done'])
	})

	it('two messages get separate sinks', async () => {
		const { log, sinkFor } = recorder()
		await connectAgUi(
			stream([start('a'), start('b'), content('a', '1'), content('b', '2'), end('b'), end('a')]),
			sinkFor,
		)
		expect(log).toEqual(['a reset', 'b reset', 'a push 1', 'b push 2', 'b done', 'a done'])
	})

	it('marks done on error', async () => {
		const { log, sinkFor } = recorder()
		const run = connectAgUi(
			stream([
				start('a'),
				content('a', 'x'),
				{ type: EventType.RUN_ERROR, message: 'boom' } as BaseEvent,
			]),
			sinkFor,
		)
		await expect(run).rejects.toThrow('boom')
		expect(log.at(-1)).toBe('a done')
	})

	it('marks done and rethrows when the stream throws', async () => {
		const { log, sinkFor } = recorder()
		const run = connectAgUi(stream([start('a'), content('a', 'x')], new Error('network')), sinkFor)
		await expect(run).rejects.toThrow('network')
		expect(log.at(-1)).toBe('a done')
	})

	it('marks open messages done when the stream ends without TEXT_MESSAGE_END', async () => {
		const { log, sinkFor } = recorder()
		await connectAgUi(stream([start('a'), content('a', 'x')]), sinkFor)
		expect(log.at(-1)).toBe('a done')
	})

	it('skips messages that are not from the assistant', async () => {
		const { log, sinkFor } = recorder()
		await connectAgUi(stream([start('u', 'user'), content('u', 'hello'), end('u')]), sinkFor)
		expect(log).toEqual([])
	})

	it('follows TEXT_MESSAGE_CHUNK, whose later chunks may omit the message id', async () => {
		const { log, sinkFor } = recorder()
		await connectAgUi(stream([chunk('Hi ', 'a'), chunk('there'), chunk('Next', 'b')]), sinkFor)
		expect(log).toEqual([
			'a reset',
			'a push Hi ',
			'a push there',
			'a done',
			'b reset',
			'b push Next',
			'b done',
		])
	})

	it('accepts an Observable, like the one agent.run() returns', async () => {
		const { log, sinkFor } = recorder()
		let unsubscribed = false
		const observable = {
			subscribe(observer: {
				next(e: BaseEvent): void
				error(err: unknown): void
				complete(): void
			}) {
				queueMicrotask(() => {
					for (const e of [start('a'), content('a', 'x'), end('a')]) observer.next(e)
					observer.complete()
				})
				return {
					unsubscribe: () => {
						unsubscribed = true
					},
				}
			},
		}
		await connectAgUi(observable, sinkFor)
		expect(log).toEqual(['a reset', 'a push x', 'a done'])
		expect(unsubscribed).toBe(false)
	})

	it('rejects and stops listening on RUN_ERROR from an Observable', async () => {
		const { log, sinkFor } = recorder()
		let unsubscribed = false
		const observable = {
			subscribe(observer: {
				next(e: BaseEvent): void
				error(err: unknown): void
				complete(): void
			}) {
				queueMicrotask(() => {
					observer.next(start('a'))
					observer.next({ type: EventType.RUN_ERROR, message: 'boom' } as BaseEvent)
				})
				return {
					unsubscribe: () => {
						unsubscribed = true
					},
				}
			},
		}
		await expect(connectAgUi(observable, sinkFor)).rejects.toThrow('boom')
		expect(log.at(-1)).toBe('a done')
		expect(unsubscribed).toBe(true)
	})

	it('a chunk for a message opened with TEXT_MESSAGE_START continues it', async () => {
		const { log, sinkFor } = recorder()
		await connectAgUi(
			stream([start('a'), content('a', 'x'), chunk('y', 'a'), end('a'), chunk('z', 'a')]),
			sinkFor,
		)
		expect(log).toEqual([
			'a reset',
			'a push x',
			'a push y',
			'a done',
			'a reset',
			'a push z',
			'a done',
		])
	})

	it('TEXT_MESSAGE_START closes a message streamed in chunks', async () => {
		const { log, sinkFor } = recorder()
		await connectAgUi(stream([chunk('x', 'a'), start('b'), chunk('y')]), sinkFor)
		expect(log.slice(0, 4)).toEqual(['a reset', 'a push x', 'a done', 'b reset'])
		expect(log).not.toContain('a push y')
	})

	it('RUN_FINISHED closes open messages, so the next run starts clean', async () => {
		const { log, sinkFor } = recorder()
		const finished = { type: EventType.RUN_FINISHED, threadId: 't', runId: 'r' } as BaseEvent
		await connectAgUi(stream([chunk('x', 'a'), finished, chunk('y')]), sinkFor)
		expect(log).toEqual(['a reset', 'a push x', 'a done'])
	})

	it('rejects and marks done when subscribe() throws after emitting', async () => {
		const { log, sinkFor } = recorder()
		const observable = {
			subscribe(observer: { next(e: BaseEvent): void }): { unsubscribe(): void } {
				observer.next(start('a'))
				throw new Error('bad subscribe')
			},
		}
		await expect(connectAgUi(observable as never, sinkFor)).rejects.toThrow('bad subscribe')
		expect(log).toEqual(['a reset', 'a done'])
	})

	it('ignores unrelated events', async () => {
		const { log, sinkFor } = recorder()
		await connectAgUi(
			stream([{ type: EventType.RUN_STARTED, threadId: 't', runId: 'r' } as BaseEvent]),
			sinkFor,
		)
		expect(log).toEqual([])
	})
})

describe('agUiSubscriber', () => {
	it('routes the events of agent.runAgent() to sinks', () => {
		const { log, sinkFor } = recorder()
		const subscriber = agUiSubscriber(sinkFor)
		for (const event of [start('a'), content('a', 'x'), end('a')]) subscriber.onEvent({ event })
		expect(log).toEqual(['a reset', 'a push x', 'a done'])
	})

	it('marks open messages done when the run fails or ends', () => {
		const { log, sinkFor } = recorder()
		const subscriber = agUiSubscriber(sinkFor)
		subscriber.onEvent({ event: start('a') })
		subscriber.onRunFailed()
		expect(log).toEqual(['a reset', 'a done'])
		subscriber.onEvent({ event: start('b') })
		subscriber.onRunFinalized()
		expect(log.at(-1)).toBe('b done')
	})

	it('does not throw on RUN_ERROR, which the agent reports itself', () => {
		const { log, sinkFor } = recorder()
		const subscriber = agUiSubscriber(sinkFor)
		subscriber.onEvent({ event: start('a') })
		expect(() =>
			subscriber.onEvent({ event: { type: EventType.RUN_ERROR, message: 'boom' } as BaseEvent }),
		).not.toThrow()
		expect(log.at(-1)).toBe('a done')
	})
})

describe('sendAction', () => {
	it('turns a send action into a user message', () => {
		const message = sendAction({ type: 'send', text: 'Show Q4' })
		expect(message).toMatchObject({ role: 'user', content: 'Show Q4' })
		expect(typeof message?.id).toBe('string')
	})

	it('still gives an id where crypto.randomUUID is missing, as on plain-HTTP pages', () => {
		const original = crypto.randomUUID
		Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true })
		try {
			const a = sendAction({ type: 'send', text: 'x' })
			const b = sendAction({ type: 'send', text: 'x' })
			expect(a?.id).toMatch(/^[0-9a-f-]{36}$/)
			expect(a?.id).not.toBe(b?.id)
		} finally {
			Object.defineProperty(crypto, 'randomUUID', { value: original, configurable: true })
		}
	})

	it('returns null for other actions', () => {
		expect(sendAction({ type: 'button_click', action: 'export', label: 'Export' })).toBeNull()
	})
})
