import type { ActionHandler } from './context'

// Bundlers replace process.env.NODE_ENV; without one there may be no process at all
declare const process: { env: { NODE_ENV?: string } }

const warned = new Set<string>()

/** Log a warning the first time it comes up, in development only. */
export function warnOnce(message: string): void {
	try {
		if (process.env.NODE_ENV === 'production') return
	} catch {
		return
	}
	if (warned.has(message)) return
	warned.add(message)
	console.warn(`[mdocui] ${message}`)
}

/** What happens to an action nobody handles: nothing, except a warning in development. */
export const unhandledAction: ActionHandler = (event) => {
	// A field reports every change; its form's submit is the one that matters
	if (event.type === 'select_change') return
	warnOnce(`Nothing handled a "${event.type}" action. Pass onAction to handle it.`)
}
