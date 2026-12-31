// @vitest-environment node
import { expect, it } from 'vitest'

it('can be imported where there is no DOM', async () => {
	expect(typeof HTMLElement).toBe('undefined')
	await expect(import('../src')).resolves.toHaveProperty('MdocDevtoolsElement')
})
