import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MdocDevtoolsElement } from '../src'
import '../src'

const REPLY = 'Hi {% card title="x" %}Up 📈{% stat label="A" value="1" /%}{% /card %}{% nope /%}'

let el: MdocDevtoolsElement
let root: ShadowRoot

beforeEach(() => {
	vi.useFakeTimers()
	document.body.innerHTML = ''
	el = document.createElement('mdoc-devtools')
	document.body.append(el)
	root = el.shadowRoot as ShadowRoot
})
afterEach(() => {
	vi.useRealTimers()
})

const button = (name: string) =>
	[...root.querySelectorAll('button')].find((b) => b.textContent === name) as HTMLButtonElement
const seek = () => root.querySelector('input') as HTMLInputElement
const progress = () => root.querySelector('fieldset > span')?.textContent
const field = (name: string) =>
	[...root.querySelectorAll('dl div')].find((d) => d.firstChild?.textContent === name)?.lastChild
		?.textContent
const errors = () => [...root.querySelectorAll('.errors li')].map((e) => e.textContent)
const tree = () => root.querySelector('ul[aria-label="Parsed nodes"]')?.textContent

function choose(name: string, value: string) {
	const select = root.querySelector(`select[name="${name}"]`) as HTMLSelectElement
	select.value = value
	select.dispatchEvent(new Event('change'))
}
function seekTo(position: number) {
	seek().value = String(position)
	seek().dispatchEvent(new Event('input'))
}
function show(reply: string) {
	el.push(reply)
	el.done()
}

describe('replay', () => {
	it('steps through the reply one chunk at a time and ends where the live reply did', () => {
		show(REPLY)
		const live = tree()
		choose('Chunk size', '1')
		const total = [...REPLY].length
		expect(progress()).toBe(`0 / ${total} chunks`)
		expect(field('Status')).toBe('idle')
		expect(tree()).toBe('')

		button('Step').click()
		button('Step').click()
		expect(tree()).toBe('"Hi"')
		expect(field('Status')).toBe('streaming')

		for (let i = 2; i < total; i++) button('Step').click()
		expect(progress()).toBe(`${total} / ${total} chunks`)
		expect(field('Status')).toBe('done')
		expect(tree()).toBe(live)
		expect(errors()).toEqual(['unknown_tag: Unknown component: nope'])
	})

	it('shows the same thing at a position reached forward or back', () => {
		show(REPLY)
		choose('Chunk size', '2')
		const max = Number(seek().max)
		const forward: string[] = []
		for (let i = 0; i <= max; i++) {
			seekTo(i)
			forward.push(`${tree()}|${errors()}|${root.querySelector('dl')?.textContent}`)
		}
		for (let i = max; i >= 0; i--) {
			seekTo(i)
			expect(`${tree()}|${errors()}|${root.querySelector('dl')?.textContent}`).toBe(forward[i])
		}
	})

	it('plays, pauses, and starts over from the end', () => {
		show(REPLY)
		button('Play').click()
		expect(progress()).toMatch(/^0 \//)
		vi.advanceTimersByTime(180)
		expect(progress()).toMatch(/^3 \//)
		button('Pause').click()
		vi.advanceTimersByTime(600)
		expect(progress()).toMatch(/^3 \//)

		button('Play').click()
		vi.advanceTimersByTime(60_000)
		expect(field('Status')).toBe('done')
		expect(vi.getTimerCount()).toBe(0)
		button('Play').click()
		expect(progress()).toMatch(/^0 \//)
	})

	it('stops playing when the panel is removed', () => {
		show(REPLY)
		button('Play').click()
		el.remove()
		vi.advanceTimersByTime(600)
		expect(progress()).toMatch(/^0 \//)
	})

	it('goes back to the live reply when more arrives, and locks until it ends', () => {
		show(REPLY)
		button('Play').click()
		el.push('More')
		vi.advanceTimersByTime(600)
		expect(field('Status')).toBe('streaming')
		expect(tree()).toContain('"More"')
		expect(errors()).toHaveLength(1)
		expect(root.querySelector('fieldset')?.disabled).toBe(true)
		expect(progress()).toBe('0 / 0 chunks')
		el.done()
		expect(root.querySelector('fieldset')?.disabled).toBe(false)
	})

	it('keeps the replay when the same finished reply is passed again', () => {
		el.replaceContent(REPLY)
		button('Step').click()
		el.replaceContent(REPLY)
		el.done()
		expect(progress()).toMatch(/^1 \//)
		el.replaceContent('Other')
		expect(tree()).toBe('"Other"')
	})

	it('replays the samples, and returns to the reply', () => {
		show(REPLY)
		const live = tree()
		choose('Replay', 'Open body')
		expect(progress()).toMatch(/^0 \//)
		seekTo(Number(seek().max) - 1)
		expect(field('Open')).toBe('callout')
		expect(errors()).toEqual([])
		button('Step').click()
		expect(errors()).toEqual(['unclosed: Tag "{% callout %}" was never closed'])

		choose('Replay', 'Split delimiters')
		seekTo(Number(seek().max))
		expect(field('Nodes')).toBe('3')
		expect(errors()).toEqual([])

		choose('Replay', 'This reply')
		expect(progress()).toBe(`0 / ${Math.ceil([...REPLY].length / 4)} chunks`)
		seekTo(Number(seek().max))
		expect(tree()).toBe(live)

		choose('Replay', 'Open body')
		el.replaceContent('12345678')
		expect(progress()).toBe('2 / 2 chunks')
	})

	it('has nothing to play before a reply arrives, and clears on reset', () => {
		el.replaceContent('')
		button('Play').click()
		expect(button('Play')).toBeDefined()
		expect(field('Status')).toBe('done')
		expect(progress()).toBe('0 / 0 chunks')
		show(REPLY)
		button('Step').click()
		el.reset()
		expect(tree()).toBe('')
		expect(errors()).toEqual([])
		expect(progress()).toBe('0 / 0 chunks')
	})
})
