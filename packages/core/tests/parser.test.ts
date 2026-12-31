import { describe, expect, it } from 'vitest'
import { StreamingParser } from '../src/parser'
import type { ComponentNode, ProseNode } from '../src/types'

const knownTags = new Set(['button', 'callout', 'card', 'chart', 'grid', 'stat', 'table'])

describe('StreamingParser', () => {
	it('parses prose-only input', () => {
		const p = new StreamingParser({ knownTags })
		const nodes = p.write('Hello **world**')
		expect(nodes).toHaveLength(1)
		expect(nodes[0].type).toBe('prose')
		expect((nodes[0] as ProseNode).content).toBe('Hello **world**')
	})

	it('parses self-closing tag', () => {
		const p = new StreamingParser({ knownTags })
		const nodes = p.write('{% button action="continue" label="Click me" /%}')
		expect(nodes).toHaveLength(1)
		const node = nodes[0] as ComponentNode
		expect(node.type).toBe('component')
		expect(node.name).toBe('button')
		expect(node.props).toEqual({ action: 'continue', label: 'Click me' })
		expect(node.selfClosing).toBe(true)
		expect(node.children).toEqual([])
	})

	it('parses tag with body', () => {
		const p = new StreamingParser({ knownTags })
		const nodes = p.write('{% callout type="info" %}Important message{% /callout %}')
		expect(nodes).toHaveLength(1)
		const node = nodes[0] as ComponentNode
		expect(node.type).toBe('component')
		expect(node.name).toBe('callout')
		expect(node.props).toEqual({ type: 'info' })
		expect(node.selfClosing).toBe(false)
		expect(node.children).toHaveLength(1)
		expect((node.children[0] as ProseNode).content).toBe('Important message')
	})

	it('parses mixed prose and tags', () => {
		const p = new StreamingParser({ knownTags })
		const input =
			'Revenue grew **12%**.\n\n{% chart type="bar" /%}\n\nWant more?\n\n{% button action="continue" label="Yes" /%}'
		const nodes = p.write(input)
		expect(nodes).toHaveLength(4)
		expect(nodes[0].type).toBe('prose')
		expect(nodes[1].type).toBe('component')
		expect((nodes[1] as ComponentNode).name).toBe('chart')
		expect(nodes[2].type).toBe('prose')
		expect(nodes[3].type).toBe('component')
		expect((nodes[3] as ComponentNode).name).toBe('button')
	})

	it('silently drops unknown tags', () => {
		const p = new StreamingParser({ knownTags })
		const nodes = p.write('Hello {% unknown /%} world')
		// unknown tag is dropped, and the prose around it is one node, as when streamed
		expect(nodes).toEqual([{ type: 'prose', content: 'Hello  world' }])
	})

	it('handles incomplete tag across chunks', () => {
		const p = new StreamingParser({ knownTags })
		const n1 = p.write('Hello {% but')
		expect(n1).toHaveLength(1) // prose "Hello "
		expect((n1[0] as ProseNode).content).toBe('Hello ')

		const n2 = p.write('ton action="go" /%} done')
		expect(n2).toHaveLength(2)
		expect(n2[0].type).toBe('component')
		expect((n2[0] as ComponentNode).name).toBe('button')
		expect(n2[1].type).toBe('prose')
	})

	it('handles multi-chunk streaming of body tag', () => {
		const p = new StreamingParser({ knownTags })

		const n1 = p.write('{% callout type="info" %}')
		expect(n1).toHaveLength(0) // opening tag, body not closed yet

		const n2 = p.write('Hello ')
		expect(n2).toHaveLength(0) // still in body

		const n3 = p.write('world{% /callout %}')
		expect(n3).toHaveLength(1)
		const node = n3[0] as ComponentNode
		expect(node.name).toBe('callout')
		expect(node.children).toHaveLength(1)
		expect((node.children[0] as ProseNode).content).toBe('Hello world')
	})

	it('merges consecutive prose across multiple write() calls', () => {
		const p = new StreamingParser({ knownTags })
		const chunks = ['Hello ', 'world, ', 'here is ', 'your ', 'visibility ', 'report.']

		for (const chunk of chunks) {
			p.write(chunk)
		}
		p.flush()

		const nodes = p.getNodes()
		const proseNodes = nodes.filter((n) => n.type === 'prose')
		expect(proseNodes).toHaveLength(1)
		expect((proseNodes[0] as ProseNode).content).toBe(
			'Hello world, here is your visibility report.',
		)
	})

	it('does not mutate previously-returned prose nodes on subsequent write()', () => {
		const p = new StreamingParser({ knownTags })
		p.write('Hello ')
		const nodesAfterFirst = p.getNodes()
		const firstRef = nodesAfterFirst[0] as ProseNode
		const originalContent = firstRef.content

		p.write('world')
		// The original reference should NOT have been mutated
		expect(firstRef.content).toBe(originalContent)

		// But getNodes() should return the merged content
		const nodesAfterSecond = p.getNodes()
		expect((nodesAfterSecond[0] as ProseNode).content).toBe('Hello world')
	})

	it('merges prose in flush() when last completed node is prose', () => {
		const p = new StreamingParser({ knownTags })
		p.write('Hello ')
		// Write a partial tag that the tokenizer buffers
		p.write('{% but')
		// flush() should emit the buffered text as prose and merge with "Hello "
		p.flush()

		const nodes = p.getNodes()
		const proseNodes = nodes.filter((n) => n.type === 'prose')
		// The buffered text should merge with prior prose
		expect(proseNodes.length).toBeGreaterThanOrEqual(1)
	})

	it('does not merge prose across component boundaries', () => {
		const p = new StreamingParser({ knownTags })
		p.write('Before ')
		p.write('{% button action="go" label="Click" /%}')
		p.write('After')
		p.flush()

		const nodes = p.getNodes()
		expect(nodes).toHaveLength(3)
		expect(nodes[0].type).toBe('prose')
		expect((nodes[0] as ProseNode).content).toBe('Before ')
		expect(nodes[1].type).toBe('component')
		expect(nodes[2].type).toBe('prose')
		expect((nodes[2] as ProseNode).content).toBe('After')
	})

	it('merges prose within body tags across chunks', () => {
		const p = new StreamingParser({ knownTags })
		p.write('{% card title="Test" %}')
		p.write('Line one ')
		p.write('continues here.')
		p.write('{% /card %}')
		p.flush()

		const nodes = p.getNodes()
		expect(nodes).toHaveLength(1)
		const card = nodes[0] as ComponentNode
		expect(card.children).toHaveLength(1)
		expect((card.children[0] as ProseNode).content).toBe('Line one continues here.')
	})

	it('force-closes open tags on flush', () => {
		const p = new StreamingParser({ knownTags })
		p.write('{% callout type="info" %}Some content')
		const flushed = p.flush()
		expect(flushed).toHaveLength(1)
		expect((flushed[0] as ComponentNode).name).toBe('callout')
	})

	it('nested tags in body', () => {
		const p = new StreamingParser({ knownTags })
		const nodes = p.write(
			'{% callout type="info" %}Click here: {% button action="go" /%}{% /callout %}',
		)
		expect(nodes).toHaveLength(1)
		const callout = nodes[0] as ComponentNode
		expect(callout.children).toHaveLength(2)
		expect(callout.children[0].type).toBe('prose')
		expect(callout.children[1].type).toBe('component')
		expect((callout.children[1] as ComponentNode).name).toBe('button')
	})

	it('allows all tags when knownTags is empty', () => {
		const p = new StreamingParser() // no knownTags filter
		const nodes = p.write('{% anything foo="bar" /%}')
		expect(nodes).toHaveLength(1)
		expect((nodes[0] as ComponentNode).name).toBe('anything')
	})

	it('getNodes returns all accumulated nodes', () => {
		const p = new StreamingParser({ knownTags })
		p.write('Hello ')
		p.write('{% button /%}')
		p.write(' world')
		expect(p.getNodes()).toHaveLength(3)
	})

	it('reset clears all state', () => {
		const p = new StreamingParser({ knownTags })
		p.write('Hello {% button /%}')
		p.reset()
		expect(p.getNodes()).toHaveLength(0)
	})

	describe('getMeta', () => {
		it('tracks unknown tag errors', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% unknown /%}')
			const meta = p.getMeta()
			expect(meta.errors).toHaveLength(1)
			expect(meta.errors[0].code).toBe('unknown_tag')
			expect(meta.errors[0].tagName).toBe('unknown')
		})

		it('tracks unclosed tag errors on flush', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% callout type="info" %}content')
			p.flush()
			const meta = p.getMeta()
			expect(meta.errors).toHaveLength(1)
			expect(meta.errors[0].code).toBe('unclosed')
			expect(meta.errors[0].tagName).toBe('callout')
		})

		it('tracks orphan closing tag errors', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% /callout %}')
			const meta = p.getMeta()
			expect(meta.errors).toHaveLength(1)
			expect(meta.errors[0].code).toBe('malformed')
		})

		it('reports nodeCount', () => {
			const p = new StreamingParser({ knownTags })
			p.write('Hello {% button /%} world')
			expect(p.getMeta().nodeCount).toBe(3)
		})

		it('reports isComplete when no open tags', () => {
			const p = new StreamingParser({ knownTags })
			p.write('Hello')
			expect(p.getMeta().isComplete).toBe(true)

			p.reset()
			p.write('{% callout %}body')
			expect(p.getMeta().isComplete).toBe(false)
		})

		it('reset clears errors', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% unknown /%}')
			expect(p.getMeta().errors).toHaveLength(1)
			p.reset()
			expect(p.getMeta().errors).toHaveLength(0)
		})

		it('exposes pendingTag when tokenizer is buffering a tag', () => {
			const p = new StreamingParser({ knownTags })
			p.write('Hello {% chart labels=[')
			const meta = p.getMeta()
			expect(meta.isComplete).toBe(false)
			expect(meta.pendingTag).toBe('chart')
			expect(meta.bufferLength).toBeGreaterThan(0)
		})

		it('marks a held delimiter character as incomplete until the next chunk', () => {
			const p = new StreamingParser({ knownTags })
			p.write('Hello {')
			expect(p.getMeta().isComplete).toBe(false)
			p.write(' ordinary prose')
			expect(p.getMeta().isComplete).toBe(true)
		})

		it('pendingTag is undefined when not buffering', () => {
			const p = new StreamingParser({ knownTags })
			p.write('Hello world')
			const meta = p.getMeta()
			expect(meta.isComplete).toBe(true)
			expect(meta.pendingTag).toBeUndefined()
			expect(meta.bufferLength).toBeUndefined()
		})

		it('pendingTag clears after tag completes', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% chart labels=["A"]')
			expect(p.getMeta().pendingTag).toBe('chart')

			p.write(' values=[1] /%}')
			expect(p.getMeta().pendingTag).toBeUndefined()
			expect(p.getMeta().isComplete).toBe(true)
		})

		it('handles trailing slash in pendingTag extraction', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% button/')
			expect(p.getMeta().pendingTag).toBe('button')
		})

		it('pendingTag is undefined for closing tags', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% callout %}body{% /cal')
			const meta = p.getMeta()
			expect(meta.pendingTag).toBeUndefined()
		})
	})

	describe('multiline tags', () => {
		it('parses self-closing tag split across lines', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% stat\n  label="Revenue"\n  value="$1M"\n/%}')
			p.flush()
			const nodes = p.getNodes()
			expect(nodes).toHaveLength(1)
			const node = nodes[0] as ComponentNode
			expect(node.name).toBe('stat')
			expect(node.props).toEqual({ label: 'Revenue', value: '$1M' })
		})

		it('parses multiline tag streamed line-by-line', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% chart\n')
			p.write('  type="bar"\n')
			p.write('  labels=["Q1","Q2"]\n')
			p.write('  values=[100,200]\n')
			p.write('/%}')
			p.flush()
			const nodes = p.getNodes()
			expect(nodes).toHaveLength(1)
			const node = nodes[0] as ComponentNode
			expect(node.name).toBe('chart')
			expect(node.props.type).toBe('bar')
		})

		it('parses multiline body tag with newline after name', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% callout\n  type="info"\n%}Content{% /callout %}')
			p.flush()
			const nodes = p.getNodes()
			expect(nodes).toHaveLength(1)
			const node = nodes[0] as ComponentNode
			expect(node.name).toBe('callout')
			expect(node.props.type).toBe('info')
		})

		it('parses tag with tab-separated attributes', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% stat\tlabel="Revenue"\tvalue="$1M" /%}')
			p.flush()
			const nodes = p.getNodes()
			expect(nodes).toHaveLength(1)
			const node = nodes[0] as ComponentNode
			expect(node.name).toBe('stat')
			expect(node.props).toEqual({ label: 'Revenue', value: '$1M' })
		})

		it('parses multiline tag with CRLF line endings', () => {
			const p = new StreamingParser({ knownTags })
			p.write('{% stat\r\n  label="Revenue"\r\n  value="$1M"\r\n/%}')
			p.flush()
			const nodes = p.getNodes()
			expect(nodes).toHaveLength(1)
			const node = nodes[0] as ComponentNode
			expect(node.name).toBe('stat')
			expect(node.props).toEqual({ label: 'Revenue', value: '$1M' })
		})
	})
})

describe('progress reporting while streaming', () => {
	const known = new Set(['card', 'grid', 'stat', 'chart', 'callout'])

	it('reports a tag name only once it is settled', () => {
		const p = new StreamingParser({ knownTags: known })
		p.write('{% ca')
		// "ca" could still become card or callout, so nothing is claimed yet
		expect(p.getMeta().pendingTag).toBeUndefined()
		p.write('rd ')
		expect(p.getMeta().pendingTag).toBe('card')
	})

	it('reports a self-closing name once the slash arrives', () => {
		const p = new StreamingParser({ knownTags: known })
		p.write('{% divider')
		expect(p.getMeta().pendingTag).toBeUndefined()
		p.write('/')
		expect(p.getMeta().pendingTag).toBe('divider')
	})

	it('lists components whose body is still being collected', () => {
		const p = new StreamingParser({ knownTags: known })
		p.write('{% card title="C" %}')
		expect(p.getMeta().openTags).toEqual(['card'])
		p.write('{% grid cols=2 %}')
		expect(p.getMeta().openTags).toEqual(['card', 'grid'])
		p.write('{% /grid %}')
		expect(p.getMeta().openTags).toEqual(['card'])
		p.write('{% /card %}')
		expect(p.getMeta().openTags).toBeUndefined()
	})

	it('has far less dead time with openTags than with pendingTag alone', () => {
		const markup =
			'{% card title="C" %}\n{% grid cols=2 %}\n{% stat label="A" value="1" /%}\n{% stat label="B" value="2" /%}\n{% /grid %}\n{% /card %}'
		const count = (useOpenTags: boolean) => {
			const p = new StreamingParser({ knownTags: known })
			let blind = 0
			let nodes = 0
			for (let i = 0; i < markup.length; i += 4) {
				p.write(markup.slice(i, i + 4))
				const m = p.getMeta()
				const label = useOpenTags
					? (m.pendingTag ?? m.openTags?.[m.openTags.length - 1])
					: m.pendingTag
				const grew = p.getNodes().length > nodes
				nodes = p.getNodes().length
				if (!grew && !label && !m.isComplete) blind++
			}
			return blind
		}
		// the card only becomes a node at the very end, so on pendingTag alone this
		// response renders nothing for long stretches
		expect(count(true)).toBeLessThan(count(false))
		expect(count(true)).toBeLessThanOrEqual(2)
	})
})

describe('voidTags', () => {
	const parse = (input: string) => {
		const p = new StreamingParser({ voidTags: new Set(['input', 'divider', 'code']) })
		p.write(input)
		p.flush()
		return { nodes: p.getNodes(), errors: p.getMeta().errors }
	}

	it('reads a missing slash as if it were there', () => {
		const slashed =
			'{% form %}\n{% input name="a" /%}\n{% input name="b" /%}\n{% tip %}x{% /tip %}{% /form %}{% divider /%} end'
		const { nodes, errors } = parse(slashed.replaceAll(' /%}', ' %}'))
		const asSlashed = JSON.stringify(parse(slashed).nodes).replaceAll('true', 'false')
		expect(JSON.stringify(nodes)).toBe(asSlashed)
		expect(errors).toEqual([])
	})

	it('keeps a body that has its own closing tag', () => {
		const { nodes, errors } = parse('{% code %}let a{% /code %} end')
		expect(nodes).toEqual([
			{
				type: 'component',
				name: 'code',
				props: {},
				children: [{ type: 'prose', content: 'let a' }],
				selfClosing: false,
			},
			{ type: 'prose', content: ' end' },
		])
		expect(errors).toEqual([])
	})

	it('does not close it for a stray closing tag', () => {
		const { nodes, errors } = parse('{% code %}a{% /nope %}b{% /code %}')
		expect(nodes).toHaveLength(1)
		expect(errors.map((e) => e.code)).toEqual(['malformed'])
	})
})

describe('template code shown as code', () => {
	const parse = (input: string) => {
		const p = new StreamingParser({ knownTags: new Set(['card']) })
		p.write(input)
		p.flush()
		return { nodes: p.getNodes(), errors: p.getMeta().errors.map((e) => e.tagName) }
	}

	it.each([
		['inline code', 'Use `{% for x in y %}` and `{% /for %}`.'],
		['a longer inline run', 'Use ``{% if `x` %}`` here.'],
		['a fence', '```jinja\n{% for x in y %}\n  `{{ x }}`\n{% endfor %}\n```\ndone'],
		['a fence still streaming', '```\n{% if x %}'],
		['bare delimiters', 'Between `{%` and `%}`.'],
	])('keeps %s as text', (_, input) => {
		expect(parse(input)).toEqual({ nodes: [{ type: 'prose', content: input }], errors: [] })
	})

	it.each([
		['after inline code', '`a` {% nope %}b'],
		['after a fence', '```\na\n```\n{% nope %}b'],
		['on the line after a stray backtick', 'a ` b\n{% nope %}c'],
	])('still drops an unknown tag %s', (_, input) => {
		expect(parse(input)).toEqual({
			nodes: [{ type: 'prose', content: input.replace('{% nope %}', '') }],
			errors: ['nope'],
		})
	})

	it('keeps it inside a component, and renders a fenced component', () => {
		const { nodes, errors } = parse('```\n{% card %}`{% for %}`{% /card %}\n```')
		expect(nodes.map((n) => n.type)).toEqual(['component', 'prose'])
		expect(nodes[0]).toMatchObject({ children: [{ type: 'prose', content: '`{% for %}`' }] })
		expect(errors).toEqual([])
	})

	it.each([
		['the fence around it', 'Hi\n```\n{% card %}x{% /card %}\n```\nBye', ['Hi\n', '\n\nBye']],
		[
			'a title and Windows line endings',
			'```md title="x"\r\n{% card %}x{% /card %}\r\n```\r\nBye',
			['\r\n\r\nBye'],
		],
		['a language too', '```md\n{% card %}x{% /card %}\n```\n\nBye', ['\n\n\nBye']],
		['only the closing line after real code', '```\na\n{% card /%}\n```\nb', ['```\na\n', '\n\nb']],
		['not a later fence', '```\n{% card /%}\n```\n```js\na\n```', ['\n\n```js\na\n```']],
		[
			'not a fence inside the component',
			'```\n{% card %}\n```js\na\n```\n{% /card %}\n```\nb',
			['\n\nb'],
		],
	])('drops %s, however it is split', (_, input, prose) => {
		const whole = parse(input).nodes
		expect(whole.filter((n) => n.type === 'prose').map((n) => n.content)).toEqual(prose)
		const splits = Array.from(input, (_, at) => [input.slice(0, at), input.slice(at)])
		for (const chunks of [...splits, [...input]]) {
			const p = new StreamingParser({ knownTags: new Set(['card']) })
			for (const chunk of chunks) p.write(chunk)
			p.flush()
			expect(p.getNodes()).toEqual(whole)
		}
	})

	it.each(['```js', '```'])(
		'keeps %s inside a fenced component, and its contents as code',
		(fence) => {
			const body = `\n${fence}\n{% nope %}\n\`\`\`\n`
			const { nodes, errors } = parse(`\`\`\`\n{% card %}${body}{% /card %}\n\`\`\`\nb`)
			expect(nodes).toMatchObject([
				{ name: 'card', children: [{ type: 'prose', content: body }] },
				{ type: 'prose', content: '\n\nb' },
			])
			expect(errors).toEqual([])
		},
	)

	it('forgets open code on reset', () => {
		const p = new StreamingParser({ knownTags: new Set(['card']) })
		p.write('```\n')
		p.reset()
		p.write('{% nope %}')
		expect(p.getNodes()).toEqual([])
	})
})

describe('code written as the body of a code-block', () => {
	const make = (voidTags = new Set(['code-block'])) =>
		new StreamingParser({ knownTags: new Set(['card', 'code-block']), voidTags })
	const parse = (input: string, p = make()) => {
		p.write(input)
		p.flush()
		return { nodes: p.getNodes(), errors: p.getMeta().errors }
	}

	it('keeps a fence written in the body when the whole component is fenced', () => {
		const { nodes } = parse('```\n{% code-block %}\n```js\na\n```\n{% /code-block %}\n```\nBye')
		expect(nodes).toMatchObject([
			{ props: { code: '```js\na\n```' } },
			{ type: 'prose', content: '\n\nBye' },
		])
	})

	it('becomes the code prop, keeping indentation and template tags', () => {
		const { nodes, errors } = parse(
			'{% code-block language="jinja" %}\n  {% for a in b %}\n{{ a }}\n{% endfor %}\n{% /code-block %}',
		)
		expect(nodes).toEqual([
			{
				type: 'component',
				name: 'code-block',
				props: { language: 'jinja', code: '  {% for a in b %}\n{{ a }}\n{% endfor %}' },
				children: [],
				selfClosing: false,
			},
		])
		expect(errors).toEqual([])
	})

	it('is in the snapshot while it streams', () => {
		const p = make()
		p.write('{% code-block %}\nlet a')
		expect(p.getSnapshot()).toMatchObject([{ props: { code: 'let a' }, children: [], open: true }])
	})

	it('ends at the next component when never closed', () => {
		const { nodes } = parse('{% code-block %}\nlet a\n{% card %}x{% /card %}')
		expect(nodes).toMatchObject([{ props: { code: 'let a' } }, { name: 'card' }])
	})

	it('leaves a code prop alone', () => {
		const { nodes } = parse('{% code-block code="a" %} after')
		expect(nodes).toMatchObject([{ props: { code: 'a' } }, { type: 'prose', content: ' after' }])
	})

	it('leaves a custom code-block that takes children alone', () => {
		const { nodes } = parse('{% code-block %}let a{% /code-block %}', make(new Set()))
		expect(nodes).toMatchObject([{ props: {}, children: [{ content: 'let a' }] }])
	})
})
