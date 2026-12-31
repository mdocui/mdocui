import {
	type ComponentRegistry,
	createRegistry,
	type ParseMeta,
	StreamingParser,
} from '@mdocui/core'
import { Replay } from './replay'
import { Tree } from './tree'

const STYLES = `
:host { position: fixed; z-index: 2147483647; font: 12px/1.6 ui-monospace, Menlo, Consolas, monospace; text-align: start; }
:host([hidden]) { display: none; }
/* Not on :host, where a page reset such as Tailwind's would win */
.panel { border: 1px solid GrayText; border-radius: 6px; background: Canvas; color: CanvasText; }
.title { padding: 4px 10px; }
.body { box-sizing: border-box; width: min(520px, calc(100vw - 34px)); max-height: 50vh; overflow: auto; padding: 8px 10px; border-top: 1px solid GrayText; }
dl { display: flex; flex-wrap: wrap; gap: 0 16px; margin: 0 0 8px; }
dl div { display: flex; gap: 6px; }
dt { opacity: 0.75; }
dd { margin: 0; }
ul { list-style: none; margin: 0; padding: 0; }
ul ul { padding-left: 16px; border-left: 1px solid; border-color: color-mix(in srgb, currentColor 25%, transparent); }
li { overflow-wrap: anywhere; white-space: pre-wrap; }
summary { cursor: pointer; }
.name { font-weight: 700; }
.text { opacity: 0.8; }
.open { font-style: italic; }
.errors { margin-bottom: 8px; padding-left: 8px; border-left: 3px solid; }
.errors:empty { display: none; }
.invalid { display: block; padding-left: 8px; border-left: 3px solid; }
fieldset { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 0 0 8px; padding: 0; border: 0; min-width: 0; }
button, select { font: inherit; }
input { flex: 1; min-width: 100px; }
.position { display: block; margin-top: 8px; }
`

const CORNERS = ['bottom-right', 'bottom-left', 'top-right', 'top-left']
const STORAGE_KEY = 'mdocui-devtools-position'

// Lets the package be imported during a server render, where there is no DOM
const Base = typeof HTMLElement === 'undefined' ? (class {} as typeof HTMLElement) : HTMLElement

/**
 * A panel, floating over the page, showing what the parser made of a reply: the tree, its state and its
 * errors. Feed it the same chunks as the renderer. Set `position` to move it to another corner.
 */
export class MdocDevtoolsElement extends Base {
	private parser: StreamingParser | null = null
	private registryValue: ComponentRegistry | null = null
	// Every chunk so far, joined
	private text = ''
	private status: 'idle' | 'streaming' | 'done' = 'idle'
	private state = document.createElement('dl')
	private errors = document.createElement('ul')
	private tree = new Tree(({ name, props }) =>
		this.registry.has(name) ? this.registry.validate(name, props).errors : [],
	)
	private replay = new Replay(
		() => this.createParser(),
		() => this.render(),
	)
	private corner = document.createElement('style')
	private cornerSelect = document.createElement('select')
	// The parser whose errors are listed
	private listed: StreamingParser | null = null

	constructor() {
		super()
		const style = document.createElement('style')
		style.textContent = STYLES
		this.errors.className = 'errors'
		this.errors.setAttribute('aria-label', 'Parse errors')
		this.tree.el.setAttribute('aria-label', 'Parsed nodes')
		const panel = document.createElement('details')
		panel.className = 'panel'
		const title = document.createElement('summary')
		title.className = 'title'
		title.textContent = 'mdocUI devtools'
		const body = document.createElement('div')
		body.className = 'body'
		this.cornerSelect.append(...CORNERS.map((name) => new Option(name.replace('-', ' '), name)))
		this.cornerSelect.addEventListener('change', () => this.saveCorner())
		const position = document.createElement('label')
		position.className = 'position'
		position.append('Position ', this.cornerSelect)
		body.append(this.replay.el, this.state, this.errors, this.tree.el, position)
		panel.append(title, body)
		// A shadow root keeps page styles out of the panel
		this.attachShadow({ mode: 'open' }).append(style, this.corner, panel)
		this.placePanel()
		this.render()
	}

	static observedAttributes = ['position']

	attributeChangedCallback(): void {
		this.placePanel()
	}

	disconnectedCallback(): void {
		this.replay.pause()
	}

	/** Pass the renderer's registry, so your own tags are recognized here too. */
	get registry(): ComponentRegistry {
		this.registryValue ??= createRegistry()
		return this.registryValue
	}

	set registry(value: ComponentRegistry) {
		this.registryValue = value
		this.reset()
	}

	/** Feed the next chunk of a streaming response. */
	push(chunk: string): void {
		this.write(chunk)
		this.render()
	}

	/** Show the whole text so far, for apps that hold the text instead of chunks. */
	replaceContent(content: string, options?: { streaming?: boolean }): void {
		// The same finished reply again, as when a framework re-renders: keep any replay
		if (!options?.streaming && this.status === 'done' && content === this.text) return
		if (this.status === 'streaming' && content.startsWith(this.text)) {
			this.write(content.slice(this.text.length))
		} else {
			this.clear()
			this.write(content)
		}
		if (options?.streaming) this.render()
		else this.done()
	}

	/** Close the stream, flushing anything the parser is still holding. */
	done(): void {
		if (this.status === 'done') return
		this.parser?.flush()
		this.status = 'done'
		this.replay.load(this.text)
		this.render()
	}

	/** Clear the panel and start over. */
	reset(): void {
		this.clear()
		this.render()
	}

	private write(chunk: string): void {
		this.parser ??= this.createParser()
		this.status = 'streaming'
		this.text += chunk
		this.parser.write(chunk)
		this.replay.lock()
	}

	private createParser(): StreamingParser {
		return new StreamingParser({
			knownTags: this.registry.knownTags(),
			voidTags: this.registry.voidTags(),
		})
	}

	private clear(): void {
		this.parser = null
		this.text = ''
		this.status = 'idle'
		this.replay.load('')
		// Otherwise a new reply would take over rows the reader collapsed in the last one
		this.tree.update([])
	}

	/** The corner picked in the panel wins over the attribute, until storage is cleared. */
	private placePanel(picked = savedCorner()): void {
		const corner = [picked, this.getAttribute('position')].find((c) => c && CORNERS.includes(c))
		const [y, x] = (corner ?? CORNERS[0]).split('-')
		// Not on the element itself, where it would differ from server-rendered HTML
		this.corner.textContent = `:host { ${y}: 16px; ${x}: 16px; }`
		this.cornerSelect.value = `${y}-${x}`
	}

	private saveCorner(): void {
		const corner = this.cornerSelect.value
		try {
			localStorage.setItem(STORAGE_KEY, corner)
		} catch {
			// Storage is blocked: the corner still changes, until the page reloads
		}
		this.placePanel(corner)
	}

	private render(): void {
		const parser = this.replay.parser ?? this.parser
		const meta: ParseMeta = parser?.getMeta() ?? { errors: [], nodeCount: 0, isComplete: true }
		const nodes = parser?.getSnapshot() ?? []
		this.tree.update(nodes)
		const state: [string, string | number | undefined][] = [
			['Status', this.replay.parser ? this.replay.status : this.status],
			['Nodes', nodes.length],
			['Open', meta.openTags?.join(' > ')],
			['Reading', meta.pendingTag],
			['Buffered', meta.bufferLength],
			['Errors', meta.errors.length],
			['Invalid props', this.tree.el.getElementsByClassName('invalid').length],
		]
		this.state.replaceChildren(
			...state.filter(([, value]) => value !== undefined).map(([k, v]) => field(k, String(v))),
		)
		// A parser only ever adds errors
		if (parser !== this.listed) this.errors.replaceChildren()
		this.listed = parser
		for (const error of meta.errors.slice(this.errors.childElementCount)) {
			const item = document.createElement('li')
			item.textContent = `${error.code}: ${error.message}`
			this.errors.append(item)
		}
	}
}

function savedCorner(): string | null {
	try {
		return localStorage.getItem(STORAGE_KEY)
	} catch {
		return null
	}
}

function field(name: string, value: string): HTMLElement {
	const el = document.createElement('div')
	const dt = document.createElement('dt')
	const dd = document.createElement('dd')
	dt.textContent = name
	dd.textContent = value
	el.append(dt, dd)
	return el
}

/** Safe to call twice, and a no-op where there's no DOM (SSR). */
export function defineMdocDevtools(): void {
	if (typeof customElements === 'undefined') return
	if (!customElements.get('mdoc-devtools')) {
		customElements.define('mdoc-devtools', MdocDevtoolsElement)
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'mdoc-devtools': MdocDevtoolsElement
	}
}
