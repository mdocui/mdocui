import { parseAttributes } from './attributes'
import type { Token } from './tokenizer'
import { Tokenizer, TokenType } from './tokenizer'
import type { ASTNode, ComponentNode, ParseError, ParseMeta, ProseNode } from './types'

export interface ParserOptions {
	dropUnknown?: boolean
	knownTags?: Set<string>
	/** Tags that take no body. One written without its "/" is closed for the model. */
	voidTags?: Set<string>
}

export class StreamingParser {
	private tokenizer = new Tokenizer()
	private completedNodes: ASTNode[] = []
	private bodyStack: BodyFrame[] = []
	private errors: ParseError[] = []
	// Backticks: the run being read, and the length of the run that opened the current code
	private tickRun = 0
	private codeTicks = 0
	// A component was found inside this code fence, so the fence is a mistake: drop its closing
	// line. Fences deeper than it belong to the component.
	private strayFence: { ticks: number; depth: number } | null = null
	private options: Required<ParserOptions>

	constructor(options?: ParserOptions) {
		this.options = {
			dropUnknown: options?.dropUnknown ?? true,
			knownTags: options?.knownTags ?? new Set(),
			voidTags: options?.voidTags ?? new Set(),
		}
	}

	write(chunk: string): ASTNode[] {
		const tokens = this.tokenizer.write(chunk)
		const newNodes: ASTNode[] = []

		for (const token of tokens) {
			this.processToken(token, newNodes)
		}

		// Merge leading prose node with last completed node if both are prose
		// Create a fresh node instead of mutating the previously-returned one
		if (
			newNodes.length > 0 &&
			newNodes[0].type === 'prose' &&
			this.completedNodes.length > 0 &&
			this.completedNodes[this.completedNodes.length - 1].type === 'prose'
		) {
			const lastCompleted = this.completedNodes[this.completedNodes.length - 1] as ProseNode
			const merged: ProseNode = {
				type: 'prose',
				content: lastCompleted.content + (newNodes[0] as ProseNode).content,
			}
			this.completedNodes[this.completedNodes.length - 1] = merged
			this.completedNodes.push(...newNodes.slice(1))
		} else {
			this.completedNodes.push(...newNodes)
		}

		return newNodes
	}

	/** Flush remaining buffers. Open body tags are force-closed. */
	flush(): ASTNode[] {
		const remaining = this.tokenizer.flush()
		const newNodes: ASTNode[] = []

		for (const token of remaining) {
			this.processToken(token, newNodes)
		}
		this.handleProse(this.endTickRun(), newNodes)

		this.closeVoid(newNodes)
		while (this.bodyStack.length > 0) {
			const frame = this.popFrame()
			this.errors.push({
				code: 'unclosed',
				tagName: frame.name,
				message: `Tag "{% ${frame.name} %}" was never closed`,
			})
			const node = this.buildComponentNode(frame)
			if (this.isInBody()) {
				this.currentFrame().children.push(node)
			} else {
				newNodes.push(node)
			}
		}

		// Merge leading prose node with last completed if both prose (same as write())
		if (
			newNodes.length > 0 &&
			newNodes[0].type === 'prose' &&
			this.completedNodes.length > 0 &&
			this.completedNodes[this.completedNodes.length - 1].type === 'prose'
		) {
			const lastCompleted = this.completedNodes[this.completedNodes.length - 1] as ProseNode
			const merged: ProseNode = {
				type: 'prose',
				content: lastCompleted.content + (newNodes[0] as ProseNode).content,
			}
			this.completedNodes[this.completedNodes.length - 1] = merged
			this.completedNodes.push(...newNodes.slice(1))
		} else {
			this.completedNodes.push(...newNodes)
		}
		return newNodes
	}

	getNodes(): ASTNode[] {
		return this.completedNodes
	}

	/**
	 * Completed nodes plus the components that have opened but not closed,
	 * marked `open: true` with their children so far. Later writes do not
	 * change a returned snapshot.
	 */
	getSnapshot(): ASTNode[] {
		if (this.bodyStack.length === 0) return [...this.completedNodes]
		let inner: ComponentNode | null = null
		for (let i = this.bodyStack.length - 1; i >= 0; i--) {
			const frame = this.bodyStack[i]
			// Prose nodes inside open frames are appended to in place, so copy them.
			const children = frame.children.map((c) => (c.type === 'prose' ? { ...c } : c))
			if (inner) children.push(inner)
			inner = { ...this.buildComponentNode({ ...frame, children }), open: true }
		}
		return [...this.completedNodes, inner as ComponentNode]
	}

	getMeta(): ParseMeta {
		const tokenizerState = this.tokenizer.getState()
		const buffer = this.tokenizer.getBuffer()
		const isBuffering = tokenizerState === 'IN_TAG' || tokenizerState === 'IN_STRING'

		let pendingTag: string | undefined
		if (isBuffering && buffer.length > 2) {
			const afterDelimiter = buffer.slice(2).trimStart()
			const spaceIdx = afterDelimiter.search(/\s/)
			const rawName = spaceIdx === -1 ? afterDelimiter : afterDelimiter.slice(0, spaceIdx)
			const name = rawName.endsWith('/') ? rawName.slice(0, -1) : rawName
			// Only report a name once something follows it. Until then "ca" could
			// still become "card" or "callout", and a renderer would label a
			// placeholder with a component that does not exist.
			const settled = spaceIdx !== -1 || rawName.endsWith('/') || rawName.endsWith('%')
			if (name && settled && !name.startsWith('/')) {
				pendingTag = name
			}
		}

		return {
			errors: [...this.errors],
			nodeCount: this.completedNodes.length,
			isComplete: this.bodyStack.length === 0 && !isBuffering && !this.tokenizer.hasPending(),
			pendingTag: isBuffering ? pendingTag : undefined,
			openTags: this.bodyStack.length > 0 ? this.bodyStack.map((f) => f.name) : undefined,
			bufferLength: isBuffering ? buffer.length : undefined,
		}
	}

	reset(): void {
		this.tokenizer.reset()
		this.completedNodes = []
		this.bodyStack = []
		this.errors = []
		this.tickRun = 0
		this.codeTicks = 0
		this.strayFence = null
	}

	private processToken(token: Token, out: ASTNode[]): void {
		if (token.type === TokenType.PROSE) {
			this.handleProse(this.trackCode(token.raw), out)
			return
		}

		this.handleProse(this.endTickRun(), out)
		// A tag we don't know, shown as code, is template syntax the reader should see.
		// Known tags still render: models sometimes fence their components by mistake.
		const inCode =
			this.codeTicks > 0 ||
			this.strayFence !== null ||
			(this.isInBody() && this.takesCode(this.currentFrame()))
		if (inCode && !this.isKnown(token.name ?? '')) {
			this.handleProse(this.trackCode(token.raw), out)
			return
		}
		if (this.codeTicks >= 3 && !this.strayFence) {
			this.strayFence = { ticks: this.codeTicks, depth: this.fenceDepth() }
			this.codeTicks = 0
			this.dropFenceLine(out)
		}

		switch (token.type) {
			case TokenType.TAG_SELF_CLOSE:
				this.handleSelfClose(token, out)
				break
			case TokenType.TAG_OPEN:
				this.handleOpen(token, out)
				break
			case TokenType.TAG_CLOSE:
				this.handleClose(token, out)
				break
		}
	}

	/** Follow code spans and fences. Returns the text to keep, without a stray fence's closing line. */
	private trackCode(text: string): string {
		let kept = ''
		for (const char of text) {
			if (char === '`') {
				this.tickRun++
				// In a stray fence, wait to see whether this run closes it
				if (!this.atStrayFence()) kept += char
				continue
			}
			kept += this.endTickRun(char) + char
			// shortcut: inline code ends at a newline, so a stray backtick can't turn the
			// rest into code; track blank lines instead if models wrap code spans
			if (char === '\n' && this.codeTicks < 3) this.codeTicks = 0
		}
		return kept
	}

	/** Returns the backticks trackCode held back, unless they closed a stray fence. */
	private endTickRun(next = '\n'): string {
		if (this.tickRun === 0) return ''
		const run = this.tickRun
		this.tickRun = 0
		const stray = this.atStrayFence()
		if (stray && run >= stray.ticks) {
			this.strayFence = null
			if (/\s/.test(next)) return ''
			// Text right after the backticks, as in ```js, opens a fence instead
			this.codeTicks = run
		} else if (this.codeTicks === 0) {
			this.codeTicks = run
		} else if (run === this.codeTicks || (this.codeTicks >= 3 && run > this.codeTicks)) {
			this.codeTicks = 0
		}
		return stray ? '`'.repeat(run) : ''
	}

	/** The stray fence, when backticks here could close it. */
	private atStrayFence() {
		return this.strayFence && this.fenceDepth() <= this.strayFence.depth ? this.strayFence : null
	}

	/** Open components, without a tag that takes no body: text after it is not inside it. */
	private fenceDepth(): number {
		const depth = this.bodyStack.length
		if (depth === 0) return 0
		const frame = this.currentFrame()
		return this.options.voidTags.has(frame.name) && !this.takesCode(frame) ? depth - 1 : depth
	}

	/** Remove a fence's opening line when nothing but blank space follows it. */
	private dropFenceLine(out: ASTNode[]): void {
		const target = this.isInBody()
			? this.currentFrame().children
			: out.length > 0
				? out
				: this.completedNodes
		const last = target[target.length - 1]
		if (last?.type !== 'prose') return
		// An earlier write may hold the start of the same text
		const completed = this.completedNodes[this.completedNodes.length - 1]
		const before =
			target === out && out.length === 1 && completed?.type === 'prose' ? completed : null
		const text = (before?.content ?? '') + last.content
		const content = text.replace(/(^|\n)[ \t]*`{3,}[^\n`]*\n\s*$/, '$1')
		if (content === text) return
		target.pop()
		if (before) this.completedNodes.pop()
		// A new node: the old one may already be rendered
		if (content.trim()) (before ? this.completedNodes : target).push({ type: 'prose', content })
	}

	private handleProse(content: string, out: ASTNode[]): void {
		if (content.length === 0) return

		const target = this.isInBody() ? this.currentFrame().children : out
		const last = target.length > 0 ? target[target.length - 1] : null

		// Merge consecutive prose nodes instead of creating fragments
		if (last && last.type === 'prose') {
			last.content += content
		} else {
			target.push({ type: 'prose', content } as ProseNode)
		}
	}

	private handleSelfClose(token: Token, out: ASTNode[]): void {
		const name = token.name ?? ''
		if (!this.isKnown(name)) {
			this.errors.push({
				code: 'unknown_tag',
				tagName: name,
				message: `Unknown component: ${name}`,
				raw: token.raw,
			})
			if (!this.options.dropUnknown) {
				this.handleProse(token.raw, out)
			}
			return
		}

		this.closeVoid(out)
		const props = parseAttributes(token.attrs ?? '')
		const node: ComponentNode = {
			type: 'component',
			name,
			props,
			children: [],
			selfClosing: true,
		}

		if (this.isInBody()) {
			this.currentFrame().children.push(node)
		} else {
			out.push(node)
		}
	}

	private handleOpen(token: Token, out: ASTNode[]): void {
		const name = token.name ?? ''
		if (!this.isKnown(name)) {
			this.errors.push({
				code: 'unknown_tag',
				tagName: name,
				message: `Unknown component: ${name}`,
				raw: token.raw,
			})
			return
		}

		this.closeVoid(out)
		this.bodyStack.push({
			name,
			props: parseAttributes(token.attrs ?? ''),
			children: [],
		})
	}

	private handleClose(token: Token, out: ASTNode[]): void {
		const name = token.name ?? ''

		let frameIdx = -1
		for (let i = this.bodyStack.length - 1; i >= 0; i--) {
			if (this.bodyStack[i].name === name) {
				frameIdx = i
				break
			}
		}

		if (frameIdx === -1) {
			this.errors.push({
				code: 'malformed',
				tagName: name,
				message: `Closing tag "{% /${name} %}" has no matching opening tag`,
				raw: token.raw,
			})
			return
		}

		if (frameIdx < this.bodyStack.length - 1) this.closeVoid(out)

		// force-close anything nested above the matching opener
		while (this.bodyStack.length > frameIdx + 1) {
			const orphan = this.popFrame()
			this.errors.push({
				code: 'unclosed',
				tagName: orphan.name,
				message: `Tag "{% ${orphan.name} %}" was force-closed by "{% /${name} %}"`,
			})
			const orphanNode = this.buildComponentNode(orphan)
			this.bodyStack[this.bodyStack.length - 1].children.push(orphanNode)
		}

		const frame = this.popFrame()
		const node = this.buildComponentNode(frame)

		if (this.isInBody()) {
			this.currentFrame().children.push(node)
		} else {
			out.push(node)
		}
	}

	/**
	 * Close an innermost tag that takes no body, putting the text it collected
	 * after it. This waits for the next component rather than closing on sight,
	 * because models do sometimes write a body and a closing tag.
	 */
	private closeVoid(out: ASTNode[]): void {
		if (!this.isInBody() || !this.options.voidTags.has(this.currentFrame().name)) return
		const frame = this.popFrame()
		const target = this.isInBody() ? this.currentFrame().children : out
		if (this.takesCode(frame)) target.push(this.buildComponentNode(frame))
		else target.push(this.buildComponentNode({ ...frame, children: [] }), ...frame.children)
	}

	/**
	 * Models often write code as the body of a code-block instead of its `code` prop.
	 * A custom code-block that takes children is not in voidTags and keeps them.
	 */
	private takesCode(frame: BodyFrame): boolean {
		return (
			frame.name === 'code-block' &&
			!('code' in frame.props) &&
			this.options.voidTags.has(frame.name)
		)
	}

	private buildComponentNode(frame: BodyFrame): ComponentNode {
		const takesCode = this.takesCode(frame)
		const code = takesCode
			? frame.children
					.map((c) => (c.type === 'prose' ? c.content : ''))
					.join('')
					.replace(/^[ \t]*\r?\n/, '')
					.trimEnd()
			: ''
		return {
			type: 'component',
			name: frame.name,
			props: code ? { ...frame.props, code } : frame.props,
			children: takesCode ? [] : frame.children,
			selfClosing: false,
		}
	}

	private popFrame(): BodyFrame {
		return this.bodyStack.pop() as BodyFrame
	}

	private isInBody(): boolean {
		return this.bodyStack.length > 0
	}

	private currentFrame(): BodyFrame {
		return this.bodyStack[this.bodyStack.length - 1]
	}

	private isKnown(name: string): boolean {
		if (this.options.knownTags.size === 0) return true
		return this.options.knownTags.has(name)
	}
}

interface BodyFrame {
	name: string
	props: Record<string, unknown>
	children: ASTNode[]
}
