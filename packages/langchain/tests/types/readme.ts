import type { BaseMessageLike } from '@langchain/core/messages'
import type { FakeListChatModel } from '@langchain/core/utils/testing'
import { MessagesAnnotation, StateGraph } from '@langchain/langgraph'
import { Client } from '@langchain/langgraph-sdk'
import { ACTION_EVENT, defineMdocUI } from '@mdocui/web-components'
import { pipeToRenderer, sendAction } from '../../src'

declare const threadId: string
declare const model: FakeListChatModel
declare const history: BaseMessageLike[]

// Browser, against a LangGraph server
defineMdocUI()
const client = new Client({ apiUrl: 'http://localhost:2024' })
const answer = document.createElement('mdoc-ui')
document.body.append(answer)

export const fromServer = pipeToRenderer(
	client.runs.stream(threadId, 'agent', {
		input: { messages: [{ type: 'human', content: 'How did Q4 go?' }] },
		streamMode: 'messages-tuple',
	}),
	answer,
)

answer.addEventListener(ACTION_EVENT, (e) => {
	const event = (e as CustomEvent).detail
	if (event.type === 'send') {
		client.runs.stream(threadId, 'agent', {
			input: { messages: [{ type: 'human', content: event.text }] },
			streamMode: 'messages-tuple',
		})
	}
})

// In the same process as LangChain
const graph = new StateGraph(MessagesAnnotation).compile()
export const fromGraph = async () =>
	pipeToRenderer(await graph.stream({ messages: history }, { streamMode: 'messages' }), answer)
export const fromModel = async () => pipeToRenderer(await model.stream(history), answer)

export const next = (detail: Parameters<typeof sendAction>[0]) => {
	const message = sendAction(detail)
	if (message) history.push(message)
}
