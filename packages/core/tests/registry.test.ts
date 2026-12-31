import { describe, expect, expectTypeOf, it } from 'vitest'
import { z } from 'zod'
import { parseAttributes } from '../src/attributes'
import { createRegistry } from '../src/create-registry'
import {
	allDefinitions,
	button,
	callout,
	chart,
	image,
	progress,
	select,
	stat,
	table,
	tabs,
} from '../src/definitions'
import { generatePrompt } from '../src/prompt'
import { ComponentRegistry, defineComponent, type PropsOf } from '../src/registry'

const buttonDef = defineComponent({
	name: 'button',
	description: 'Clickable action button',
	props: z.object({
		action: z.string().describe('Action to perform'),
		label: z.string().describe('Button text'),
		variant: z.enum(['primary', 'secondary']).optional().describe('Visual style'),
	}),
	children: 'none',
})

const calloutDef = defineComponent({
	name: 'callout',
	description: 'Highlighted message block',
	props: z.object({
		type: z.enum(['info', 'warning', 'error']).describe('Callout severity'),
		title: z.string().optional().describe('Optional title'),
	}),
	children: 'any',
})

describe('ComponentRegistry', () => {
	it('registers and retrieves components', () => {
		const reg = new ComponentRegistry()
		reg.register(buttonDef)
		expect(reg.get('button')).toBe(buttonDef)
		expect(reg.has('button')).toBe(true)
		expect(reg.has('unknown')).toBe(false)
	})

	it('registerAll adds multiple components', () => {
		const reg = new ComponentRegistry()
		reg.registerAll([buttonDef, calloutDef])
		expect(reg.names()).toEqual(['button', 'callout'])
	})

	it('knownTags returns Set of names', () => {
		const reg = new ComponentRegistry()
		reg.registerAll([buttonDef, calloutDef])
		const tags = reg.knownTags()
		expect(tags).toBeInstanceOf(Set)
		expect(tags.has('button')).toBe(true)
		expect(tags.has('callout')).toBe(true)
	})

	it('validates correct props', () => {
		const reg = new ComponentRegistry()
		reg.register(buttonDef)
		const result = reg.validate('button', { action: 'continue', label: 'Go' })
		expect(result.valid).toBe(true)
		expect(result.errors).toEqual([])
		expect(result.props).toEqual({ action: 'continue', label: 'Go' })
	})

	it('validates with optional props', () => {
		const reg = new ComponentRegistry()
		reg.register(buttonDef)
		const result = reg.validate('button', {
			action: 'continue',
			label: 'Go',
			variant: 'secondary',
		})
		expect(result.valid).toBe(true)
	})

	it('rejects invalid props', () => {
		const reg = new ComponentRegistry({ coerce: false })
		reg.register(buttonDef)
		const result = reg.validate('button', { action: 123 })
		expect(result.valid).toBe(false)
		expect(result.errors.length).toBeGreaterThan(0)
	})

	it('rejects unknown component', () => {
		const reg = new ComponentRegistry()
		const result = reg.validate('unknown', {})
		expect(result.valid).toBe(false)
		expect(result.errors).toEqual(['Unknown component: unknown'])
	})
})

describe('Coercion in built-in definitions', () => {
	it('coerces numbers to strings in table rows', () => {
		const reg = new ComponentRegistry()
		reg.register(table)
		const result = reg.validate('table', {
			headers: ['Product', 'Units', 'Revenue'],
			rows: [
				['Shoes', 842, '$33,680'],
				['Hats', 631, '$18,930'],
			],
		})
		expect(result.valid).toBe(true)
		expect(result.props?.rows).toEqual([
			['Shoes', '842', '$33,680'],
			['Hats', '631', '$18,930'],
		])
	})

	it('coerces numbers to strings in table headers', () => {
		const reg = new ComponentRegistry()
		reg.register(table)
		const result = reg.validate('table', {
			headers: [1, 2, 3],
			rows: [['a', 'b', 'c']],
		})
		expect(result.valid).toBe(true)
		expect(result.props?.headers).toEqual(['1', '2', '3'])
	})

	it('coerces string values to numbers in chart', () => {
		const reg = new ComponentRegistry()
		reg.register(chart)
		const result = reg.validate('chart', {
			type: 'bar',
			labels: ['Q1', 'Q2'],
			values: ['100', '200'],
		})
		expect(result.valid).toBe(true)
		expect(result.props?.values).toEqual([100, 200])
	})

	it('coerces numbers to strings in tabs labels', () => {
		const reg = new ComponentRegistry()
		reg.register(tabs)
		const result = reg.validate('tabs', {
			labels: [2024, 2025, 2026],
		})
		expect(result.valid).toBe(true)
		expect(result.props?.labels).toEqual(['2024', '2025', '2026'])
	})

	it('coerces numbers to strings in select options', () => {
		const reg = new ComponentRegistry()
		reg.register(select)
		const result = reg.validate('select', {
			name: 'qty',
			options: [1, 2, 3, 4, 5],
		})
		expect(result.valid).toBe(true)
		expect(result.props?.options).toEqual(['1', '2', '3', '4', '5'])
	})

	it('maps "flat" and "stable" trend aliases to "neutral" in stat', () => {
		const reg = new ComponentRegistry()
		reg.register(stat)

		const flat = reg.validate('stat', { label: 'Revenue', value: '$1M', trend: 'flat' })
		expect(flat.valid).toBe(true)
		expect(flat.props?.trend).toBe('neutral')

		const stable = reg.validate('stat', { label: 'Revenue', value: '$1M', trend: 'stable' })
		expect(stable.valid).toBe(true)
		expect(stable.props?.trend).toBe('neutral')

		const up = reg.validate('stat', { label: 'Revenue', value: '$1M', trend: 'Up' })
		expect(up.valid).toBe(true)
		expect(up.props?.trend).toBe('up')
	})

	it('case-insensitive enums across components', () => {
		const reg = new ComponentRegistry()
		reg.registerAll([callout, button, chart])

		const r1 = reg.validate('callout', { type: 'Info' })
		expect(r1.valid).toBe(true)
		expect(r1.props?.type).toBe('info')

		const r2 = reg.validate('button', { action: 'go', label: 'Go', variant: 'Primary' })
		expect(r2.valid).toBe(true)
		expect(r2.props?.variant).toBe('primary')

		const r3 = reg.validate('chart', { type: 'Bar', labels: ['A'], values: [1] })
		expect(r3.valid).toBe(true)
		expect(r3.props?.type).toBe('bar')
	})

	it('coerces string numbers in progress and image', () => {
		const reg = new ComponentRegistry()
		reg.registerAll([progress, image])

		const r1 = reg.validate('progress', { value: '75', max: '100' })
		expect(r1.valid).toBe(true)
		expect(r1.props?.value).toBe(75)
		expect(r1.props?.max).toBe(100)

		const r2 = reg.validate('image', { src: 'a.png', alt: 'test', width: '300', height: '200' })
		expect(r2.valid).toBe(true)
		expect(r2.props?.width).toBe(300)
		expect(r2.props?.height).toBe(200)
	})
})

describe('object props', () => {
	const reg = createRegistry([
		defineComponent({
			name: 'order',
			description: 'Order',
			props: z.object({ owner: z.object({ id: z.number() }), note: z.string().optional() }),
			children: 'none',
		}),
	])

	it('reads an object written as an attribute, and leaves text alone', () => {
		const attrs = parseAttributes('owner={"id": 7} note={"a":1}')
		expect(reg.validate('order', attrs).props).toEqual({ owner: { id: 7 }, note: '{"a":1}' })
		const code = parseAttributes('code={"a":1}')
		expect(reg.validate('code-block', code).props).toEqual({ code: '{"a":1}' })
	})

	it.each([
		['the field that is wrong', 'owner={"id":"x"}', /^owner\.id: /],
		['only the other prop', 'owner={"id":7} note=5', /^note: /],
		['text that is not JSON', 'owner={nope}', /^owner: .*expected object/],
	])('reports %s', (_, text, message) => {
		const { valid, errors } = reg.validate('order', parseAttributes(text))
		expect(valid).toBe(false)
		expect(errors).toEqual([expect.stringMatching(message)])
	})

	it('keeps the object when another prop is wrong', () => {
		const attrs = parseAttributes('owner={"id":7} note=5')
		expect(reg.validate('order', attrs).props).toEqual({ owner: { id: 7 }, note: 5 })
	})
})

describe('input min and max', () => {
	const reg = createRegistry()
	const bounds = (min: unknown) => reg.validate('input', { name: 'd', type: 'date', min })

	it('accepts numbers and dates, and shows both in the prompt', () => {
		expect(bounds('5').props?.min).toBe(5)
		expect(bounds('2027-01-31').props?.min).toBe('2027-01-31')
		expect(generatePrompt(reg)).toContain('min — number | string: Minimum number, or date')
	})

	it('explains what it expects for anything else', () => {
		for (const min of ['tomorrow', '2027-02-30', ['a'], '', false])
			expect(bounds(min).errors).toEqual([
				'min: Invalid input: expected a number, or a date like 2027-01-31',
			])
	})
})

describe('Registry error messages', () => {
	it('names the prop, or gives only the message when the rule covers several', () => {
		const reg = createRegistry()
		expect(reg.validate('stat', { value: '1' }).errors[0]).toMatch(/^label: /)
		expect(reg.validate('input', { name: 'a', minLength: 5, maxLength: 2 }).errors).toEqual([
			'minLength must be <= maxLength',
		])
	})
})

describe('Registry coerce mode', () => {
	it('falls back to raw props on validation failure when coerce=true', () => {
		const reg = new ComponentRegistry({ coerce: true })
		reg.register(buttonDef)

		// Invalid props are still reported, and the raw props come back to render with
		const result = reg.validate('button', { action: 123, label: 456, extra: 'field' })
		expect(result.valid).toBe(false)
		expect(result.errors.length).toBeGreaterThan(0)
		expect(result.props).toEqual({ action: 123, label: 456, extra: 'field' })
	})

	it('still returns parsed props when validation succeeds in coerce mode', () => {
		const reg = new ComponentRegistry({ coerce: true })
		reg.register(buttonDef)

		const result = reg.validate('button', { action: 'go', label: 'Click' })
		expect(result.valid).toBe(true)
		expect(result.props).toEqual({ action: 'go', label: 'Click' })
	})

	it('falls back to raw props by default', () => {
		const reg = new ComponentRegistry()
		reg.register(buttonDef)

		const result = reg.validate('button', { action: 123 })
		expect(result.valid).toBe(false)
		expect(result.props).toEqual({ action: 123 })
	})

	it('rejects invalid props when coerce is false', () => {
		const reg = new ComponentRegistry({ coerce: false })
		reg.register(buttonDef)

		const result = reg.validate('button', { action: 123 })
		expect(result.valid).toBe(false)
		expect(result.errors.length).toBeGreaterThan(0)
	})
})

describe('whileOpen', () => {
	it('defaults to progressive', () => {
		const reg = new ComponentRegistry()
		reg.register(buttonDef)
		expect(reg.whileOpen('button')).toBe('progressive')
	})

	it('reads the definition and marks form as complete', () => {
		const reg = new ComponentRegistry().registerAll(allDefinitions)
		expect(reg.whileOpen('form')).toBe('complete')
		expect(reg.whileOpen('card')).toBe('progressive')
	})
})

describe('defineComponent', () => {
	it('infers prop types from the schema', () => {
		const def = defineComponent({
			name: 'count',
			description: 'A number',
			props: z.object({ n: z.number(), note: z.string().optional() }),
		})
		expectTypeOf<PropsOf<typeof def>>().toEqualTypeOf<{ n: number; note?: string | undefined }>()
	})
})

describe('createRegistry', () => {
	const weather = defineComponent({
		name: 'weather',
		description: 'City weather',
		props: z.object({ city: z.string() }),
		children: 'none',
	})

	it('has the built-ins plus the given definitions', () => {
		const reg = createRegistry([weather])
		expect(reg.has('weather')).toBe(true)
		expect(reg.has('callout')).toBe(true)
	})

	it('accepts components that carry a definition', () => {
		expect(createRegistry([{ definition: weather }]).has('weather')).toBe(true)
	})

	it('a definition with a built-in name replaces it', () => {
		const myStat = defineComponent({
			name: 'stat',
			description: 'Mine',
			props: z.object({}),
			children: 'none',
		})
		expect(createRegistry([myStat]).get('stat')?.description).toBe('Mine')
	})
})

describe('resolveProps', () => {
	const counter = defineComponent({
		name: 'counter',
		description: 'A count',
		props: z.object({ n: z.coerce.number(), on: z.boolean().default(false) }),
		children: 'none',
	})

	it('gives the parsed props, so coercion and defaults reach the component', () => {
		expect(createRegistry([counter]).resolveProps('counter', { n: '5' })).toEqual({
			n: 5,
			on: false,
		})
	})

	it('reads a quoted "false" as false for built-in flags', () => {
		expect(
			createRegistry().resolveProps('button', { action: 'go', label: 'Go', disabled: 'false' }),
		).toMatchObject({
			disabled: false,
		})
		expect(
			createRegistry().resolveProps('button', { action: 'go', label: 'Go', disabled: 'true' }),
		).toMatchObject({
			disabled: true,
		})
	})

	it('falls back to the raw props when invalid and coercing', () => {
		expect(createRegistry([counter]).resolveProps('counter', { n: 'x' })).toEqual({ n: 'x' })
	})

	it('returns null for invalid props when not coercing', () => {
		expect(
			createRegistry([counter], { coerce: false }).resolveProps('counter', { n: 'x' }),
		).toBeNull()
	})

	it('passes props through for a component it does not know', () => {
		expect(createRegistry().resolveProps('mystery', { a: '1' })).toEqual({ a: '1' })
	})
})

it('takes a starting value, or null for none', () => {
	const reg = createRegistry()
	for (const value of ['2027-01-01', 4, true, null]) {
		expect(reg.validate('input', { name: 'a', value }).valid).toBe(true)
	}
})

it('reads a list written inside quotes', () => {
	const reg = createRegistry()
	const select = { name: 's', options: '["S", "M"]', value: 'M' }
	expect(reg.validate('select', select)).toMatchObject({
		valid: true,
		props: { options: ['S', 'M'], value: 'M' },
	})
	expect(reg.validate('table', { headers: '["A"]', rows: '[["1"]]' }).valid).toBe(true)
	expect(reg.validate('select', { name: 's', options: '[S, M]' }).valid).toBe(false)
	// Text stays text where the component wants text
	expect(reg.validate('input', { name: 'a', value: '["S"]' }).props?.value).toBe('["S"]')
})

it('accepts a phone number field', () => {
	expect(createRegistry().validate('input', { name: 'phone', type: 'tel' }).valid).toBe(true)
})
