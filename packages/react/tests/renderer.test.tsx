import {
	type ActionEvent,
	type ASTNode,
	createRegistry,
	defineComponent,
	generatePrompt,
} from '@mdocui/core'
import { fireEvent, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { z } from 'zod'
import type { MdocComponent } from '../src/component'
import { component } from '../src/component'
import type { ComponentProps } from '../src/context'
import { Renderer } from '../src/renderer'
import { useRenderer } from '../src/use-renderer'

describe('Renderer', () => {
	it('renders prose nodes as text', () => {
		const nodes: ASTNode[] = [{ type: 'prose', content: 'Hello world' }]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Hello world')).toBeDefined()
	})

	it('renders a button component', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'button',
				props: { action: 'continue', label: 'Click me' },
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Click me')).toBeDefined()
	})

	it('fires onAction when button is clicked', () => {
		const handler = vi.fn()
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'button',
				props: { action: 'continue', label: 'Go' },
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} onAction={handler} />)
		fireEvent.click(screen.getByText('Go'))

		expect(handler).toHaveBeenCalledOnce()
		const event: ActionEvent = handler.mock.calls[0][0]
		expect(event).toMatchObject({ type: 'button_click', action: 'continue', label: 'Go' })
	})

	it('disables buttons during streaming', () => {
		const handler = vi.fn()
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'button',
				props: { action: 'go', label: 'Click' },
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} onAction={handler} isStreaming />)
		fireEvent.click(screen.getByText('Click'))
		expect(handler).not.toHaveBeenCalled()
	})

	it('renders callout with children', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'callout',
				props: { type: 'info', title: 'Note' },
				children: [{ type: 'prose', content: 'Important info here' }],
				selfClosing: false,
			},
		]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Note')).toBeDefined()
		expect(screen.getByText('Important info here')).toBeDefined()
	})

	it('renders a table with data', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'table',
				props: {
					headers: ['Name', 'Value'],
					rows: [
						['Alpha', '100'],
						['Beta', '200'],
					],
				},
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Name')).toBeDefined()
		expect(screen.getByText('Alpha')).toBeDefined()
		expect(screen.getByText('200')).toBeDefined()
	})

	it('renders a stat component', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'stat',
				props: { label: 'Revenue', value: '$1.2M', change: '+12%', trend: 'up' },
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Revenue')).toBeDefined()
		expect(screen.getByText('$1.2M')).toBeDefined()
		expect(screen.getByText('+12%')).toBeDefined()
	})

	it('renders card with title and body', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'card',
				props: { title: 'Summary' },
				children: [{ type: 'prose', content: 'Card content' }],
				selfClosing: false,
			},
		]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Summary')).toBeDefined()
		expect(screen.getByText('Card content')).toBeDefined()
	})

	it('renders mixed prose and components', () => {
		const nodes: ASTNode[] = [
			{ type: 'prose', content: 'Here are the results:' },
			{
				type: 'component',
				name: 'chart',
				props: { type: 'bar', labels: ['A', 'B'], values: [10, 20] },
				children: [],
				selfClosing: true,
			},
			{ type: 'prose', content: 'What next?' },
			{
				type: 'component',
				name: 'button',
				props: { action: 'continue', label: 'More details' },
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Here are the results:')).toBeDefined()
		expect(screen.getByText('What next?')).toBeDefined()
		expect(screen.getByText('More details')).toBeDefined()
	})

	it('skips unknown component names gracefully', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'nonexistent',
				props: {},
				children: [],
				selfClosing: true,
			},
			{ type: 'prose', content: 'Still renders' },
		]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Still renders')).toBeDefined()
	})

	it('supports custom renderProse', () => {
		const nodes: ASTNode[] = [{ type: 'prose', content: '**bold**' }]
		render(<Renderer nodes={nodes} renderProse={(content, key) => <em key={key}>{content}</em>} />)
		expect(screen.getByText('**bold**').tagName).toBe('EM')
	})
})

describe('Component merging', () => {
	it('uses all defaults when no custom components are passed', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'button',
				props: { action: 'go', label: 'Default Button' },
				children: [],
				selfClosing: true,
			},
			{
				type: 'component',
				name: 'badge',
				props: { label: 'Status' },
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} />)
		expect(screen.getByText('Default Button')).toBeDefined()
		expect(screen.getByText('Status')).toBeDefined()
	})

	it('overrides one default component while keeping others', () => {
		function CustomButton({ props }: ComponentProps) {
			return <span data-testid="custom-button">{String(props.label)}-custom</span>
		}

		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'button',
				props: { action: 'go', label: 'Click' },
				children: [],
				selfClosing: true,
			},
			{
				type: 'component',
				name: 'badge',
				props: { label: 'Info' },
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} components={[component('button', CustomButton)]} />)

		// Custom button component is used
		expect(screen.getByTestId('custom-button')).toBeDefined()
		expect(screen.getByText('Click-custom')).toBeDefined()

		// Default badge component still works
		expect(screen.getByText('Info')).toBeDefined()
	})
})

describe('Child key uniqueness', () => {
	it('generates unique keys for children of same-type siblings', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'grid',
				props: { cols: 2 },
				children: [
					{
						type: 'component',
						name: 'card',
						props: { title: 'Card A' },
						children: [
							{
								type: 'component',
								name: 'stat',
								props: { label: 'Revenue', value: '$1M' },
								children: [],
								selfClosing: true,
							},
							{
								type: 'component',
								name: 'chart',
								props: { type: 'bar', labels: ['A'], values: [1] },
								children: [],
								selfClosing: true,
							},
						],
						selfClosing: false,
					},
					{
						type: 'component',
						name: 'card',
						props: { title: 'Card B' },
						children: [
							{
								type: 'component',
								name: 'chart',
								props: { type: 'bar', labels: ['B'], values: [2] },
								children: [],
								selfClosing: true,
							},
							{
								type: 'component',
								name: 'stat',
								props: { label: 'Orders', value: '500' },
								children: [],
								selfClosing: true,
							},
						],
						selfClosing: false,
					},
				],
				selfClosing: false,
			},
		]
		// Should render without React key warnings
		const { container } = render(<Renderer nodes={nodes} />)
		expect(container.querySelectorAll('[data-mdocui-card]').length).toBe(2)
		expect(container.querySelectorAll('[data-mdocui-stat]').length).toBe(2)
		expect(container.querySelectorAll('[data-mdocui-chart]').length).toBe(2)
	})

	it('generates unique keys for mixed prose and component children', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'card',
				props: { title: 'Mixed' },
				children: [
					{ type: 'prose', content: 'Intro text' },
					{
						type: 'component',
						name: 'stat',
						props: { label: 'X', value: '1' },
						children: [],
						selfClosing: true,
					},
					{ type: 'prose', content: 'Middle text' },
					{
						type: 'component',
						name: 'stat',
						props: { label: 'Y', value: '2' },
						children: [],
						selfClosing: true,
					},
				],
				selfClosing: false,
			},
		]
		const { container } = render(<Renderer nodes={nodes} />)
		expect(container.querySelectorAll('[data-mdocui-stat]').length).toBe(2)
		expect(screen.getByText('Intro text')).toBeDefined()
		expect(screen.getByText('Middle text')).toBeDefined()
	})
})

describe('Default prose rendering', () => {
	it('uses SimpleMarkdown when no renderProse is provided', () => {
		const nodes: ASTNode[] = [{ type: 'prose', content: 'Hello **bold** world' }]
		const { container } = render(<Renderer nodes={nodes} />)

		// SimpleMarkdown wraps content in [data-mdocui-prose]
		expect(container.querySelector('[data-mdocui-prose]')).toBeTruthy()
		// Bold text is rendered as <strong>
		const strong = container.querySelector('strong')
		expect(strong).toBeTruthy()
		expect(strong?.textContent).toBe('bold')
	})

	it('renderProse override replaces SimpleMarkdown completely', () => {
		const nodes: ASTNode[] = [{ type: 'prose', content: 'Hello **bold** world' }]
		const { container } = render(
			<Renderer
				nodes={nodes}
				renderProse={(content, key) => (
					<div key={key} data-testid="custom-prose">
						{content}
					</div>
				)}
			/>,
		)

		// Custom renderProse is used instead of SimpleMarkdown
		expect(screen.getByTestId('custom-prose')).toBeDefined()
		// Raw markdown is passed through, not parsed
		expect(screen.getByText('Hello **bold** world')).toBeDefined()
		// SimpleMarkdown's data attribute is not present
		expect(container.querySelector('[data-mdocui-prose]')).toBeNull()
	})
})

describe('open components while streaming', () => {
	function Live({
		text,
		streaming,
		components,
	}: {
		text: string
		streaming: boolean
		components?: MdocComponent[]
	}) {
		const r = useRenderer({ components })
		useEffect(() => {
			r.replaceContent(text, { streaming })
		}, [text, streaming, r.replaceContent])
		return (
			<Renderer nodes={r.nodes} meta={r.meta} isStreaming={r.isStreaming} components={components} />
		)
	}

	it('open card renders its children so far', () => {
		const { container } = render(<Live text={'{% card title="C" %}Hello there'} streaming />)
		expect(container.querySelector('[data-mdocui-card]')).toBeTruthy()
		expect(screen.getByText('Hello there')).toBeTruthy()
	})

	it('open form shows the shimmer, not the form', () => {
		const { container } = render(
			<Live text={'{% form name="f" %}{% input name="q" label="Q" /%}'} streaming />,
		)
		expect(container.querySelector('form')).toBeNull()
		expect(container.querySelector('[data-mdocui-shimmer][data-pending-tag="form"]')).toBeTruthy()
	})

	it('nested complete-only child shows skeleton inside progressive parent', () => {
		const { container } = render(
			<Live text={'{% card title="C" %}intro{% form name="f" %}'} streaming />,
		)
		const card = container.querySelector('[data-mdocui-card]') as HTMLElement
		expect(card).toBeTruthy()
		expect(card.textContent).toContain('intro')
		expect(card.querySelector('[data-mdocui-shimmer][data-pending-tag="form"]')).toBeTruthy()
		expect(container.querySelector('form')).toBeNull()
	})

	it('shows one shimmer while a child tag is half typed inside an open form', () => {
		const { container } = render(<Live text={'{% form name="f" %}{% input name="q'} streaming />)
		expect(container.querySelectorAll('[data-mdocui-shimmer]')).toHaveLength(1)
	})

	it('shows the placeholder for a tag still arriving inside the open component', () => {
		const { container } = render(<Live text={'{% card title="C" %}x{% chart '} streaming />)
		const card = container.querySelector('[data-mdocui-card]') as HTMLElement
		expect(card.querySelector('[data-mdocui-shimmer]')).not.toBeNull()
		expect(container.querySelectorAll('[data-mdocui-shimmer]')).toHaveLength(1)
	})

	it('isOpen is false once the stream is done', () => {
		const seen: boolean[] = []
		const Card = ({ isOpen, children }: ComponentProps) => {
			seen.push(isOpen)
			return <div>{children}</div>
		}
		const { rerender } = render(
			<Live text={'{% card title="C" %}x'} streaming components={[component('card', Card)]} />,
		)
		expect(seen.at(-1)).toBe(true)
		rerender(
			<Live
				text={'{% card title="C" %}x{% /card %}'}
				streaming={false}
				components={[component('card', Card)]}
			/>,
		)
		expect(seen.at(-1)).toBe(false)
	})
})

describe('component()', () => {
	const greeting = component(
		defineComponent({
			name: 'greeting',
			description: 'Greets someone',
			props: z.object({ who: z.string(), times: z.number().optional() }),
			children: 'none',
		}),
		({ props }) => {
			expectTypeOf(props.who).toEqualTypeOf<string>()
			return <p data-greeting>Hello {props.who}</p>
		},
	)

	it('custom component renders with typed props from one definition', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'greeting',
				props: { who: 'Ada' },
				children: [],
				selfClosing: true,
			},
		]
		const { container } = render(<Renderer nodes={nodes} components={[greeting]} />)
		expect(container.querySelector('[data-greeting]')?.textContent).toBe('Hello Ada')
	})

	it('custom component receives coerced props and defaults', () => {
		const counter = component(
			defineComponent({
				name: 'counter',
				description: 'A count',
				props: z.object({ n: z.coerce.number(), on: z.boolean().default(false) }),
				children: 'none',
			}),
			({ props }) => <p data-counter>{`${typeof props.n}:${props.n + 1}:${props.on}`}</p>,
		)
		const nodes: ASTNode[] = [
			{ type: 'component', name: 'counter', props: { n: '5' }, children: [], selfClosing: true },
		]
		const { container } = render(<Renderer nodes={nodes} components={[counter]} />)
		expect(container.querySelector('[data-counter]')?.textContent).toBe('number:6:false')
	})

	it('a quoted "false" flag leaves a button enabled', () => {
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'button',
				props: { action: 'go', label: 'Go', disabled: 'false' },
				children: [],
				selfClosing: true,
			},
		]
		render(<Renderer nodes={nodes} />)
		expect((screen.getByRole('button', { name: 'Go' }) as HTMLButtonElement).disabled).toBe(false)
	})

	it('custom component overrides a built-in of the same name', () => {
		const myStat = component(
			defineComponent({
				name: 'stat',
				description: 'Custom stat',
				props: z.object({ label: z.string(), value: z.string() }),
				children: 'none',
			}),
			({ props }) => <span data-my-stat>{`${props.label}=${props.value}`}</span>,
		)
		const nodes: ASTNode[] = [
			{
				type: 'component',
				name: 'stat',
				props: { label: 'A', value: '1' },
				children: [],
				selfClosing: true,
			},
		]
		const { container } = render(<Renderer nodes={nodes} components={[myStat]} />)
		expect(container.querySelector('[data-my-stat]')?.textContent).toBe('A=1')
		expect(createRegistry([myStat]).get('stat')?.description).toBe('Custom stat')
	})

	it('generatePrompt(createRegistry([custom])) lists the custom component', () => {
		const prompt = generatePrompt(createRegistry([greeting]))
		expect(prompt).toContain('greeting')
		expect(prompt).toContain('callout')
	})

	it('useRenderer parses custom tags without a registry argument', () => {
		function Live() {
			const r = useRenderer({ components: [greeting] })
			useEffect(() => r.replaceContent('{% greeting who="Lin" /%}'), [r.replaceContent])
			return <Renderer nodes={r.nodes} components={[greeting]} />
		}
		const { container } = render(<Live />)
		expect(container.querySelector('[data-greeting]')?.textContent).toBe('Hello Lin')
	})
})

describe('component() with a built-in name', () => {
	it('restyles a built-in by name, keeping its definition', () => {
		const MyCard = ({ props, children }: ComponentProps) => (
			<section data-my-card>
				{String(props.title)}
				{children}
			</section>
		)
		const nodes: ASTNode[] = [
			{ type: 'component', name: 'card', props: { title: 'T' }, children: [], selfClosing: false },
		]
		const { container } = render(
			<Renderer nodes={nodes} components={[component('card', MyCard)]} />,
		)
		expect(container.querySelector('[data-my-card]')?.textContent).toBe('T')
		expect(component('card', MyCard).definition.description).toBe(
			createRegistry().get('card')?.description,
		)
	})

	it('throws for a name that is not a built-in', () => {
		expect(() => component('nope', () => null)).toThrow(/nope/)
	})
})

describe('prop validation warnings', () => {
	const chartWithoutProps = (): ASTNode[] => [
		{ type: 'component', name: 'chart', props: {}, children: [], selfClosing: true },
	]

	it('warns once about invalid props after streaming, with the default registry', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
		const nodes = chartWithoutProps()
		const { rerender } = render(<Renderer nodes={nodes} />)
		rerender(<Renderer nodes={nodes} />)
		const calls = warn.mock.calls.filter((c) => String(c[0]).includes('<chart> invalid props'))
		expect(calls).toHaveLength(1)
		warn.mockRestore()
	})

	it('does not warn while streaming', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
		render(<Renderer nodes={chartWithoutProps()} isStreaming />)
		expect(warn.mock.calls.some((c) => String(c[0]).includes('invalid props'))).toBe(false)
		warn.mockRestore()
	})
})
