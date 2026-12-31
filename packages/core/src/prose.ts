/**
 * Markdown parsing for prose nodes, with no rendering attached.
 *
 * Returns tokens and blocks for a renderer to walk. Nothing here emits markup,
 * so no renderer needs innerHTML.
 *
 * Covers bold, italic, bold+italic, strikethrough, inline code, links,
 * headings (h1-h3), lists, fenced code, tables, quotes, and paragraph breaks.
 */

export interface InlineToken {
	type: 'text' | 'bold' | 'italic' | 'bolditalic' | 'strikethrough' | 'code' | 'link'
	content: string
	href?: string
}

export interface ProseBlock {
	type: 'heading' | 'ulist' | 'olist' | 'code' | 'table' | 'quote' | 'paragraph'
	level?: number // for headings: 1-3
	items?: string[] // for lists
	start?: number // for olist, when it does not start at 1
	content?: string // for heading / paragraph / code, and quote (markdown, for parseBlocks)
	language?: string // for code
	headers?: string[] // for table
	rows?: string[][] // for table, each as long as headers
}

// Order matters: bold+italic (***) before bold (**) before italic (*)
const INLINE_PATTERN =
	/(\*\*\*([^*]+?)\*\*\*|___([^_]+?)___)|(~~([^~]+?)~~)|(\*\*([^*]+?)\*\*|__([^_]+?)__)|(\*([^*\n]+?)\*|_([^_\n]+?)_)|(`([^`]+)`)|(\[([^\][]+)\]\(([^)\s]+)\))/g

// Matches markdown headings: 1–3 leading '#' characters, followed by space/tab, then non-whitespace content
const HEADING_RE = /^(#{1,3})[ \t]+(\S.*)$/
// Matches unordered list items: leading '-' or '*', followed by space/tab, then non-whitespace content
const UL_RE = /^[-*][ \t]+(\S.*)$/
// Matches ordered list items: one or more digits, then '.' or ')', followed by space/tab, then non-whitespace content
const OL_RE = /^(\d+)[.)][ \t]+(\S.*)$/
// Matches a code fence's opening line: three or more backticks, then an optional language
const FENCE_RE = /^(`{3,})([^`]*)$/
// Matches the line under a table's headers, such as | --- | :-: |
const TABLE_RULE_RE = /^\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?$/
// shortcut: nested quotes are flattened to one level, so deep nesting can't exhaust the stack
const QUOTE_RE = /^(?:>[ \t]*)*>[ \t]?/

function splitRow(line: string): string[] {
	return line
		.trim()
		.replace(/^\|/, '')
		.replace(/(?<!\\)\|$/, '')
		.split(/(?<!\\)\|/)
		.map((cell) => cell.trim().replaceAll('\\|', '|'))
}

/**
 * Href, but only if the scheme is safe. javascript: and data: come back
 * undefined, meaning render the label as plain text.
 */
export function sanitizeHref(href?: string): string | undefined {
	if (!href) return undefined
	const trimmed = href.trim()
	const lower = trimmed.toLowerCase()
	if (
		lower.startsWith('http://') ||
		lower.startsWith('https://') ||
		lower.startsWith('mailto:') ||
		lower.startsWith('tel:') ||
		(trimmed.startsWith('/') && !trimmed.startsWith('//')) ||
		trimmed.startsWith('#') ||
		trimmed.startsWith('?')
	) {
		return trimmed
	}
	return undefined
}

/** Split a single line of text into inline formatting tokens. */
export function parseInline(text: string): InlineToken[] {
	const tokens: InlineToken[] = []
	let lastIndex = 0

	for (const match of text.matchAll(INLINE_PATTERN)) {
		if (match.index > lastIndex) {
			tokens.push({ type: 'text', content: text.slice(lastIndex, match.index) })
		}

		if (match[1]) {
			// Bold+italic: ***text*** or ___text___
			tokens.push({ type: 'bolditalic', content: match[2] ?? match[3] })
		} else if (match[4]) {
			// Strikethrough: ~~text~~
			tokens.push({ type: 'strikethrough', content: match[5] })
		} else if (match[6]) {
			// Bold: **text** or __text__
			tokens.push({ type: 'bold', content: match[7] ?? match[8] })
		} else if (match[9]) {
			// Italic: *text* or _text_
			tokens.push({ type: 'italic', content: match[10] ?? match[11] })
		} else if (match[12]) {
			// Inline code: `code`
			tokens.push({ type: 'code', content: match[13] })
		} else if (match[14]) {
			// Link: [text](url)
			tokens.push({ type: 'link', content: match[15], href: match[16] })
		}

		lastIndex = match.index + match[0].length
	}

	if (lastIndex < text.length) {
		tokens.push({ type: 'text', content: text.slice(lastIndex) })
	}

	return tokens
}

/** Split prose content into block-level structures. */
export function parseBlocks(content: string): ProseBlock[] {
	const lines = content.split('\n')
	const blocks: ProseBlock[] = []
	let paraLines: string[] = []

	const flushParagraph = () => {
		if (paraLines.length > 0) {
			const text = paraLines.join('\n').trim()
			if (text) {
				blocks.push({ type: 'paragraph', content: text })
			}
			paraLines = []
		}
	}

	let i = 0
	while (i < lines.length) {
		const line = lines[i]
		const trimmed = line.trim()

		// Blank line ends the current paragraph
		if (!trimmed) {
			flushParagraph()
			i++
			continue
		}

		// Heading
		const headingMatch = trimmed.match(HEADING_RE)
		if (headingMatch) {
			flushParagraph()
			blocks.push({
				type: 'heading',
				level: headingMatch[1].length,
				content: headingMatch[2],
			})
			i++
			continue
		}

		// Fenced code: up to the closing fence, or the end while it is still streaming
		const fenceMatch = trimmed.match(FENCE_RE)
		if (fenceMatch) {
			flushParagraph()
			const fence = fenceMatch[1]
			// A fence inside a list item is indented, and so is its code
			const indent = new RegExp(`^[ \\t]{0,${line.length - line.trimStart().length}}`)
			const code: string[] = []
			i++
			while (i < lines.length) {
				const end = lines[i].trim()
				if (end.startsWith(fence) && !end.replace(/^`+/, '')) break
				code.push(lines[i].replace(indent, ''))
				i++
			}
			i++
			const block: ProseBlock = { type: 'code', content: code.join('\n') }
			const language = fenceMatch[2].trim().split(/\s/)[0]
			if (language) block.language = language
			blocks.push(block)
			continue
		}

		// Table: a header row with a rule of as many columns under it
		const rule = lines[i + 1]?.trim() ?? ''
		if (trimmed.includes('|') && rule.includes('|') && TABLE_RULE_RE.test(rule)) {
			const headers = splitRow(trimmed)
			if (splitRow(rule).length === headers.length) {
				flushParagraph()
				const rows: string[][] = []
				i += 2
				while (i < lines.length && lines[i].includes('|')) {
					const cells = splitRow(lines[i])
					rows.push(headers.map((_, c) => cells[c] ?? ''))
					i++
				}
				blocks.push({ type: 'table', headers, rows })
				continue
			}
		}

		// Quote: consecutive lines starting with >
		if (trimmed.startsWith('>')) {
			flushParagraph()
			const quoted: string[] = []
			while (i < lines.length && lines[i].trim().startsWith('>')) {
				quoted.push(lines[i].trim().replace(QUOTE_RE, ''))
				i++
			}
			blocks.push({ type: 'quote', content: quoted.join('\n') })
			continue
		}

		// Unordered list: collect consecutive items
		const ulMatch = trimmed.match(UL_RE)
		if (ulMatch) {
			flushParagraph()
			const items: string[] = [ulMatch[1]]
			i++
			while (i < lines.length) {
				const nextTrimmed = lines[i].trim()
				const nextUl = nextTrimmed.match(UL_RE)
				if (nextUl) {
					items.push(nextUl[1])
					i++
				} else {
					// a blank line or any other content ends the list
					break
				}
			}
			blocks.push({ type: 'ulist', items })
			continue
		}

		// Ordered list: collect consecutive items
		const olMatch = trimmed.match(OL_RE)
		if (olMatch) {
			flushParagraph()
			const items: string[] = [olMatch[2]]
			i++
			while (i < lines.length) {
				const nextTrimmed = lines[i].trim()
				const nextOl = nextTrimmed.match(OL_RE)
				if (nextOl) {
					items.push(nextOl[2])
					i++
				} else {
					break
				}
			}
			// Steps with code between them are separate lists, so keep their numbers
			const start = Number(olMatch[1])
			blocks.push(start === 1 ? { type: 'olist', items } : { type: 'olist', items, start })
			continue
		}

		// Regular text, accumulate into the paragraph
		paraLines.push(line)
		i++
	}

	flushParagraph()
	return blocks
}
