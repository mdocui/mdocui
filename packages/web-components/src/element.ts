import {
	type ActionEvent,
	type ASTNode,
	allDefinitions,
	ComponentRegistry,
	type GroupedItem,
	groupButtons,
	type ProseNode,
	StreamingParser,
} from '@mdocui/core'
import { clear, patch } from './dom'
import { releaseStreamDisabled } from './interactive'
import { type CustomRenderer, renderItem, updateNode } from './render'
import { createShimmer } from './shimmer'

export const ACTION_EVENT = 'mdocui:action'
export const ERROR_EVENT = 'mdocui:error'

export interface MdocUIErrorDetail {
	componentName: string
	error: Error
	props: Record<string, unknown>
}

// Lets the package be imported during a server render, where there is no DOM
const Base = typeof HTMLElement === 'undefined' ? (class {} as typeof HTMLElement) : HTMLElement

/**
 * Renders mdocUI markup into light DOM, so page CSS reaches the components.
 *
 * Only the tail is re-rendered while streaming. Growing prose and containers
 * are changed in place; other components are rebuilt.
 */
export class MdocUIElement extends Base {
	private parser: StreamingParser | null = null
	private registryValue: ComponentRegistry | null = null
	private rendered: (Node | null)[] = []
	// A count, not the array. getNodes() hands back the parser's own array, so
	// keeping a reference would mean comparing it to itself.
	private renderedCount = 0
	// What each item looked like when it was built, to leave unchanged ones alone.
	private signatures: string[] = []
	private shimmer: HTMLElement | null = null
	private streaming = false
	// True when the placeholder is drawn inside an open component, not at the end.
	private hostsPending = false

	classNames: Record<string, string> = {}
	components: Record<string, CustomRenderer> = {}

	get registry(): ComponentRegistry {
		if (!this.registryValue) {
			const registry = new ComponentRegistry({ coerce: true })
			registry.registerAll(allDefinitions)
			this.registryValue = registry
		}
		return this.registryValue
	}

	set registry(value: ComponentRegistry) {
		this.registryValue = value
		this.parser = null
	}

	/** Replace the content in one go. */
	set markup(value: string) {
		this.reset()
		this.push(value)
		this.done()
	}

	get isStreaming(): boolean {
		return this.streaming
	}

	connectedCallback(): void {
		if (!this.hasAttribute('data-mdocui')) {
			this.setAttribute('data-mdocui', 'true')
		}
		// Same column layout the react renderer puts on its root, so blocks are
		// spaced the same way. Skipped if the page already styled the host.
		if (!this.getAttribute('style')) {
			this.style.display = 'flex'
			this.style.flexDirection = 'column'
			this.style.gap = '8px'
		}
	}

	/** Feed the next chunk of a streaming response. */
	push(chunk: string): void {
		if (!this.parser) {
			this.parser = new StreamingParser({
				knownTags: this.registry.knownTags(),
				voidTags: this.registry.voidTags(),
			})
		}
		this.streaming = true
		this.parser.write(chunk)
		this.sync()
	}

	/** Close the stream, flushing anything the parser is still holding. */
	done(): void {
		this.parser?.flush()
		this.streaming = false
		this.sync(true)
	}

	/** Clear the element and start over. */
	reset(): void {
		this.parser = null
		this.renderedCount = 0
		this.signatures = []
		this.rendered = []
		this.streaming = false
		this.shimmer = null
		clear(this)
	}

	getNodes(): ASTNode[] {
		return this.parser?.getNodes() ?? []
	}

	private emit = (event: ActionEvent): void => {
		this.dispatchEvent(new CustomEvent(ACTION_EVENT, { detail: event, bubbles: true }))
	}

	private onError = (componentName: string, error: Error, props: Record<string, unknown>): void => {
		this.dispatchEvent(
			new CustomEvent<MdocUIErrorDetail>(ERROR_EVENT, {
				detail: { componentName, error, props },
				bubbles: true,
			}),
		)
	}

	/**
	 * Catch the DOM up with the parser. Nodes never change once settled, so we
	 * only touch the tail. That's what keeps focus and typed input intact.
	 */
	private sync(final = false): void {
		// Group before comparing: consecutive buttons render as one row, so the
		// row is the unit that grows, not the individual button nodes.
		const nodes = this.streaming ? this.parser?.getSnapshot() : this.parser?.getNodes()
		const next = groupButtons(nodes ?? [])
		// A tag arriving inside an open component is shown inside it, not after it.
		const tag = this.pendingTag()
		const host = tag ? innermostOpen(nodes ?? []) : undefined
		const pending = host && tag ? { host, tag } : undefined
		this.hostsPending = !!pending
		const opts = {
			pending,
			whileOpen: (name: string) => this.registry.whileOpen(name),
			resolveProps: (name: string, props: Record<string, unknown>) =>
				this.registry.resolveProps(name, props),
			skipsBlankText: (name: string) => this.registry.skipsBlankText(name),
			isStreaming: () => this.streaming,
			emit: this.emit,
			onError: this.onError,
			classNames: this.classNames,
			components: this.components,
		}

		// Only the last item can hold the tag that is arriving
		const signature = (i: number) =>
			signatureOf(next[i], i === next.length - 1 ? pending?.tag : undefined)

		// Usually only the last item changes. Dropping a stray code fence can change
		// more: keep what is the same, and rebuild what follows the first change.
		let same = Math.min(this.renderedCount, next.length)
		while (same > 0 && signature(same - 1) !== this.signatures[same - 1]) same--
		this.renderedCount = Math.min(this.renderedCount, next.length, same + 1)
		for (const el of this.rendered.splice(this.renderedCount)) el?.parentNode?.removeChild(el)

		// The old tail may have grown. Once it stops changing, leave it be.
		const lastIndex = this.renderedCount - 1
		if (lastIndex >= 0 && signature(lastIndex) !== this.signatures[lastIndex]) {
			const item = next[lastIndex]
			if (item.type === 'node' && item.node.type !== 'prose') {
				this.replaceAt(lastIndex, updateNode(this.rendered[lastIndex], item.node, opts), true)
			} else {
				this.replaceAt(lastIndex, renderItem(item, opts), false)
			}
			this.signatures[lastIndex] = signature(lastIndex)
		}

		for (let i = this.renderedCount; i < next.length; i++) {
			const el = renderItem(next[i], opts)
			this.rendered[i] = el
			this.signatures[i] = signature(i)
			if (el) this.appendChild(el)
		}
		this.renderedCount = next.length

		this.syncShimmer()

		// Re-enable rather than rebuild, or we'd wipe a half-filled form.
		if (final) releaseStreamDisabled(this)
	}

	/**
	 * Show a placeholder for a component that has started arriving but has not
	 * closed yet. Prose can stream as text, a half-parsed tag cannot.
	 */
	private pendingTag(): string | undefined {
		const meta = this.streaming ? this.parser?.getMeta() : undefined
		// Open components render in place; inside one that waits to complete, its own
		// placeholder covers anything still arriving.
		const insideComplete = meta?.openTags?.some((t) => this.registry.whileOpen(t) === 'complete')
		return insideComplete ? undefined : meta?.pendingTag
	}

	private syncShimmer(): void {
		const pending = this.hostsPending ? undefined : this.pendingTag()

		if (!pending) {
			this.shimmer?.remove()
			this.shimmer = null
			return
		}

		if (!this.shimmer) {
			this.shimmer = createShimmer(pending)
			this.appendChild(this.shimmer)
			return
		}

		if (this.shimmer.getAttribute('data-pending-tag') !== pending) {
			this.shimmer.setAttribute('data-pending-tag', pending)
		}
		// keep it last, since new nodes land after it
		if (this.lastChild !== this.shimmer) this.appendChild(this.shimmer)
	}

	private replaceAt(index: number, replacement: Node | null, swap: boolean): void {
		const old = this.rendered[index]
		if (replacement === old) return
		if (!replacement) {
			old?.parentNode?.removeChild(old)
			this.rendered[index] = null
			return
		}
		if (old?.parentNode === this) {
			// Patch prose so text selection survives. Swap components: patching keeps
			// the first build's event handlers, which close over its old content.
			if (swap) {
				this.replaceChild(replacement, old)
				this.rendered[index] = replacement
			} else {
				this.rendered[index] = patch(old, replacement)
			}
			return
		}
		this.appendChild(replacement)
		this.rendered[index] = replacement
	}
}

/** The deepest component still open at the end of the stream. */
function innermostOpen(nodes: ASTNode[]): ASTNode | undefined {
	let host: ASTNode | undefined
	let list = nodes
	for (;;) {
		const last = list[list.length - 1]
		if (last?.type !== 'component' || !last.open) return host
		host = last
		list = last.children
	}
}

/** Cheap identity, to tell a growing item from a settled one. */
function signatureOf(item: GroupedItem, pendingTag = ''): string {
	if (item.type === 'button-row') return `b:${item.nodes.length}:${JSON.stringify(item.nodes)}`
	const node = item.node
	if (node.type === 'prose') return `p:${(node as ProseNode).content}`
	return `${pendingTag}:${JSON.stringify(node)}`
}

let baseRegistered = false

/** Safe to call twice, and a no-op where there's no DOM (SSR). */
export function defineMdocUI(tagName = 'mdoc-ui'): void {
	if (typeof customElements === 'undefined') return
	if (customElements.get(tagName)) return
	// A class can only back one tag name, so extra names get a subclass.
	const Ctor = baseRegistered ? class extends MdocUIElement {} : MdocUIElement
	customElements.define(tagName, Ctor)
	baseRegistered = true
}

declare global {
	interface HTMLElementTagNameMap {
		'mdoc-ui': MdocUIElement
	}
}
