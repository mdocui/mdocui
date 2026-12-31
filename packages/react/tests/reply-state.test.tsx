import { act, fireEvent, render } from '@testing-library/react'
import { StrictMode, useEffect, useLayoutEffect } from 'react'
import { expect, it } from 'vitest'
import { Renderer } from '../src/renderer'
import { type UseRendererReturn, useRenderer } from '../src/use-renderer'

let api: UseRendererReturn
function App() {
	api = useRenderer()
	return (
		<Renderer nodes={api.nodes} meta={api.meta} isStreaming={api.isStreaming} onAction={() => {}} />
	)
}

const form = (name: string) =>
	`{% form name="${name}" %}{% input name="a" /%}{% button action="submit:x" label="Go" /%}{% /form %}`

const submit = (root: HTMLElement) =>
	act(async () => fireEvent.click(root.querySelector('button') as HTMLElement))
const submitted = (root: HTMLElement) => root.querySelector('[data-submitted]') !== null

it('keeps typed text and focus when the reply finishes', async () => {
	const { container } = render(<App />)
	await act(async () => api.replaceContent(`${form('f')}\n\nmore`, { streaming: true }))
	const input = container.querySelector('input') as HTMLInputElement
	input.focus()
	fireEvent.change(input, { target: { value: 'hello' } })
	await act(async () => api.done())
	expect(container.querySelector('input')).toBe(input)
	expect(input.value).toBe('hello')
	expect(document.activeElement).toBe(input)
})

it('keeps typed text when the text is edited while it streams', async () => {
	const { container } = render(<App />)
	const show = (text: string, streaming: boolean) =>
		act(async () => api.replaceContent(text, { streaming }))
	await show(`${form('f')}\n\nHel▍`, true)
	const input = container.querySelector('input') as HTMLInputElement
	fireEvent.change(input, { target: { value: 'hello' } })
	await show(`${form('f')}\n\nHello▍`, true)
	await show(`${form('f')}\n\nHello.`, false)
	expect(container.querySelector('input')).toBe(input)
	expect(input.value).toBe('hello')
})

it('starts a new reply with a fresh form', async () => {
	const { container } = render(<App />)
	await act(async () => api.replaceContent(form('one')))
	await submit(container)
	expect(submitted(container)).toBe(true)
	await act(async () => api.replaceContent(form('two')))
	expect(submitted(container)).toBe(false)

	await submit(container)
	await act(async () => {
		api.reset()
		api.replaceContent(form('two'))
	})
	expect(submitted(container)).toBe(false)

	await submit(container)
	await act(async () => {
		api.replaceContent('')
		api.replaceContent(form('two'))
	})
	expect(submitted(container)).toBe(false)
})

it('keeps a submitted form when the same reply is passed again', async () => {
	const { container } = render(<App />)
	const text = `${form('one')}\n`
	await act(async () => {
		api.push(text.slice(0, 20))
		api.push(text.slice(20))
		api.done()
	})
	await submit(container)
	for (const again of [text, text.trim(), `${text}more`]) {
		await act(async () => api.replaceContent(again))
		expect(submitted(container)).toBe(true)
	}
})

it.each([
	['an effect', useEffect],
	['a layout effect', useLayoutEffect],
])('shows text pushed once from %s in StrictMode', async (_, useMountEffect) => {
	let pushed = false
	function Mounting() {
		const { nodes, push } = useRenderer()
		useMountEffect(() => {
			if (!pushed) push('Hi ')
			pushed = true
		}, [push])
		return <Renderer nodes={nodes} />
	}
	const { container } = render(
		<StrictMode>
			<Mounting />
		</StrictMode>,
	)
	await act(async () => {
		await new Promise((resolve) => requestAnimationFrame(resolve))
	})
	expect(container.textContent).toContain('Hi')
})
