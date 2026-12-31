import { afterEach, beforeEach, expect, it } from 'vitest'
import { defineMdocUI, type MdocUIElement } from '../src/index'

let el: MdocUIElement
beforeEach(() => {
	defineMdocUI()
	el = document.createElement('mdoc-ui')
	document.body.appendChild(el)
})
afterEach(() => el.remove())

const form = '{% form name="f" %}{% input name="a" /%}{% /form %}'

it.each([
	['a stray fence is dropped after it', ['\n```\n', '{% /card %}']],
	['a new component starts in the same chunk', ['{% card %}{% chart ty']],
	[
		'a new component starts later',
		['\n\nText', '{% card %}{% chart ty', 'pe="bar" /%}{% /card %}'],
	],
])('keeps typed text when %s', (_, chunks) => {
	el.push(form)
	const input = el.querySelector('input') as HTMLInputElement
	input.value = 'typed'
	for (const chunk of chunks) el.push(chunk)
	el.done()
	expect(el.querySelector('input')).toBe(input)
	expect(input.value).toBe('typed')
})

it('submits starting values', () => {
	let state: unknown
	el.addEventListener('mdocui:action', (e) => {
		state = (e as CustomEvent).detail.formState
	})
	el.markup =
		'{% form name="f" %}{% input name="day" type="date" value="2027-01-01" /%}{% input name="n" type="number" value=4 /%}{% textarea name="note" value="Hi" /%}{% select name="size" options=["S","M"] value="M" placeholder="Pick" /%}{% select name="other" options=["S"] value="XL" placeholder="Pick" /%}{% button action="submit:f" label="Go" /%}{% /form %}'
	el.querySelector('button')?.click()
	expect(state).toEqual({ day: '2027-01-01', n: '4', note: 'Hi', size: 'M', other: '' })
})

it('lets the keyboard reach code and tables that scroll', () => {
	el.markup = '{% code-block title="a.ts" code="x" /%}\n\n| A |\n| - |\n| 1 |'
	const names = [...el.querySelectorAll('[tabindex="0"]')].map((n) => n.getAttribute('aria-label'))
	expect(names).toEqual(['a.ts', 'Table'])
})

it('joins buttons around a dropped fence when a card arrives with it', () => {
	const button = (label: string) => `{% button action="send" label="${label}" /%}`
	const chunks = [`${button('A')}\n\`\`\`\n`, `${button('B')}\n\n{% card %}x{% /card %}`]
	for (const chunk of chunks) el.push(chunk)
	el.done()
	expect([...el.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['A', 'B'])
	expect(el.lastElementChild?.hasAttribute('data-mdocui-card')).toBe(true)
})

it('selects nothing when no value was given', () => {
	el.markup = '{% select name="t" options=["null","undefined"] placeholder="Pick" value=null /%}'
	expect(el.querySelector('select')?.value).toBe('')
})

it.each([
	['card', '{% card title="T" %}', '{% /card %}'],
	['grid', '{% grid cols=2 %}', '{% /grid %}'],
	['tab', '{% tabs labels=["A","B"] %}{% tab label="A" %}', '{% /tab %}{% /tabs %}'],
	[
		'tab in a card',
		'{% card %}{% tabs labels=["A"] %}{% tab label="A" %}',
		'{% /tab %}{% /tabs %}{% /card %}',
	],
])('keeps typed text and focus in a form inside a %s', (_, open, close) => {
	el.push(`${open}Hi${form}`)
	const input = el.querySelector('input') as HTMLInputElement
	input.value = 'typed'
	input.focus()
	for (const char of `More **text**{% badge label="b" /%}${close}\n\nBye`) {
		el.push(char)
		expect(document.activeElement).toBe(input)
	}
	el.done()
	expect(document.activeElement).toBe(input)
	expect(input.value).toBe('typed')
	expect(el.querySelector('[data-open]')).toBeNull()
	expect(el.textContent).toContain('More text')
})

it('stays on the chosen tab while another one arrives', () => {
	el.push(
		'{% tabs labels=["A","B"] %}{% tab label="A" %}one{% /tab %}{% tab label="B" %}{% button action="x" label="Go" /%}{% /tab %}',
	)
	const [a, b] = el.querySelectorAll<HTMLButtonElement>('[role="tab"]')
	b.click()
	el.push('{% /tabs %} text')
	expect(b.getAttribute('aria-selected')).toBe('true')
	a.click()
	el.done()
	b.click()
	expect(el.querySelector<HTMLButtonElement>('[data-mdocui-button]')?.disabled).toBe(false)
})

it('keeps typed text in a field written without its slash', () => {
	el.push('{% card %}{% textarea name="t" %}')
	const field = el.querySelector('textarea') as HTMLTextAreaElement
	field.value = 'typed'
	for (const chunk of [' more', ' text', '{% /card %}']) el.push(chunk)
	el.done()
	expect(el.querySelector('textarea')).toBe(field)
	expect(field.value).toBe('typed')
	expect(el.querySelector('[data-open]')).toBeNull()
})

it('picks up new class names and components while a container is open', () => {
	el.push('{% card %}{% badge label="z" /%}')
	el.classNames = { badge: 'k' }
	el.push('b')
	expect(el.querySelector('.k')?.textContent).toBe('z')
	const card = el.firstElementChild
	el.classNames = { badge: 'k' }
	el.push('c')
	expect(el.firstElementChild).toBe(card)
	el.components = { card: () => document.createElement('section') }
	el.push('d')
	expect(el.firstElementChild?.tagName).toBe('SECTION')
})

it('handles a custom component that returns a fragment', () => {
	const fragment = ({ slot }: { slot: Node | Node[] | null }) => {
		const out = document.createDocumentFragment()
		out.append('x', ...((slot as Node[]) ?? []))
		return out
	}
	el.components = { badge: fragment, callout: fragment }
	el.push(`{% card %}${form}`)
	const input = el.querySelector('input') as HTMLInputElement
	input.value = 'typed'
	for (const chunk of ['{% badge label="b" /%}', ' more', '{% /card %}']) el.push(chunk)
	expect(el.querySelector('input')).toBe(input)
	el.reset()
	for (const chunk of ['{% callout type="info" %}a', 'b', 'c', '{% /callout %}']) el.push(chunk)
	el.done()
	expect(el.textContent).toBe('xabc')
})

it('removes a component that renders nothing once it closes', () => {
	el.components = { card: ({ isOpen }) => (isOpen ? document.createElement('section') : null) }
	el.push('{% card %}a')
	expect(el.querySelector('section')).not.toBeNull()
	el.push('{% /card %}b')
	expect(el.querySelector('section')).toBeNull()
	expect(el.textContent).toBe('b')
})

it('goes back to the starting values when the form is reset', () => {
	el.markup =
		'{% form name="f" %}{% input name="a" value="1" /%}{% textarea name="b" value="hi" /%}{% select name="c" options=["S","M"] value="M" /%}{% checkbox name="d" label="D" checked=true /%}{% toggle name="e" label="E" checked=true /%}{% /form %}'
	const f = el.querySelector('form') as HTMLFormElement
	const values = () => [...new FormData(f).values()]
	const start = values()
	expect(start).toEqual(['1', 'hi', 'M', 'on', 'on'])
	f.reset()
	expect(values()).toEqual(start)
})
