import { HttpAgent } from '@ag-ui/client'
import type { RunAgentInput } from '@ag-ui/core'
import type { MdocUIElement } from '@mdocui/web-components'
import { connectAgUi, sendAction } from '../../src'

declare const input: RunAgentInput
declare const element: MdocUIElement

const agent = new HttpAgent({ url: '/api/agent' })
export const run = connectAgUi(agent.run(input), () => element)

element.addEventListener('action', (e) => {
	const message = sendAction((e as CustomEvent).detail)
	if (message) agent.addMessage(message)
})
