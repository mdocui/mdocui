# Accessibility

mdocUI turns AI replies into buttons, forms, charts and other components. People who use a keyboard, a screen reader or high zoom should be able to use those replies too, and to contribute to the project.

This page covers the built-in components in `@mdocui/react` and `@mdocui/web-components`, and the `@mdocui/devtools` panel. It says what works, what doesn't yet, and how to tell us about a problem.

## Priorities

- **Keyboard:** everything you can click, you can also reach and use with the keyboard. `tabs` supports the arrow keys, Home and End, and `accordion` is a native `<details>`. A submitted form leaves the tab order. Code blocks and markdown tables can be reached with Tab, so the arrow keys scroll them.
- **Screen readers:** form fields keep their own label, even when the same field name appears twice in a reply. A `chart` gives its data as text, with a summary for more than 12 points.
- **Streaming:** what you type, and where you are on the page, should survive while the rest of a reply arrives. Buttons that send actions are disabled until the reply is finished.

Our goal is WCAG 2.2 level AA. It is a goal, not a claim: nobody has audited mdocUI against it.

## Contributor expectations

New and changed components must meet the [accessibility requirements](CONTRIBUTING.md#accessibility-requirements) in the contributing guide. Add tests for labels, roles and keyboard use, in both React and web components. CI runs the tests on every pull request to `main`; it has no separate accessibility check.

If a change can be seen or used, say in the pull request how you checked it with the keyboard.

If you replace a built-in component with your own, its accessibility is up to you. The same requirements are a good place to start.

## Reporting accessibility issues

[Open an issue](https://github.com/mdocui/mdocui/issues/new/choose). It helps to know:

- what you were trying to do, and what happened instead
- the component, and a link or the reply text if you can share it
- your browser, operating system and any assistive technology

Screenshots and recordings are optional. You don't need to tell us about a disability.

### How we respond

We reply in the issue, with a workaround if we know one, and link the fix when there is one. We'd be glad if you could check that it works for you. mdocUI is a small open source project, so we can't promise a date.

## Ownership and maintenance

The project's maintainer, [pnutmath](https://github.com/pnutmath), is responsible for accessibility and for this page. We update it when a release changes what is written here.

## Supported environments

| Environment | What we have checked |
|---|---|
| Chrome on desktop | Every built-in component, at desktop and phone widths, in light and dark mode, with [axe](https://github.com/dequelabs/axe-core), before 0.12.0 |
| Firefox, Safari | Not checked for accessibility |
| Phones and tablets | Not checked on a real device |
| Screen readers, voice control | Not checked |

If you use one that we haven't checked, we'd like to hear how it goes, good or bad.

## Known limitations

- **New content is not announced.** A screen reader doesn't read a reply out as it arrives. Until this is built in, you can put the reply in your own [live region](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions).
- **Custom containers in web components are rebuilt** while their content is arriving, so a form inside one loses what you type. The built-in ones keep it.
- **Charts with many bars scroll sideways**, and Safari doesn't do that with the keyboard. The values are in the chart's text description.
- **Bar chart labels are faint** in light mode. The same values are in the chart's text description.
- **Links are hard to read on a dark page** that doesn't set its own link color. Set one in your CSS, or use `color-scheme: dark`.
- **Forms in web components have no name** for screen readers. Their fields do have labels.
- **The devtools panel can lose keyboard focus** if a new reply starts while you are using the replay controls.

## Feedback and improvements

To suggest a change to this page or to how we work on accessibility, open an issue or a pull request. If something is stopping you from using mdocUI now, please [report it](#reporting-accessibility-issues).
