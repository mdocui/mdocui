import type { z } from 'zod'

export interface ComponentDefinition<S extends z.core.$ZodShape = z.core.$ZodShape> {
	name: string
	description: string
	props: z.ZodObject<S>
	children?: 'none' | 'any' | string[]
	streaming?: Record<string, boolean>
	/**
	 * How a body component renders before its closing tag arrives:
	 * 'progressive' (default) renders it with the children so far,
	 * 'complete' shows a placeholder until it closes.
	 */
	whileOpen?: 'progressive' | 'complete'
}

export interface ProseNode {
	type: 'prose'
	content: string
}

export interface ComponentNode {
	type: 'component'
	name: string
	props: Record<string, unknown>
	children: ASTNode[]
	selfClosing: boolean
	/** Set while the closing tag has not arrived yet (see StreamingParser.getSnapshot). */
	open?: true
}

export type ASTNode = ProseNode | ComponentNode

/** What an interactive component reports. Narrow on `type` to read its fields. */
export type ActionEvent =
	| { type: 'button_click'; action: string; label: string; params?: Record<string, unknown> }
	| { type: 'form_submit'; action: string; formName: string; formState: Record<string, unknown> }
	| { type: 'select_change'; action: string; name: string; value: string | boolean }
	| { type: 'link_click'; action: string; label: string; href?: string }
	/** A button with action="send": post `text` as the user's next message. */
	| { type: 'send'; text: string }

export interface ComponentGroup {
	name: string
	components: string[]
	notes?: string[]
}

export interface PromptOptions {
	preamble?: string
	additionalRules?: string[]
	examples?: string[]
	groups?: ComponentGroup[]
	/** 'detailed' is deprecated and will be removed in 0.12.0: it gives the same prompt as 'default'. */
	verbosity?: 'minimal' | 'default' | 'detailed'
}

export interface ParseError {
	code: 'unknown_tag' | 'validation' | 'malformed' | 'unclosed'
	tagName: string
	message: string
	raw?: string
}

export interface ParseMeta {
	errors: ParseError[]
	nodeCount: number
	isComplete: boolean
	/**
	 * Name of the tag currently being read, once enough of it has arrived to
	 * know what it is. Undefined while the name is still half typed.
	 */
	pendingTag?: string
	/**
	 * Components that have opened but not closed, outermost first. Their
	 * contents are still being collected and will not appear as nodes until the
	 * closing tag arrives, so a renderer showing progress needs this.
	 */
	openTags?: string[]
	bufferLength?: number
}

export interface ValidationResult {
	valid: boolean
	errors: string[]
	props?: Record<string, unknown>
}
