import type { ActionEvent } from '@mdocui/core'
import { buttonEvent, buttonGroup as buttonGroupSpec, inputStep } from '@mdocui/core'
import { createContext, use, useId, useState } from 'react'
import type { ComponentProps } from '../context'
import { renderVNode } from '../render-vnode'

// Lets a button know it sits inside a form, so it submits the form instead of acting alone.
const InFormContext = createContext(false)

export function Button({ props, className, onAction, isStreaming }: ComponentProps) {
	const inForm = use(InFormContext)
	const action = props.action as string
	const label = props.label as string
	const variant = (props.variant as string) ?? 'primary'
	const disabled = (props.disabled as boolean) ?? false
	const [clicked, setClicked] = useState(false)
	const themed = !!className

	const isDisabled = isStreaming || disabled || clicked
	const event = buttonEvent(props, action, label)

	const handleClick = () => {
		if (isDisabled || inForm) return
		onAction(event)
		setClicked(true)
	}

	return (
		<button
			type={inForm ? 'submit' : 'button'}
			className={className}
			data-mdocui-button
			data-variant={variant}
			data-disabled={isDisabled || undefined}
			disabled={isDisabled}
			onClick={handleClick}
			style={
				themed
					? undefined
					: {
							padding: '8px 16px',
							borderRadius: '6px',
							cursor: isDisabled ? 'not-allowed' : 'pointer',
							opacity: isDisabled ? 0.5 : 1,
							color: 'inherit',
							background: 'none',
							border: '1px solid currentColor',
							outline: 'revert',
						}
			}
		>
			{label}
		</button>
	)
}

export function ButtonGroup({ props, className, children }: ComponentProps) {
	return renderVNode(buttonGroupSpec({ props, className }), children)
}

export function Input({ props, className }: ComponentProps) {
	const name = props.name as string
	const label = props.label as string | undefined
	const placeholder = (props.placeholder as string) ?? ''
	const type = (props.type as string) ?? 'text'
	const value = props.value as string | number | undefined
	const required = (props.required as boolean) ?? false
	const minLength = props.minLength as number | undefined
	const maxLength = props.maxLength as number | undefined
	const pattern = props.pattern as string | undefined
	const min = props.min as number | string | undefined
	const max = props.max as number | string | undefined
	const step = inputStep(props)
	const uid = useId()
	const id = `mdocui-${name}-${uid}`
	const themed = !!className

	return (
		<div className={className} data-mdocui-input>
			{label && (
				<label
					htmlFor={id}
					data-mdocui-label
					style={themed ? undefined : { display: 'block', marginBottom: '4px', fontWeight: 500 }}
				>
					{label}
				</label>
			)}
			<input
				id={id}
				name={name}
				type={type}
				defaultValue={value}
				placeholder={placeholder}
				required={required}
				aria-required={required || undefined}
				aria-label={label ? undefined : name}
				minLength={minLength}
				maxLength={maxLength}
				pattern={pattern}
				min={min}
				max={max}
				step={step}
				style={
					themed
						? undefined
						: {
								width: '100%',
								padding: '8px 12px',
								border: '1px solid currentColor',
								borderRadius: '6px',
								boxSizing: 'border-box',
								background: 'transparent',
								color: 'inherit',
								opacity: 0.8,
							}
				}
			/>
		</div>
	)
}

export function Textarea({ props, className }: ComponentProps) {
	const name = props.name as string
	const label = props.label as string | undefined
	const placeholder = (props.placeholder as string) ?? ''
	const rows = (props.rows as number) ?? 3
	const value = props.value as string | number | undefined
	const required = (props.required as boolean) ?? false
	const minLength = props.minLength as number | undefined
	const maxLength = props.maxLength as number | undefined
	const uid = useId()
	const id = `mdocui-${name}-${uid}`
	const themed = !!className

	return (
		<div className={className} data-mdocui-textarea>
			{label && (
				<label
					htmlFor={id}
					data-mdocui-label
					style={themed ? undefined : { display: 'block', marginBottom: '4px', fontWeight: 500 }}
				>
					{label}
				</label>
			)}
			<textarea
				id={id}
				name={name}
				defaultValue={value}
				placeholder={placeholder}
				rows={rows}
				required={required}
				aria-required={required || undefined}
				aria-label={label ? undefined : name}
				minLength={minLength}
				maxLength={maxLength}
				style={
					themed
						? undefined
						: {
								width: '100%',
								padding: '8px 12px',
								border: '1px solid currentColor',
								borderRadius: '6px',
								boxSizing: 'border-box',
								resize: 'vertical',
								background: 'transparent',
								color: 'inherit',
								opacity: 0.8,
							}
				}
			/>
		</div>
	)
}

export function Toggle({ props, className, onAction, isStreaming }: ComponentProps) {
	const name = props.name as string
	const label = props.label as string
	const initialChecked = (props.checked as boolean) ?? false
	const [isChecked, setIsChecked] = useState(initialChecked)
	const themed = !!className

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		if (isStreaming) return
		setIsChecked(e.target.checked)
		onAction({
			type: 'select_change',
			action: `change:${name}`,
			name,
			value: e.target.checked,
		})
	}

	return (
		<label
			className={className}
			data-mdocui-toggle
			style={
				themed
					? undefined
					: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }
			}
		>
			<input
				type="checkbox"
				role="switch"
				aria-checked={isChecked}
				name={name}
				checked={isChecked}
				disabled={isStreaming}
				aria-disabled={isStreaming || undefined}
				onChange={handleChange}
			/>
			<span>{label}</span>
		</label>
	)
}

export function Select({ props, className, onAction, isStreaming }: ComponentProps) {
	const name = props.name as string
	const label = props.label as string | undefined
	const options = Array.isArray(props.options) ? props.options : []
	const value = props.value as string | number | undefined
	const placeholder = props.placeholder as string | undefined
	const required = (props.required as boolean) ?? false
	const uid = useId()
	const id = `mdocui-${name}-${uid}`
	const themed = !!className

	const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
		if (isStreaming) return
		onAction({
			type: 'select_change',
			action: `change:${name}`,
			name,
			value: e.target.value,
		})
	}

	return (
		<div className={className} data-mdocui-select>
			{label && (
				<label
					htmlFor={id}
					data-mdocui-label
					style={themed ? undefined : { display: 'block', marginBottom: '4px', fontWeight: 500 }}
				>
					{label}
				</label>
			)}
			<select
				id={id}
				name={name}
				defaultValue={value}
				required={required}
				aria-required={required || undefined}
				aria-label={label ? undefined : name}
				disabled={isStreaming}
				aria-disabled={isStreaming || undefined}
				onChange={handleChange}
				style={
					themed
						? undefined
						: {
								width: '100%',
								padding: '8px 12px',
								border: '1px solid currentColor',
								borderRadius: '6px',
								background: 'transparent',
								color: 'inherit',
								opacity: 0.8,
							}
				}
			>
				{placeholder && <option value="">{placeholder}</option>}
				{options.map((opt) => (
					<option key={opt} value={opt}>
						{opt}
					</option>
				))}
			</select>
		</div>
	)
}

export function Checkbox({ props, className, onAction, isStreaming }: ComponentProps) {
	const name = props.name as string
	const label = props.label as string
	const required = (props.required as boolean) ?? false
	const [isChecked, setIsChecked] = useState((props.checked as boolean) ?? false)
	const themed = !!className

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		if (isStreaming) return
		setIsChecked(e.target.checked)
		onAction({
			type: 'select_change',
			action: `change:${name}`,
			name,
			value: e.target.checked,
		})
	}

	return (
		<label
			className={className}
			data-mdocui-checkbox
			style={
				themed
					? undefined
					: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }
			}
		>
			<input
				type="checkbox"
				name={name}
				required={required}
				aria-required={required || undefined}
				checked={isChecked}
				disabled={isStreaming}
				aria-disabled={isStreaming || undefined}
				onChange={handleChange}
			/>
			<span>{label}</span>
		</label>
	)
}

export function Form({ props, className, children, onAction, isStreaming }: ComponentProps) {
	const formName = props.name as string
	const action = (props.action as string) ?? `submit:${formName}`
	const [submitted, setSubmitted] = useState(false)
	const themed = !!className

	const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault()
		// A nested form must not submit its parent too.
		e.stopPropagation()
		if (isStreaming || submitted) return

		const formData = new FormData(e.currentTarget)
		const state: Record<string, unknown> = {}
		for (const key of new Set(formData.keys())) {
			const values = formData.getAll(key)
			state[key] = values.length === 1 ? values[0] : values
		}

		const event: ActionEvent = {
			type: 'form_submit',
			action,
			formName,
			formState: state,
		}
		onAction(event)
		setSubmitted(true)
	}

	// The same element before and after, so the fields keep what was sent.
	// inert, not just pointer-events: without it the submitted fields stay
	// tab-focusable while aria-hidden keeps them from assistive tech.
	return (
		<form
			className={className}
			data-mdocui-form
			data-name={formName}
			data-submitted={submitted || undefined}
			aria-label={submitted ? undefined : `${formName} form`}
			aria-hidden={submitted || undefined}
			inert={submitted}
			onSubmit={handleSubmit}
			style={{
				...(!themed && { display: 'flex', flexDirection: 'column', gap: '12px' }),
				...(submitted && { opacity: 0.5, pointerEvents: 'none' }),
			}}
		>
			<InFormContext value={true}>{children}</InFormContext>
		</form>
	)
}
