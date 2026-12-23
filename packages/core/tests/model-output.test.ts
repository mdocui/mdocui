import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createRegistry } from '../src/create-registry'
import { StreamingParser } from '../src/parser'
import type { ASTNode } from '../src/types'

// Raw model responses, saved unedited by scripts/capture-responses.mts.
const dir = join(__dirname, 'fixtures/responses')
const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) =>
	f.endsWith('.md'),
)

// Mistakes not handled yet. Fixing one fails its test until the entry is removed.
const KNOWN_PROBLEMS: Record<string, string[]> = {
	// {% for %} shown as code, in backticks or a fence, is dropped from the text
	'deepseek-v3.2/template-code.md': [
		'unknown_tag else',
		'unknown_tag endfor',
		'unknown_tag endif',
		'unknown_tag for',
		'unknown_tag if',
	],
	'qwen3-coder-480b/template-code.md': [
		'unknown_tag else',
		'unknown_tag endfor',
		'unknown_tag for',
	],
	// code written as the body instead of the code prop
	'qwen3-coder-480b/code-help.md': ['invalid code-block.code'],
	// a consent checkbox marked required, which checkbox does not support
	'deepseek-v3.2/survey.md': ['unknown prop checkbox.required'],
	'qwen3-coder-480b/survey.md': ['unknown prop checkbox.required'],
	// a format hint, ignored
	'qwen3-coder-480b/settings.md': ['unknown prop input.title'],
	// one closing tag too many, harmless
	'qwen3-coder-480b/project.md': ['malformed stack'],
}

const registry = createRegistry()

function propProblems(nodes: ASTNode[]): string[] {
	return nodes.flatMap((n) => {
		if (n.type === 'prose') return []
		const def = registry.get(n.name)
		// Validation strips unknown props, but they are how a misread attribute shows up.
		// button takes any extra prop.
		const extra =
			n.name === 'button'
				? []
				: Object.keys(n.props).filter((k) => !(k in (def?.props.shape ?? {})))
		return [
			...registry
				.validate(n.name, n.props)
				.errors.map((e) => `invalid ${n.name}.${e.split(':')[0]}`),
			...extra.map((k) => `unknown prop ${n.name}.${k}`),
			...propProblems(n.children),
		]
	})
}

function parse(input: string, size: number) {
	const parser = new StreamingParser({
		knownTags: registry.knownTags(),
		voidTags: registry.voidTags(),
	})
	for (let i = 0; i < input.length; i += size) parser.write(input.slice(i, i + size))
	parser.flush()
	return { nodes: parser.getNodes(), errors: parser.getMeta().errors }
}

describe('saved model responses', () => {
	it('has a fixture for every known problem', () => {
		expect(files).toEqual(expect.arrayContaining(Object.keys(KNOWN_PROBLEMS)))
	})

	it.each(files)('%s', (file) => {
		const input = readFileSync(join(dir, file), 'utf8')
		const whole = parse(input, input.length)
		const problems = [
			...whole.errors.map((e) => `${e.code} ${e.tagName}`),
			...propProblems(whole.nodes),
		]
		expect([...new Set(problems)].sort()).toEqual(KNOWN_PROBLEMS[file] ?? [])
		expect(parse(input, 7)).toEqual(whole)
	})
})
