import { createRegistry, defaultGroups, generatePrompt } from '@mdocui/core'
import { convertToModelMessages, type LanguageModel, streamText } from 'ai'

declare const model: LanguageModel
const instructions = generatePrompt(createRegistry(), { groups: defaultGroups })

export async function POST(req: Request) {
	const { messages } = await req.json()
	const result = streamText({
		model,
		instructions,
		messages: await convertToModelMessages(messages),
	})
	return result.toUIMessageStreamResponse()
}
