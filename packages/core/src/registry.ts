import type { z } from 'zod'
import type { ComponentDefinition, ValidationResult } from './types'

/** Returns the definition unchanged, keeping its prop types. */
export function defineComponent<S extends z.core.$ZodShape>(
	definition: ComponentDefinition<S>,
): ComponentDefinition<S> {
	return definition
}

/** Props a component receives, inferred from its definition. */
export type PropsOf<D extends ComponentDefinition<z.core.$ZodShape>> = z.infer<D['props']>

export interface RegistryOptions {
	/**
	 * When validation fails, fall back to raw props instead of rejecting.
	 * On by default; set to false to reject invalid props.
	 *
	 * WARNING: When fallback activates, props bypass all type guarantees.
	 * Component renderers must be defensive about prop types.
	 */
	coerce?: boolean
}

export class ComponentRegistry {
	private components = new Map<string, ComponentDefinition>()
	private coerce: boolean

	constructor(options?: RegistryOptions) {
		this.coerce = options?.coerce ?? true
	}

	register(definition: ComponentDefinition): this {
		this.components.set(definition.name, definition)
		return this
	}

	registerAll(definitions: readonly ComponentDefinition[]): this {
		for (const def of definitions) this.register(def)
		return this
	}

	get(name: string): ComponentDefinition | undefined {
		return this.components.get(name)
	}

	has(name: string): boolean {
		return this.components.has(name)
	}

	names(): string[] {
		return [...this.components.keys()]
	}

	all(): ComponentDefinition[] {
		return [...this.components.values()]
	}

	whileOpen(name: string): 'progressive' | 'complete' {
		return this.components.get(name)?.whileOpen ?? 'progressive'
	}

	/** Blank text between children is skipped where it would take a slot: a tab panel, or a grid or stack cell. */
	skipsBlankText(name: string): boolean {
		return name === 'grid' || name === 'stack' || Array.isArray(this.components.get(name)?.children)
	}

	knownTags(): Set<string> {
		return new Set(this.components.keys())
	}

	/** Components that take no body. */
	voidTags(): Set<string> {
		return new Set(this.names().filter((name) => this.components.get(name)?.children === 'none'))
	}

	/**
	 * The props to render a component with: parsed when valid (coerced, defaults
	 * filled), the raw props when invalid and coercing, or null when invalid and
	 * not coercing. A component the registry doesn't know gets its props as is.
	 */
	resolveProps(tagName: string, props: Record<string, unknown>): Record<string, unknown> | null {
		if (!this.components.has(tagName)) return props
		return this.validate(tagName, props).props ?? null
	}

	validate(tagName: string, props: Record<string, unknown>): ValidationResult {
		const def = this.components.get(tagName)
		if (!def) {
			return { valid: false, errors: [`Unknown component: ${tagName}`] }
		}

		let input = props
		let result = def.props.safeParse(input)
		if (!result.success) {
			// The parser leaves owner={"id": 1} as text, since it can't tell an object from code.
			// Models also put lists in quotes: options='["S", "M"]'.
			const parsed = parseJsonProps(props, result.error.issues)
			if (parsed) {
				input = { ...props, ...parsed }
				result = def.props.safeParse(input)
			}
		}
		if (result.success) {
			return { valid: true, errors: [], props: result.data as Record<string, unknown> }
		}

		// A rule about the component as a whole has no path
		const errors = result.error.issues.map((issue: z.ZodIssue) =>
			[issue.path.join('.'), issue.message].filter(Boolean).join(': '),
		)
		// In coerce mode the errors are still reported, with the props as written to render with
		return this.coerce ? { valid: false, errors, props: input } : { valid: false, errors }
	}
}

/** The props that should be an object or a list and hold one as JSON text, parsed. */
function parseJsonProps(
	props: Record<string, unknown>,
	issues: readonly z.ZodIssue[],
): Record<string, unknown> | null {
	const parsed: Record<string, unknown> = {}
	for (const issue of issues) {
		const wantsJson =
			issue.code === 'invalid_union' ||
			(issue.code === 'invalid_type' && /^(object|record|array)$/.test(issue.expected))
		if (!wantsJson) continue
		const key = String(issue.path[0])
		const value = props[key]
		if (typeof value !== 'string' || !/^\s*[[{]/.test(value)) continue
		try {
			parsed[key] = JSON.parse(value)
		} catch {
			// Not JSON: the schema's own error says what is wrong
		}
	}
	return Object.keys(parsed).length > 0 ? parsed : null
}
