import { AIMessage, AIMessageChunk, ToolMessage } from '@langchain/core/messages'
import { FakeListChatModel } from '@langchain/core/utils/testing'
import { END, MessagesAnnotation, START, StateGraph } from '@langchain/langgraph'
import type { MessagesTupleStreamEvent } from '@langchain/langgraph-sdk'
import { describe, expect, it } from 'vitest'
import { pipeToRenderer, type RendererSink, sendAction } from '../src'

function recorder() {
	const log: string[] = []
	const sink: RendererSink = {
		push: (chunk) => log.push(chunk),
		done: () => log.push('<done>'),
		reset: () => log.push('<reset>'),
	}
	const text = () => log.filter((l) => !l.startsWith('<')).join('')
	return { log, sink, text }
}

const input = { messages: [{ role: 'user', content: 'hi' }] }

// An agent that answers twice with a tool call between, like a ReAct loop.
function agentGraph(responses: string[]) {
	const model = new FakeListChatModel({ responses })
	let calls = 0
	return new StateGraph(MessagesAnnotation)
		.addNode('agent', async (s) => ({ messages: [await model.invoke(s.messages)] }))
		.addNode('tool', async () => ({
			messages: [new ToolMessage({ content: 'RAW TOOL OUTPUT', tool_call_id: 'c1' })],
		}))
		.addEdge(START, 'agent')
		.addConditionalEdges('agent', () => (++calls < responses.length ? 'tool' : END))
		.addEdge('tool', 'agent')
		.compile()
}

async function* items(list: unknown[], error?: Error) {
	for (const item of list) yield item
	if (error) throw error
}

describe('pipeToRenderer', () => {
	it('pushes text from model chunks', async () => {
		const { log, sink, text } = recorder()
		const model = new FakeListChatModel({ responses: ['Hi {% stat label="A" value="1" /%}'] })
		await pipeToRenderer(await model.stream('x'), sink)
		expect(text()).toBe('Hi {% stat label="A" value="1" /%}')
		expect(log[0]).toBe('<reset>')
		expect(log.at(-1)).toBe('<done>')
	})

	it('pushes only the text blocks of structured content', async () => {
		const { text, sink } = recorder()
		const chunk = new AIMessageChunk({
			content: [
				{ type: 'reasoning', reasoning: 'private thoughts' },
				{ type: 'text', text: 'Visible' },
			],
		})
		await pipeToRenderer(items([chunk]), sink)
		expect(text()).toBe('Visible')
	})

	it('accepts LangGraph message tuples', async () => {
		const { text, sink } = recorder()
		await pipeToRenderer(
			await agentGraph(['Done.']).stream(input, { streamMode: 'messages' }),
			sink,
		)
		expect(text()).toBe('Done.')
	})

	it('skips tool messages and tool call chunks', async () => {
		const { text, sink } = recorder()
		await pipeToRenderer(
			await agentGraph(['A', 'B']).stream(input, { streamMode: 'messages' }),
			sink,
		)
		expect(text()).not.toContain('RAW TOOL OUTPUT')

		const toolCall = recorder()
		const chunk = new AIMessageChunk({
			content: '',
			tool_call_chunks: [{ name: 'search', args: '{"q":', id: 'c1', index: 0 }],
		})
		await pipeToRenderer(items([chunk]), toolCall.sink)
		expect(toolCall.text()).toBe('')
	})

	it('separates the answers of consecutive model calls with a blank line', async () => {
		const { text, sink } = recorder()
		await pipeToRenderer(
			await agentGraph(['Let me check.', 'Revenue grew.']).stream(input, {
				streamMode: 'messages',
			}),
			sink,
		)
		expect(text()).toBe('Let me check.\n\nRevenue grew.')
	})

	it('takes the messages of a multi-mode stream and ignores the other modes', async () => {
		const { text, sink } = recorder()
		await pipeToRenderer(
			await agentGraph(['Done.']).stream(input, { streamMode: ['messages', 'updates'] }),
			sink,
		)
		expect(text()).toBe('Done.')
	})

	it('ignores other modes even when their payload holds a message', async () => {
		const { text, sink } = recorder()
		await pipeToRenderer(items([['custom', [new AIMessageChunk('from a custom writer')]]]), sink)
		expect(text()).toBe('')
	})

	it('takes messages from subgraphs', async () => {
		const { text, sink } = recorder()
		const outer = new StateGraph(MessagesAnnotation)
			.addNode('sub', agentGraph(['Inner.']))
			.addEdge(START, 'sub')
			.addEdge('sub', END)
			.compile()
		await pipeToRenderer(
			await outer.stream(input, { streamMode: 'messages', subgraphs: true }),
			sink,
		)
		expect(text()).toBe('Inner.')

		const both = recorder()
		await pipeToRenderer(
			await outer.stream(input, { streamMode: ['messages', 'updates'], subgraphs: true }),
			both.sink,
		)
		expect(both.text()).toBe('Inner.')
	})

	it('does not repeat a finished message that was already streamed', async () => {
		const { text, sink } = recorder()
		const chunks = [
			new AIMessageChunk({ content: 'Hi', id: 'm1' }),
			new AIMessageChunk({ content: '!', id: 'm1' }),
		]
		const final = new AIMessage({ content: 'Hi!', id: 'm1' })
		await pipeToRenderer(items([...chunks.map((c) => [c, {}]), [final, {}]]), sink)
		expect(text()).toBe('Hi!')
	})

	it('renders a finished message that was not streamed', async () => {
		const { text, sink } = recorder()
		await pipeToRenderer(items([[new AIMessage({ content: 'Whole', id: 'm2' }), {}]]), sink)
		expect(text()).toBe('Whole')
	})

	it('accepts @langchain/langgraph-sdk messages-tuple events, whose messages are plain JSON', async () => {
		const { text, sink } = recorder()
		const meta = {} as MessagesTupleStreamEvent['data'][1]
		const events: (MessagesTupleStreamEvent | { event: string; data: unknown })[] = [
			{ event: 'metadata', data: { run_id: 'r' } },
			{ event: 'messages', data: [{ type: 'ai', id: 'm1', content: 'Hello ' }, meta] },
			{
				event: 'messages',
				data: [{ type: 'ai', id: 'm1', content: [{ type: 'text', text: 'there' }] }, meta],
			},
			{
				event: 'messages',
				data: [{ type: 'tool', id: 't1', tool_call_id: 'c1', content: 'RAW' }, meta],
			},
			{ event: 'updates', data: { agent: {} } },
		]
		await pipeToRenderer(items(events), sink)
		expect(text()).toBe('Hello there')
	})

	it('accepts serialized chunks typed AIMessageChunk, and subgraph events', async () => {
		const { text, sink } = recorder()
		await pipeToRenderer(
			items([
				{
					event: 'messages|sub:1',
					data: [{ type: 'AIMessageChunk', id: 'm1', content: 'Sub' }, {}],
				},
				{ event: 'messages/partial', data: [{ type: 'ai', id: 'm9', content: 'Partial' }] },
			]),
			sink,
		)
		expect(text()).toBe('Sub')
	})

	it('marks done on error, then rethrows', async () => {
		const { log, sink } = recorder()
		const run = pipeToRenderer(items([new AIMessageChunk('partial')], new Error('network')), sink)
		await expect(run).rejects.toThrow('network')
		expect(log).toEqual(['<reset>', 'partial', '<done>'])
	})

	it('throws when the LangGraph server reports an error in the stream', async () => {
		const { log, sink } = recorder()
		const run = pipeToRenderer(
			items([
				{ event: 'messages', data: [{ type: 'ai', id: 'm1', content: 'Checking.' }, {}] },
				{ event: 'error', data: { error: 'Error', message: 'model request failed' } },
				{ event: 'end', data: { status: 'error' } },
			]),
			sink,
		)
		await expect(run).rejects.toThrow('model request failed')
		expect(log).toEqual(['<reset>', 'Checking.', '<done>'])
	})
})

describe('sendAction', () => {
	it('turns a send action into a plain human message', () => {
		expect(sendAction({ type: 'send', text: 'Show Q4' })).toEqual({
			type: 'human',
			content: 'Show Q4',
		})
	})

	it('gives a message a LangGraph graph takes as input', async () => {
		const seen: string[] = []
		const graph = new StateGraph(MessagesAnnotation)
			.addNode('agent', async (s) => {
				const last = s.messages.at(-1)
				seen.push(`${last?.type}:${last?.text}`)
				return {}
			})
			.addEdge(START, 'agent')
			.addEdge('agent', END)
			.compile()
		const message = sendAction({ type: 'send', text: 'Show Q4' })
		await graph.invoke({ messages: message ? [message] : [] })
		expect(seen).toEqual(['human:Show Q4'])
	})

	it('returns null for other actions', () => {
		expect(sendAction({ type: 'button_click', action: 'export', label: 'Export' })).toBeNull()
	})
})
