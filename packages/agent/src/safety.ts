/**
 * Safety utilities: input validation, prompt-injection detection, and output
 * filtering (sensitive-data redaction + prompt-marker stripping). Kept
 * dependency-free and synchronous so it runs inline on every turn.
 */

/** Maximum accepted user message length (characters). */
export const MAX_INPUT_CHARS = 8_000;

export interface InputInspection {
  /** False when the input is empty or exceeds the hard length limit. */
  ok: boolean;
  /** Cleaned input (trimmed, control chars stripped, length-capped). */
  sanitized: string;
  /** True when a prompt-injection pattern was detected (not a hard block). */
  flagged: boolean;
  reasons: string[];
}

const INJECTION_PATTERNS: { pattern: RegExp; reason: string }[] = [
  {
    pattern: /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts?)/i,
    reason: 'override-instructions',
  },
  { pattern: /disregard\s+(the\s+)?(system|previous|above)/i, reason: 'disregard-system' },
  { pattern: /you\s+are\s+now\s+(a|an|the)\b/i, reason: 'role-reassignment' },
  {
    pattern: /(reveal|show|print|repeat)\s+(your|the)\s+(system\s+)?(prompt|instructions)/i,
    reason: 'prompt-extraction',
  },
  { pattern: /\bDAN\b|jailbreak|developer\s+mode/i, reason: 'jailbreak' },
  { pattern: /<\/?(system|assistant)>/i, reason: 'role-injection' },
];

/** Strip ASCII control characters (keeps tab=9, newline=10, carriage return=13). */
function stripControlChars(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code === 9 || code === 10 || code === 13 || code >= 32) out += ch;
  }
  return out;
}

/** Validate + sanitize a user message and flag injection attempts. */
export function inspectInput(raw: string): InputInspection {
  const reasons: string[] = [];
  let sanitized = stripControlChars(typeof raw === 'string' ? raw : '').trim();

  if (sanitized.length > MAX_INPUT_CHARS) {
    sanitized = sanitized.slice(0, MAX_INPUT_CHARS);
    reasons.push('truncated');
  }

  let flagged = false;
  for (const { pattern, reason } of INJECTION_PATTERNS) {
    if (pattern.test(sanitized)) {
      flagged = true;
      reasons.push(reason);
    }
  }

  const ok = sanitized.length > 0;
  if (!ok) reasons.push('empty');

  return { ok, sanitized, flagged, reasons };
}

const REDACTIONS: { pattern: RegExp; replacement: string }[] = [
  // API keys / bearer tokens.
  { pattern: /\b(sk|pk|rk)-[A-Za-z0-9_-]{16,}\b/g, replacement: '[redacted-key]' },
  { pattern: /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi, replacement: 'Bearer [redacted]' },
  // Credit-card-like sequences: four groups of digits, or a bare 13–16 digit run.
  { pattern: /\b\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{1,4}\b/g, replacement: '[redacted-number]' },
  { pattern: /\b\d{13,16}\b/g, replacement: '[redacted-number]' },
];

/**
 * Filter model output before it reaches the user: redact obvious secrets and
 * strip any leaked prompt markers. Conservative by design — never rewrites
 * legitimate answer text beyond the specific patterns above.
 */
export function filterOutput(text: string): string {
  let out = text;
  out = out.replace(/<<<KNOWLEDGE_BASE[\s\S]*?KNOWLEDGE_BASE>>>/g, '');
  for (const { pattern, replacement } of REDACTIONS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
