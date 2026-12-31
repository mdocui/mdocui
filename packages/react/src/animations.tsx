import type { CSSProperties, ReactNode } from 'react'
import { useInsertionEffect } from 'react'

const KEYFRAMES_ID = 'mdocui-animate-keyframes'
const ANIMATION_NAME = 'mdocui-fade-in'

function ensureKeyframes(): void {
	if (typeof document === 'undefined') return
	if (document.getElementById(KEYFRAMES_ID)) return

	const style = document.createElement('style')
	style.id = KEYFRAMES_ID
	style.textContent = `@keyframes ${ANIMATION_NAME} { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }`
	document.head.appendChild(style)
}

export interface AnimateInProps {
	children: ReactNode
	isStreaming: boolean
}

export function AnimateIn({ children, isStreaming }: AnimateInProps): ReactNode {
	useInsertionEffect(() => {
		if (isStreaming) ensureKeyframes()
	}, [isStreaming])

	// The wrapper stays when streaming ends: removing it would remount the children
	// and lose what someone typed. `contents` keeps it out of the layout.
	const style: CSSProperties = isStreaming
		? { animation: `${ANIMATION_NAME} 200ms ease-out both` }
		: { display: 'contents' }

	return (
		<div data-mdocui-animate={isStreaming || undefined} style={style}>
			{children}
		</div>
	)
}
