import { describe, expect, it } from 'vitest'
import { buttonEvent } from '../src/actions'

describe('buttonEvent', () => {
	it('a send button posts its label', () => {
		expect(buttonEvent({}, 'send', 'Show Q4')).toEqual({ type: 'send', text: 'Show Q4' })
	})

	it('a send button with no label reports a click instead of posting nothing', () => {
		for (const label of [undefined, '', '   ']) {
			expect(buttonEvent({}, 'send', label as unknown as string).type).toBe('button_click')
		}
	})
})
