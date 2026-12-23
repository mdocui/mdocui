/**
 * Saves raw model responses as fixtures for packages/core/tests/model-output.test.ts.
 * Run by hand against any OpenAI-compatible API; existing fixtures are kept, delete one to recapture it.
 *   LLM_BASE_URL=https://api.example.com/v1 LLM_API_KEY=... npx tsx scripts/capture-responses.mts <model>...
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRegistry, defaultGroups, generatePrompt } from '../packages/core/src/index'

// Together these should draw out every built-in component.
const PROMPTS: Record<string, string> = {
	dashboard: 'Show a Q3 sales dashboard for a small shoe shop: key metrics, monthly revenue chart, top products table.',
	'contact-form': 'Give me a contact form with name, email, topic dropdown, message, and a newsletter opt-in.',
	'plan-tabs': 'Compare Free, Pro and Team plans of a note-taking app, one tab per plan, with a way to pick one.',
	settings: 'Build a notification settings screen with toggles, a quiet-hours field and a save button.',
	'code-help': 'Explain how to debounce a function in JavaScript, with a code sample that uses an object literal and quotes.',
	'template-code': 'Show a Jinja template that loops over users with {% for %} tags, and explain it.',
	faq: 'Write an FAQ about returning an online order, as collapsible sections, with a warning about the 30-day limit.',
	travel: 'Plan a 2-day trip to Lisbon with an image, a budget breakdown pie chart, useful links and follow-up questions I can click.',
	project: 'Give a status update for a website redesign: progress per workstream, status badges, risks, next steps.',
	survey: 'Create a product feedback survey: rating choice, a number field from 1 to 10, long comments limited to 500 characters, and a consent checkbox.',
}

const { LLM_BASE_URL, LLM_API_KEY } = process.env
const models = process.argv.slice(2)
if (!LLM_BASE_URL || !LLM_API_KEY || models.length === 0) {
	console.error('Usage: LLM_BASE_URL=... LLM_API_KEY=... npx tsx scripts/capture-responses.mts <model>...')
	process.exit(1)
}

const outDir = join(import.meta.dirname, '../packages/core/tests/fixtures/responses')
const system = generatePrompt(createRegistry(), { groups: defaultGroups })

async function capture(model: string, name: string, prompt: string) {
	const file = join(outDir, model.replaceAll('/', '-'), `${name}.md`)
	if (existsSync(file)) return
	const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', authorization: `Bearer ${LLM_API_KEY}` },
		body: JSON.stringify({
			model,
			max_tokens: 8000,
			messages: [
				{ role: 'system', content: system },
				{ role: 'user', content: prompt },
			],
		}),
		signal: AbortSignal.timeout(180_000),
	})
	if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
	const choice = (await res.json()).choices[0]
	// A cut-off response fails for reasons that are not the model's syntax.
	if (choice.finish_reason !== 'stop' || !choice.message.content)
		throw new Error(`no complete response (finish_reason: ${choice.finish_reason})`)
	mkdirSync(join(outDir, model.replaceAll('/', '-')), { recursive: true })
	writeFileSync(file, choice.message.content)
}

const prompts = Object.entries(PROMPTS)
await Promise.all(
	models.map(async (model) => {
		// Two at a time per model, to stay clear of rate limits.
		for (let i = 0; i < prompts.length; i += 2) {
			await Promise.all(
				prompts.slice(i, i + 2).map(([name, prompt]) =>
					capture(model, name, prompt).then(
						() => console.log(`ok   ${model}/${name}`),
						(e) => {
							console.error(`FAIL ${model}/${name}: ${e.message}`)
							process.exitCode = 1
						},
					),
				),
			)
		}
	}),
)
