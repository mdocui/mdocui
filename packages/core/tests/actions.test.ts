import { describe, expect, it } from 'vitest'
import { buttonEvent, inputStep } from '../src/actions'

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

it('lets a number field with decimals take any number', () => {
	expect(inputStep({ type: 'number', value: '2.5' })).toBe('any')
	expect(inputStep({ type: 'number', min: 0.5 })).toBe('any')
	expect(inputStep({ type: 'number', value: '4', min: 1 })).toBeUndefined()
	expect(inputStep({ type: 'number', value: '2.5', step: 0.5 })).toBe(0.5)
	expect(inputStep({ type: 'date', value: '2027-01-01' })).toBeUndefined()
})
