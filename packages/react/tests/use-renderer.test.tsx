import { StreamingParser } from '@mdocui/core'
import { act, renderHook } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Renderer } from '../src/renderer'
import { useRenderer } from '../src/use-renderer'

describe('useRenderer', () => {
	describe('push', () => {
		it('keeps fields apart when their slash is missing', async () => {
			const markup = '{% form name="f" %}{% input name="a" %}{% input name="b" %}{% /form %}'
			const { result } = renderHook(() => useRenderer())
			await act(async () => {
				result.current.push(markup)
				result.current.done()
			})
			const seeded = renderHook(() => useRenderer({ initialContent: markup })).result
			for (const { nodes, meta } of [result.current, seeded.current]) {
				expect(nodes).toMatchObject([
					{ name: 'form', children: [{ name: 'input' }, { name: 'input' }] },
				])
				expect(meta.errors).toEqual([])
			}
		})

		it('sets isStreaming=true on first push', async () => {
			const { result } = renderHook(() => useRenderer())

			await act(async () => {
				result.current.push('Hello world')
			})

			expect(result.current.isStreaming).toBe(true)
		})

		it('updates nodes after push via RAF', async () => {
			const { result } = renderHook(() => useRenderer())

			await act(async () => {
				result.current.push('Hello world')
			})

			expect(result.current.nodes.length).toBeGreaterThan(0)
		})

		it('done() flushes final state and clears isStreaming', async () => {
			const { result } = renderHook(() => useRenderer())

			await act(async () => {
				result.current.push('Hello {% stat label="Rev" value="$1M" /%}')
			})

			await act(async () => {
				result.current.done()
			})

			expect(result.current.isStreaming).toBe(false)
			expect(result.current.meta.isComplete).toBe(true)
			expect(result.current.nodes.length).toBeGreaterThan(0)
		})

		it('renders latest state when multiple pushes arrive in same frame', async () => {
			const { result } = renderHook(() => useRenderer())

			await act(async () => {
				result.current.push('Hello ')
				result.current.push('**world**')
				result.current.push(' how are you')
			})

			expect(result.current.nodes.length).toBeGreaterThan(0)
			const prose = result.current.nodes.find((n) => n.type === 'prose')
			// all three chunks must be present — verifies coalescing read latest parser state
			expect(prose?.content).toContain('Hello')
			expect(prose?.content).toContain('how are you')
		})
	})

	describe('replaceContent', () => {
		it('defaults to non-streaming (flush + isStreaming=false)', () => {
			const { result } = renderHook(() => useRenderer())

			act(() => {
				result.current.replaceContent('Hello {% stat label="Rev" value="$1M" /%}')
			})

			expect(result.current.isStreaming).toBe(false)
			expect(result.current.meta.isComplete).toBe(true)
			expect(result.current.nodes.length).toBeGreaterThan(0)
		})

		it('keeps isStreaming=true when streaming option is set', () => {
			const { result } = renderHook(() => useRenderer())

			act(() => {
				result.current.replaceContent('Hello {% stat label="Rev"', { streaming: true })
			})

			expect(result.current.isStreaming).toBe(true)
			expect(result.current.meta.pendingTag).toBe('stat')
		})

		it('sets pendingTag during streaming replaceContent for shimmer', () => {
			const { result } = renderHook(() => useRenderer())

			act(() => {
				result.current.replaceContent('Some text\n{% chart type="bar" labels=["A","B"]', {
					streaming: true,
				})
			})

			expect(result.current.isStreaming).toBe(true)
			expect(result.current.meta.pendingTag).toBe('chart')
			expect(result.current.meta.isComplete).toBe(false)
		})

		it('resolves after done() is called', () => {
			const { result } = renderHook(() => useRenderer())

			act(() => {
				result.current.replaceContent('Hello {% stat label="Rev" value="$1M" /%}', {
					streaming: true,
				})
			})

			expect(result.current.isStreaming).toBe(true)

			act(() => {
				result.current.done()
			})

			expect(result.current.isStreaming).toBe(false)
			expect(result.current.meta.isComplete).toBe(true)
		})

		it('reset() clears stuck streaming state', () => {
			const { result } = renderHook(() => useRenderer())

			act(() => {
				result.current.replaceContent('{% chart', { streaming: true })
			})

			expect(result.current.isStreaming).toBe(true)

			act(() => {
				result.current.reset()
			})

			expect(result.current.isStreaming).toBe(false)
			expect(result.current.nodes).toHaveLength(0)
		})

		it('supports multiple replaceContent calls with streaming (AG-UI pattern)', () => {
			const { result } = renderHook(() => useRenderer())

			// Simulate AG-UI deltas with accumulated content
			act(() => {
				result.current.replaceContent('Hello', { streaming: true })
			})
			expect(result.current.isStreaming).toBe(true)

			act(() => {
				result.current.replaceContent('Hello {% stat label="Rev"', { streaming: true })
			})
			expect(result.current.meta.pendingTag).toBe('stat')

			act(() => {
				result.current.replaceContent('Hello {% stat label="Rev" value="$1M" /%}', {
					streaming: true,
				})
			})
			// Tag is complete now but still streaming
			expect(result.current.isStreaming).toBe(true)

			act(() => {
				result.current.done()
			})
			expect(result.current.isStreaming).toBe(false)
			expect(result.current.nodes.some((n) => n.type === 'prose')).toBe(true)
			expect(result.current.nodes.some((n) => n.type === 'component' && n.name === 'stat')).toBe(
				true,
			)
		})
	})
})

describe('replaceContent with growing text', () => {
	afterEach(() => vi.restoreAllMocks())

	it('appending text writes only the new part', () => {
		const write = vi.spyOn(StreamingParser.prototype, 'write')
		const { result } = renderHook(() => useRenderer())
		act(() => result.current.replaceContent('Hello', { streaming: true }))
		act(() => result.current.replaceContent('Hello world', { streaming: true }))
		expect(write.mock.calls.map((c) => c[0])).toEqual(['Hello', ' world'])
		expect(result.current.nodes).toEqual([{ type: 'prose', content: 'Hello world' }])
	})

	it('re-parses when text diverges after a shared prefix', () => {
		const { result } = renderHook(() => useRenderer())
		act(() => result.current.replaceContent('Hello {% stat label="A"', { streaming: true }))
		act(() => result.current.replaceContent('Hello world', { streaming: true }))
		expect(result.current.nodes).toEqual([{ type: 'prose', content: 'Hello world' }])
		expect(result.current.meta.pendingTag).toBeUndefined()
	})

	it('re-parses when text gets shorter', () => {
		const { result } = renderHook(() => useRenderer())
		act(() => result.current.replaceContent('Hello world', { streaming: true }))
		act(() => result.current.replaceContent('Hi', { streaming: true }))
		expect(result.current.nodes).toEqual([{ type: 'prose', content: 'Hi' }])
	})

	it('re-parses after a finished message instead of appending to it', () => {
		const write = vi.spyOn(StreamingParser.prototype, 'write')
		const { result } = renderHook(() => useRenderer())
		act(() => result.current.replaceContent('Hello'))
		act(() => result.current.replaceContent('Hello again', { streaming: true }))
		expect(write.mock.calls.map((c) => c[0])).toEqual(['Hello', 'Hello again'])
		expect(result.current.nodes).toEqual([{ type: 'prose', content: 'Hello again' }])
	})

	it('re-parses after done() instead of appending to a flushed parser', () => {
		const { result } = renderHook(() => useRenderer())
		act(() => result.current.replaceContent('A {% stat label="R"', { streaming: true }))
		act(() => result.current.done())
		act(() => result.current.replaceContent('A {% stat label="R" value="1" /%}'))
		expect(result.current.nodes.some((n) => n.type === 'component' && n.name === 'stat')).toBe(true)
		expect(result.current.nodes.some((n) => n.type === 'prose' && n.content.includes('{%'))).toBe(
			false,
		)
	})

	it('finishes a streamed message by appending the rest', () => {
		const { result } = renderHook(() => useRenderer())
		act(() => result.current.replaceContent('A {% stat label="R"', { streaming: true }))
		act(() => result.current.replaceContent('A {% stat label="R" value="1" /%}'))
		expect(result.current.isStreaming).toBe(false)
		expect(result.current.nodes.some((n) => n.type === 'component' && n.name === 'stat')).toBe(true)
	})
})

describe('initial content', () => {
	it('renders initial content on the first render, including on the server', () => {
		function View() {
			const r = useRenderer({ initialContent: 'Hello {% stat label="A" value="1" /%}' })
			return <Renderer nodes={r.nodes} meta={r.meta} isStreaming={r.isStreaming} />
		}
		const html = renderToString(<View />)
		expect(html).toContain('Hello')
		expect(html).toContain('data-mdocui-stat')
	})

	it('streaming initial content shows open components and keeps appending', () => {
		const write = vi.spyOn(StreamingParser.prototype, 'write')
		const { result } = renderHook(() =>
			useRenderer({ initialContent: '{% card title="C" %}one', initialStreaming: true }),
		)
		expect(result.current.isStreaming).toBe(true)
		expect(result.current.nodes[0]).toMatchObject({ name: 'card', open: true })
		act(() => result.current.replaceContent('{% card title="C" %}one two', { streaming: true }))
		expect(write.mock.calls.map((c) => c[0])).toEqual(['{% card title="C" %}one', ' two'])
	})
})
