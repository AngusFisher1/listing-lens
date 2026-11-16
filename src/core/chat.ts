import type Anthropic from '@anthropic-ai/sdk'
import type { ChatMessage, ExtractedListing, FitAnalysis } from '../types'
import { getPrompt } from '../prompts'
import { buildSystemBlocks, buildUserMessage } from './analyze'

export interface ChatInput {
  client: Anthropic
  listing: ExtractedListing
  analysis: FitAnalysis
  toolUseId: string
  chatHistory: ChatMessage[]
  userMessage: string
  resumeText: string
  instructions: string
  promptVersion: string
  model: string
  maxTokens: number
  signal: AbortSignal
}

export function buildChatMessages(
  listing: ExtractedListing,
  analysis: FitAnalysis,
  toolUseId: string,
  toolName: string,
  chatHistory: ChatMessage[],
  newUserMessage: string,
): Anthropic.Messages.MessageParam[] {
  const msgs: Anthropic.Messages.MessageParam[] = [
    { role: 'user', content: buildUserMessage(listing) },
    {
      role: 'assistant',
      content: [
        {
          type: 'tool_use',
          id: toolUseId,
          name: toolName,
          input: analysis as unknown as Record<string, unknown>,
        },
      ],
    },
  ]

  const toolResult: Anthropic.Messages.ToolResultBlockParam = {
    type: 'tool_result',
    tool_use_id: toolUseId,
    content: 'Analysis recorded.',
  }

  if (chatHistory.length === 0) {
    msgs.push({ role: 'user', content: [toolResult, { type: 'text', text: newUserMessage }] })
  } else {
    // First user turn combines tool_result with the first chat message
    msgs.push({
      role: 'user',
      content: [toolResult, { type: 'text', text: chatHistory[0].content }],
    })
    for (let i = 1; i < chatHistory.length; i++) {
      msgs.push({ role: chatHistory[i].role, content: chatHistory[i].content })
    }
    msgs.push({ role: 'user', content: newUserMessage })
  }

  return msgs
}

export async function* streamChat(input: ChatInput): AsyncGenerator<string, void, unknown> {
  const prompt = getPrompt(input.promptVersion)
  const stream = input.client.messages.stream(
    {
      model: input.model,
      max_tokens: input.maxTokens,
      system: buildSystemBlocks(prompt, input.instructions, input.resumeText),
      messages: buildChatMessages(
        input.listing,
        input.analysis,
        input.toolUseId,
        prompt.tool.name,
        input.chatHistory,
        input.userMessage,
      ),
    },
    { signal: input.signal },
  )

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      yield event.delta.text
    }
  }
}
