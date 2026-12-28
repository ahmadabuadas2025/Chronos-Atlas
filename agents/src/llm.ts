/**
 * Runs one agent with the Claude Agent SDK, locked down:
 * - tools: web search (when asked for) and our source tools only; nothing that reads or
 *   writes files, runs commands or fetches pages outside our fetcher;
 * - permissionMode 'dontAsk' (anything not listed is denied), no settings, CLAUDE.md or hooks
 *   from the repo (settingSources []), an empty working directory, no saved session;
 * - a dollar cap (maxBudgetUsd) taken from the run's budget, and structured output.
 */
import { query } from '@anthropic-ai/claude-agent-sdk';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Budget } from './budget.ts';
import { MODEL } from './config.ts';
import { SERVER, sourceServer, TOOL_NAMES } from './tools.ts';

export interface AgentCall {
  /** For the budget log: coordinator, researcher, verifier, translator. */
  name: string;
  system: string;
  prompt: string;
  /** JSON Schema of the answer. */
  schema: Record<string, unknown>;
  web: boolean;
  /** Our source tools (read_source, check_quote, Wikidata). */
  sources: boolean;
  budget: Budget;
  /** Share of the run's budget this call may use (it never exceeds what is left). */
  share: number;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  maxTurns: number;
}

export interface AgentResult<T> {
  output: T | null;
  usd: number;
  error: string | null;
  turns: number;
}

/** The environment the agent process gets: what it needs to reach the API, nothing else. */
function agentEnv(): Record<string, string | undefined> {
  const keep = ['PATH', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'SYSTEMROOT', 'TEMP', 'TMP', 'ANTHROPIC_API_KEY', 'ANTHROPIC_BASE_URL', 'HTTPS_PROXY', 'NO_PROXY'];
  return { ...Object.fromEntries(keep.map((k) => [k, process.env[k]])), CLAUDE_AGENT_SDK_CLIENT_APP: 'historian-pipeline/0.1' };
}

export async function runAgent<T>(c: AgentCall): Promise<AgentResult<T>> {
  const allowance = c.budget.allowance(c.share);
  if (allowance < 0.05) return { output: null, usd: 0, error: 'budget exhausted', turns: 0 };
  c.budget.inFlight = allowance;
  const builtins = c.web ? ['WebSearch'] : [];
  const q = query({
    prompt: c.prompt,
    options: {
      model: MODEL,
      systemPrompt: c.system,
      tools: builtins,
      mcpServers: c.sources ? { [SERVER]: sourceServer() } : {},
      allowedTools: [...builtins, ...(c.sources ? TOOL_NAMES : [])],
      permissionMode: 'dontAsk',
      settingSources: [],
      cwd: mkdtempSync(join(tmpdir(), 'historian-')),
      persistSession: false,
      maxBudgetUsd: allowance,
      maxTurns: c.maxTurns,
      effort: c.effort,
      outputFormat: { type: 'json_schema', schema: c.schema },
      env: agentEnv(),
    },
  });
  let out: AgentResult<T> = { output: null, usd: 0, error: 'no result', turns: 0 };
  try {
    for await (const m of q) {
      if (m.type !== 'result') continue;
      out = {
        output: m.subtype === 'success' ? ((m.structured_output as T | undefined) ?? null) : null,
        usd: m.total_cost_usd,
        error: m.subtype === 'success' ? (m.structured_output === undefined ? 'no structured output' : null) : m.subtype,
        turns: m.num_turns,
      };
    }
  } catch (e) {
    // The cost of a call that crashed is unknown: book its whole allowance (the most the cap
    // let it spend), so the run never believes it has more money left than it has.
    out = { ...out, usd: Math.max(out.usd, allowance), error: `agent failed: ${(e as Error).message}` };
  }
  c.budget.book(c.name, out.usd, allowance, out.error ?? '');
  return out;
}
