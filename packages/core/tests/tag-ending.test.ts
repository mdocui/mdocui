import { describe, expect, it } from 'vitest'
import { StreamingParser } from '../src/index'

const knownTags = new Set(['card', 'form', 'input', 'chart'])

/** Parses the text whole, one character at a time and split at every position. All must agree. */
function parse(text: string) {
	const run = (chunks: string[]) => {
		const parser = new StreamingParser({ knownTags })
		for (const chunk of chunks) parser.write(chunk)
		parser.flush()
		return { nodes: parser.getNodes(), errors: parser.getMeta().errors }
	}
	const whole = run([text])
	expect(run([...text])).toEqual(whole)
	for (let i = 1; i < text.length; i++) {
		expect(run([text.slice(0, i), text.slice(i)])).toEqual(whole)
	}
	return whole
}

describe('a tag that ends in > or } instead of %}', () => {
	const input = { type: 'component', name: 'input', props: { name: 'email' } }

	it.each(['">', '" >', '"}', '" %>', '">  ', '">\r'])('keeps the field after %j', (end) => {
		const { nodes, errors } = parse(
			`{% card title="Email${end}\n  {% input name="email" /%}\n{% /card %}`,
		)
		expect(errors).toEqual([])
		expect(nodes).toHaveLength(1)
		expect(nodes[0]).toMatchObject({ name: 'card', props: { title: 'Email' } })
		expect(nodes[0]).toHaveProperty(
			'children',
			expect.arrayContaining([expect.objectContaining(input)]),
		)
	})

	it('works with the next tag on the same line', () => {
		const { nodes, errors } = parse('{% card title="A">{% input name="email" />{% /card>')
		expect(errors).toEqual([])
		expect(nodes).toMatchObject([{ name: 'card', props: { title: 'A' }, children: [input] }])
	})

	it('closes a last tag written as {% /card}', () => {
		const { nodes, errors } = parse('{% card %}\nHi\n{% /card}')
		expect(errors).toEqual([])
		expect(nodes).toMatchObject([{ name: 'card', children: [{ content: '\nHi\n' }] }])
	})

	it('keeps text with an apostrophe after the tag', () => {
		const { nodes, errors } = parse(`{% card title="A">\nDon't stop\n{% /card %}`)
		expect(errors).toEqual([])
		expect(nodes).toMatchObject([{ children: [{ content: "\nDon't stop\n" }] }])
	})
})

describe('> and } inside a correct tag', () => {
	it.each([
		['in quotes', '{% card title="a >\n b }\n c" %}x{% /card %}', { title: 'a >\n b }\n c' }],
		[
			'closing a value over several lines',
			'{% card data={\n"a": {"b": [1,\n2]\n}\n}\ntitle="A"\n%}x{% /card %}',
			{ data: '{\n"a": {"b": [1,\n2]\n}\n}', title: 'A' },
		],
	])('%s', (_, text, props) => {
		const { nodes, errors } = parse(text)
		expect(errors).toEqual([])
		expect(nodes).toMatchObject([{ name: 'card', props, children: [{ content: 'x' }] }])
	})
})
