import {
	type ActionEvent,
	type ASTNode,
	accordion,
	badge,
	buttonGroup,
	type ComponentNode,
	callout,
	card,
	chart,
	codeBlock,
	divider,
	type GroupedItem,
	grid,
	groupButtons,
	image,
	type ProseNode,
	progress,
	stack,
	stat,
	tab,
	table,
} from '@mdocui/core'
import { append, patch, renderVNode } from './dom'
import type { InteractiveArgs } from './interactive'
import * as interactive from './interactive'
import { renderProse } from './prose'
import { createShimmer } from './shimmer'

/** Components with no state: described once in core, rendered here. */
const STATIC = {
	accordion,
	badge,
	'button-group': buttonGroup,
	callout,
	card,
	chart,
	'code-block': codeBlock,
	divider,
	grid,
	image,
	progress,
	stack,
	stat,
	tab,
	table,
} as const

/** Components that need event handling or their own state. */
const INTERACTIVE = {
	button: interactive.button,
	checkbox: interactive.checkbox,
	form: interactive.form,
	input: interactive.input,
	link: interactive.link,
	select: interactive.select,
	tabs: interactive.tabs,
	textarea: interactive.textarea,
	toggle: interactive.toggle,
} as const

export type CustomRenderer = (
	args: InteractiveArgs & { name: string; isOpen: boolean },
) => Node | null

export interface RenderOptions {
	isStreaming: () => boolean
	emit: (event: ActionEvent) => void
	onError?: (name: string, error: Error, props: Record<string, unknown>) => void
	classNames?: Record<string, string>
	components?: Record<string, CustomRenderer>
	whileOpen?: (name: string) => 'progressive' | 'complete'
	/** Props to render with, or null to skip the component. Defaults to the parsed props. */
	resolveProps?: (name: string, props: Record<string, unknown>) => Record<string, unknown> | null
	/** A tag still arriving inside `host`: its placeholder goes at the end of host's body. */
	pending?: { host: ASTNode; tag: string }
	skipsBlankText?: (name: string) => boolean
}

let counter = 0
/** Ids must be unique per instance — the same field name can appear twice. */
function nextUid(): string {
	counter += 1
	return String(counter)
}

/** What is inside a built container, to change only what is new in it. */
interface Body {
	/** The component itself: its name and props, and the class names in use. */
	head: string
	components: RenderOptions['components']
	signatures: string[]
	kids: (Node | null)[]
	/** The same nodes without the gaps, plus a placeholder. Tabs read it live. */
	slot: Node[]
}

const bodies = new WeakMap<Node, Body>()

function headOf(node: ComponentNode, opts: RenderOptions): string {
	return JSON.stringify([node.name, node.props, opts.classNames])
}

// By content: pages often pass a new object with the same renderers in it
function sameComponents(a: RenderOptions['components'] = {}, b: RenderOptions['components'] = {}) {
	const names = Object.keys(a)
	return names.length === Object.keys(b).length && names.every((name) => a[name] === b[name])
}

/** Fields, buttons and links: whatever is written inside them is not shown. */
function takesNoBody(name: string): boolean {
	return name in INTERACTIVE && name !== 'form' && name !== 'tabs'
}

function kidsOf(node: ComponentNode, opts: RenderOptions): ASTNode[] {
	return (node.children ?? []).filter(
		(child) => child.type !== 'prose' || !opts.skipsBlankText?.(node.name) || child.content.trim(),
	)
}

function kidSignature(kid: ASTNode, opts: RenderOptions): string {
	const pending = kid.type === 'component' && kid.open ? opts.pending?.tag : undefined
	return `${pending ?? ''}:${JSON.stringify(kid)}`
}

function slotOf(node: ASTNode, kids: (Node | null)[], opts: RenderOptions): Node[] {
	const slot = kids.filter((kid) => kid !== null)
	if (opts.pending?.host === node) slot.push(createShimmer(opts.pending.tag))
	return slot
}

/**
 * Bring `old` up to date with `node`. A container that is still arriving is
 * changed in place, so a form inside it keeps its text and focus. Returns `old`,
 * or a new node when it has to be rebuilt.
 */
export function updateNode(
	old: Node | null | undefined,
	node: ASTNode,
	opts: RenderOptions,
): Node | null {
	if (node.type === 'prose') {
		const next = renderNode(node, opts)
		const wasProse = old instanceof Element && old.hasAttribute('data-mdocui-prose')
		return next && wasProse ? patch(old, next) : next
	}
	const body = old ? bodies.get(old) : undefined
	if (
		!old ||
		!body ||
		body.head !== headOf(node, opts) ||
		!sameComponents(body.components, opts.components)
	) {
		return renderNode(node, opts)
	}
	if (!node.open) (old as Element).removeAttribute('data-open')
	if (takesNoBody(node.name)) return old

	const isTabs = node.name === 'tabs'
	const parent = body.slot[0].parentNode
	if (!isTabs && (!parent || body.slot.some((n) => n.parentNode !== parent))) {
		return renderNode(node, opts)
	}

	const children = kidsOf(node, opts)
	const signatures = children.map((kid) => kidSignature(kid, opts))
	let same = 0
	while (same < signatures.length && signatures[same] === body.signatures[same]) same++
	const kids = children.map((kid, i) => {
		if (i < same) return body.kids[i]
		return i === same ? updateNode(body.kids[i], kid, opts) : renderNode(kid, opts)
	})
	const slot = slotOf(node, kids, opts)

	if (isTabs) {
		body.slot.splice(0, body.slot.length, ...slot)
		old.dispatchEvent(new Event(interactive.PANELS_EVENT))
	} else if (parent) {
		const end = body.slot[body.slot.length - 1].nextSibling
		const before = new Set(body.slot)
		const after = new Set(slot)
		for (const n of before) if (!after.has(n) && n.parentNode === parent) parent.removeChild(n)
		for (const n of slot) if (!before.has(n)) parent.insertBefore(n, end)
	}
	remember(old, { ...body, signatures, kids, slot: isTabs ? body.slot : slot })
	return old
}

/** An empty container has no place to add to, so it is rebuilt. */
function remember(el: Node, body: Body): void {
	if (body.slot.length > 0) bodies.set(el, body)
	else bodies.delete(el)
}

export function renderNode(node: ASTNode, opts: RenderOptions): Node | null {
	if (node.type === 'prose') {
		return renderProse((node as ProseNode).content)
	}

	const component = node as ComponentNode
	const name = component.name
	const resolved = opts.resolveProps
		? opts.resolveProps(name, component.props ?? {})
		: (component.props ?? {})
	if (!resolved) return null
	const props = resolved
	const className = opts.classNames?.[name]
	const isOpen = component.open === true
	if (isOpen && opts.whileOpen?.(name) === 'complete') return createShimmer(name)

	// Children are rendered first so a component can place them wherever its
	// description says, and so a failure inside one is caught with the parent.
	const children = kidsOf(component, opts)
	const kids = children.map((child) => renderNode(child, opts))
	const nodes = slotOf(node, kids, opts)
	const slot = nodes.length > 0 ? nodes : null
	const signatures = children.map((child) => kidSignature(child, opts))

	const args: InteractiveArgs = {
		props,
		className,
		isStreaming: opts.isStreaming,
		emit: opts.emit,
		slot,
		uid: nextUid,
	}

	const build = (): Node | null => {
		const custom = opts.components?.[name]
		if (custom) {
			const out = custom({ ...args, name, isOpen })
			// A fragment is empty once inserted, so it could not be replaced later
			return out?.nodeType === 11 ? wrap([out]) : out
		}

		const staticSpec = STATIC[name as keyof typeof STATIC]
		if (staticSpec) {
			const out = renderVNode(staticSpec({ props, className }), slot)
			return Array.isArray(out) ? wrap(out) : out
		}

		const interactiveBuild = INTERACTIVE[name as keyof typeof INTERACTIVE]
		return interactiveBuild ? interactiveBuild(args) : null
	}

	try {
		const el = markOpen(build(), isOpen)
		if (el && !opts.components?.[name]) {
			const { components } = opts
			const body = { head: headOf(component, opts), components, signatures, kids, slot: nodes }
			if (takesNoBody(name)) bodies.set(el, body)
			else if (name !== 'form') remember(el, body)
		}
		return el
	} catch (error) {
		// One broken component must not take the rest of the message with it.
		opts.onError?.(name, error as Error, props)
		return null
	}
}

function markOpen(node: Node | null, isOpen: boolean): Node | null {
	if (isOpen && node instanceof Element) node.setAttribute('data-open', 'true')
	return node
}

function wrap(nodes: Node[]): Node {
	const el = document.createElement('div')
	el.style.display = 'contents'
	for (const n of nodes) el.appendChild(n)
	return el
}

/** Render one grouped item: a single node, or a row of buttons. */
export function renderItem(item: GroupedItem, opts: RenderOptions): Node | null {
	if (item.type === 'node') return renderNode(item.node, opts)

	const row = document.createElement('div')
	row.setAttribute('data-mdocui-button-row', 'true')
	row.style.display = 'flex'
	row.style.flexWrap = 'wrap'
	row.style.gap = '8px'
	for (const node of item.nodes) append(row, renderNode(node, opts))
	return row
}

export function renderNodes(nodes: ASTNode[], opts: RenderOptions): DocumentFragment {
	const frag = document.createDocumentFragment()
	for (const item of groupButtons(nodes)) append(frag, renderItem(item, opts))
	return frag
}
