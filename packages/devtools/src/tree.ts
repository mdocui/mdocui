import type { ASTNode, ComponentNode } from '@mdocui/core'

type Check = (node: ComponentNode) => string[]

interface Row {
	el: HTMLLIElement
	label: HTMLElement
	key: string
	node: ASTNode
	list?: HTMLUListElement
	rows: Row[]
}

/**
 * Draws AST nodes as a nested list. Rows are updated in place, so what the
 * reader collapsed or focused stays that way while the reply streams.
 */
export class Tree {
	readonly el = document.createElement('ul')
	private rows: Row[] = []

	/** `check` returns what is wrong with a component's props. */
	constructor(private check: Check) {}

	update(nodes: ASTNode[]): void {
		syncRows(this.el, this.rows, nodes, this.check)
	}
}

function syncRows(list: HTMLUListElement, rows: Row[], nodes: ASTNode[], check: Check): void {
	for (const extra of rows.splice(nodes.length)) extra.el.remove()
	nodes.forEach((node, i) => {
		const old = rows[i]
		// The parser never changes a node it has handed out, so same object = same content
		if (old?.node === node) return
		const row = old?.key === keyOf(node) ? old : createRow(node)
		if (!old) list.append(row.el)
		else if (row !== old) old.el.replaceWith(row.el)
		rows[i] = row
		fillRow(row, node, check)
	})
}

function keyOf(node: ASTNode): string {
	if (node.type === 'prose') return 'prose'
	return `${node.name}:${node.children.length > 0 ? 'parent' : 'leaf'}`
}

function createRow(node: ASTNode): Row {
	const el = document.createElement('li')
	const row: Row = { el, label: el, key: keyOf(node), node, rows: [] }
	if (node.type === 'component' && node.children.length > 0) {
		const details = document.createElement('details')
		details.open = true
		row.label = document.createElement('summary')
		row.list = document.createElement('ul')
		details.append(row.label, row.list)
		el.append(details)
	}
	return row
}

function fillRow(row: Row, node: ASTNode, check: Check): void {
	row.node = node
	if (node.type === 'prose') {
		row.label.replaceChildren(part('text', JSON.stringify(node.content)))
		return
	}
	const props = Object.entries(node.props).map(([k, v]) => ` ${k}=${show(v)}`)
	row.label.replaceChildren(part('name', node.name), part('props', props.join('')))
	// Checked once closed: a code-block gets its `code` from its body, which is still arriving
	if (node.open) row.label.append(part('open', ' open'))
	else row.label.append(...check(node).map((problem) => part('invalid', problem)))
	if (row.list) syncRows(row.list, row.rows, node.children, check)
}

/** JSON, except that JSON has no Infinity and would show null. */
function show(value: unknown): string {
	return typeof value === 'number' ? String(value) : JSON.stringify(value)
}

function part(className: string, text: string): HTMLElement {
	const el = document.createElement('span')
	el.className = className
	el.textContent = text
	return el
}
