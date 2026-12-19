export type FormattedBlock =
  | { type: 'p'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] };

export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'link'; label: string; href: string };

/**
 * Validates that a URL uses strictly http: or https: with a valid host.
 * Rejects javascript:, data:, vbscript:, file:, mailto:, and malformed URLs.
 */
export function isSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

const BULLET_LINE_RE = /^\s*[-*]\s+(.*)$/;
const ORDERED_LINE_RE = /^\s*\d+\.\s+(.*)$/;

/**
 * Splits plain text into safe structural blocks:
 * - Lines starting with "- " or "* " -> unordered bullet list
 * - Lines starting with "1. " (any digits + ". ") -> ordered numbered list
 * - Blank lines separate paragraphs
 */
export function parseFormattedBlocks(input: string | null | undefined): FormattedBlock[] {
  if (!input) return [];
  const normalized = input.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');

  const blocks: FormattedBlock[] = [];
  let currentParagraph: string[] = [];
  let currentListType: 'ul' | 'ol' | null = null;
  let currentListItems: string[] = [];

  const flushParagraph = () => {
    if (currentParagraph.length > 0) {
      blocks.push({ type: 'p', lines: currentParagraph });
      currentParagraph = [];
    }
  };

  const flushList = () => {
    if (currentListType && currentListItems.length > 0) {
      blocks.push({ type: currentListType, items: currentListItems });
    }
    currentListType = null;
    currentListItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (line.trim() === '') {
      flushParagraph();
      flushList();
      continue;
    }

    const bulletMatch = line.match(BULLET_LINE_RE);
    if (bulletMatch) {
      flushParagraph();
      if (currentListType !== 'ul') {
        flushList();
        currentListType = 'ul';
      }
      const itemText = bulletMatch[1].trim();
      if (itemText) currentListItems.push(itemText);
      continue;
    }

    const orderedMatch = line.match(ORDERED_LINE_RE);
    if (orderedMatch) {
      flushParagraph();
      if (currentListType !== 'ol') {
        flushList();
        currentListType = 'ol';
      }
      const itemText = orderedMatch[1].trim();
      if (itemText) currentListItems.push(itemText);
      continue;
    }

    flushList();
    currentParagraph.push(line.trim());
  }

  flushParagraph();
  flushList();

  return blocks;
}

function stripTrailingPunctuation(url: string): { url: string; trailing: string } {
  let clean = url;
  let trailing = '';
  while (clean.length > 0) {
    const last = clean[clean.length - 1];
    if (last === '.' || last === ',' || last === ';' || last === ':' || last === '!' || last === '?') {
      trailing = last + trailing;
      clean = clean.slice(0, -1);
      continue;
    }
    if (last === ')') {
      const opens = (clean.match(/\(/g) ?? []).length;
      const closes = (clean.match(/\)/g) ?? []).length;
      if (closes > opens) {
        trailing = last + trailing;
        clean = clean.slice(0, -1);
        continue;
      }
    }
    break;
  }
  return { url: clean, trailing };
}

/**
 * Linear-time inline tokenizer supporting:
 * - **bold text**
 * - [label](https://...) (only http/https allowed)
 * - bare http:// or https:// URLs
 *
 * Raw HTML is never parsed; all non-matched content remains plain text tokens.
 */
export function parseInlineTokens(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;
  let textStart = 0;

  const pushText = (end: number) => {
    if (end > textStart) {
      tokens.push({ type: 'text', value: line.slice(textStart, end) });
    }
  };

  while (i < line.length) {
    // Bold: **text**
    if (line[i] === '*' && line[i + 1] === '*') {
      const closeIdx = line.indexOf('**', i + 2);
      if (closeIdx > i + 2) {
        const boldValue = line.slice(i + 2, closeIdx);
        pushText(i);
        tokens.push({ type: 'bold', value: boldValue });
        i = closeIdx + 2;
        textStart = i;
        continue;
      }
    }

    // Markdown link: [label](url)
    if (line[i] === '[') {
      const midIdx = line.indexOf('](', i + 1);
      if (midIdx > i + 1) {
        const closeParen = line.indexOf(')', midIdx + 2);
        if (closeParen > midIdx + 2) {
          const label = line.slice(i + 1, midIdx);
          const rawUrl = line.slice(midIdx + 2, closeParen);
          const safeUrl = isSafeHttpUrl(rawUrl);
          if (safeUrl) {
            pushText(i);
            tokens.push({ type: 'link', label, href: safeUrl });
            i = closeParen + 1;
            textStart = i;
            continue;
          }
          // Unsafe URL scheme: leave literal text untouched and advance past '['
        }
      }
    }

    // Bare URL: http:// or https:// (only at start of line or after whitespace/opening paren)
    const prev = i > 0 ? line[i - 1] : '';
    const canStartBareUrl = i === 0 || prev === ' ' || prev === '\t' || prev === '(';
    if (
      canStartBareUrl &&
      (line.startsWith('https://', i) || line.startsWith('http://', i))
    ) {
      let end = i;
      while (end < line.length && !/\s/.test(line[end])) {
        end++;
      }
      const rawCandidate = line.slice(i, end);
      const { url, trailing } = stripTrailingPunctuation(rawCandidate);
      const safeUrl = isSafeHttpUrl(url);
      if (safeUrl) {
        pushText(i);
        tokens.push({ type: 'link', label: url, href: safeUrl });
        if (trailing) {
          tokens.push({ type: 'text', value: trailing });
        }
        i = end;
        textStart = i;
        continue;
      }
    }

    i++;
  }

  pushText(line.length);
  return tokens;
}
