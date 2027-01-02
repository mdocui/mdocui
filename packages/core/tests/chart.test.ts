import { describe, expect, it } from 'vitest'
import { chart } from '../src/components/data'
import type { VElement } from '../src/vnode'

function parts(name: string, props: Record<string, unknown>, className?: string) {
	const found: VElement[] = []
	const walk = (node: unknown) => {
		if (Array.isArray(node)) return node.forEach(walk)
		const el = node as VElement | null
		if (!el?.attrs) return
		if (el.attrs[`data-mdocui-chart-${name}`]) found.push(el)
		walk(el.children)
	}
	walk(chart({ props: { type: 'bar', labels: [], ...props }, className }))
	return found
}

// The share of the free height each bar grows into. The zero basis keeps text out of the sum.
function shares(values: unknown[], className?: string) {
	return parts('bar', { values }, className).map((bar) => {
		const style = bar.attrs.style as Record<string, unknown>
		expect(style.height).toBeUndefined()
		const [grow, shrink, basis] = String(style.flex).split(' ')
		expect([shrink, basis]).toEqual(['0', '0px'])
		return Number(grow)
	})
}

describe('chart bars', () => {
	it.each([undefined, 'my-chart'])('are in proportion to their values (class: %s)', (className) => {
		expect(shares([50, 75, 100], className)).toEqual([0.5, 0.75, 1])
	})

	it('scale to the largest value when all are below 1', () => {
		expect(shares([0.001, 0.002, 0.004])).toEqual([0.25, 0.5, 1])
	})

	it('ignore values that are not finite numbers', () => {
		expect(shares([50, 'n/a', Number.POSITIVE_INFINITY, 100])).toEqual([0.5, 0.04, 0.04, 1])
	})

	it('keep a sliver for zero and negative values', () => {
		expect(shares([0, -5, 100])).toEqual([0.04, 0.04, 1])
		expect(shares([0, 0])).toEqual([0.04, 0.04])
	})
})

describe('values that are not numbers', () => {
	const props = { labels: ['A', 'B', 'C'], values: [25, 'n/a', 75] }

	it('show as a dash above the bar', () => {
		expect(parts('value', props).map((v) => v.children)).toEqual([[25], ['–'], [75]])
	})

	it('show as a dash in a pie legend and stay out of the total', () => {
		expect(parts('legend-item', { ...props, type: 'pie' }).map((v) => v.children)).toEqual([
			['A: 25 (25%)'],
			['B: –'],
			['C: 75 (75%)'],
		])
	})
})

describe('chart labels', () => {
	const props = { labels: ['A long label', 0], values: [1, 2, 3] }

	it('hold their line when missing', () => {
		expect(parts('label', props).map((l) => l.children)).toEqual([
			['A long label'],
			['0'],
			['\u00a0'],
		])
	})

	it('stay on one line, unless the chart has its own class', () => {
		expect(parts('label', props)[0].attrs.style).toMatchObject({ whiteSpace: 'nowrap' })
		expect(parts('label', props, 'my-chart')[0].attrs.style).toBeUndefined()
	})
})

describe('line charts', () => {
	const lines = (values: unknown[], className?: string) =>
		parts('line', { type: 'line', values }, className).map(
			(svg) => (svg.children[0] as VElement).attrs.points,
		)

	it.each([undefined, 'my-chart'])('draw one joined line, not bars (class: %s)', (className) => {
		expect(lines([50, 100, 0], className)).toEqual([
			'50,50 100,25',
			'0,25 50,0 100,50',
			'0,50 50,100',
		])
		expect(parts('bar', { type: 'line', values: [50, 100] }, className)).toEqual([])
	})

	it('go below zero', () => {
		expect(lines([-50, 50])).toEqual(['50,100 100,50', '0,50 50,0'])
	})

	it('leave a gap where a value is not a number', () => {
		expect(lines([100, 'n/a', 100])).toEqual(['50,0', '50,0'])
	})

	it('show a point for a single value', () => {
		expect(parts('point', { type: 'line', values: [5] })).toHaveLength(1)
	})
})
