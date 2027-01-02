import { defineTool } from '@deepseek-ai/dsh-tools'
import { credentialKey } from '@deepseek-ai/dsh-credentials'
import Schema from '@deepseek-ai/schemastery'
import { applyPartnerAtlas } from './runtime.mjs'

export const name = 'xruns-partner-atlas'
export const inject = ['tools', 'credentials', 'connection', 'xrunsIdentity']

export const Config = Schema.object({
  baseUrl: Schema.string().default('https://kikisunny-atlas.labs.xrunda.com'),
})

export function apply(ctx, config) {
  return applyPartnerAtlas(ctx, config, { defineTool, credentialKey })
}
