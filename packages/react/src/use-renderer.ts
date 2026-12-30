import type { ASTNode, ParseMeta } from '@mdocui/core'
import { createRegistry, StreamingParser } from '@mdocui/core'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MdocComponent } from './component'
import { warnOnce } from './warn'

export interface UseRendererOptions {
	/** Your components, from component(), so their tags are recognized. */
	components?: readonly MdocComponent[]
	/** Content to show from the first render, so it is in server-rendered HTML too. */
	initialContent?: string
	/** Treat initialContent as still streaming, so later replaceContent calls append to it. */
	initialStreaming?: boolean
}

export interface ReplaceContentOptions {
	/**
	 * Keep streaming state so shimmer/pendingTag render.
	 * You MUST call done() when the stream ends, or reset() on unmount,
	 * otherwise isStreaming will remain true indefinitely.
	 */
	streaming?: boolean
}

export interface UseRendererReturn {
	nodes: ASTNode[]
	meta: ParseMeta
	isStreaming: boolean
	push: (chunk: string) => void
	replaceContent: (content: string, options?: ReplaceContentOptions) => void
	done: () => void
	reset: () => void
}

export function useRenderer({
	components,
	initialContent,
	initialStreaming = false,
}: UseRendererOptions = {}): UseRendererReturn {
	const registry = useMemo(() => createRegistry(components), [components])
	// Parsed once during the first render; effects never run on the server.
	const [seed] = useState(() => {
		if (!initialContent) return null
		const parser = new StreamingParser({
			knownTags: registry.knownTags(),
			voidTags: registry.voidTags(),
		})
		parser.write(initialContent)
		if (!initialStreaming) parser.flush()
		return {
			parser,
			nodes: initialStreaming ? parser.getSnapshot() : [...parser.getNodes()],
			meta: parser.getMeta(),
		}
	})
	const parserRef = useRef<StreamingParser | null>(seed?.parser ?? null)
	const registryRef = useRef(registry)
	// NOTE: registry is captured once at parser creation time. If registry changes
	// after the first push(), call reset() first to pick up the new tag definitions.
	registryRef.current = registry

	const streamingRef = useRef(seed !== null && initialStreaming)
	// Text the parser holds from replaceContent, while it can still be appended to.
	const streamedTextRef = useRef<string | null>(
		seed && initialStreaming ? (initialContent ?? null) : null,
	)
	// The last replaceContent input, so an identical call does no work.
	const lastContentRef = useRef<{ content: string; streaming: boolean } | null>(
		seed && initialContent !== undefined
			? { content: initialContent, streaming: initialStreaming }
			: null,
	)
	const doneRef = useRef(false)
	const rafRef = useRef<number | null>(null)

	const [nodes, setNodes] = useState<ASTNode[]>(seed?.nodes ?? [])
	const [meta, setMeta] = useState<ParseMeta>(
		seed?.meta ?? { errors: [], nodeCount: 0, isComplete: true },
	)
	const [isStreaming, setIsStreaming] = useState(seed !== null && initialStreaming)

	const getParser = useCallback(() => {
		if (!parserRef.current) {
			parserRef.current = new StreamingParser({
				knownTags: registryRef.current.knownTags(),
				voidTags: registryRef.current.voidTags(),
			})
		}
		return parserRef.current
	}, [])

	const push = useCallback(
		(chunk: string) => {
			if (doneRef.current) {
				if (chunk) {
					warnOnce('push() after done() is ignored. Call reset() before each new reply.')
				}
				return
			}
			streamedTextRef.current = null
			lastContentRef.current = null
			if (!streamingRef.current) {
				streamingRef.current = true
				setIsStreaming(true)
			}
			getParser().write(chunk)

			// Schedule a render for the next frame if one isn't already pending.
			// This guarantees at most one React update per frame (~60fps) regardless
			// of how fast tokens arrive, while always rendering the latest parser state.
			if (rafRef.current === null) {
				rafRef.current = requestAnimationFrame(() => {
					rafRef.current = null
					const current = parserRef.current
					if (!current) return
					setNodes(current.getSnapshot())
					setMeta(current.getMeta())
				})
			}
		},
		[getParser],
	)

	const done = useCallback(() => {
		if (rafRef.current !== null) {
			cancelAnimationFrame(rafRef.current)
			rafRef.current = null
		}
		const parser = getParser()
		parser.flush()
		streamedTextRef.current = null
		lastContentRef.current = null
		setNodes([...parser.getNodes()])
		setMeta(parser.getMeta())
		streamingRef.current = false
		doneRef.current = true
		setIsStreaming(false)
	}, [getParser])

	const replaceContent = useCallback(
		(content: string, options?: ReplaceContentOptions) => {
			const streaming = options?.streaming === true
			const last = lastContentRef.current
			if (!doneRef.current && last?.content === content && last.streaming === streaming) return
			lastContentRef.current = { content, streaming }
			if (rafRef.current !== null) {
				cancelAnimationFrame(rafRef.current)
				rafRef.current = null
			}
			doneRef.current = false
			const previous = streamedTextRef.current
			if (previous !== null && parserRef.current && content.startsWith(previous)) {
				if (content.length > previous.length)
					parserRef.current.write(content.slice(previous.length))
			} else {
				parserRef.current?.reset()
				parserRef.current = null
				getParser().write(content)
			}
			const active = getParser()
			streamedTextRef.current = options?.streaming ? content : null
			if (options?.streaming) {
				if (!streamingRef.current) {
					streamingRef.current = true
					setIsStreaming(true)
				}
			} else {
				active.flush()
				streamingRef.current = false
				setIsStreaming(false)
			}
			setNodes(options?.streaming ? active.getSnapshot() : [...active.getNodes()])
			setMeta(active.getMeta())
		},
		[getParser],
	)

	const reset = useCallback(() => {
		if (rafRef.current !== null) {
			cancelAnimationFrame(rafRef.current)
			rafRef.current = null
		}
		doneRef.current = false
		streamedTextRef.current = null
		lastContentRef.current = null
		parserRef.current?.reset()
		parserRef.current = null
		setNodes([])
		setMeta({ errors: [], nodeCount: 0, isComplete: true })
		streamingRef.current = false
		setIsStreaming(false)
	}, [])

	useEffect(() => {
		if (isStreaming) return
		for (const { code, tagName } of meta.errors) {
			if (code !== 'unknown_tag') continue
			warnOnce(
				`Unknown component "${tagName}" was left out. If it is yours, add it to the components you pass to useRenderer.`,
			)
		}
	}, [isStreaming, meta])

	useEffect(() => {
		return () => {
			if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
		}
	}, [])

	return { nodes, meta, isStreaming, push, replaceContent, done, reset }
}
