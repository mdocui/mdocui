export enum TokenizerState {
	IN_PROSE = 'IN_PROSE',
	IN_TAG = 'IN_TAG',
	IN_STRING = 'IN_STRING',
}

export enum TokenType {
	PROSE = 'PROSE',
	TAG_OPEN = 'TAG_OPEN',
	TAG_SELF_CLOSE = 'TAG_SELF_CLOSE',
	TAG_CLOSE = 'TAG_CLOSE',
}

export interface Token {
	type: TokenType
	raw: string
	name?: string
	attrs?: string
	selfClosing?: boolean
}

export class Tokenizer {
	private state: TokenizerState = TokenizerState.IN_PROSE
	private buffer = ''
	private proseBuffer = ''
	private stringChar: string | null = null
	private escaped = false
	private tokens: Token[] = []
	// A character held back because deciding what it means needs the character
	// after it, which has not arrived yet. `{%` and `%}` are two characters, and
	// a chunk boundary can fall between them.
	private pending = ''
	// Open [ and { in the tag being read: a } that closes one is part of a value
	private depth = 0
	// The tag so far ends in a > or } that models write instead of %}
	private wrongEnd = false

	getState(): TokenizerState {
		return this.state
	}

	getBuffer(): string {
		return this.buffer
	}

	hasPending(): boolean {
		return this.pending.length > 0
	}

	write(chunk: string): Token[] {
		this.tokens = []

		const input = this.pending + chunk
		this.pending = ''

		for (let i = 0; i < input.length; i++) {
			const char = input[i]
			const next = input[i + 1]

			// The last character of a chunk has no lookahead. If it could begin a
			// delimiter, hold it and decide once the next chunk arrives. Otherwise a
			// split `{%` goes out as prose and a split `%}` never closes the tag.
			if (next === undefined) {
				if (this.state === TokenizerState.IN_PROSE && char === '{') {
					this.pending = char
					break
				}
				if (this.state === TokenizerState.IN_TAG && (char === '%' || char === '{')) {
					this.pending = char
					break
				}
			}

			switch (this.state) {
				case TokenizerState.IN_PROSE:
					if (char === '{' && next === '%') {
						this.flushProse()
						this.buffer = '{%'
						this.state = TokenizerState.IN_TAG
						i++
					} else {
						this.proseBuffer += char
					}
					break

				case TokenizerState.IN_TAG:
					if (this.wrongEnd && (char === '\n' || (char === '{' && next === '%'))) {
						this.emitTag()
						this.state = TokenizerState.IN_PROSE
						i--
						break
					}
					this.buffer += char
					if (/\S/.test(char)) this.wrongEnd = this.depth === 0 && (char === '>' || char === '}')
					// A backtick only quotes as a value, code=`...`
					if (char === '"' || char === "'" || (char === '`' && this.buffer.at(-2) === '=')) {
						this.stringChar = char
						this.escaped = false
						this.state = TokenizerState.IN_STRING
					} else if (char === '%' && next === '}') {
						this.buffer += '}'
						i++
						this.emitTag()
						this.state = TokenizerState.IN_PROSE
					} else if (char === '[' || char === '{') {
						this.depth++
					} else if ((char === ']' || char === '}') && this.depth > 0) {
						this.depth--
					}
					break

				case TokenizerState.IN_STRING:
					this.buffer += char
					if (this.escaped) {
						this.escaped = false
					} else if (char === '\\') {
						this.escaped = true
					} else if (char === this.stringChar) {
						this.stringChar = null
						this.state = TokenizerState.IN_TAG
					}
					break
			}
		}

		if (this.state === TokenizerState.IN_PROSE) {
			this.flushProse()
		}

		return this.tokens
	}

	flush(): Token[] {
		this.tokens = []

		// Nothing more is coming, so a held character is just itself.
		if (this.pending) {
			if (this.state === TokenizerState.IN_PROSE) {
				this.proseBuffer += this.pending
			} else {
				this.buffer += this.pending
			}
			this.pending = ''
		}

		if (this.wrongEnd) {
			this.emitTag()
			this.state = TokenizerState.IN_PROSE
		} else if (this.state === TokenizerState.IN_TAG || this.state === TokenizerState.IN_STRING) {
			this.proseBuffer += this.buffer
			this.buffer = ''
			this.state = TokenizerState.IN_PROSE
		}

		this.flushProse()
		return this.tokens
	}

	reset(): void {
		this.state = TokenizerState.IN_PROSE
		this.buffer = ''
		this.proseBuffer = ''
		this.stringChar = null
		this.escaped = false
		this.tokens = []
		this.pending = ''
		this.depth = 0
		this.wrongEnd = false
	}

	private flushProse(): void {
		if (this.proseBuffer.length > 0) {
			this.tokens.push({ type: TokenType.PROSE, raw: this.proseBuffer })
			this.proseBuffer = ''
		}
	}

	private emitTag(): void {
		const raw = this.buffer
		this.buffer = ''
		this.depth = 0
		this.wrongEnd = false

		const inner = raw
			.slice(2)
			.trimEnd()
			.replace(/%?[>}]$/, '')
			.trim()
		if (inner.length === 0) return

		if (inner.startsWith('/')) {
			this.tokens.push({
				type: TokenType.TAG_CLOSE,
				raw,
				name: inner.slice(1).trim().split(/\s/)[0],
			})
			return
		}

		const selfClosing = inner.endsWith('/')
		const content = selfClosing ? inner.slice(0, -1).trim() : inner
		const wsMatch = content.match(/\s/)
		const wsIdx = wsMatch?.index ?? -1

		this.tokens.push({
			type: selfClosing ? TokenType.TAG_SELF_CLOSE : TokenType.TAG_OPEN,
			raw,
			name: wsIdx === -1 ? content : content.slice(0, wsIdx),
			attrs: wsIdx === -1 ? '' : content.slice(wsIdx + 1).trim(),
			selfClosing,
		})
	}
}
