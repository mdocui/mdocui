import type { ActionEvent, ASTNode } from '@mdocui/core'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Renderer } from '../src/renderer'

function renderNodes(nodes: ASTNode[], onAction = vi.fn(), isStreaming = false) {
	return render(<Renderer nodes={nodes} onAction={onAction} isStreaming={isStreaming} />)
}

function componentNode(
	name: string,
	props: Record<string, unknown>,
	children: ASTNode[] = [],
): ASTNode {
	return { type: 'component', name, props, children, selfClosing: children.length === 0 }
}

describe('Layout components', () => {
	it('renders stack with children', () => {
		renderNodes([
			componentNode('stack', { direction: 'horizontal', gap: 'lg' }, [
				{ type: 'prose', content: 'Item 1' },
				{ type: 'prose', content: 'Item 2' },
			]),
		])
		expect(screen.getByText('Item 1')).toBeDefined()
		expect(screen.getByText('Item 2')).toBeDefined()
	})

	it('renders grid', () => {
		renderNodes([componentNode('grid', { cols: 3 }, [{ type: 'prose', content: 'Cell' }])])
		expect(screen.getByText('Cell')).toBeDefined()
	})

	it('renders card with title', () => {
		renderNodes([
			componentNode('card', { title: 'My Card', variant: 'elevated' }, [
				{ type: 'prose', content: 'Card body' },
			]),
		])
		expect(screen.getByText('My Card')).toBeDefined()
		expect(screen.getByText('Card body')).toBeDefined()
	})

	it('renders card without title', () => {
		renderNodes([componentNode('card', {}, [{ type: 'prose', content: 'No title' }])])
		expect(screen.getByText('No title')).toBeDefined()
	})

	it('renders divider', () => {
		const { container } = renderNodes([componentNode('divider', {})])
		expect(container.querySelector('hr[data-mdocui-divider]')).toBeTruthy()
	})

	it('renders accordion', () => {
		renderNodes([
			componentNode('accordion', { title: 'Details', open: true }, [
				{ type: 'prose', content: 'Hidden content' },
			]),
		])
		expect(screen.getByText('Details')).toBeDefined()
		expect(screen.getByText('Hidden content')).toBeDefined()
	})

	it('renders tabs with labels', () => {
		renderNodes([
			componentNode('tabs', { labels: ['Tab A', 'Tab B'], active: 1 }, [
				componentNode('tab', { label: 'Tab A' }, [{ type: 'prose', content: 'Content A' }]),
				componentNode('tab', { label: 'Tab B' }, [{ type: 'prose', content: 'Content B' }]),
			]),
		])
		expect(screen.getByText('Tab A')).toBeDefined()
		expect(screen.getByText('Tab B')).toBeDefined()
		const tabB = screen.getByText('Tab B')
		expect(tabB.getAttribute('aria-selected')).toBe('true')
	})

	it('switches tabs on click', () => {
		renderNodes([
			componentNode('tabs', { labels: ['First', 'Second'], active: 0 }, [
				componentNode('tab', { label: 'First' }, [{ type: 'prose', content: 'Panel 1' }]),
				componentNode('tab', { label: 'Second' }, [{ type: 'prose', content: 'Panel 2' }]),
			]),
		])
		expect(screen.getByText('Panel 1')).toBeDefined()
		expect(screen.queryByText('Panel 2')).toBeNull()

		fireEvent.click(screen.getByText('Second'))
		expect(screen.queryByText('Panel 1')).toBeNull()
		expect(screen.getByText('Panel 2')).toBeDefined()
	})

	it('shows the right panel when line breaks sit between the tabs', () => {
		renderNodes([
			componentNode('tabs', { labels: ['First', 'Second'] }, [
				{ type: 'prose', content: '\n' },
				componentNode('tab', { label: 'First' }, [{ type: 'prose', content: 'Panel 1' }]),
				{ type: 'prose', content: '\n' },
				componentNode('tab', { label: 'Second' }, [{ type: 'prose', content: 'Panel 2' }]),
				{ type: 'prose', content: '\n' },
			]),
		])
		expect(screen.getByText('Panel 1')).toBeDefined()
		fireEvent.click(screen.getByText('Second'))
		expect(screen.getByText('Panel 2')).toBeDefined()
	})

	it('keeps line breaks out of grid cells', () => {
		const { container } = renderNodes([
			componentNode('grid', { cols: 2 }, [
				{ type: 'prose', content: '\n' },
				componentNode('stat', { label: 'A', value: '1' }),
				{ type: 'prose', content: '\n' },
				componentNode('stat', { label: 'B', value: '2' }),
				{ type: 'prose', content: '\n' },
			]),
		])
		const grid = container.querySelector('[data-mdocui-grid]') as HTMLElement
		expect(grid.children).toHaveLength(2)
		expect(grid.querySelector('[data-mdocui-prose]')).toBeNull()
	})
})

describe('Interactive components', () => {
	it('renders button variants', () => {
		renderNodes([
			componentNode('button', { action: 'go', label: 'Primary', variant: 'primary' }),
			componentNode('button', { action: 'go', label: 'Ghost', variant: 'ghost' }),
			componentNode('button', { action: 'go', label: 'Outline', variant: 'outline' }),
		])
		expect(screen.getByText('Primary')).toBeDefined()
		expect(screen.getByText('Ghost')).toBeDefined()
		expect(screen.getByText('Outline')).toBeDefined()
	})

	it('renders disabled button', () => {
		const handler = vi.fn()
		renderNodes(
			[componentNode('button', { action: 'go', label: 'Disabled', disabled: true })],
			handler,
		)
		fireEvent.click(screen.getByText('Disabled'))
		expect(handler).not.toHaveBeenCalled()
	})

	it('forwards extra props as params on button_click', () => {
		const handler = vi.fn()
		renderNodes(
			[
				componentNode('button', {
					action: 'open_article',
					label: 'View',
					url: '/a/1',
					articleId: 'a1',
				}),
			],
			handler,
		)
		fireEvent.click(screen.getByText('View'))
		expect(handler).toHaveBeenCalledWith(
			expect.objectContaining({
				type: 'button_click',
				action: 'open_article',
				label: 'View',
				params: { url: '/a/1', articleId: 'a1' },
			}),
		)
	})

	it('omits params on button_click when no extra props', () => {
		const handler = vi.fn()
		renderNodes([componentNode('button', { action: 'go', label: 'Go' })], handler)
		fireEvent.click(screen.getByText('Go'))
		const event = handler.mock.calls[0][0]
		expect(event.params).toBeUndefined()
	})

	it('renders button-group', () => {
		renderNodes([
			componentNode('button-group', { direction: 'horizontal' }, [
				componentNode('button', { action: 'a', label: 'Btn 1' }),
				componentNode('button', { action: 'b', label: 'Btn 2' }),
			]),
		])
		expect(screen.getByText('Btn 1')).toBeDefined()
		expect(screen.getByText('Btn 2')).toBeDefined()
	})

	it('renders input with label', () => {
		renderNodes([
			componentNode('input', {
				name: 'email',
				label: 'Email',
				type: 'email',
				placeholder: 'you@example.com',
			}),
		])
		expect(screen.getByText('Email')).toBeDefined()
		const input = screen.getByPlaceholderText('you@example.com')
		expect(input.getAttribute('type')).toBe('email')
	})

	it('renders input with validation attributes', () => {
		const { container } = renderNodes([
			componentNode('input', {
				name: 'age',
				type: 'number',
				min: 0,
				max: 120,
				step: 1,
				required: true,
			}),
		])
		const input = container.querySelector('input') as HTMLInputElement
		expect(input.getAttribute('min')).toBe('0')
		expect(input.getAttribute('max')).toBe('120')
		expect(input.getAttribute('step')).toBe('1')
		expect(input.required).toBe(true)
	})

	it('renders a date input with date limits', () => {
		const { container } = renderNodes([
			componentNode('input', { name: 'day', type: 'date', min: '2027-01-01', max: '2027-01-31' }),
		])
		const input = container.querySelector('input') as HTMLInputElement
		expect(input.type).toBe('date')
		expect(input.min).toBe('2027-01-01')
		expect(input.max).toBe('2027-01-31')
	})

	it('a required checkbox blocks the form until it is ticked', () => {
		const onAction = vi.fn()
		renderNodes(
			[
				componentNode('form', { name: 'f' }, [
					componentNode('checkbox', { name: 'ok', label: 'I agree', required: true }),
					componentNode('button', { action: 'submit:f', label: 'Go' }),
				]),
			],
			onAction,
		)
		fireEvent.click(screen.getByText('Go'))
		expect(onAction).not.toHaveBeenCalled()
		fireEvent.click(screen.getByRole('checkbox'))
		fireEvent.click(screen.getByText('Go'))
		expect(onAction.mock.calls.map(([e]) => e.type)).toEqual(['select_change', 'form_submit'])
	})

	it('renders input with minLength, maxLength, and pattern', () => {
		const { container } = renderNodes([
			componentNode('input', {
				name: 'username',
				minLength: 3,
				maxLength: 20,
				pattern: '[a-z]+',
			}),
		])
		const input = container.querySelector('input') as HTMLInputElement
		expect(input.minLength).toBe(3)
		expect(input.maxLength).toBe(20)
		expect(input.getAttribute('pattern')).toBe('[a-z]+')
	})

	it('renders textarea with minLength and maxLength', () => {
		const { container } = renderNodes([
			componentNode('textarea', {
				name: 'bio',
				minLength: 10,
				maxLength: 500,
			}),
		])
		const textarea = container.querySelector('textarea') as HTMLTextAreaElement
		expect(textarea.minLength).toBe(10)
		expect(textarea.maxLength).toBe(500)
	})

	it('renders select with options', () => {
		renderNodes([
			componentNode('select', {
				name: 'color',
				label: 'Color',
				options: ['Red', 'Green', 'Blue'],
				placeholder: 'Pick one',
			}),
		])
		expect(screen.getByText('Color')).toBeDefined()
		expect(screen.getByText('Pick one')).toBeDefined()
		expect(screen.getByText('Red')).toBeDefined()
	})

	it('fires select_change on select change', () => {
		const handler = vi.fn()
		const { container } = renderNodes(
			[
				componentNode('select', {
					name: 'fruit',
					options: ['Apple', 'Banana'],
					placeholder: 'Pick',
				}),
			],
			handler,
		)
		const selectEl = container.querySelector('select') as HTMLSelectElement
		fireEvent.change(selectEl, { target: { value: 'Banana' } })
		expect(handler).toHaveBeenCalledOnce()
		const event: ActionEvent = handler.mock.calls[0][0]
		expect(event.type).toBe('select_change')
		expect(event).toMatchObject({ value: 'Banana' })
	})

	it('renders checkbox', () => {
		renderNodes([componentNode('checkbox', { name: 'agree', label: 'I agree', checked: true })])
		expect(screen.getByText('I agree')).toBeDefined()
	})

	it('fires select_change event when checkbox is toggled', () => {
		const handler = vi.fn()
		const { container } = renderNodes(
			[componentNode('checkbox', { name: 'terms', label: 'Accept terms' })],
			handler,
		)
		const cb = container.querySelector('input[type="checkbox"]') as HTMLInputElement
		fireEvent.click(cb)
		expect(cb.checked).toBe(true)
		expect(handler).toHaveBeenCalledOnce()
		const event: ActionEvent = handler.mock.calls[0][0]
		expect(event.type).toBe('select_change')
		expect(event).toMatchObject({ value: true })
	})

	it('handles form submission', () => {
		const handler = vi.fn()
		renderNodes(
			[
				componentNode('form', { name: 'contact' }, [
					componentNode('input', { name: 'username', placeholder: 'Name' }),
					componentNode('button', { action: 'submit:contact', label: 'Submit' }),
				]),
			],
			handler,
		)

		const input = screen.getByPlaceholderText('Name')
		fireEvent.change(input, { target: { value: 'John' } })
		fireEvent.submit(input.closest('form') as HTMLFormElement)

		expect(handler).toHaveBeenCalledOnce()
		const event: ActionEvent = handler.mock.calls[0][0]
		if (event.type !== 'form_submit') throw new Error(`expected form_submit, got ${event.type}`)
		expect(event.formName).toBe('contact')
		expect(event.formState).toHaveProperty('username')
	})

	it('clicking a button inside a form fires one form_submit with the form state', () => {
		const handler = vi.fn()
		renderNodes(
			[
				componentNode('form', { name: 'f' }, [
					componentNode('input', { name: 'q', placeholder: 'Query' }),
					componentNode('button', { action: 'go', label: 'Go' }),
				]),
			],
			handler,
		)

		fireEvent.change(screen.getByPlaceholderText('Query'), { target: { value: 'hi' } })
		fireEvent.click(screen.getByText('Go'))

		expect(handler).toHaveBeenCalledOnce()
		const event: ActionEvent = handler.mock.calls[0][0]
		if (event.type !== 'form_submit') throw new Error(`expected form_submit, got ${event.type}`)
		expect(event.formState).toEqual({ q: 'hi' })
	})

	it('blocks form submit during streaming', () => {
		const handler = vi.fn()
		renderNodes(
			[
				componentNode('form', { name: 'f' }, [
					componentNode('input', { name: 'x', placeholder: 'X' }),
				]),
			],
			handler,
			true,
		)
		const input = screen.getByPlaceholderText('X')
		fireEvent.submit(input.closest('form') as HTMLFormElement)
		expect(handler).not.toHaveBeenCalled()
	})
})

describe('Data components', () => {
	it('renders bar chart with labels', () => {
		const { container } = renderNodes([
			componentNode('chart', {
				type: 'bar',
				labels: ['Q1', 'Q2', 'Q3'],
				values: [100, 200, 150],
				title: 'Quarterly Revenue',
			}),
		])
		expect(screen.getByText('Quarterly Revenue')).toBeDefined()
		expect(screen.getByText('Q1')).toBeDefined()
		expect(container.querySelector('[data-mdocui-chart]')).toBeTruthy()
	})

	it('renders pie chart', () => {
		renderNodes([
			componentNode('chart', {
				type: 'pie',
				labels: ['Desktop', 'Mobile'],
				values: [60, 40],
			}),
		])
		expect(screen.getByText(/Desktop/)).toBeDefined()
		expect(screen.getByText(/Mobile/)).toBeDefined()
	})

	it('renders table with caption', () => {
		renderNodes([
			componentNode('table', {
				headers: ['Product', 'Sales'],
				rows: [
					['Widget', '500'],
					['Gadget', '300'],
				],
				caption: 'Top Products',
			}),
		])
		expect(screen.getByText('Top Products')).toBeDefined()
		expect(screen.getByText('Widget')).toBeDefined()
	})

	it('renders stat with trend', () => {
		renderNodes([
			componentNode('stat', { label: 'MRR', value: '$50K', change: '+8%', trend: 'up' }),
		])
		expect(screen.getByText('MRR')).toBeDefined()
		expect(screen.getByText('$50K')).toBeDefined()
		expect(screen.getByText('+8%')).toBeDefined()
	})

	it('renders progress bar', () => {
		const { container } = renderNodes([
			componentNode('progress', { value: 75, label: 'Upload', max: 100 }),
		])
		expect(screen.getByText('Upload')).toBeDefined()
		expect(container.querySelector('[data-mdocui-progress]')).toBeTruthy()
	})
})

describe('Content components', () => {
	it('renders callout variants', () => {
		for (const type of ['info', 'warning', 'error', 'success']) {
			const { unmount } = renderNodes([
				componentNode('callout', { type, title: `${type} alert` }, [
					{ type: 'prose', content: `${type} message` },
				]),
			])
			expect(screen.getByText(`${type} alert`)).toBeDefined()
			expect(screen.getByText(`${type} message`)).toBeDefined()
			unmount()
		}
	})

	it('renders badge', () => {
		renderNodes([componentNode('badge', { label: 'New', variant: 'success' })])
		expect(screen.getByText('New')).toBeDefined()
	})

	it('renders image', () => {
		const { container } = renderNodes([
			componentNode('image', { src: '/test.png', alt: 'Test image', width: 200 }),
		])
		const img = container.querySelector('img[data-mdocui-image]')
		expect(img).toBeTruthy()
		expect(img?.getAttribute('alt')).toBe('Test image')
		expect(img?.getAttribute('src')).toBe('/test.png')
	})

	it('renders code-block with title', () => {
		renderNodes([
			componentNode('code-block', {
				code: 'const x = 1',
				language: 'typescript',
				title: 'example.ts',
			}),
		])
		expect(screen.getByText('example.ts')).toBeDefined()
		expect(screen.getByText('const x = 1')).toBeDefined()
	})

	it('renders link and fires action on click', () => {
		const handler = vi.fn()
		renderNodes(
			[
				componentNode('link', {
					action: 'open_url',
					label: 'Visit site',
					url: 'https://example.com',
				}),
			],
			handler,
		)
		fireEvent.click(screen.getByText('Visit site'))
		expect(handler).toHaveBeenCalledOnce()
		const event: ActionEvent = handler.mock.calls[0][0]
		expect(event.type).toBe('link_click')
		expect(event).toMatchObject({ action: 'open_url' })
		expect(event).toMatchObject({ href: 'https://example.com' })
	})

	it('link does not fire during streaming', () => {
		const handler = vi.fn()
		renderNodes(
			[componentNode('link', { action: 'open_url', label: 'Link', url: 'https://example.com' })],
			handler,
			true,
		)
		fireEvent.click(screen.getByText('Link'))
		expect(handler).not.toHaveBeenCalled()
	})
})

describe('Accessibility', () => {
	it('gives each input a unique id even when names collide', () => {
		const { container } = renderNodes([
			componentNode('input', { name: 'email', label: 'Work email' }),
			componentNode('input', { name: 'email', label: 'Personal email' }),
		])
		const ids = Array.from(container.querySelectorAll('input')).map((el) => el.id)
		expect(ids).toHaveLength(2)
		expect(ids[0]).not.toBe(ids[1])
	})

	it('associates every label with its own control', () => {
		const { container } = renderNodes([
			componentNode('input', { name: 'email', label: 'Work email' }),
			componentNode('input', { name: 'email', label: 'Personal email' }),
		])
		for (const label of Array.from(container.querySelectorAll('label'))) {
			const target = container.querySelector(`#${CSS.escape(label.htmlFor)}`)
			expect(target).not.toBeNull()
		}
	})

	it('disables toggle, checkbox and select while streaming', () => {
		const { container } = renderNodes(
			[
				componentNode('toggle', { name: 'notify', label: 'Notify me' }),
				componentNode('checkbox', { name: 'agree', label: 'I agree' }),
				componentNode('select', { name: 'plan', options: ['a', 'b'] }),
			],
			vi.fn(),
			true,
		)
		for (const el of Array.from(container.querySelectorAll('input, select'))) {
			expect((el as HTMLInputElement).disabled).toBe(true)
		}
	})

	it('describes chart data in the accessible label', () => {
		const { container } = renderNodes([
			componentNode('chart', {
				type: 'bar',
				labels: ['Jan', 'Feb'],
				values: [120, 150],
				title: 'Revenue',
			}),
		])
		const label = container.querySelector('[role="img"]')?.getAttribute('aria-label') ?? ''
		expect(label).toContain('Revenue')
		expect(label).toContain('Jan 120')
		expect(label).toContain('Feb 150')
	})

	it('summarises long series instead of reading every point', () => {
		const values = Array.from({ length: 40 }, (_, i) => i + 1)
		const { container } = renderNodes([componentNode('chart', { type: 'line', values })])
		const label = container.querySelector('[role="img"]')?.getAttribute('aria-label') ?? ''
		expect(label).toContain('40 data points')
		expect(label).toContain('1 to 40')
	})

	it('says data point, singular, for a one-point chart', () => {
		const { container } = renderNodes([
			componentNode('chart', { type: 'bar', labels: ['Jan'], values: [1] }),
		])
		const label = container.querySelector('[role="img"]')?.getAttribute('aria-label') ?? ''
		expect(label).toContain('1 data point:')
		expect(label).not.toContain('1 data points')
	})

	it('does not speak non-numeric chart values', () => {
		const short = renderNodes([
			componentNode('chart', { type: 'bar', labels: ['Jan', 'Feb'], values: ['x', 150] }),
		])
		const shortLabel =
			short.container.querySelector('[role="img"]')?.getAttribute('aria-label') ?? ''
		expect(shortLabel).not.toContain('NaN')
		expect(shortLabel).toContain('Feb 150')

		const values = Array.from({ length: 20 }, (_, i) => (i === 3 ? 'x' : i))
		const long = renderNodes([componentNode('chart', { type: 'line', values })])
		const longLabel = long.container.querySelector('[role="img"]')?.getAttribute('aria-label') ?? ''
		expect(longLabel).not.toContain('NaN')
		expect(longLabel).toContain('20 data points')
	})

	it('marks table headers as column headers', () => {
		const { container } = renderNodes([
			componentNode('table', { headers: ['Name', 'Value'], rows: [['a', '1']] }),
		])
		const headers = Array.from(container.querySelectorAll('th'))
		expect(headers).toHaveLength(2)
		for (const th of headers) expect(th.getAttribute('scope')).toBe('col')
	})

	it('moves to first and last tab with Home and End', () => {
		const { container } = renderNodes([
			componentNode('tabs', { labels: ['One', 'Two', 'Three'] }, [
				componentNode('tab', { label: 'One' }, [{ type: 'prose', content: 'first' }]),
				componentNode('tab', { label: 'Two' }, [{ type: 'prose', content: 'second' }]),
				componentNode('tab', { label: 'Three' }, [{ type: 'prose', content: 'third' }]),
			]),
		])
		const tablist = container.querySelector('[role="tablist"]') as HTMLElement
		fireEvent.keyDown(tablist, { key: 'End' })
		expect(screen.getByText('third')).toBeDefined()
		fireEvent.keyDown(tablist, { key: 'Home' })
		expect(screen.getByText('first')).toBeDefined()
	})

	it('keeps a submitted form out of the tab order', () => {
		const { container } = renderNodes([
			componentNode('form', { name: 'signup' }, [
				componentNode('input', { name: 'email', label: 'Email' }),
				componentNode('button', { action: 'submit', label: 'Send' }),
			]),
		])
		const form = container.querySelector('form') as HTMLFormElement
		fireEvent.submit(form)
		const submitted = container.querySelector('[data-submitted]')
		expect(submitted?.hasAttribute('inert')).toBe(true)
	})
})

describe('typed action events', () => {
	const click = (props: Record<string, unknown>) => {
		const onAction = vi.fn()
		renderNodes([componentNode('button', props)], onAction)
		fireEvent.click(screen.getByRole('button'))
		return onAction.mock.calls[0][0] as ActionEvent
	}

	it('send button posts its label', () => {
		expect(click({ action: 'send', label: 'Show Q4 by region' })).toEqual({
			type: 'send',
			text: 'Show Q4 by region',
		})
	})

	it('send button ignores a message prop, so it posts only what the user sees', () => {
		expect(click({ action: 'send', label: 'Yes', message: 'Yes, delete everything' })).toEqual({
			type: 'send',
			text: 'Yes',
		})
		expect(screen.getByRole('button').hasAttribute('title')).toBe(false)
	})

	it('button_click carries action, label and params', () => {
		expect(click({ action: 'export', label: 'Export', format: 'csv' })).toEqual({
			type: 'button_click',
			action: 'export',
			label: 'Export',
			params: { format: 'csv' },
		})
	})

	it('select_change carries name and value', () => {
		const onAction = vi.fn()
		renderNodes([componentNode('toggle', { name: 'dark', label: 'Dark' })], onAction)
		fireEvent.click(screen.getByRole('switch'))
		expect(onAction.mock.calls[0][0]).toEqual({
			type: 'select_change',
			action: 'change:dark',
			name: 'dark',
			value: true,
		})
	})

	it('link_click carries action, label and href', () => {
		const onAction = vi.fn()
		renderNodes(
			[componentNode('link', { action: 'open_url', label: 'Docs', url: 'https://x.dev' })],
			onAction,
		)
		fireEvent.click(screen.getByText('Docs'))
		expect(onAction.mock.calls[0][0]).toEqual({
			type: 'link_click',
			action: 'open_url',
			label: 'Docs',
			href: 'https://x.dev',
		})
	})
})
