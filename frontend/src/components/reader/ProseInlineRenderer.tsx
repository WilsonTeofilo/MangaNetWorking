import React from 'react';
import { ProseBlock } from './readerTypes';

type InlineTokenMatch = {
  index: number;
  length: number;
  tag: 'strong' | 'em' | 'underline' | 'strike' | 'center';
  inner: string;
};

const INLINE_PATTERNS: Array<{
  tag: InlineTokenMatch['tag'];
  regex: RegExp;
}> = [
  { tag: 'center', regex: /\[center\]([\s\S]*?)\[\/center\]/ },
  { tag: 'strong', regex: /\*\*([^\s*](?:[\s\S]*?[^\s*])?)\*\*/ },
  { tag: 'underline', regex: /__([^\s_](?:[\s\S]*?[^\s_])?)__/ },
  { tag: 'strike', regex: /~~([^\s~](?:[\s\S]*?[^\s~])?)~~/ },
  { tag: 'em', regex: /\*([^\s*](?:[\s\S]*?[^\s*])?)\*/ },
];

function findEarliestMatch(text: string): InlineTokenMatch | null {
  let best: InlineTokenMatch | null = null;
  for (const { tag, regex } of INLINE_PATTERNS) {
    const match = regex.exec(text);
    if (match && match.index !== undefined) {
      if (!best || match.index < best.index) {
        best = {
          index: match.index,
          length: match[0].length,
          tag,
          inner: match[1],
        };
      }
    }
  }
  return best;
}

function parseInlineNodes(text: string, keyPrefix: string, depth = 0): React.ReactNode[] {
  if (!text) return [];
  if (depth > 8) return [text];

  const nodes: React.ReactNode[] = [];
  let remaining = text;
  let seq = 0;

  while (remaining.length > 0) {
    const match = findEarliestMatch(remaining);
    if (!match) {
      nodes.push(remaining);
      break;
    }

    if (match.index > 0) {
      nodes.push(remaining.slice(0, match.index));
    }

    const children = parseInlineNodes(match.inner, `${keyPrefix}-${seq}`, depth + 1);
    const key = `${keyPrefix}-tok-${seq}`;
    seq += 1;

    switch (match.tag) {
      case 'strong':
        nodes.push(<strong key={key} className="font-bold">{children}</strong>);
        break;
      case 'em':
        nodes.push(<em key={key} className="italic">{children}</em>);
        break;
      case 'underline':
        nodes.push(<span key={key} className="underline underline-offset-4">{children}</span>);
        break;
      case 'strike':
        nodes.push(<del key={key} className="line-through opacity-75">{children}</del>);
        break;
      case 'center':
        nodes.push(
          <span key={key} className="block text-center my-1">
            {children}
          </span>
        );
        break;
    }

    remaining = remaining.slice(match.index + match.length);
  }

  return nodes;
}

interface ProseInlineRendererProps {
  text: string;
}

/**
 * Renderizador React/JSX puro para marcação inline de prosa (`**negrito**`, `*itálico*`,
 * `__sublinhado__`, `~~tachado~~`, `[center]...[/center]`).
 * Nunca utiliza `dangerouslySetInnerHTML`.
 */
export function ProseInlineRenderer({ text }: ProseInlineRendererProps) {
  const lines = text.split('\n');

  return (
    <>
      {lines.map((line, lineIdx) => (
        <React.Fragment key={lineIdx}>
          {lineIdx > 0 && <br />}
          {parseInlineNodes(line, `line-${lineIdx}`)}
        </React.Fragment>
      ))}
    </>
  );
}

function stripProseMarkup(raw: string): string {
  return raw
    .replace(/\[center\]|\[\/center\]/g, ' ')
    .replace(/\*\*|__|~~|\*/g, '');
}

export function countProseWords(blocks: ProseBlock[], fallbackText?: string | null): number {
  const parts: string[] = [];

  if (blocks.length > 0) {
    for (const block of blocks) {
      if (block.type === 'text' && block.content?.text) {
        parts.push(stripProseMarkup(block.content.text));
      } else if (block.type === 'system_box') {
        if (block.content?.title) parts.push(stripProseMarkup(block.content.title));
        if (block.content?.text) parts.push(stripProseMarkup(block.content.text));
      }
    }
  } else if (fallbackText) {
    parts.push(stripProseMarkup(fallbackText));
  }

  const joined = parts.join(' ').trim();
  if (!joined) return 0;
  return joined.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.round(wordCount / 230));
}
