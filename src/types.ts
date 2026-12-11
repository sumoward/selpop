export type BuiltinDetectorType =
  | 'jwt'
  | 'base64'
  | 'url_encoded'
  | 'unix_timestamp'
  | 'timezone'
  | 'unit'
  | 'json'
  | 'ticket';

export type ActionMatcher =
  | { type: 'always'; minLength?: number; maxLength?: number }
  | { type: 'detector'; detector: BuiltinDetectorType }
  | { type: 'regex'; pattern: string; flags?: string };

export type TransformStep =
  | { op: 'trim' }
  | { op: 'lowercase' }
  | { op: 'uppercase' }
  | { op: 'titlecase' }
  | { op: 'slugify' }
  | { op: 'base64_decode' }
  | { op: 'base64_encode' }
  | { op: 'url_decode' }
  | { op: 'url_encode' }
  | { op: 'json_pretty' }
  | { op: 'json_minify' }
  | { op: 'json_extract'; path: string }
  | { op: 'regex_replace'; pattern: string; flags?: string; replacement: string }
  | { op: 'regex_extract'; pattern: string; flags?: string; group?: number }
  | { op: 'split_join'; splitBy: string; joinWith: string }
  | { op: 'prefix_suffix'; prefix?: string; suffix?: string }
  | { op: 'template'; template: string };

export type BuiltinHandlerId =
  | 'decode_jwt'
  | 'decode_base64'
  | 'decode_url'
  | 'convert_timestamp'
  | 'convert_timezone'
  | 'convert_unit'
  | 'format_json'
  | 'count_stats';

export type ActionKind =
  | { type: 'builtin'; handler: BuiltinHandlerId }
  | { type: 'url'; urlTemplate: string }
  | { type: 'transform'; steps: TransformStep[]; outputMode?: 'popover' | 'copy' }
  | { type: 'llm'; promptTemplate: string; systemPrompt?: string };

export interface ActionDefinition {
  id: string;
  name: string;
  shortLabel?: string;
  description?: string;
  enabled: boolean;
  builtin?: boolean;
  matcher: ActionMatcher;
  action: ActionKind;
}

export type LlmProvider = 'openai' | 'anthropic' | 'ollama' | 'custom';

export interface LlmConfig {
  enabled: boolean;
  provider: LlmProvider;
  endpoint: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

export type SiteRuleMode = 'blocklist' | 'allowlist';

export interface SiteRules {
  mode: SiteRuleMode;
  domains: string[];
}

export type ThemeMode = 'auto' | 'light' | 'dark';

export interface ExtensionSettings {
  version: number;
  enabled: boolean;
  theme: ThemeMode;
  minSelectionLength: number;
  ticketBaseUrl: string;
  ticketRegex: string;
  targetTimezones: string[];
  siteRules: SiteRules;
  llm: LlmConfig;
  actions: ActionDefinition[];
}

export interface MatchedAction {
  definition: ActionDefinition;
  match: string;
  groups: string[];
}

export interface ActionExecutionResult {
  title: string;
  content: string;
  subtitle?: string;
  copyText?: string;
  isMono?: boolean;
  error?: string;
}

export type RuntimeMessage =
  | { type: 'OPEN_URL'; url: string }
  | { type: 'OPEN_OPTIONS' }
  | {
      type: 'LLM_PROMPT';
      prompt: string;
      systemPrompt?: string;
    };

export interface LlmResponse {
  ok: boolean;
  text?: string;
  error?: string;
}
