import type { ChatStatus, UIMessage } from 'ai'
import { MdocMessage } from '../../src'

declare const messages: UIMessage[]
declare const status: ChatStatus
declare const sendMessage: (message: { text: string }) => Promise<void>

export const view = messages.map((message, i) =>
	message.role === 'assistant' ? (
		<MdocMessage
			key={message.id}
			message={message}
			status={i === messages.length - 1 ? status : undefined}
			sendMessage={sendMessage}
		/>
	) : null,
)
