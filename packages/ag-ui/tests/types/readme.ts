import { type AgentSubscriber, HttpAgent } from '@ag-ui/client'
import { ACTION_EVENT, defineMdocUI } from '@mdocui/web-components'
import { agUiSubscriber, sendAction } from '../../src'

defineMdocUI()
const agent = new HttpAgent({ url: '/api/agent' })
const chat = document.getElementById('chat') as HTMLElement

const subscriber = agUiSubscriber((messageId) => {
	const el = document.createElement('mdoc-ui')
	el.id = messageId
	chat.append(el)
	return el
})

declare function showError(message: string): void
agent.subscribe({
	onRunErrorEvent: ({ event }) => showError(event.message),
})

export const fits: AgentSubscriber = subscriber
export const run = agent.runAgent({}, subscriber)

chat.addEventListener(ACTION_EVENT, (e) => {
	const message = sendAction((e as CustomEvent).detail)
	if (!message) return
	agent.addMessage(message)
	agent.runAgent({}, subscriber)
})
