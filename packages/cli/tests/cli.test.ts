import { execSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const CLI_PATH = path.resolve(__dirname, '../dist/index.js')
const coreRoot = path.resolve(__dirname, '../../..')

function run(args: string, cwd: string): string {
	return execSync(`node ${CLI_PATH} ${args}`, {
		cwd,
		encoding: 'utf-8',
		env: { ...process.env, NODE_OPTIONS: '' },
	})
}

describe('CLI', () => {
	let tmpDir: string

	beforeEach(() => {
		tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mdocui-cli-'))
	})

	afterEach(() => {
		fs.rmSync(tmpDir, { recursive: true, force: true })
	})

	it('prints help with no args', () => {
		const out = run('', tmpDir)
		expect(out).toContain('mdocui')
		expect(out).toContain('generate')
		expect(out).toContain('preview')
		expect(out).toContain('init')
	})

	it('prints help with --help', () => {
		const out = run('--help', tmpDir)
		expect(out).toContain('Commands:')
	})

	it('init creates config file', () => {
		const out = run('init', tmpDir)
		expect(out).toContain('Created')
		expect(fs.existsSync(path.join(tmpDir, 'mdocui.config.ts'))).toBe(true)
		expect(fs.existsSync(path.join(tmpDir, 'generated'))).toBe(true)
	})

	it('init config feeds your own definitions into the prompt', () => {
		run('init', tmpDir)
		const config = fs.readFileSync(path.join(tmpDir, 'mdocui.config.ts'), 'utf-8')
		expect(config).toContain("from '@mdocui/core'")
		expect(config).toContain("from './src/lib/mdoc-definitions'")
		expect(config).toContain('[...allDefinitions, ...definitions]')
	})

	it('init skips if config already exists', () => {
		fs.writeFileSync(path.join(tmpDir, 'mdocui.config.ts'), 'existing')
		const out = run('init', tmpDir)
		expect(out).toContain('already exists')
	})

	it('generate fails without config', () => {
		expect(() => run('generate', tmpDir)).toThrow()
	})

	it('generate writes system prompt from config', () => {
		const config = `
import { defineComponent } from '${coreRoot}/packages/core/dist/index.js'
import { z } from '${coreRoot}/node_modules/zod/index.js'

export default {
  components: [
    defineComponent({
      name: 'button',
      description: 'A button',
      props: z.object({ label: z.string().describe('text') }),
      children: 'none',
    }),
  ],
  output: './out/prompt.txt',
}
`
		fs.writeFileSync(path.join(tmpDir, 'mdocui.config.mjs'), config)
		const out = run('generate', tmpDir)
		expect(out).toContain('Generated system prompt')
		expect(out).toContain('1 components')

		const prompt = fs.readFileSync(path.join(tmpDir, 'out/prompt.txt'), 'utf-8')
		expect(prompt).toContain('{% button')
		expect(prompt).toContain('A button')
	})

	it('generate loads a .ts config that imports a sibling .ts file without an extension', () => {
		fs.writeFileSync(
			path.join(tmpDir, 'defs.ts'),
			`import { defineComponent } from '${coreRoot}/packages/core/dist/index.js'
import { z } from '${coreRoot}/node_modules/zod/index.js'

export const definitions = [
  defineComponent({
    name: 'weather',
    description: 'Weather for a city',
    props: z.object({ city: z.string().describe('city') }),
    children: 'none',
  }),
]
`,
		)
		fs.writeFileSync(
			path.join(tmpDir, 'mdocui.config.ts'),
			`import { definitions } from './defs'

export default { components: definitions, output: './out/prompt.txt' }
`,
		)
		run('generate', tmpDir)
		const prompt = fs.readFileSync(path.join(tmpDir, 'out/prompt.txt'), 'utf-8')
		expect(prompt).toContain('{% weather')
	})

	it('init scaffolds a Next.js project that type-checks', () => {
		fs.writeFileSync(path.join(tmpDir, 'package.json'), '{"dependencies":{"next":"1"}}')
		const out = run('init', tmpDir)
		expect(out).toContain('useMdocStream')

		// A chat page written the way init's next steps describe
		fs.writeFileSync(
			path.join(tmpDir, 'app/page.tsx'),
			`'use client'
import { MdocMessage, useMdocStream } from '@/components/mdoc-message'

export default function Page() {
  const chat = useMdocStream()
  const ask = (text: string) => chat.stream('/api/chat', { messages: [{ role: 'user', content: text }] })
  return (
    <>
      <button type="button" onClick={() => ask('How did Q4 go?')}>Ask</button>
      <MdocMessage chat={chat} onSend={ask} />
    </>
  )
}
`,
		)

		const route = fs.readFileSync(path.join(tmpDir, 'app/api/chat/route.ts'), 'utf-8')
		// The route runs on the server, so it must not pull in the React renderer.
		expect(route).not.toContain('@mdocui/react')

		fs.mkdirSync(path.join(tmpDir, 'stubs'))
		fs.writeFileSync(
			path.join(tmpDir, 'stubs/next-server.d.ts'),
			`declare module 'next/server' {
  export class NextRequest extends Request {}
  export const NextResponse: { json(body: unknown, init?: ResponseInit): Response }
}
`,
		)
		const types = (pkg: string) => path.join(coreRoot, 'packages', pkg, 'node_modules/@types')
		const tsconfig = {
			compilerOptions: {
				strict: true,
				noEmit: true,
				skipLibCheck: true,
				jsx: 'react-jsx',
				module: 'esnext',
				moduleResolution: 'bundler',
				target: 'es2022',
				lib: ['dom', 'es2022'],
				typeRoots: [types('react'), types('cli')],
				types: ['react', 'node'],
				paths: {
					'@/*': ['./src/*'],
					'@mdocui/core': [path.join(coreRoot, 'packages/core/dist/index.d.ts')],
					'@mdocui/react': [path.join(coreRoot, 'packages/react/dist/index.d.ts')],
					react: [path.join(types('react'), 'react/index.d.ts')],
					'react/jsx-runtime': [path.join(types('react'), 'react/jsx-runtime.d.ts')],
				},
			},
			include: ['src', 'app', 'stubs'],
		}
		fs.writeFileSync(path.join(tmpDir, 'tsconfig.json'), JSON.stringify(tsconfig))

		const tsc = path.join(coreRoot, 'node_modules/typescript/bin/tsc')
		expect(() =>
			execSync(`node ${tsc} -p tsconfig.json`, { cwd: tmpDir, encoding: 'utf-8', stdio: 'pipe' }),
		).not.toThrow()
	})

	it('preview starts dev server', () => {
		const child = require('node:child_process').spawn(
			'node',
			[CLI_PATH, 'preview', '--port', '4399'],
			{
				cwd: tmpDir,
				env: { ...process.env, NODE_OPTIONS: '' },
				stdio: ['pipe', 'pipe', 'pipe'],
			},
		)

		return new Promise<void>((resolve, reject) => {
			const timeout = setTimeout(() => {
				child.kill()
				reject(new Error('Server did not start in time'))
			}, 5000)

			child.stdout.on('data', (data: Buffer) => {
				const out = data.toString()
				if (out.includes('4399')) {
					clearTimeout(timeout)
					child.kill()
					resolve()
				}
			})

			child.on('error', (err: Error) => {
				clearTimeout(timeout)
				reject(err)
			})
		})
	})
})
