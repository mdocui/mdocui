import { HttpAgent } from '@ag-ui/client'
import { defineMdocUI } from '@mdocui/web-components'
import { connectAgUi, sendAction } from '../../src'

declare const threadId: string
declare const runId: string

defineMdocUI()
const agent = new HttpAgent({ url: '/api/agent' })
const chat = document.getElementById('chat') as HTMLElement

const sinkFor = (messageId: string) => {
	const el = document.createElement('mdoc-ui')
	el.id = messageId
	chat.append(el)
	return el
}

export const run = connectAgUi(
	agent.run({
		threadId,
		runId,
		messages: agent.messages,
		tools: [],
		context: [],
		state: {},
		forwardedProps: {},
	}),
	sinkFor,
)

chat.addEventListener('action', (e) => {
	const message = sendAction((e as CustomEvent).detail)
	if (message) agent.addMessage(message)
})
