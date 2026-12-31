import { describe, expect, expectTypeOf, it } from 'vitest'
import { z } from 'zod'
import { createRegistry } from '../src/create-registry'
import { allDefinitions, defaultGroups } from '../src/definitions'
import { generatePrompt } from '../src/prompt'
import { ComponentRegistry, defineComponent } from '../src/registry'
import type { ActionEvent } from '../src/types'

describe('generatePrompt', () => {
	it('generates basic prompt with components', () => {
		const reg = new ComponentRegistry()
		reg.register(
			defineComponent({
				name: 'button',
				description: 'Clickable action button',
				props: z.object({
					action: z.string().describe('Action to perform'),
					label: z.string().describe('Button text'),
				}),
				children: 'none',
			}),
		)

		const prompt = generatePrompt(reg)
		expect(prompt).toContain('mdocUI format')
		expect(prompt).toContain('TAG SYNTAX')
		expect(prompt).toContain('{% button')
		expect(prompt).toContain('Clickable action button')
		expect(prompt).toContain('STREAMING GUIDELINE')
	})

	it('includes preamble', () => {
		const reg = new ComponentRegistry()
		const prompt = generatePrompt(reg, { preamble: 'You are a helpful assistant.' })
		expect(prompt).toMatch(/^You are a helpful assistant\./)
	})

	it('includes additional rules', () => {
		const reg = new ComponentRegistry()
		const prompt = generatePrompt(reg, {
			additionalRules: ['Always end with buttons', 'Keep responses concise'],
		})
		expect(prompt).toContain('RULES')
		expect(prompt).toContain('Always end with buttons')
		expect(prompt).toContain('Keep responses concise')
	})

	it('includes examples', () => {
		const reg = new ComponentRegistry()
		const prompt = generatePrompt(reg, {
			examples: ['Here is a sample response with a button.'],
		})
		expect(prompt).toContain('EXAMPLE')
		expect(prompt).toContain('Here is a sample response with a button.')
	})

	it('marks optional props with ?', () => {
		const reg = new ComponentRegistry()
		reg.register(
			defineComponent({
				name: 'chart',
				description: 'Data chart',
				props: z.object({
					type: z.string().describe('Chart type'),
					title: z.string().optional().describe('Chart title'),
				}),
			}),
		)
		const prompt = generatePrompt(reg)
		expect(prompt).toContain('title?')
	})

	it('generates empty components section when registry is empty', () => {
		const reg = new ComponentRegistry()
		const prompt = generatePrompt(reg)
		expect(prompt).not.toContain('## COMPONENTS')
		expect(prompt).toContain('TAG SYNTAX')
	})

	it('handles props schema wrapped in .refine() without throwing', () => {
		// .refine() wraps z.object() in ZodEffects, which has no .shape property.
		// formatComponent must unwrap it to avoid Object.keys(undefined) crashing.
		const reg = new ComponentRegistry()
		reg.register(
			defineComponent({
				name: 'input',
				description: 'Text input field',
				props: z
					.object({
						name: z.string().describe('Field name'),
						minLength: z.number().optional().describe('Min length'),
						maxLength: z.number().optional().describe('Max length'),
					})
					.refine((v) => (v.minLength ?? 0) <= (v.maxLength ?? Infinity), {
						message: 'minLength must be <= maxLength',
					}),
				children: 'none',
			}),
		)
		const prompt = generatePrompt(reg)
		expect(prompt).toContain('{% input')
		expect(prompt).toContain('Text input field')
		expect(prompt).toContain('minLength')
	})

	it('shows the tag syntax in every verbosity', () => {
		for (const verbosity of ['minimal', 'default'] as const) {
			const prompt = generatePrompt(createRegistry(), { verbosity })
			expect(prompt).toMatch(/Self-closing: {% .* \/%}/)
			expect(prompt).toMatch(/With body: +{% tagname/)
			expect(prompt).toContain('{% /tagname %}')
		}
	})

	it('describes a prop that contains itself, and arrays of mixed types', () => {
		const Node = z.object({
			name: z.string(),
			get kids() {
				return z.array(Node)
			},
		})
		const prompt = generatePrompt(
			createRegistry([
				defineComponent({
					name: 'tree',
					description: 'Tree',
					props: z.object({
						root: Node,
						mode: z.object({ m: z.preprocess((v) => (v as string).toLowerCase(), z.string()) }),
						mixed: z.array(z.union([z.object({ id: z.number() }), z.string()])),
					}),
					children: 'none',
				}),
			]),
		)
		expect(prompt).toContain('root — {"name": string, "kids": object[]}')
		expect(prompt).toContain('mode — {"m": string}')
		expect(prompt).toContain('mixed — ({"id": number} | string)[]')
	})

	it('describes objects, so the model knows their fields', () => {
		const registry = new ComponentRegistry().register(
			defineComponent({
				name: 'cart',
				description: 'Cart',
				props: z.object({
					items: z.array(z.object({ name: z.string(), price: z.number().optional() })),
					sizes: z.array(z.enum(['S', 'M'])),
					kind: z.literal('gift'),
					totals: z.record(z.string(), z.number()),
				}),
				children: 'none',
			}),
		)
		const prompt = generatePrompt(registry)
		expect(prompt).toContain('items — {"name": string, "price"?: number}[]:')
		expect(prompt).toContain('sizes — ("S" | "M")[]:')
		expect(prompt).toContain('kind — "gift":')
		expect(prompt).toContain('totals — {[key]: number}:')
	})

	it('groups components by category', () => {
		const reg = new ComponentRegistry()
		reg.registerAll([
			defineComponent({
				name: 'button',
				description: 'Clickable button',
				props: z.object({ label: z.string().describe('text') }),
				children: 'none',
			}),
			defineComponent({
				name: 'chart',
				description: 'Data chart',
				props: z.object({ type: z.string().describe('chart type') }),
			}),
			defineComponent({
				name: 'callout',
				description: 'Highlighted message',
				props: z.object({ type: z.string().describe('severity') }),
				children: 'any',
			}),
		])

		const prompt = generatePrompt(reg, {
			groups: [
				{
					name: 'Interactive',
					components: ['button'],
					notes: ['Use buttons for user actions'],
				},
				{
					name: 'Data',
					components: ['chart'],
				},
			],
		})

		expect(prompt).toContain('### Interactive')
		expect(prompt).toContain('> Use buttons for user actions')
		expect(prompt).toContain('### Data')
		// callout is ungrouped, should still appear
		expect(prompt).toContain('Highlighted message')
	})
})

describe('send action', () => {
	it('prompt documents action="send"', () => {
		const reg = new ComponentRegistry()
		reg.registerAll(allDefinitions)
		const prompt = generatePrompt(reg, { groups: defaultGroups })
		expect(prompt).toContain('action="send"')
		expect(prompt).not.toContain('action="continue"')
	})

	it('narrowing on send gives text as a string', () => {
		const handle = (e: ActionEvent) => {
			if (e.type === 'send') expectTypeOf(e.text).toEqualTypeOf<string>()
			if (e.type === 'select_change') expectTypeOf(e.value).toEqualTypeOf<string | boolean>()
		}
		expect(handle).toBeTypeOf('function')
	})
})
