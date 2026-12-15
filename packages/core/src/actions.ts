import type { ActionEvent } from './types'

const BUTTON_KEYS = new Set(['action', 'label', 'disabled', 'variant', 'message'])

/** The event a button click reports: `send` for action="send", otherwise `button_click`. */
export function buttonEvent(
	props: Record<string, unknown>,
	action: string,
	label: string,
): ActionEvent {
	if (action === 'send') {
		const message = props.message
		return { type: 'send', text: typeof message === 'string' && message ? message : label }
	}
	const rest = Object.fromEntries(Object.entries(props).filter(([k]) => !BUTTON_KEYS.has(k)))
	return {
		type: 'button_click',
		action,
		label,
		...(Object.keys(rest).length > 0 && { params: rest }),
	}
}
