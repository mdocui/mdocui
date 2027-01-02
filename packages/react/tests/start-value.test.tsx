import { StreamingParser } from '@mdocui/core'
import { act, fireEvent, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Renderer } from '../src/renderer'

const markup =
	'{% form name="f" %}{% input name="day" type="date" value="2027-01-01" /%}{% input name="n" type="number" value=4 /%}{% textarea name="note" value="Hi" /%}{% select name="size" options=["S","M"] value="M" placeholder="Pick" /%}{% select name="other" options=["S"] value="XL" placeholder="Pick" /%}{% button action="submit:f" label="Go" /%}{% /form %}'

function show(onAction = vi.fn()) {
	const parser = new StreamingParser()
	parser.write(markup)
	parser.flush()
	const { container } = render(<Renderer nodes={parser.getNodes()} onAction={onAction} />)
	return { container, onAction }
}

it('submits starting values', async () => {
	const { container, onAction } = show()
	await act(async () => fireEvent.submit(container.querySelector('form') as HTMLFormElement))
	expect(onAction.mock.calls[0][0].formState).toEqual({
		day: '2027-01-01',
		n: '4',
		note: 'Hi',
		size: 'M',
		other: '',
	})
})

it('still shows what was sent after submitting', async () => {
	const { container } = show()
	const day = container.querySelector('input') as HTMLInputElement
	fireEvent.change(day, { target: { value: '2027-01-08' } })
	await act(async () => fireEvent.submit(container.querySelector('form') as HTMLFormElement))
	expect(container.querySelector('[data-submitted]')).not.toBeNull()
	expect(container.querySelector('input')).toBe(day)
	expect(day.value).toBe('2027-01-08')
})
