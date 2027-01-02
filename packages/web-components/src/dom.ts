import { isVElement, SLOT, type VNode } from '@mdocui/core'

// Attribute names that must be set as properties, not attributes.
const BOOLEAN_PROPS = new Set(['disabled', 'checked', 'required', 'open', 'selected'])

const SVG_TAGS = new Set(['svg', 'polyline'])

function applyStyle(
	el: HTMLElement | SVGElement,
	style: Record<string, string | number | undefined>,
): void {
	for (const [prop, value] of Object.entries(style)) {
		if (value === undefined) continue
		;(el.style as unknown as Record<string, string>)[prop] = String(value)
	}
}

/**
 * Build DOM from a shared element description. `slot` goes wherever the
 * description says. Text becomes a text node, so markup in model output shows
 * up as text instead of running. `text` renders each string, for strings that
 * hold markdown.
 */
export function renderVNode(
	node: VNode,
	slot: Node | Node[] | null,
	text?: (value: string) => Node | Node[],
): Node | Node[] | null {
	if (node === null || node === undefined || node === false) return null
	if (node === SLOT) return slot
	if (typeof node === 'string' && text) return text(node)
	if (typeof node === 'string' || typeof node === 'number') {
		return document.createTextNode(String(node))
	}
	if (!isVElement(node)) return null

	const el = SVG_TAGS.has(node.tag)
		? (document.createElementNS('http://www.w3.org/2000/svg', node.tag) as SVGElement)
		: document.createElement(node.tag)

	for (const [name, value] of Object.entries(node.attrs)) {
		if (value === undefined) continue
		if (name === 'style') {
			applyStyle(el, value as Record<string, string | number | undefined>)
			continue
		}
		if (typeof value === 'boolean') {
			// "" for real boolean attributes, "true" for data-*, same as React.
			if (value) el.setAttribute(name, BOOLEAN_PROPS.has(name) ? '' : 'true')
			continue
		}
		el.setAttribute(name, String(value))
	}

	for (const child of node.children) {
		append(el, renderVNode(child, slot, text))
	}

	return el
}

/** Append a node, a list of nodes, or nothing. */
export function append(parent: Node, child: Node | Node[] | null): void {
	if (child === null) return
	if (Array.isArray(child)) {
		for (const c of child) parent.appendChild(c)
		return
	}
	parent.appendChild(child)
}

/** Remove every child of a node. */
export function clear(el: Node): void {
	while (el.firstChild) el.removeChild(el.firstChild)
}

/**
 * Update oldNode in place to match newNode. Swapping the tail on every chunk
 * rebuilds whatever the reader is looking at, which flickers and kills text
 * selection. Returns whichever node is now in the tree.
 */
export function patch(oldNode: Node, newNode: Node): Node {
	if (oldNode.nodeType !== newNode.nodeType) {
		oldNode.parentNode?.replaceChild(newNode, oldNode)
		return newNode
	}

	if (oldNode.nodeType === 3) {
		if (oldNode.nodeValue !== newNode.nodeValue) oldNode.nodeValue = newNode.nodeValue
		return oldNode
	}

	if (oldNode.nodeType !== 1) return oldNode

	const oldEl = oldNode as Element
	const newEl = newNode as Element
	if (oldEl.tagName !== newEl.tagName) {
		oldEl.parentNode?.replaceChild(newEl, oldEl)
		return newEl
	}

	for (const attr of Array.from(newEl.attributes)) {
		if (oldEl.getAttribute(attr.name) !== attr.value) oldEl.setAttribute(attr.name, attr.value)
	}
	for (const attr of Array.from(oldEl.attributes)) {
		if (!newEl.hasAttribute(attr.name)) oldEl.removeAttribute(attr.name)
	}

	const oldKids = Array.from(oldEl.childNodes)
	const newKids = Array.from(newEl.childNodes)
	for (let i = 0; i < Math.max(oldKids.length, newKids.length); i++) {
		const o = oldKids[i]
		const n = newKids[i]
		if (n === undefined) {
			if (o) oldEl.removeChild(o)
			continue
		}
		if (o === undefined) {
			oldEl.appendChild(n)
			continue
		}
		patch(o, n)
	}

	return oldEl
}
