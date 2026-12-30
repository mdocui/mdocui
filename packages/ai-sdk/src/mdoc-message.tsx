import {
	type ActionHandler,
	Renderer,
	type RendererProps,
	unhandledAction,
	useRenderer,
} from '@mdocui/react'
import { type ChatStatus, isTextUIPart, type UIMessage } from 'ai'
import { useEffect } from 'react'

export interface MdocMessageProps
	extends Omit<RendererProps, 'nodes' | 'meta' | 'isStreaming' | 'onAction'> {
	/** A message from useChat(). Its text parts are rendered; other parts are skipped. */
	message: UIMessage
	/** useChat()'s status. Pass it for the message being generated, and leave it out for earlier ones. */
	status?: ChatStatus
	/**
	 * useChat()'s sendMessage. A send action posts its text with it. Leave it out to
	 * render a saved message, for example from a server component; send actions then go to onAction.
	 */
	sendMessage?: (message: { text: string }) => unknown
	/** Every other action, and send actions when there is no sendMessage. */
	onAction?: ActionHandler
}

/** Renders a useChat() message as mdocUI, streaming it while the model is still writing. */
export function MdocMessage({
	message,
	status = 'ready',
	sendMessage,
	onAction,
	components,
	...rendererProps
}: MdocMessageProps) {
	const text = message.parts
		.filter(isTextUIPart)
		.map((part) => part.text)
		.join('\n\n')
	const streaming = status === 'submitted' || status === 'streaming'
	const { nodes, meta, isStreaming, replaceContent } = useRenderer({
		components,
		initialContent: text,
		initialStreaming: streaming,
	})

	// Growing text is appended to the parser; rewritten text is parsed again.
	useEffect(() => {
		replaceContent(text, { streaming })
	}, [text, streaming, replaceContent])

	const handleAction: ActionHandler = (event) => {
		if (event.type === 'send' && sendMessage) sendMessage({ text: event.text })
		else (onAction ?? unhandledAction)(event)
	}

	return (
		<Renderer
			{...rendererProps}
			nodes={nodes}
			meta={meta}
			isStreaming={isStreaming}
			components={components}
			onAction={handleAction}
		/>
	)
}
