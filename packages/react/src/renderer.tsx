import type { ASTNode, ComponentNode, ComponentRegistry, ParseMeta, ProseNode } from '@mdocui/core'
import { createRegistry, groupButtons } from '@mdocui/core'
import React, { useMemo } from 'react'
import { AnimateIn } from './animations'
import type { MdocComponent } from './component'
import type { ActionHandler, ComponentErrorEvent, RendererContext } from './context'
import { MdocUIProvider } from './context'
import { defaultComponents } from './defaults'
import { MdocUIErrorBoundary } from './error-boundary'
import { SimpleMarkdown } from './prose'
import { ComponentShimmer } from './shimmer'
import { replyIds } from './use-renderer'
import { unhandledAction, warnOnce } from './warn'

export interface RendererProps {
	nodes: ASTNode[]
	/** Your components, from component(); one with a built-in's name replaces it. */
	components?: readonly MdocComponent[]
	onAction?: ActionHandler
	onError?: (event: ComponentErrorEvent) => void
	isStreaming?: boolean
	meta?: ParseMeta
	contextData?: Record<string, unknown>
	renderProse?: (content: string, key: string) => React.ReactNode
	renderPendingComponent?: ((pendingTag?: string) => React.ReactNode) | null
	classNames?: Record<string, string>
}

// Each finished node is validated once, not on every re-render.
// Parser nodes are immutable, so each node's props are resolved once per registry,
// not on every render.
const resolvedProps = new WeakMap<ComponentRegistry, WeakMap<ASTNode, Record<string, unknown>>>()
const warnedNodes = new WeakSet<ASTNode>()

export function Renderer({
	nodes,
	components,
	onAction = unhandledAction,
	onError,
	isStreaming = false,
	meta,
	contextData,
	renderProse,
	renderPendingComponent,
	classNames,
}: RendererProps) {
	const [merged, registry] = useMemo(
		() =>
			components?.length
				? [
						{
							...defaultComponents,
							...Object.fromEntries(components.map((c) => [c.definition.name, c.render])),
						},
						createRegistry(components),
					]
				: [defaultComponents, defaultRegistry],
		[components],
	)

	const ctx = useMemo<RendererContext>(
		() => ({
			components: merged,
			onAction,
			onError,
			isStreaming,
			registry,
			contextData,
			renderPendingComponent,
		}),
		[merged, onAction, onError, isStreaming, registry, contextData, renderPendingComponent],
	)

	const grouped = groupButtons(nodes)

	// A component with a body does not become a node until its closing tag
	// lands, so a card wrapping a whole response shows nothing the entire time
	// it streams. pendingTag only covers the moment a tag name is arriving, and
	// goes undefined in between. Falling back to the innermost open tag keeps a
	// placeholder up for as long as something is genuinely still being built.
	// Open components in nodes render themselves, so only fall back when there are none.
	// Inside a component that waits to complete, its own placeholder already covers the rest.
	const hasOpen = nodes.some((n) => n.type === 'component' && n.open)
	const insideComplete =
		hasOpen && !!meta?.openTags?.some((t) => registry.whileOpen(t) === 'complete')
	const pendingLabel = insideComplete
		? undefined
		: (meta?.pendingTag ?? (hasOpen ? undefined : meta?.openTags?.[meta.openTags.length - 1]))

	const placeholder =
		isStreaming && pendingLabel && renderPendingComponent !== null ? (
			<div key="mdocui-shimmer">
				{renderPendingComponent ? (
					renderPendingComponent(pendingLabel)
				) : (
					<ComponentShimmer pendingTag={pendingLabel} />
				)}
			</div>
		) : null
	// A tag arriving inside an open component belongs inside it, not after it.
	const host = placeholder ? innermostOpen(nodes) : undefined
	const pending = host ? { host, placeholder } : undefined

	return (
		<MdocUIProvider value={ctx}>
			<div
				// A new reply must not take over a submitted form or an open tab from the last one
				key={replyIds.get(nodes) ?? 0}
				data-mdocui
				style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
			>
				{grouped.map((item, idx) => {
					if (item.type === 'button-row') {
						return (
							<div
								key={`br-${idx}`}
								data-mdocui-button-row
								style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
							>
								{item.nodes.map((node, j) => {
									const nodeKey = node.type === 'component' ? `btn-${idx}-${j}` : `btn-${idx}-${j}`
									return renderNode(node, nodeKey, ctx, renderProse, classNames)
								})}
							</div>
						)
					}
					const nodeKey =
						item.node.type === 'component' ? `${item.node.name}-${idx}` : `prose-${idx}`
					return renderNode(item.node, nodeKey, ctx, renderProse, classNames, pending)
				})}
				{!host && placeholder}
			</div>
		</MdocUIProvider>
	)
}

interface Pending {
	host: ComponentNode
	placeholder: React.ReactNode
}

/** The deepest component still open at the end of the stream. */
function innermostOpen(nodes: ASTNode[]): ComponentNode | undefined {
	let host: ComponentNode | undefined
	let list = nodes
	for (;;) {
		const last = list[list.length - 1]
		if (last?.type !== 'component' || !last.open) return host
		host = last
		list = last.children
	}
}

function renderNode(
	node: ASTNode,
	key: string,
	ctx: RendererContext,
	renderProse?: (content: string, key: string) => React.ReactNode,
	classNames?: Record<string, string>,
	pending?: Pending,
): React.ReactNode {
	if (node.type === 'prose') return renderProseNode(node, key, renderProse)
	return renderComponentNode(node, key, ctx, renderProse, classNames, pending)
}

function renderProseNode(
	node: ProseNode,
	key: string,
	renderProse?: (content: string, key: string) => React.ReactNode,
): React.ReactNode {
	if (renderProse) {
		return <React.Fragment key={key}>{renderProse(node.content, key)}</React.Fragment>
	}
	return <SimpleMarkdown key={key} content={node.content} dataKey={key} />
}

function renderComponentNode(
	node: ComponentNode,
	key: string,
	ctx: RendererContext,
	renderProse?: (content: string, key: string) => React.ReactNode,
	classNames?: Record<string, string>,
	pending?: Pending,
): React.ReactNode {
	const Component = ctx.components[node.name]
	if (!Component) {
		warnOnce(
			`Renderer has no component for "${node.name}". Pass it the same components list as useRenderer.`,
		)
		return null
	}

	if (node.open && ctx.registry.whileOpen(node.name) === 'complete') {
		if (ctx.renderPendingComponent === null) return null
		return (
			<React.Fragment key={key}>
				{ctx.renderPendingComponent ? (
					ctx.renderPendingComponent(node.name)
				) : (
					<ComponentShimmer pendingTag={node.name} />
				)}
			</React.Fragment>
		)
	}

	let cache = resolvedProps.get(ctx.registry)
	if (!cache) {
		cache = new WeakMap()
		resolvedProps.set(ctx.registry, cache)
	}
	let props = cache.get(node)
	if (!props) {
		props = ctx.registry.resolveProps(node.name, node.props) ?? node.props
		cache.set(node, props)
	}

	if (!ctx.isStreaming && ctx.registry.has(node.name) && !warnedNodes.has(node)) {
		warnedNodes.add(node)
		const validation = ctx.registry.validate(node.name, node.props)
		if (!validation.valid) {
			console.warn(`[mdocui] <${node.name}> invalid props:`, validation.errors.join(', '))
		}
	}

	const kids = ctx.registry.skipsBlankText(node.name)
		? node.children.filter((child) => child.type !== 'prose' || child.content.trim())
		: node.children
	const rendered = kids.map((child, i) => {
		const childId = child.type === 'component' ? `${child.name}-${i}` : `p-${i}`
		return renderNode(child, `${key}-${childId}`, ctx, renderProse, classNames, pending)
	})
	if (pending?.host === node) rendered.push(pending.placeholder)
	const children = rendered.length > 0 ? rendered : undefined

	return (
		<div key={key} style={{ display: 'contents' }}>
			<AnimateIn isStreaming={ctx.isStreaming}>
				<MdocUIErrorBoundary
					componentName={node.name}
					resetKey={key}
					onError={ctx.onError}
					componentProps={props}
				>
					<Component
						name={node.name}
						props={props}
						className={classNames?.[node.name]}
						onAction={ctx.onAction}
						isStreaming={ctx.isStreaming}
						isOpen={node.open === true}
					>
						{children}
					</Component>
				</MdocUIErrorBoundary>
			</AnimateIn>
		</div>
	)
}

const defaultRegistry = createRegistry()
