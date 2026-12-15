import { allDefinitions, StreamingParser } from '@mdocui/core'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Renderer } from '../src/renderer'

// One valid tag for every built-in, so each one renders.
const markup = `{% stack %}{% grid %}{% card title="C" %}x{% /card %}{% /grid %}{% /stack %}
{% divider /%}
{% accordion title="A" %}x{% /accordion %}
{% tabs labels=["One"] %}{% tab label="One" %}x{% /tab %}{% /tabs %}
{% button-group %}{% button action="send" label="B" /%}{% /button-group %}
{% form name="f" %}{% input name="i" /%}{% textarea name="t" /%}{% select name="s" options=["a"] /%}{% checkbox name="c" label="C" /%}{% toggle name="g" label="G" /%}{% /form %}
{% chart type="bar" labels=["a"] values=[1] /%}
{% table headers=["h"] rows=[["r"]] /%}
{% stat label="S" value="1" /%}
{% progress value=50 /%}
{% callout type="info" %}x{% /callout %}
{% badge label="B" /%}
{% image src="https://example.com/a.png" alt="a" /%}
{% code-block code="x" /%}
{% link action="open_url" label="L" /%}
`

describe('classNames theming', () => {
	it('puts the theme class on every built-in component', () => {
		const parser = new StreamingParser()
		parser.write(markup)
		parser.flush()
		const names = allDefinitions.map((d) => d.name)
		const classNames = Object.fromEntries(names.map((n) => [n, `theme-${n}`]))

		const { container } = render(<Renderer nodes={parser.getNodes()} classNames={classNames} />)

		const missing = names.filter((n) => !container.querySelector(`.theme-${n}`))
		expect(missing).toEqual([])
	})
})
