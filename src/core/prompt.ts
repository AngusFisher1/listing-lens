import type Anthropic from '@anthropic-ai/sdk'

/** Returns a copy of `tool` with extra JSON-schema properties appended and marked required. */
export function extendToolSchema(
  tool: Anthropic.Messages.Tool,
  extraProperties: Record<string, unknown>,
): Anthropic.Messages.Tool {
  const schema = tool.input_schema
  // The SDK types `properties` as `unknown`; tool schemas here are always plain objects.
  const properties = schema.properties as Record<string, unknown>
  return {
    ...tool,
    input_schema: {
      ...schema,
      properties: { ...properties, ...extraProperties },
      required: [...(schema.required ?? []), ...Object.keys(extraProperties)],
    },
  }
}
