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
import { append, renderVNode } from './dom'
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
	let slot: Node[] | null = null
	const kids = (component.children ?? []).filter(
		(child) => child.type !== 'prose' || !opts.skipsBlankText?.(name) || child.content.trim(),
	)
	if (kids.length > 0) {
		slot = []
		kids.forEach((child) => {
			const rendered = renderNode(child, opts)
			if (rendered) (slot as Node[]).push(rendered)
		})
	}
	if (opts.pending?.host === node) {
		slot = slot ?? []
		slot.push(createShimmer(opts.pending.tag))
	}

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
		if (custom) return custom({ ...args, name, isOpen })

		const staticSpec = STATIC[name as keyof typeof STATIC]
		if (staticSpec) {
			const out = renderVNode(staticSpec({ props, className }), slot)
			return Array.isArray(out) ? wrap(out) : out
		}

		const interactiveBuild = INTERACTIVE[name as keyof typeof INTERACTIVE]
		return interactiveBuild ? interactiveBuild(args) : null
	}

	try {
		return markOpen(build(), isOpen)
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
	const frag = document.createDocumentFragment()
	for (const n of nodes) frag.appendChild(n)
	return frag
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
