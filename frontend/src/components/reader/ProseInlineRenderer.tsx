import React from 'react';
import { ZoomIn } from 'lucide-react';
import { ProseBlock } from './readerTypes';
import { illustrationSrc } from '../creator/novel/novelEditorTypes';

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

export interface ProseRenderableImageBlock {
  type: 'image' | 'illustration';
  src?: string;
  altText?: string;
  content?: {
    fileId?: string;
    src?: string;
    altText?: string;
    width?: number;
  };
}

interface ProseInlineRendererProps {
  text?: string;
  block?: ProseBlock | ProseRenderableImageBlock;
  onImageClick?: (src: string, alt: string) => void;
}

/**
 * Renderizador React/JSX puro para marcação inline de prosa (`**negrito**`, `*itálico*`,
 * `__sublinhado__`, `~~tachado~~`, `[center]...[/center]`) e blocos de imagem clicáveis.
 * Nunca utiliza `dangerouslySetInnerHTML`.
 */
export function ProseInlineRenderer({ text = '', block, onImageClick }: ProseInlineRendererProps) {
  if (block && (block.type === 'image' || block.type === 'illustration')) {
    const content = 'content' in block ? block.content : undefined;
    const rawSrc =
      ('src' in block ? block.src : undefined) ||
      (content && 'src' in content ? content.src : undefined) ||
      (content?.fileId ? illustrationSrc(content.fileId) : '');
    const alt =
      ('altText' in block ? block.altText : undefined) || content?.altText || 'Ilustração';
    const rawWidth = Number(content?.width);
    const widthPct = Number.isFinite(rawWidth)
      ? Math.min(100, Math.max(10, rawWidth))
      : 100;

    if (!rawSrc) return null;

    return (
      <div className="my-6 text-center">
        <div style={{ width: `${widthPct}%` }} className="mx-auto">
          <button
            type="button"
            onClick={() => onImageClick?.(rawSrc, alt)}
            title="Clique para ampliar a ilustração"
            className="group relative block w-full cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[var(--mn-yellow)]"
          >
            <img
              src={rawSrc}
              alt={alt}
              loading="lazy"
              style={{
                width: '100%',
                height: 'auto',
                maxHeight: '50vh',
              }}
              className="mx-auto border border-[var(--prose-mute,var(--mn-line))] object-contain"
            />
            <span className="mt-1.5 inline-flex items-center gap-1 font-pixel text-xs uppercase">
              <ZoomIn size={11} aria-hidden="true" />
              <span>Ampliar</span>
            </span>
          </button>
        </div>
        {alt && alt !== 'Ilustração' && (
          <p
            style={{ color: 'var(--prose-mute, var(--mn-mute))' }}
            className="font-body text-xs mt-1 text-center"
          >
            {alt}
          </p>
        )}
      </div>
    );
  }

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

export interface WordCountBlock {
  type: string;
  text?: string;
  content?: {
    text?: string;
    title?: string;
  };
}

function stripProseMarkup(raw: string): string {
  return raw
    .replace(/\[center\]|\[\/center\]/g, ' ')
    .replace(/\*\*|__|~~|\*/g, '');
}

/**
 * Conta palavras apenas em blocos textuais (`text`, `paragraph`, `system_box`),
 * ignorando `image`, `illustration` e `separator`.
 */
export function countWords(blocks: WordCountBlock[]): number {
  const parts: string[] = [];

  for (const block of blocks) {
    if (block.type === 'paragraph' || block.type === 'text') {
      const rawText = block.text ?? block.content?.text;
      if (rawText) parts.push(stripProseMarkup(rawText));
    } else if (block.type === 'system_box') {
      if (block.content?.title) parts.push(stripProseMarkup(block.content.title));
      const rawText = block.text ?? block.content?.text;
      if (rawText) parts.push(stripProseMarkup(rawText));
    }
  }

  const joined = parts.join(' ').trim();
  if (!joined) return 0;
  return joined.split(/\s+/).filter(Boolean).length;
}

export function countProseWords(blocks: ProseBlock[], fallbackText?: string | null): number {
  if (blocks.length > 0) {
    return countWords(blocks);
  }
  if (fallbackText) {
    const cleaned = stripProseMarkup(fallbackText).trim();
    return cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
  }
  return 0;
}

export function estimateReadingMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.ceil(wordCount / 238); // 238 wpm = média leitores PT-BR
}
