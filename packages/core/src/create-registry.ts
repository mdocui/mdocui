import { allDefinitions } from './definitions'
import { ComponentRegistry, type RegistryOptions } from './registry'
import type { ComponentDefinition } from './types'

/**
 * The built-in components plus `components`: definitions, or anything carrying one
 * (such as a renderer's component()). One with a built-in's name replaces it.
 */
export function createRegistry(
	components: readonly (ComponentDefinition | { definition: ComponentDefinition })[] = [],
	options?: RegistryOptions,
): ComponentRegistry {
	return new ComponentRegistry(options)
		.registerAll(allDefinitions)
		.registerAll(components.map((c) => ('definition' in c ? c.definition : c)))
}
