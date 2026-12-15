import { defineConfig } from 'tsup'

export default defineConfig({
	entry: ['src/index.ts'],
	format: ['esm'], // ai@7 is ESM-only
	dts: true,
	clean: true,
	sourcemap: true,
	external: ['react', 'react-dom', 'ai', '@mdocui/react'],
	// MdocMessage uses hooks, so a server component can import it directly.
	banner: { js: "'use client'" },
})
