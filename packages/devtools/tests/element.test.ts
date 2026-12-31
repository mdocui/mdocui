import { createRegistry } from '@mdocui/core'
import { beforeEach, describe, expect, it } from 'vitest'
import type { MdocDevtoolsElement } from '../src'
import '../src'

let el: MdocDevtoolsElement
let root: ShadowRoot

beforeEach(() => {
	document.body.innerHTML = ''
	el = document.createElement('mdoc-devtools')
	document.body.append(el)
	root = el.shadowRoot as ShadowRoot
})

const field = (name: string) =>
	[...root.querySelectorAll('dl div')].find((d) => d.firstChild?.textContent === name)?.lastChild
		?.textContent
const rows = () => [...root.querySelectorAll('ul:not(.errors) li')]

describe('mdoc-devtools', () => {
	it('starts as a closed button, and keeps up with the reply while closed', () => {
		const panel = root.querySelector('details') as HTMLDetailsElement
		expect(panel.open).toBe(false)
		expect(panel.querySelector('summary')?.textContent).toBe('mdocUI devtools')
		el.push('Hi')
		expect(panel.contains(root.querySelector('.text'))).toBe(true)
	})

	it('shows prose, components, props and nesting', () => {
		el.push('Hi\n\n{% card title="Sales" %}{% stat label="A" value="1" /%}{% /card %}')
		el.done()
		expect(field('Status')).toBe('done')
		expect(field('Nodes')).toBe('2')
		expect(root.querySelector('.text')?.textContent).toBe('"Hi\\n\\n"')
		expect(root.querySelector('.body summary')?.textContent).toBe('card title="Sales"')
		expect(root.querySelector('.body details li')?.textContent).toBe('stat label="A" value="1"')
	})

	it('shows what is open and what is being read while streaming', () => {
		el.push('{% card title="Sales" %}Up{% stat label="A')
		expect(field('Status')).toBe('streaming')
		expect(field('Nodes')).toBe('1')
		expect(field('Open')).toBe('card')
		expect(field('Reading')).toBe('stat')
		expect(Number(field('Buffered'))).toBeGreaterThan(0)
		expect(root.querySelector('.body summary .open')).not.toBeNull()

		el.push('" value="1" /%}{% /card %}')
		expect(field('Open')).toBeUndefined()
		expect(field('Reading')).toBeUndefined()
		expect(root.querySelector('.open')).toBeNull()
	})

	it('keeps a collapsed row collapsed and focused as more arrives', () => {
		el.push('{% card title="Sales" %}Up')
		const details = root.querySelector('.body details') as HTMLDetailsElement
		const summary = root.querySelector('.body summary') as HTMLElement
		details.open = false
		summary.tabIndex = 0
		summary.focus()

		el.push(' again{% stat label="A" value="1" /%}')
		el.push('{% /card %}Bye')
		expect(root.querySelector('.body details')).toBe(details)
		expect(details.open).toBe(false)
		expect(root.activeElement).toBe(summary)
		expect(details.querySelector('.text')?.textContent).toBe('"Up again"')
		expect(rows()).toHaveLength(4)
	})

	it('ends on the same tree however the text is split', () => {
		const text =
			'A {% card title="x" %}b{% grid cols=2 %}{% stat label="A" value="1" /%}{% /grid %}{% /card %} c {% badge label="n" /%}'
		el.push(text)
		el.done()
		const whole = rows().map((r) => r.textContent)
		el.reset()
		for (const char of text) el.push(char)
		el.done()
		expect(rows().map((r) => r.textContent)).toEqual(whole)
	})

	it('takes the whole text so far, and keeps rows while it grows', () => {
		const text = 'Hi {% card title="x" %}Up{% stat label="A" value="1" /%}{% /card %}{% nope /%}'
		el.push(text)
		el.done()
		const whole = rows().map((r) => r.textContent)

		el.replaceContent(text.slice(0, 26), { streaming: true })
		const details = root.querySelector('.body details') as HTMLDetailsElement
		details.open = false
		expect(field('Status')).toBe('streaming')
		for (let i = 27; i <= text.length; i++) el.replaceContent(text.slice(0, i), { streaming: true })
		expect(root.querySelector('.body details')).toBe(details)
		expect(details.open).toBe(false)

		el.replaceContent(text)
		expect(field('Status')).toBe('done')
		expect(field('Errors')).toBe('1')
		expect(rows().map((r) => r.textContent)).toEqual(whole)
	})

	it('starts over when the text is different', () => {
		el.replaceContent('One {% nope /%}', { streaming: true })
		el.replaceContent('Two {% other /%}', { streaming: true })
		const errors = () => [...root.querySelectorAll('.errors li')].map((e) => e.textContent)
		expect(errors()).toEqual(['unknown_tag: Unknown component: other'])
		expect(rows().map((r) => r.textContent)).toEqual(['"Two "'])

		el.replaceContent('Two')
		el.replaceContent('Two more')
		expect(rows().map((r) => r.textContent)).toEqual(['"Two more"'])
		expect(errors()).toEqual([])
	})

	it('keeps collapsed rows for the same finished reply, and drops them for a new one', () => {
		const details = () => root.querySelector('.body details') as HTMLDetailsElement
		el.replaceContent('{% card title="A" %}one{% /card %}')
		details().open = false
		el.replaceContent('{% card title="A" %}one{% /card %}')
		expect(details().open).toBe(false)
		el.replaceContent('{% card title="B" %}two', { streaming: true })
		expect(details().open).toBe(true)
	})

	it('shows a number JSON has no form for', () => {
		el.push('{% stat label="A" value=Infinity /%}')
		expect(root.querySelector('.props')?.textContent).toBe(' label="A" value=Infinity')
	})

	it('shows wrong props beside the component, once it has closed', () => {
		const invalid = () => [...root.querySelectorAll('.invalid')].map((e) => e.textContent)
		el.push('{% card title=5 %}{% chart type="pizza" labels=["A"] values=[1] /%}{% stat label="A"')
		expect(invalid()).toEqual([expect.stringMatching(/^type: Invalid option/)])
		expect(field('Invalid props')).toBe('1')

		el.push(' value="1" /%}{% /card %}')
		expect(root.querySelector('.body summary .invalid')?.textContent).toMatch(/^title: /)
		expect(field('Invalid props')).toBe('2')
		expect(field('Errors')).toBe('0')
	})

	it('accepts a code-block whose code comes from its body', () => {
		el.push('{% code-block %}\nlet a')
		expect(field('Invalid props')).toBe('0')
		el.push(' = 1\n{% /code-block %}')
		expect(field('Invalid props')).toBe('0')
	})

	it('lists parse errors, and clears them on reset', () => {
		el.push('{% nope /%}{% card title="x" %}')
		el.done()
		const errors = [...root.querySelectorAll('.errors li')].map((e) => e.textContent)
		expect(errors).toEqual([
			'unknown_tag: Unknown component: nope',
			'unclosed: Tag "{% card %}" was never closed',
		])
		el.reset()
		expect(root.querySelectorAll('.errors li')).toHaveLength(0)
		expect(rows()).toHaveLength(0)
		expect(field('Status')).toBe('idle')
	})

	it('recognizes tags from the registry it is given', () => {
		const badge = createRegistry().get('badge')
		if (!badge) throw new Error('badge is a built-in')
		el.registry = createRegistry([{ ...badge, name: 'price' }])
		el.push('{% price label="9" /%}')
		expect(root.querySelector('.name')?.textContent).toBe('price')
		expect(field('Errors')).toBe('0')
	})

	it('shows model output as text, never as HTML', () => {
		el.push('<img src=x onerror=alert(1)>{% card title="<b>x</b>" %}a{% /card %}')
		el.done()
		expect(root.querySelector('img, b')).toBeNull()
	})
})

describe('position', () => {
	const corner = () => root.querySelectorAll('style')[1].textContent
	const select = () => root.querySelector('.position select') as HTMLSelectElement

	beforeEach(() => localStorage.clear())

	it('follows the attribute, and falls back to the bottom right', () => {
		expect(corner()).toBe(':host { bottom: 16px; right: 16px; }')
		el.setAttribute('position', 'top-left')
		expect(corner()).toBe(':host { top: 16px; left: 16px; }')
		expect(select().value).toBe('top-left')
		el.setAttribute('position', 'middle')
		expect(select().value).toBe('bottom-right')
	})

	it('remembers a corner picked in the panel, over the attribute', () => {
		select().value = 'bottom-left'
		select().dispatchEvent(new Event('change'))
		expect(corner()).toBe(':host { bottom: 16px; left: 16px; }')
		document.body.innerHTML = '<mdoc-devtools position="top-right"></mdoc-devtools>'
		root = document.querySelector('mdoc-devtools')?.shadowRoot as ShadowRoot
		expect(corner()).toBe(':host { bottom: 16px; left: 16px; }')
	})
})
