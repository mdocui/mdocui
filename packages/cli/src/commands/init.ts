import fs from 'node:fs'
import path from 'node:path'

type Framework = 'nextjs' | 'vite' | 'remix' | 'unknown'

interface DetectedProject {
	framework: Framework
	hasSrc: boolean
	hasApp: boolean // Next.js app router
	hasPages: boolean // Next.js pages router
}

function detectFramework(cwd: string): DetectedProject {
	const pkgPath = path.resolve(cwd, 'package.json')
	const hasSrc = fs.existsSync(path.resolve(cwd, 'src'))
	const hasApp =
		fs.existsSync(path.resolve(cwd, 'src/app')) || fs.existsSync(path.resolve(cwd, 'app'))
	const hasPages =
		fs.existsSync(path.resolve(cwd, 'src/pages')) || fs.existsSync(path.resolve(cwd, 'pages'))

	if (!fs.existsSync(pkgPath)) {
		return { framework: 'unknown', hasSrc, hasApp, hasPages }
	}

	const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
	const allDeps = { ...pkg.dependencies, ...pkg.devDependencies }

	if (allDeps.next) return { framework: 'nextjs', hasSrc, hasApp, hasPages }
	if (allDeps['@remix-run/react'] || allDeps.remix)
		return { framework: 'remix', hasSrc, hasApp, hasPages }
	if (allDeps.vite) return { framework: 'vite', hasSrc, hasApp, hasPages }

	return { framework: 'unknown', hasSrc, hasApp, hasPages }
}

// ── File templates ─────────────────────────────────────────

function definitionsTemplate(): string {
	return `import type { ComponentDefinition } from '@mdocui/core'

// Your own component definitions. The 24 built-ins are always included:
//   Layout:      stack, grid, card, divider, accordion, tabs, tab
//   Interactive: button, button-group, input, textarea, select, checkbox, toggle, form
//   Data:        chart, table, stat, progress
//   Content:     callout, badge, image, code-block, link
//
// This file imports only @mdocui/core, so the API route can use it on the server.
// Add definitions with defineComponent({ name, description, props, children }),
// then give each one a renderer in mdoc-components.ts.
export const definitions: ComponentDefinition[] = []
`
}

function componentsTemplate(): string {
	return `import type { MdocComponent } from '@mdocui/react'

// A renderer for each of your definitions, for example:
//   component(weather, ({ props }) => <p>{props.city}</p>)
// Pass a built-in's name to restyle it: component('card', MyCard)
export const components: MdocComponent[] = []
`
}

function mdocMessageTemplate(): string {
	return `'use client'

import { useCallback, useRef } from 'react'
import { Renderer, unhandledAction, useRenderer } from '@mdocui/react'
import type { ActionHandler } from '@mdocui/react'
import { components } from '@/lib/mdoc-components'

/** A renderer plus stream(), which posts to your API route and renders the reply as it arrives. */
export function useMdocStream() {
  const renderer = useRenderer({ components })
  const { push, done, reset } = renderer
  const abortRef = useRef<AbortController | null>(null)

  const stream = useCallback(
    async (url: string, body: Record<string, unknown>) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      reset()
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        })
        if (!res.ok || !res.body) throw new Error(\`Stream request failed: \${res.status}\`)

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        while (true) {
          const { done: readerDone, value } = await reader.read()
          if (readerDone) break
          push(decoder.decode(value, { stream: true }))
        }
      } finally {
        // A newer stream() call owns the renderer now; only the latest one finishes it.
        if (abortRef.current === controller) done()
      }
    },
    [push, done, reset],
  )

  return { ...renderer, stream }
}

interface MdocMessageProps {
  /** What useMdocStream() returns */
  chat: ReturnType<typeof useMdocStream>
  /** Called when the user clicks a button or submits a form */
  onAction?: ActionHandler
  /** Called when a send action fires, with the text to post as the user's next message */
  onSend?: (message: string) => void
  /** Custom prose renderer, e.g. for markdown-to-HTML */
  renderProse?: (content: string, key: string) => React.ReactNode
  /** CSS class overrides per component name */
  classNames?: Record<string, string>
}

export function MdocMessage({ chat, onAction, onSend, renderProse, classNames }: MdocMessageProps) {
  const handleAction: ActionHandler = useCallback(
    (event) => {
      if (event.type === 'send' && onSend) {
        onSend(event.text)
        return
      }
      ;(onAction ?? unhandledAction)(event)
    },
    [onAction, onSend],
  )

  return (
    <Renderer
      nodes={chat.nodes}
      meta={chat.meta}
      components={components}
      onAction={handleAction}
      isStreaming={chat.isStreaming}
      renderProse={renderProse}
      classNames={classNames}
    />
  )
}

export type { MdocMessageProps }
`
}

function envExampleTemplate(): string {
	return `# mdocUI — LLM API keys
# Copy this file to .env.local and fill in your keys.

# Anthropic (Claude)
ANTHROPIC_API_KEY=
# ANTHROPIC_MODEL=claude-sonnet-5-5

# OpenAI
OPENAI_API_KEY=
# OPENAI_MODEL=gpt-6.3-astra
`
}

function nextjsRouteTemplate(): string {
	return `import { type NextRequest, NextResponse } from 'next/server'
import { createRegistry, defaultGroups, generatePrompt } from '@mdocui/core'
import { definitions } from '@/lib/mdoc-definitions'

// Build the system prompt once at module level: the built-ins plus your definitions
const systemPrompt = generatePrompt(createRegistry(definitions), {
  groups: defaultGroups,
  preamble: 'You are a helpful assistant. Use mdocUI components to create rich, interactive responses.',
})

export async function POST(req: NextRequest) {
  const { messages, provider = 'anthropic' } = await req.json()

  if (provider === 'openai') {
    return streamOpenAI(messages)
  }

  return streamAnthropic(messages)
}

// ── Anthropic (Claude) ─────────────────────────────────────

async function streamAnthropic(messages: Array<{ role: string; content: string }>) {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'ANTHROPIC_API_KEY not set' }, { status: 500 })
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-5-5',
      max_tokens: 4096,
      system: systemPrompt,
      messages,
      stream: true,
    }),
  })

  if (!res.ok || !res.body) {
    const text = await res.text()
    return NextResponse.json({ error: text }, { status: res.status })
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split('\\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6)
          if (data === '[DONE]') continue

          try {
            const event = JSON.parse(data)
            if (event.type === 'content_block_delta' && event.delta?.text) {
              controller.enqueue(encoder.encode(event.delta.text))
            }
          } catch {
            // skip malformed events
          }
        }
      }

      controller.close()
    },
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}

// ── OpenAI ─────────────────────────────────────────────────

async function streamOpenAI(messages: Array<{ role: string; content: string }>) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'OPENAI_API_KEY not set' }, { status: 500 })
  }

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: \`Bearer \${apiKey}\`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? 'gpt-6.3-astra',
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      stream: true,
    }),
  })

  if (!res.ok || !res.body) {
    const text = await res.text()
    return NextResponse.json({ error: text }, { status: res.status })
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split('\\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6)
          if (data === '[DONE]') continue

          try {
            const event = JSON.parse(data)
            const content = event.choices?.[0]?.delta?.content
            if (content) {
              controller.enqueue(encoder.encode(content))
            }
          } catch {
            // skip malformed events
          }
        }
      }

      controller.close()
    },
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
`
}

function configTemplate(): string {
	return `import { allDefinitions, defaultGroups } from '@mdocui/core'
import { definitions } from './src/lib/mdoc-definitions'

export default {
  components: [...allDefinitions, ...definitions],
  groups: defaultGroups,
  output: './generated/system-prompt.txt',
  preamble: 'You are a helpful assistant. Use mdocUI components to create rich, interactive responses.',
}
`
}

// ── Scaffolder ─────────────────────────────────────────────

interface ScaffoldedFile {
	relativePath: string
	content: string
}

function writeIfMissing(cwd: string, file: ScaffoldedFile): boolean {
	const abs = path.resolve(cwd, file.relativePath)
	if (fs.existsSync(abs)) {
		console.log(`  skip  ${file.relativePath}  (already exists)`)
		return false
	}
	fs.mkdirSync(path.dirname(abs), { recursive: true })
	fs.writeFileSync(abs, file.content, 'utf-8')
	return true
}

export async function init(cwd: string) {
	const project = detectFramework(cwd)

	console.log('')
	console.log(`  Detected: ${frameworkLabel(project.framework)}`)
	console.log('')

	const files: ScaffoldedFile[] = []

	// Always generate these
	files.push({ relativePath: 'src/lib/mdoc-definitions.ts', content: definitionsTemplate() })
	files.push({ relativePath: 'src/lib/mdoc-components.ts', content: componentsTemplate() })
	files.push({ relativePath: 'src/components/mdoc-message.tsx', content: mdocMessageTemplate() })
	files.push({ relativePath: '.env.example', content: envExampleTemplate() })
	files.push({ relativePath: 'mdocui.config.ts', content: configTemplate() })

	// Framework-specific files
	if (project.framework === 'nextjs') {
		const routeDir = project.hasSrc ? 'src/app/api/chat' : 'app/api/chat'
		files.push({ relativePath: `${routeDir}/route.ts`, content: nextjsRouteTemplate() })
	}

	// Write files
	const created: string[] = []
	const skipped: string[] = []

	for (const file of files) {
		if (writeIfMissing(cwd, file)) {
			created.push(file.relativePath)
		} else {
			skipped.push(file.relativePath)
		}
	}

	// Ensure generated/ dir
	const generatedDir = path.resolve(cwd, 'generated')
	if (!fs.existsSync(generatedDir)) {
		fs.mkdirSync(generatedDir, { recursive: true })
		fs.writeFileSync(path.resolve(generatedDir, '.gitkeep'), '', 'utf-8')
		created.push('generated/')
	}

	// Summary
	console.log('')
	if (created.length > 0) {
		console.log('  Created:')
		for (const f of created) {
			console.log(`    + ${f}`)
		}
	}
	if (skipped.length > 0) {
		console.log('  Skipped (already exist):')
		for (const f of skipped) {
			console.log(`    - ${f}`)
		}
	}

	console.log('')
	console.log('  Next steps:')
	console.log('    1. Copy .env.example to .env.local and add your API keys')
	console.log('    2. Install dependencies:')
	console.log('       npm install @mdocui/core @mdocui/react')
	console.log('    3. Generate the system prompt:')
	console.log('       npx @mdocui/cli generate')
	if (project.framework === 'nextjs') {
		console.log('    4. In your chat page:')
		console.log('       const chat = useMdocStream()')
		console.log('       chat.stream("/api/chat", { messages })')
		console.log('       <MdocMessage chat={chat} onSend={...} />')
	} else {
		console.log('    4. In your chat component, call useMdocStream()')
		console.log('       and point chat.stream(url, body) at your backend')
	}
	console.log('')
}

function frameworkLabel(fw: Framework): string {
	switch (fw) {
		case 'nextjs':
			return 'Next.js'
		case 'vite':
			return 'Vite'
		case 'remix':
			return 'Remix'
		case 'unknown':
			return 'Unknown framework (generating generic files)'
	}
}
