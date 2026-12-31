import { defineComponent, StreamingParser } from '@mdocui/core'
import { component } from '@mdocui/react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { UIMessage } from 'ai'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { MdocMessage } from '../src'

const msg = (...texts: string[]): UIMessage => ({
	id: 'm1',
	role: 'assistant',
	parts: texts.map((text) => ({ type: 'text', text })),
})

afterEach(cleanup)

describe('MdocMessage', () => {
	it('renders text parts as they grow', async () => {
		const { rerender, container } = render(
			<MdocMessage
				message={msg('Hi {% card title="C" %}one')}
				status="streaming"
				sendMessage={vi.fn()}
			/>,
		)
		expect(container.querySelector('[data-mdocui-card]')?.textContent).toContain('one')
		rerender(
			<MdocMessage
				message={msg('Hi {% card title="C" %}one two')}
				status="streaming"
				sendMessage={vi.fn()}
			/>,
		)
		expect(container.querySelector('[data-mdocui-card]')?.textContent).toContain('one two')
	})

	it('server-renders the message, so history is in the HTML', () => {
		const html = renderToString(
			<MdocMessage message={msg('Saved {% stat label="A" value="1" /%}')} sendMessage={vi.fn()} />,
		)
		expect(html).toContain('Saved')
		expect(html).toContain('data-mdocui-stat')
	})

	it('hydrates the server HTML without a mismatch', async () => {
		const ui = (
			<MdocMessage
				message={msg('Hi {% card title="C" %}{% stat label="A" value="1" /%}')}
				status="streaming"
				sendMessage={vi.fn()}
			/>
		)
		const container = document.createElement('div')
		container.innerHTML = renderToString(ui)
		document.body.appendChild(container)
		const onRecoverableError = vi.fn()
		await act(async () => {
			hydrateRoot(container, ui, { onRecoverableError })
		})
		expect(onRecoverableError).not.toHaveBeenCalled()
		expect(container.querySelector('[data-mdocui-stat]')).not.toBeNull()
		container.remove()
	})

	it('parses a finished message once, not again after mount', () => {
		const write = vi.spyOn(StreamingParser.prototype, 'write')
		render(
			<MdocMessage message={msg('Done {% stat label="A" value="1" /%}')} sendMessage={vi.fn()} />,
		)
		expect(write).toHaveBeenCalledTimes(1)
		write.mockRestore()
	})

	it('joins several text parts and skips other parts', () => {
		const message: UIMessage = {
			id: 'm1',
			role: 'assistant',
			parts: [
				{ type: 'text', text: 'First.' },
				{ type: 'reasoning', text: 'hidden thoughts' },
				{ type: 'text', text: 'Second.' },
			],
		}
		const { container } = render(<MdocMessage message={message} sendMessage={vi.fn()} />)
		expect(container.textContent).toContain('First.')
		expect(container.textContent).toContain('Second.')
		expect(container.textContent).not.toContain('hidden thoughts')
	})

	it('marks done when status becomes ready', () => {
		const seen: boolean[] = []
		const card = component('card', ({ isStreaming, children }) => {
			seen.push(isStreaming)
			return <div>{children}</div>
		})
		const components = [card]
		const { rerender } = render(
			<MdocMessage
				message={msg('{% card %}x')}
				status="streaming"
				components={components}
				sendMessage={vi.fn()}
			/>,
		)
		expect(seen.at(-1)).toBe(true)
		rerender(
			<MdocMessage
				message={msg('{% card %}x{% /card %}')}
				status="ready"
				components={components}
				sendMessage={vi.fn()}
			/>,
		)
		expect(seen.at(-1)).toBe(false)
	})

	it('send action calls sendMessage with its text', () => {
		const sendMessage = vi.fn()
		render(
			<MdocMessage
				message={msg('{% button action="send" label="Show Q4" /%}')}
				sendMessage={sendMessage}
			/>,
		)
		fireEvent.click(screen.getByRole('button'))
		expect(sendMessage).toHaveBeenCalledWith({ text: 'Show Q4' })
	})

	it('without sendMessage, a send action reaches onAction', () => {
		const onAction = vi.fn()
		render(
			<MdocMessage
				message={msg('{% button action="send" label="Show Q4" /%}')}
				onAction={onAction}
			/>,
		)
		fireEvent.click(screen.getByRole('button'))
		expect(onAction).toHaveBeenCalledWith({ type: 'send', text: 'Show Q4' })
	})

	it('other actions reach onAction', () => {
		const sendMessage = vi.fn()
		const onAction = vi.fn()
		render(
			<MdocMessage
				message={msg('{% button action="export" label="Export" /%}')}
				sendMessage={sendMessage}
				onAction={onAction}
			/>,
		)
		fireEvent.click(screen.getByRole('button'))
		expect(onAction).toHaveBeenCalledWith({
			type: 'button_click',
			action: 'export',
			label: 'Export',
		})
		expect(sendMessage).not.toHaveBeenCalled()
	})

	it('warns about an action nobody handles', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
		render(
			<MdocMessage
				message={msg('{% button action="export" label="Export" /%}')}
				sendMessage={vi.fn()}
			/>,
		)
		fireEvent.click(screen.getByRole('button'))
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('Pass onAction'))
		warn.mockRestore()
	})

	it('renders custom components', () => {
		const weather = component(
			defineComponent({
				name: 'weather',
				description: 'Weather',
				props: z.object({ city: z.string() }),
				children: 'none',
			}),
			({ props }) => <p data-weather>{props.city}</p>,
		)
		const components = [weather]
		const { container } = render(
			<MdocMessage
				message={msg('{% weather city="Pune" /%}')}
				components={components}
				sendMessage={vi.fn()}
			/>,
		)
		expect(container.querySelector('[data-weather]')?.textContent).toBe('Pune')
	})
})
