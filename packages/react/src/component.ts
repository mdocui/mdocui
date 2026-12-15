import { allDefinitions, type ComponentDefinition } from '@mdocui/core'
import type { z } from 'zod'
import type { ComponentProps } from './context'

/** A component's definition and its React renderer, kept together. */
export interface MdocComponent {
	definition: ComponentDefinition
	render: React.ComponentType<ComponentProps>
}

/**
 * Pair a definition with the React component that renders it; props are typed from the schema.
 * Pass a built-in's name instead of a definition to restyle that built-in.
 */
export function component<S extends z.core.$ZodShape>(
	definition: ComponentDefinition<S>,
	render: React.ComponentType<ComponentProps<z.infer<z.ZodObject<S>>>>,
): MdocComponent
export function component(name: string, render: React.ComponentType<ComponentProps>): MdocComponent
export function component(
	definition: ComponentDefinition | string,
	render: React.ComponentType<ComponentProps>,
): MdocComponent {
	if (typeof definition === 'string') {
		const builtin = allDefinitions.find((d) => d.name === definition)
		if (!builtin) throw new Error(`[mdocui] "${definition}" is not a built-in component`)
		return { definition: builtin, render }
	}
	return { definition, render }
}
