import { defineComponent } from '@mdocui/core'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

const weather = defineComponent({
	name: 'weather',
	description: 'Weather',
	props: z.object({}),
	children: 'none',
})

describe('development warnings', () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
	const warnings = () => warn.mock.calls.map(([message]) => message)
	// Each warning shows once, so every test starts with a fresh module
	const load = () => import('../src/index')

	beforeEach(() => {
		vi.resetModules()
		warn.mockClear()
	})
	afterEach(() => vi.unstubAllEnvs())

	it('says push() after done() is ignored, once', async () => {
		const { useRenderer } = await load()
		const { result } = renderHook(() => useRenderer())
		await act(async () => {
			result.current.push('a')
			result.current.done()
			result.current.push('')
		})
		expect(warnings()).toEqual([])
		await act(async () => {
			result.current.push('b')
			result.current.push('c')
		})
		expect(warnings()).toEqual([expect.stringContaining('Call reset() before each new reply')])
	})

	it('names a component missing from useRenderer or from Renderer', async () => {
		const { component, Renderer, useRenderer } = await load()
		const components = [component(weather, () => <p>sunny</p>)]
		function Chat({ hook, renderer }: { hook: boolean; renderer: boolean }) {
			const { nodes } = useRenderer({
				components: hook ? components : undefined,
				initialContent: '{% weather /%}',
			})
			return <Renderer nodes={nodes} components={renderer ? components : undefined} />
		}
		render(<Chat hook renderer />)
		expect(warnings()).toEqual([])
		render(<Chat hook={false} renderer />)
		expect(warnings()).toEqual([expect.stringContaining('Unknown component "weather"')])
		warn.mockClear()
		render(<Chat hook renderer={false} />)
		expect(warnings()).toEqual([expect.stringContaining('no component for "weather"')])
	})

	it('says when nothing handles a click, but not a field change', async () => {
		const { Renderer, useRenderer } = await load()
		function Chat() {
			const { nodes } = useRenderer({
				initialContent: '{% checkbox name="a" label="A" /%}{% button action="go" label="Go" /%}',
			})
			return <Renderer nodes={nodes} />
		}
		render(<Chat />)
		fireEvent.click(screen.getByRole('checkbox'))
		expect(warnings()).toEqual([])
		fireEvent.click(screen.getByRole('button'))
		expect(warnings()).toEqual([expect.stringContaining('Pass onAction')])
	})

	it('stays quiet in production', async () => {
		vi.stubEnv('NODE_ENV', 'production')
		const { unhandledAction } = await load()
		unhandledAction({ type: 'send', text: 'x' })
		expect(warnings()).toEqual([])
	})
})
