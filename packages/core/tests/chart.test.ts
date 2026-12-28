import { describe, expect, it } from 'vitest'
import { chart } from '../src/components/data'
import type { VElement } from '../src/vnode'

function barStyles(values: number[]) {
	const found: unknown[] = []
	const walk = (node: unknown) => {
		if (Array.isArray(node)) return node.forEach(walk)
		const el = node as VElement | null
		if (!el?.attrs) return
		if (el.attrs['data-mdocui-chart-bar']) found.push(el.attrs.style)
		walk(el.children)
	}
	walk(chart({ props: { type: 'bar', labels: [], values } }))
	return found
}

describe('chart bars', () => {
	it('sizes bars in proportion, in the space the labels leave, without shrinking', () => {
		expect(barStyles([50, 75, 100])).toMatchObject([
			{ height: 'calc((100% - 44px) * 0.5)', flexShrink: 0 },
			{ height: 'calc((100% - 44px) * 0.75)', flexShrink: 0 },
			{ height: 'calc((100% - 44px) * 1)', flexShrink: 0 },
		])
	})

	it('keeps a sliver for zero', () => {
		expect(barStyles([0, 100])[0]).toMatchObject({ height: 'calc((100% - 44px) * 0.04)' })
	})
})
