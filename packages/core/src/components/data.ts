import { h, styleUnless, type VElement, type VNode } from '../vnode'
import type { PureArgs } from './content'

// role="img" only exposes the label, so the label has to carry the data.
// Long series get summarised instead of read out in full.
const MAX_SPOKEN_POINTS = 12

export function describeChart(
	type: string,
	labels: unknown[],
	values: number[],
	title: string | undefined,
): string {
	const prefix = title ? `${title} — ` : ''
	if (values.length === 0) return `${prefix}${type} chart`

	// coerce mode lets unvalidated props through, so NaN is possible. Skip it.
	const finite = values.filter((v) => Number.isFinite(v))
	const count = `${values.length} data point${values.length === 1 ? '' : 's'}`
	if (finite.length === 0) return `${prefix}${type} chart, ${count}`

	if (values.length > MAX_SPOKEN_POINTS) {
		const min = finite.reduce((a, b) => Math.min(a, b), finite[0])
		const max = finite.reduce((a, b) => Math.max(a, b), finite[0])
		return `${prefix}${type} chart, ${count}, values from ${min} to ${max}`
	}

	const pairs = values.flatMap((v, i) => {
		if (!Number.isFinite(v)) return []
		const label = labels[i]
		return [label === undefined ? String(v) : `${String(label)} ${v}`]
	})
	return `${prefix}${type} chart, ${count}: ${pairs.join(', ')}`
}

// One column's part of a line chart: its point, and the line halfway to each neighbour.
function linePoint(values: number[], i: number, min: number, max: number): VElement {
	const style = { flex: '1 0 0px', position: 'relative' }
	const top = (v: number) =>
		Number.isFinite(v) ? 100 - ((v - min) / (max - min)) * 100 : undefined
	const y = top(values[i])
	if (y === undefined) return h('div', { style })

	const before = top(values[i - 1])
	const after = top(values[i + 1])
	const points = [`50,${y}`]
	if (before !== undefined) points.unshift(`0,${(before + y) / 2}`)
	if (after !== undefined) points.push(`100,${(y + after) / 2}`)

	return h(
		'div',
		{ style },
		h(
			'svg',
			{
				'data-mdocui-chart-line': true,
				viewBox: '0 0 100 100',
				preserveAspectRatio: 'none',
				style: {
					position: 'absolute',
					inset: 0,
					width: '100%',
					height: '100%',
					overflow: 'visible',
				},
			},
			h('polyline', {
				points: points.join(' '),
				style: {
					fill: 'none',
					stroke: 'currentColor',
					strokeWidth: 2,
					strokeLinecap: 'round',
					vectorEffect: 'non-scaling-stroke',
				},
			}),
		),
		h('div', {
			'data-mdocui-chart-point': true,
			style: {
				position: 'absolute',
				left: '50%',
				top: `${y}%`,
				width: '6px',
				height: '6px',
				borderRadius: '50%',
				background: 'currentColor',
				transform: 'translate(-50%, -50%)',
			},
		}),
	)
}

export function chart({ props, className }: PureArgs): VElement {
	const type = props.type as string
	const labels = Array.isArray(props.labels) ? props.labels : []
	const values = Array.isArray(props.values) ? (props.values as number[]).map(Number) : []
	const title = props.title as string | undefined
	const max = values.reduce((a, b) => (Number.isFinite(b) ? Math.max(a, b) : a), 0) || 1
	const min = values.reduce((a, b) => (Number.isFinite(b) ? Math.min(a, b) : a), 0)
	const themed = !!className

	const titleNode: VNode = title
		? h(
				'div',
				{
					'data-mdocui-chart-title': true,
					style: styleUnless(className, { fontWeight: 600, marginBottom: '12px' }),
				},
				title,
			)
		: null

	const columns = values.map((val, i) =>
		h(
			'div',
			{
				'data-mdocui-chart-col': true,
				style: {
					flex: 1,
					textAlign: 'center',
					display: 'flex',
					flexDirection: 'column',
					justifyContent: 'flex-end',
					height: '100%',
				},
			},
			h(
				'div',
				{
					'data-mdocui-chart-value': true,
					style: styleUnless(className, {
						fontSize: '11px',
						opacity: 0.6,
						marginBottom: '4px',
						padding: type === 'line' ? '0 3px' : undefined,
					}),
				},
				Number.isFinite(val) ? val : '–',
			),
			type === 'line'
				? linePoint(values, i, min, max)
				: h('div', {
						'data-mdocui-chart-bar': true,
						style: {
							// grow into a share of the height the value and label leave
							flex: `${Number.isFinite(val) ? Math.max(val / max, 0.04) : 0.04} 0 0px`,
							background: 'currentColor',
							...(themed ? {} : { borderRadius: '4px 4px 0 0', minHeight: '4px' }),
						},
					}),
			h(
				'div',
				{
					'data-mdocui-chart-label': true,
					style: styleUnless(className, {
						fontSize: '11px',
						marginTop: '6px',
						opacity: 0.5,
						// one line each, so every bar starts at the same height;
						// zero width keeps a long label from widening its column
						width: 0,
						minWidth: '100%',
						whiteSpace: 'nowrap',
						overflow: 'hidden',
						textOverflow: 'ellipsis',
					}),
				},
				String(labels[i] ?? '') || '\u00a0',
			),
		),
	)

	const bars: VNode =
		type === 'bar' || type === 'line'
			? h(
					'div',
					{
						'data-mdocui-chart-bars': true,
						style: {
							display: 'flex',
							alignItems: 'flex-end',
							gap: themed ? undefined : '6px',
							height: themed ? undefined : '140px',
							// many bars with long numbers scroll instead of widening the page
							overflowX: themed ? undefined : 'auto',
						},
					},
					...(type === 'line'
						? [
								// As wide as the widest column needs, all equal, so the line is straight between points
								h(
									'div',
									{
										style: {
											display: 'grid',
											gridAutoFlow: 'column',
											gridAutoColumns: '1fr',
											flex: 'none',
											minWidth: '100%',
											height: '100%',
										},
									},
									...columns,
								),
							]
						: columns),
				)
			: null

	const legend: VNode =
		type === 'pie' || type === 'donut'
			? h(
					'div',
					{
						'data-mdocui-chart-legend': true,
						style: { display: 'flex', gap: themed ? undefined : '12px', flexWrap: 'wrap' },
					},
					...labels.map((label, i) => {
						const total = values.reduce((a, b) => (Number.isFinite(b) ? a + b : a), 0)
						const pct = total > 0 ? Math.round((values[i] / total) * 100) : 0
						const amount = Number.isFinite(values[i]) ? `${values[i]} (${pct}%)` : '–'
						return h(
							'span',
							{
								'data-mdocui-chart-legend-item': true,
								style: styleUnless(className, { fontSize: '13px' }),
							},
							`${String(label)}: ${amount}`,
						)
					}),
				)
			: null

	return h(
		'div',
		{
			class: className,
			'data-mdocui-chart': true,
			'data-type': type,
			role: 'img',
			'aria-label': describeChart(type, labels, values, title),
			style: styleUnless(className, { padding: '12px 0' }),
		},
		titleNode,
		bars,
		legend,
	)
}

export function table({ props, className }: PureArgs): VElement {
	const headers = Array.isArray(props.headers) ? props.headers : []
	const rows = Array.isArray(props.rows) ? props.rows : []
	const caption = props.caption as string | undefined

	const captionNode: VNode = caption
		? h(
				'caption',
				{
					'data-mdocui-table-caption': true,
					style: styleUnless(className, {
						textAlign: 'left',
						fontWeight: 600,
						marginBottom: '8px',
					}),
				},
				caption,
			)
		: null

	return h(
		'table',
		{
			class: className,
			'data-mdocui-table': true,
			style: styleUnless(className, { width: '100%', borderCollapse: 'collapse' }),
		},
		captionNode,
		h(
			'thead',
			{},
			h(
				'tr',
				{},
				...headers.map((header) =>
					h(
						'th',
						{
							scope: 'col',
							style: styleUnless(className, {
								textAlign: 'left',
								padding: '8px',
								borderBottom: '2px solid currentColor',
								fontWeight: 600,
								opacity: 0.7,
								fontSize: '13px',
							}),
						},
						header as string,
					),
				),
			),
		),
		h(
			'tbody',
			{},
			...rows.map((row) => {
				const cells = Array.isArray(row) ? row : [String(row)]
				return h(
					'tr',
					{},
					...cells.map((cell) =>
						h(
							'td',
							{
								style: styleUnless(className, {
									padding: '8px',
									borderBottom: '1px solid currentColor',
									opacity: 0.8,
								}),
							},
							cell as string,
						),
					),
				)
			}),
		),
	)
}

export function stat({ props, className }: PureArgs): VElement {
	const change = props.change as string | undefined
	const changeNode: VNode = change
		? h(
				'div',
				{
					'data-mdocui-stat-change': true,
					style: styleUnless(className, { fontSize: '13px' }),
				},
				change,
			)
		: null

	return h(
		'div',
		{
			class: className,
			'data-mdocui-stat': true,
			'data-trend': (props.trend as string) ?? 'neutral',
			style: styleUnless(className, { padding: '8px 0' }),
		},
		h(
			'div',
			{
				'data-mdocui-stat-label': true,
				style: styleUnless(className, { fontSize: '13px', opacity: 0.6 }),
			},
			props.label as string,
		),
		h(
			'div',
			{
				'data-mdocui-stat-value': true,
				style: styleUnless(className, { fontSize: '24px', fontWeight: 700 }),
			},
			props.value as string,
		),
		changeNode,
	)
}

export function progress({ props, className }: PureArgs): VElement {
	const value = Number(props.value) || 0
	const label = props.label as string | undefined
	const max = Number(props.max) || 100
	const pct = Math.min(100, Math.max(0, (value / max) * 100))
	const themed = !!className

	const labelNode: VNode = label
		? h(
				'div',
				{
					'data-mdocui-progress-label': true,
					style: styleUnless(className, {
						fontSize: '13px',
						marginBottom: '4px',
						display: 'flex',
						justifyContent: 'space-between',
					}),
				},
				h('span', {}, label),
				h(
					'span',
					{
						'data-mdocui-progress-pct': true,
						style: styleUnless(className, { opacity: 0.6 }),
					},
					`${Math.round(pct)}%`,
				),
			)
		: null

	return h(
		'div',
		{
			class: className,
			'data-mdocui-progress': true,
			role: 'progressbar',
			'aria-valuenow': value,
			'aria-valuemin': 0,
			'aria-valuemax': max,
			'aria-label': label ?? 'Progress',
		},
		labelNode,
		h(
			'div',
			{
				'data-mdocui-progress-track': true,
				style: styleUnless(className, {
					height: '8px',
					// Not opacity, which would fade the bar inside it too
					background: 'color-mix(in srgb, currentColor 15%, transparent)',
					borderRadius: '4px',
					overflow: 'hidden',
				}),
			},
			h('div', {
				'data-mdocui-progress-fill': true,
				style: {
					width: `${pct}%`,
					...(themed ? {} : { height: '100%', background: 'currentColor', borderRadius: '4px' }),
				},
			}),
		),
	)
}
