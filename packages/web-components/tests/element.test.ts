import { createRegistry } from '@mdocui/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ACTION_EVENT, defineMdocUI, ERROR_EVENT, type MdocUIElement } from '../src/element'

defineMdocUI()

function create(): MdocUIElement {
	const el = document.createElement('mdoc-ui') as MdocUIElement
	document.body.appendChild(el)
	return el
}

beforeEach(() => {
	document.body.innerHTML = ''
})

describe('registration', () => {
	it('registers on import', () => {
		expect(customElements.get('mdoc-ui')).toBeDefined()
	})

	it('does not throw when defined twice', () => {
		expect(() => defineMdocUI()).not.toThrow()
		expect(() => defineMdocUI()).not.toThrow()
	})

	it('can register under another name', () => {
		defineMdocUI('my-mdoc')
		expect(customElements.get('my-mdoc')).toBeDefined()
	})
})

describe('rendering', () => {
	it('renders prose as elements, not markup', () => {
		const el = create()
		el.markup = 'Hello **world** with a [link](https://x.com)'
		expect(el.querySelector('strong')?.textContent).toBe('world')
		expect(el.querySelector('a')?.getAttribute('href')).toBe('https://x.com')
	})

	it('renders static components from the shared descriptions', () => {
		const el = create()
		el.markup = '{% callout type="warning" title="T" %}body{% /callout %}'
		const callout = el.querySelector('[data-mdocui-callout]')
		expect(callout).not.toBeNull()
		expect(callout?.getAttribute('role')).toBe('alert')
		expect(callout?.textContent).toContain('body')
	})

	it('renders nested components', () => {
		const el = create()
		el.markup =
			'{% card title="C" %}{% grid cols=2 %}{% stat label="A" value="1" /%}{% stat label="B" value="2" /%}{% /grid %}{% /card %}'
		expect(el.querySelectorAll('[data-mdocui-stat]')).toHaveLength(2)
		expect(el.querySelector('[data-mdocui-card]')).not.toBeNull()
		expect(el.querySelector('[data-mdocui-grid]')).not.toBeNull()
	})

	it('renders a chart with its data in the accessible label', () => {
		const el = create()
		el.markup = '{% chart type="bar" labels=["Jan","Feb"] values=[1,2] title="R" /%}'
		const label = el.querySelector('[role="img"]')?.getAttribute('aria-label') ?? ''
		expect(label).toContain('R')
		expect(label).toContain('Jan 1')
		expect(label).toContain('Feb 2')
	})

	it('draws a line chart as SVG', () => {
		const el = create()
		el.markup = '{% chart type="line" labels=["Jan","Feb"] values=[1,2] /%}'
		const line = el.querySelector('[data-mdocui-chart-line] polyline')
		expect(line?.namespaceURI).toBe('http://www.w3.org/2000/svg')
		expect(line?.getAttribute('points')).toBe('50,50 100,25')
	})

	it('never turns markup in prose into elements', () => {
		const el = create()
		el.markup = 'a <img src=x onerror=alert(1)> b'
		expect(el.querySelector('img')).toBeNull()
		expect(el.textContent).toContain('<img src=x onerror=alert(1)>')
	})

	it('drops links with an unsafe scheme', () => {
		const el = create()
		el.markup = 'see [x](javascript:alert(1))'
		expect(el.querySelector('a')).toBeNull()
		expect(el.textContent).toContain('x')
	})
})

describe('streaming', () => {
	it('produces the same DOM however the input is chunked', () => {
		const markup =
			'Intro **text**\n\n{% card title="C" %}{% stat label="A" value="1" /%}{% /card %}\n\nAfter.'
		const whole = create()
		whole.markup = markup
		const expected = whole.innerHTML

		for (const size of [1, 2, 3, 5, 17]) {
			document.body.innerHTML = ''
			const el = create()
			for (let i = 0; i < markup.length; i += size) el.push(markup.slice(i, i + size))
			el.done()
			expect(el.innerHTML, `chunk size ${size}`).toBe(expected)
		}
	})

	it('produces the same DOM for id-bearing components however it is chunked', () => {
		// ids are unique per instance, so normalise them first. Structure is what
		// has to match, not the counter.
		const strip = (html: string) => html.replace(/mdocui-[a-z]+-\d+/g, 'ID')
		const markup =
			'{% form name="f" %}{% input name="email" label="Email" /%}{% select name="p" label="Plan" options=["a","b"] /%}{% /form %}{% tabs labels=["One","Two"] %}{% tab label="One" %}x{% /tab %}{% tab label="Two" %}y{% /tab %}{% /tabs %}'

		const whole = create()
		whole.markup = markup
		const expected = strip(whole.innerHTML)

		for (const size of [1, 2, 3, 5, 17]) {
			const el = create()
			for (let i = 0; i < markup.length; i += size) el.push(markup.slice(i, i + size))
			el.done()
			expect(strip(el.innerHTML), `chunk size ${size}`).toBe(expected)
		}
	})

	it('keeps what the user typed when the stream ends', () => {
		const el = create()
		el.push('{% form name="f" %}{% input name="email" label="Email" /%}{% /form %}')
		const input = el.querySelector('input') as HTMLInputElement
		input.value = 'typed before the end'
		input.focus()

		el.done()

		// same element, same value, still focused: done() must not rebuild it
		expect(el.querySelector('input')).toBe(input)
		expect((el.querySelector('input') as HTMLInputElement).value).toBe('typed before the end')
		expect(document.activeElement).toBe(input)
	})

	it('re-enables stream-disabled controls without rebuilding them', () => {
		const el = create()
		el.push('{% toggle name="n" label="L" /%}')
		const toggle = el.querySelector('input') as HTMLInputElement
		expect(toggle.disabled).toBe(true)

		el.done()

		expect(el.querySelector('input')).toBe(toggle)
		expect(toggle.disabled).toBe(false)
		expect(toggle.hasAttribute('aria-disabled')).toBe(false)
	})

	it('leaves a control disabled by its own prop disabled', () => {
		const el = create()
		el.markup = '{% button action="a" label="L" disabled=true /%}'
		expect((el.querySelector('button') as HTMLButtonElement).disabled).toBe(true)
	})

	it('leaves already-rendered nodes alone as more arrives', () => {
		const el = create()
		el.push('{% divider /%}')
		const first = el.firstElementChild
		el.push('\n\nmore prose')
		el.push('\n\n{% divider /%}')
		el.done()
		// the first divider is the same element object, not a rebuilt one
		expect(el.firstElementChild).toBe(first)
	})

	it('enables controls once the stream ends', () => {
		const el = create()
		el.push('{% toggle name="n" label="L" /%}')
		expect(el.querySelector('input')?.disabled).toBe(true)
		el.done()
		expect(el.querySelector('input')?.disabled).toBe(false)
	})

	it('clears on reset', () => {
		const el = create()
		el.markup = '{% divider /%}'
		expect(el.children.length).toBeGreaterThan(0)
		el.reset()
		expect(el.children.length).toBe(0)
	})
})

describe('actions', () => {
	it('emits a bubbling action event on click', () => {
		const el = create()
		el.markup = '{% button action="go" label="Go" /%}'
		const seen = vi.fn()
		document.addEventListener(ACTION_EVENT, seen)
		el.querySelector('button')?.click()
		expect(seen).toHaveBeenCalledTimes(1)
		const detail = seen.mock.calls[0][0].detail
		expect(detail.action).toBe('go')
		expect(detail.type).toBe('button_click')
		document.removeEventListener(ACTION_EVENT, seen)
	})

	it('clicking a button inside a form fires one form_submit with the form state', () => {
		const el = create()
		el.markup =
			'{% form name="f" %}{% input name="q" label="Q" /%}{% button label="Go" action="go" /%}{% /form %}'
		const events: CustomEvent[] = []
		el.addEventListener(ACTION_EVENT, (e) => events.push(e as CustomEvent))
		const input = el.querySelector('input') as HTMLInputElement
		input.value = 'hi'
		;(el.querySelector('button') as HTMLButtonElement).click()

		expect(events).toHaveLength(1)
		expect(events[0].detail.type).toBe('form_submit')
		expect(events[0].detail.formState).toEqual({ q: 'hi' })
	})

	it('a standalone button inside a host page form still emits button_click', () => {
		const host = document.createElement('form')
		const onHostSubmit = vi.fn((e: Event) => e.preventDefault())
		host.addEventListener('submit', onHostSubmit)
		const el = document.createElement('mdoc-ui') as MdocUIElement
		host.appendChild(el)
		document.body.appendChild(host)
		el.markup = '{% button label="Go" action="go" /%}'
		const events: CustomEvent[] = []
		el.addEventListener(ACTION_EVENT, (e) => events.push(e as CustomEvent))
		;(el.querySelector('button') as HTMLButtonElement).click()

		expect(onHostSubmit).not.toHaveBeenCalled()
		expect(events.map((e) => e.detail.type)).toEqual(['button_click'])
		host.remove()
	})

	it('buttons in an mdocUI form are real submit buttons', () => {
		const el = create()
		el.markup =
			'{% form name="f" %}{% input name="q" label="Q" /%}{% button label="Go" action="go" /%}{% /form %}'
		expect((el.querySelector('button') as HTMLButtonElement).type).toBe('submit')
	})

	it('emits form state on submit', () => {
		const el = create()
		el.markup = '{% form name="f" %}{% input name="email" label="Email" /%}{% /form %}'
		const seen = vi.fn()
		el.addEventListener(ACTION_EVENT, seen)
		const input = el.querySelector('input') as HTMLInputElement
		input.value = 'a@b.com'
		el.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }))
		expect(seen).toHaveBeenCalled()
		expect(seen.mock.calls[0][0].detail.formState).toEqual({ email: 'a@b.com' })
	})

	it('reports a failing component without losing the rest', () => {
		const el = create()
		el.components = {
			badge: () => {
				throw new Error('boom')
			},
		}
		const seen = vi.fn()
		el.addEventListener(ERROR_EVENT, seen)
		el.markup = '{% badge label="x" /%}{% divider /%}'
		expect(seen).toHaveBeenCalledTimes(1)
		expect(seen.mock.calls[0][0].detail.componentName).toBe('badge')
		expect(el.querySelector('[data-mdocui-divider]')).not.toBeNull()
	})
})

describe('accessibility', () => {
	it('gives each control a unique id even when names collide', () => {
		const el = create()
		el.markup = '{% input name="email" label="A" /%}{% input name="email" label="B" /%}'
		const ids = Array.from(el.querySelectorAll('input')).map((i) => i.id)
		expect(ids).toHaveLength(2)
		expect(ids[0]).not.toBe(ids[1])
	})

	it('points every label at an existing control', () => {
		const el = create()
		el.markup = '{% input name="a" label="A" /%}{% select name="b" label="B" options=["x"] /%}'
		for (const label of Array.from(el.querySelectorAll('label[for]'))) {
			expect(el.querySelector(`#${CSS.escape(label.getAttribute('for') as string)}`)).not.toBeNull()
		}
	})

	it('implements the tab pattern with a roving tab stop', () => {
		const el = create()
		el.markup =
			'{% tabs labels=["One","Two"] %}{% tab label="One" %}first{% /tab %}{% tab label="Two" %}second{% /tab %}{% /tabs %}'
		const tabsEls = Array.from(el.querySelectorAll('[role="tab"]')) as HTMLElement[]
		expect(tabsEls).toHaveLength(2)
		expect(tabsEls[0].getAttribute('aria-selected')).toBe('true')
		expect(tabsEls[0].tabIndex).toBe(0)
		expect(tabsEls[1].tabIndex).toBe(-1)

		const tablist = el.querySelector('[role="tablist"]') as HTMLElement
		expect(tablist.getAttribute('aria-orientation')).toBe('horizontal')
		tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
		expect(tabsEls[1].getAttribute('aria-selected')).toBe('true')
		tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
		expect(tabsEls[0].getAttribute('aria-selected')).toBe('true')
	})

	it('shows the right panel when line breaks sit between the tabs', () => {
		const el = create()
		el.markup =
			'{% tabs labels=["One","Two"] %}\n{% tab label="One" %}\nfirst\n{% /tab %}\n{% tab label="Two" %}\nsecond\n{% /tab %}\n{% /tabs %}'
		const panel = el.querySelector('[role="tabpanel"]') as HTMLElement
		expect(panel.textContent).toContain('first')
		;(el.querySelectorAll('[role="tab"]')[1] as HTMLElement).click()
		expect(panel.textContent).toContain('second')
	})

	it('keeps line breaks out of stack cells', () => {
		const el = create()
		el.markup =
			'{% stack direction="horizontal" %}\n{% badge label="a" /%}\n{% badge label="b" /%}\n{% /stack %}'
		const stack = el.querySelector('[data-mdocui-stack]') as HTMLElement
		expect(stack.children).toHaveLength(2)
		expect(stack.querySelector('[data-mdocui-prose]')).toBeNull()
	})

	it('takes a submitted form out of the tab order', () => {
		const el = create()
		el.markup = '{% form name="f" %}{% input name="a" label="A" /%}{% /form %}'
		const formEl = el.querySelector('form') as HTMLFormElement
		formEl.dispatchEvent(new Event('submit', { cancelable: true }))
		expect(formEl.hasAttribute('inert')).toBe(true)
		expect(formEl.getAttribute('aria-hidden')).toBe('true')
	})

	it('marks table headers as column headers', () => {
		const el = create()
		el.markup = '{% table headers=["A","B"] rows=[["1","2"]] /%}'
		const ths = Array.from(el.querySelectorAll('th'))
		expect(ths).toHaveLength(2)
		for (const th of ths) expect(th.getAttribute('scope')).toBe('col')
	})
})

describe('prose structure matches the react renderer', () => {
	it('wraps blocks in a div, not a span', () => {
		const el = create()
		el.markup = 'A paragraph.\n\n- one\n- two'
		const wrapper = el.querySelector('[data-mdocui-prose]') as HTMLElement
		// a span holding a <p> or a <ul> is invalid HTML
		expect(wrapper.tagName).toBe('DIV')
		expect(wrapper.querySelector('p')).not.toBeNull()
		expect(wrapper.querySelector('ul')).not.toBeNull()
	})

	it('uses a span when there are no blocks', () => {
		const el = create()
		el.markup = '   '
		const wrapper = el.querySelector('[data-mdocui-prose]') as HTMLElement
		expect(wrapper?.tagName).toBe('SPAN')
	})

	it('turns a newline inside a paragraph into a line break', () => {
		const el = create()
		el.markup = 'first line\nsecond line'
		const p = el.querySelector('p') as HTMLElement
		expect(p.querySelectorAll('br')).toHaveLength(1)
		expect(p.textContent).toBe('first linesecond line')
	})

	it('carries the same block spacing as the react renderer', () => {
		const el = create()
		el.markup = 'text\n\n- a'
		expect((el.querySelector('p') as HTMLElement).style.margin).toBe('0.25em 0px')
		const list = el.querySelector('ul') as HTMLElement
		expect(list.style.margin).toBe('0.25em 0px')
		expect(list.style.paddingLeft).toBe('1.5em')
	})

	it('marks the wrapper the same way', () => {
		const el = create()
		el.markup = 'hello'
		expect(el.querySelector('[data-mdocui-prose]')?.getAttribute('data-mdocui-prose')).toBe('true')
	})
})

describe('button rows', () => {
	it('groups consecutive buttons into one row', () => {
		const el = create()
		el.markup = '{% button action="a" label="A" /%}\n\n{% button action="b" label="B" /%}'
		const rows = el.querySelectorAll('[data-mdocui-button-row]')
		expect(rows).toHaveLength(1)
		expect(rows[0].querySelectorAll('button')).toHaveLength(2)
	})

	it('starts a new row after other content', () => {
		const el = create()
		el.markup =
			'{% button action="a" label="A" /%}\n\ntext between\n\n{% button action="b" label="B" /%}'
		expect(el.querySelectorAll('[data-mdocui-button-row]')).toHaveLength(2)
	})

	it('does not wrap a button nested inside another component', () => {
		const el = create()
		el.markup = '{% card title="C" %}{% button action="a" label="A" /%}{% /card %}'
		expect(el.querySelectorAll('[data-mdocui-button-row]')).toHaveLength(0)
		expect(el.querySelectorAll('button')).toHaveLength(1)
	})

	it('grows the row as more buttons stream in', () => {
		const el = create()
		el.push('{% button action="a" label="A" /%}')
		expect(el.querySelectorAll('[data-mdocui-button-row] button')).toHaveLength(1)
		el.push('\n\n{% button action="b" label="B" /%}')
		el.done()
		const rows = el.querySelectorAll('[data-mdocui-button-row]')
		expect(rows).toHaveLength(1)
		expect(rows[0].querySelectorAll('button')).toHaveLength(2)
	})
})

describe('host layout', () => {
	it('lays out top-level blocks as a spaced column, like the react root', () => {
		const el = create()
		el.markup = 'a\n\n{% divider /%}'
		expect(el.style.display).toBe('flex')
		expect(el.style.flexDirection).toBe('column')
		expect(el.style.gap).toBe('8px')
		expect(el.getAttribute('data-mdocui')).toBe('true')
	})

	it('leaves the host alone if the page already styled it', () => {
		const el = document.createElement('mdoc-ui') as MdocUIElement
		el.setAttribute('style', 'display: grid')
		document.body.appendChild(el)
		el.markup = 'a'
		expect(el.style.display).toBe('grid')
	})
})

describe('streaming without flicker', () => {
	it('keeps the same element while the tail grows', () => {
		const el = create()
		el.push('Some prose that ')
		const first = el.firstElementChild
		const firstP = el.querySelector('p')
		el.push('keeps on ')
		el.push('growing as it streams.')
		el.done()
		// same nodes, updated in place, not rebuilt
		expect(el.firstElementChild).toBe(first)
		expect(el.querySelector('p')).toBe(firstP)
		expect(el.textContent).toContain('keeps on growing as it streams.')
	})

	it('does not remove nodes while the tail grows', () => {
		const el = create()
		el.push('one ')
		let removed = 0
		const obs = new MutationObserver((records) => {
			for (const r of records) removed += r.removedNodes.length
		})
		obs.observe(el, { childList: true, subtree: true, characterData: true })
		el.push('two ')
		el.push('three')
		el.done()
		obs.disconnect()
		expect(removed).toBe(0)
	})

	it('preserves a text selection inside the growing tail', () => {
		const el = create()
		el.push('hello world ')
		const p = el.querySelector('p') as HTMLElement
		const textNode = p.firstChild as Text
		el.push('and more text')
		el.done()
		// the very same text node survived, so a selection anchored in it would too
		expect(el.querySelector('p')?.firstChild).toBe(textNode)
	})

	it('keeps a streamed component working once it closes', () => {
		const el = create()
		const doc =
			'{% tabs labels=["One","Two","Three"] %}{% tab label="One" %}first{% /tab %}{% tab label="Two" %}second{% /tab %}{% tab label="Three" %}third{% /tab %}{% /tabs %}'
		for (const c of doc) el.push(c)
		el.done()
		const tabsEls = Array.from(el.querySelectorAll('[role="tab"]')) as HTMLElement[]
		const shown = () =>
			Array.from(el.querySelectorAll('[role="tabpanel"]'))
				.filter((p) => !(p as HTMLElement).hidden)
				.map((p) => p.textContent)
		tabsEls[2].click()
		expect(shown()).toEqual(['third'])
		tabsEls[0].click()
		expect(shown()).toEqual(['first'])
	})

	it('still replaces when the tag actually changes', () => {
		const el = create()
		el.push('plain text')
		const before = el.firstElementChild?.tagName
		el.push('\n\n- now a list')
		el.done()
		expect(before).toBe('DIV')
		expect(el.querySelector('ul')).not.toBeNull()
	})
})

describe('pending component placeholder', () => {
	it('shows it inside the open component the tag is arriving in', () => {
		const el = create()
		el.push('{% card title="C" %}x')
		el.push('{% chart ')
		const card = el.querySelector('[data-mdocui-card]') as HTMLElement
		expect(card.querySelector('[data-mdocui-shimmer]')).not.toBeNull()
		expect(el.querySelectorAll('[data-mdocui-shimmer]')).toHaveLength(1)
		el.push('type="bar" labels=["a"] values=[1] /%}more{% /card %}')
		el.done()
		expect(el.querySelectorAll('[data-mdocui-shimmer]')).toHaveLength(0)
	})

	it('shows a placeholder while a tag name is arriving', () => {
		const el = create()
		el.push('{% chart ')
		expect(el.querySelector('[data-mdocui-shimmer]')).not.toBeNull()
		expect(el.querySelector('[data-mdocui-shimmer]')?.getAttribute('data-pending-tag')).toBe(
			'chart',
		)
	})

	it('shows an open body as it streams instead of a placeholder', () => {
		const el = create()
		el.push('{% card title="C" %}')
		expect(el.querySelector('[data-mdocui-card]')).not.toBeNull()
		el.push('some body text that goes on')
		expect(el.querySelector('[data-mdocui-card]')?.textContent).toContain('some body text')
		expect(el.querySelector('[data-mdocui-shimmer]')).toBeNull()
	})

	it('nests open bodies inside each other', () => {
		const el = create()
		el.push('{% card title="C" %}{% grid cols=2 %}')
		expect(el.querySelector('[data-mdocui-card] [data-open="true"]')).not.toBeNull()
	})

	it('removes the placeholder once everything closes', () => {
		const el = create()
		el.push('{% card title="C" %}{% chart ')
		expect(el.querySelector('[data-mdocui-shimmer]')).not.toBeNull()
		el.push('type="bar" labels=["A"] values=[1] /%}{% /card %}')
		el.done()
		expect(el.querySelector('[data-mdocui-shimmer]')).toBeNull()
	})

	it('keeps the placeholder last so finished content stays above it', () => {
		const el = create()
		el.push('intro text\n\n{% chart ')
		expect(el.lastElementChild?.getAttribute('data-mdocui-shimmer')).toBe('true')
	})
})

describe('open components while streaming', () => {
	it('open card renders its children so far', () => {
		const el = create()
		el.push('{% card title="C" %}Hello there')
		const card = el.querySelector('[data-mdocui-card]') as HTMLElement
		expect(card).toBeTruthy()
		expect(card.getAttribute('data-open')).toBe('true')
		expect(card.textContent).toContain('Hello there')
	})

	it('open form shows the shimmer, not the form', () => {
		const el = create()
		el.push('{% form name="f" %}{% input name="q" label="Q" /%}')
		expect(el.querySelector('form')).toBeNull()
		expect(el.querySelectorAll('[data-mdocui-shimmer][data-pending-tag="form"]')).toHaveLength(1)
	})

	it('nested complete-only child shows skeleton inside progressive parent', () => {
		const el = create()
		el.push('{% card title="C" %}intro{% form name="f" %}{% input name="q')
		const card = el.querySelector('[data-mdocui-card]') as HTMLElement
		expect(card.textContent).toContain('intro')
		expect(card.querySelector('[data-mdocui-shimmer][data-pending-tag="form"]')).toBeTruthy()
		expect(el.querySelectorAll('[data-mdocui-shimmer]')).toHaveLength(1)
		expect(el.querySelector('form')).toBeNull()
	})

	it('drops data-open once the stream is done', () => {
		const el = create()
		el.push('{% card title="C" %}x')
		el.push('{% /card %}')
		el.done()
		const card = el.querySelector('[data-mdocui-card]') as HTMLElement
		expect(card.hasAttribute('data-open')).toBe(false)
		expect(el.querySelectorAll('[data-mdocui-card]')).toHaveLength(1)
	})
})

describe('typed action events', () => {
	const capture = (markup: string, act: (el: HTMLElement) => void) => {
		const el = create()
		el.markup = markup
		const events: unknown[] = []
		el.addEventListener(ACTION_EVENT, (e) => events.push((e as CustomEvent).detail))
		act(el)
		return events
	}

	it('send button posts its label', () => {
		const events = capture('{% button action="send" label="Show Q4" /%}', (el) =>
			el.querySelector('button')?.click(),
		)
		expect(events).toEqual([{ type: 'send', text: 'Show Q4' }])
	})

	it('send button ignores a message prop, so it posts only what the user sees', () => {
		let title: boolean | undefined
		const events = capture(
			'{% button action="send" label="Yes" message="Yes, delete everything" /%}',
			(el) => {
				const button = el.querySelector('button')
				title = button?.hasAttribute('title')
				button?.click()
			},
		)
		expect(events).toEqual([{ type: 'send', text: 'Yes' }])
		expect(title).toBe(false)
	})

	it('button_click carries action, label and params', () => {
		const events = capture('{% button action="export" label="Export" format="csv" /%}', (el) =>
			el.querySelector('button')?.click(),
		)
		expect(events).toEqual([
			{ type: 'button_click', action: 'export', label: 'Export', params: { format: 'csv' } },
		])
	})

	it('select_change carries name and value', () => {
		const events = capture('{% select name="r" label="R" options=["a","b"] /%}', (el) => {
			const s = el.querySelector('select') as HTMLSelectElement
			s.value = 'b'
			s.dispatchEvent(new Event('change'))
		})
		expect(events).toEqual([{ type: 'select_change', action: 'change:r', name: 'r', value: 'b' }])
	})

	it('link_click carries action, label and href', () => {
		const events = capture('{% link action="open_url" label="Docs" url="https://x.dev" /%}', (el) =>
			(el.querySelector('a') as HTMLAnchorElement).click(),
		)
		expect(events).toEqual([
			{ type: 'link_click', action: 'open_url', label: 'Docs', href: 'https://x.dev' },
		])
	})

	it('form_submit carries formName and formState only', () => {
		const events = capture(
			'{% form name="f" action="save" %}{% input name="q" label="Q" /%}{% /form %}',
			(el) => (el.querySelector('form') as HTMLFormElement).requestSubmit(),
		)
		expect(events).toEqual([
			{ type: 'form_submit', action: 'save', formName: 'f', formState: { q: '' } },
		])
	})
})

describe('props', () => {
	it('a required checkbox blocks the form until it is ticked', () => {
		const el = create()
		el.markup =
			'{% form name="f" %}{% checkbox name="ok" label="I agree" required=true /%}{% button action="submit:f" label="Go" /%}{% /form %}'
		const onAction = vi.fn()
		el.addEventListener(ACTION_EVENT, (e) => onAction((e as CustomEvent).detail.type))
		const submit = el.querySelector('button') as HTMLButtonElement
		submit.click()
		expect(onAction).not.toHaveBeenCalled()
		;(el.querySelector('input') as HTMLInputElement).click()
		submit.click()
		expect(onAction.mock.calls.flat()).toEqual(['select_change', 'form_submit'])
	})

	it('a quoted "false" flag leaves a button enabled', () => {
		const el = create()
		el.markup = '{% button label="Go" disabled="false" /%}'
		expect((el.querySelector('button') as HTMLButtonElement).disabled).toBe(false)
	})

	it('a button streamed in looks enabled once the stream ends', () => {
		const el = create()
		el.push('{% button label="Go" action="go" /%}')
		el.done()
		const button = el.querySelector('button') as HTMLButtonElement
		expect(button.disabled).toBe(false)
		expect(button.hasAttribute('data-disabled')).toBe(false)
		expect(button.style.opacity).toBe('1')
		expect(button.style.cursor).toBe('pointer')
	})

	it('skips a component with invalid props when the registry does not coerce', () => {
		const el = create()
		el.registry = createRegistry([], { coerce: false })
		el.markup = 'before{% progress value="lots" /%}after'
		expect(el.querySelector('[role="progressbar"]')).toBeNull()
		expect(el.textContent).toContain('after')
	})
})

describe('fields written without their slash', () => {
	const markup =
		'{% form name="f" %}{% input name="a" %}{% toggle name="b" label="B" %}{% button action="submit:f" label="Go" /%}{% /form %}{% divider %}after {% stat label="S" value="1" %} end'

	// Field ids are unique to each element
	const html = (el: Element) => el.innerHTML.replace(/ (id|for)="[^"]*"/g, '')

	it('renders every one, streamed or not', () => {
		const whole = create()
		whole.markup = markup
		expect(whole.querySelectorAll('form input')).toHaveLength(2)
		expect(whole.querySelectorAll('form button[type="submit"]').length).toBeGreaterThan(0)
		expect(whole.textContent).toContain('after')
		expect(whole.textContent).toContain('end')
		for (const size of [1, 7, 40]) {
			const el = create()
			for (let i = 0; i < markup.length; i += size) el.push(markup.slice(i, i + size))
			el.done()
			expect(html(el), `chunk ${size}`).toBe(html(whole))
		}
	})
})

describe('date input', () => {
	it('keeps its limits and submits the chosen date', () => {
		const el = create()
		const events: unknown[] = []
		el.addEventListener('mdocui:action', (e) => events.push((e as CustomEvent).detail))
		el.markup =
			'{% form name="f" %}{% input name="day" type="date" min="2027-01-01" /%}{% button action="submit:f" label="Go" /%}{% /form %}'
		const input = el.querySelector('input') as HTMLInputElement
		expect(input.type).toBe('date')
		expect(input.min).toBe('2027-01-01')
		input.value = '2027-01-15'
		el.querySelector('button')?.click()
		expect(events).toMatchObject([{ type: 'form_submit', formState: { day: '2027-01-15' } }])
	})
})

describe('code, tables and quotes in markdown', () => {
	const markup =
		'```js\n<b>\n```\n| **A** | B |\n|---|---|\n| `x` | y |\n\n> # Q\n> [l](javascript:x)\n\n3. c'

	it('renders them, streamed or not', () => {
		const whole = create()
		whole.markup = markup
		expect(whole.querySelector('pre code')?.textContent).toBe('<b>')
		expect(whole.querySelector('pre code')?.getAttribute('data-language')).toBe('js')
		expect(whole.querySelector('th strong')?.textContent).toBe('A')
		expect(whole.querySelector('td code')?.textContent).toBe('x')
		expect(whole.querySelector('blockquote h1')?.textContent).toBe('Q')
		expect(whole.querySelector('blockquote a')).toBeNull()
		expect(whole.querySelector('ol')?.getAttribute('start')).toBe('3')
		for (const size of [1, 5]) {
			const el = create()
			for (let i = 0; i < markup.length; i += size) el.push(markup.slice(i, i + size))
			el.done()
			expect(el.innerHTML).toBe(whole.innerHTML)
		}
	})

	it('drops a fence around a component, streamed or not', () => {
		const fenced = 'Hi\n\n```\n{% card title="T" %}x{% /card %}\n```\n\nBye'
		const el = create()
		for (const char of fenced) el.push(char)
		el.done()
		expect(el.querySelector('[data-mdocui-card]')).not.toBeNull()
		expect(el.querySelector('pre')).toBeNull()
		expect(el.textContent).not.toContain('`')
		expect(el.textContent).toContain('Bye')
	})
})

describe('a code fence around components', () => {
	const src =
		'{% button action="continue" label="A" /%}\n\n```\n{% button action="continue" label="B" /%}\n```\n'

	it.each([1, 7, 20, src.length])('keeps every button in chunks of %i', (size) => {
		const el = create()
		for (let i = 0; i < src.length; i += size) el.push(src.slice(i, i + size))
		el.done()
		expect([...el.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['A', 'B'])
		expect(el.querySelector('pre')).toBeNull()
	})
})

it('keeps text fields inside their container', () => {
	const el = create()
	el.markup = '{% input name="a" /%}{% textarea name="b" /%}{% select name="c" options=["x"] /%}'
	for (const field of el.querySelectorAll<HTMLElement>('input, textarea, select'))
		expect(field.style.boxSizing).toBe('border-box')
})
