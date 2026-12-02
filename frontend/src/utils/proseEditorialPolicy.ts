import type { ChapterType } from '../types';
export type { ChapterType };

/** Espelho de UX da política de domínio do backend. A validação autoritativa é sempre server-side. */
export const PROSE_EDITORIAL_POLICY = {
  minimum: 1_000,
  shortWarningBelow: 3_000,
  recommendedMinimum: 6_000,
  recommendedMaximum: 18_000,
  maximum: 30_000,
  specialMinimum: 300,
  systemBoxTitleMax: 200,
  systemBoxTextMax: 5_000,
  authorNoteMax: 2_000,
  maxIllustrationsPerChapter: 6,
  maxIllustrationsPerVolume: 18,
} as const;

export interface ProseBlockText {
  type: 'text';
  content: { text: string };
}

export interface ProseBlockIllustration {
  type: 'illustration';
  content: { fileId: string; altText?: string; width?: number; height?: number };
}

export interface ProseBlockSeparator {
  type: 'separator';
  content?: { style?: string };
}

export interface ProseBlockSystemBox {
  type: 'system_box';
  content: { title: string; text: string };
}

export type ProseBlock =
  | ProseBlockText
  | ProseBlockIllustration
  | ProseBlockSeparator
  | ProseBlockSystemBox;

export interface ChapterBlocksDto {
  version: number;
  blocks: ProseBlock[];
}

const CHAPTER_TYPE_DISPLAY: Record<ChapterType, string> = {
  REGULAR: 'Capítulo regular',
  DEBUT: 'Estreia (Debut)',
  PROLOGUE: 'Prólogo',
  SPECIAL: 'Conteúdo especial',
  ONESHOT_CHAPTER: 'One-Shot',
  FRONTISPIECE: 'Frontispício',
  INTERLUDE: 'Interlúdio',
  EPILOGUE: 'Epílogo',
  AFTERWORD: 'Posfácio',
};

/** Remove marcações HTML/script perigosas e normaliza quebras de linha, espelhando o backend. */
export function sanitizePlainProse(raw: string): string {
  if (!raw) return '';
  const withoutScripts = raw.replace(/<script.*?>.*?<\/script>/gis, '');
  const withoutTags = withoutScripts.replace(/<[^>]*>/gs, '');
  return withoutTags
    .replace(/javascript:/gi, '')
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .trim();
}

/** Conta o texto visível segundo a sanitização de texto simples do backend. */
export function countVisibleProseCharacters(raw: string): number {
  const visible = sanitizePlainProse(raw);
  return Array.from(visible).length;
}

/** Conta palavras visíveis ignorando tokens controlados de formatação (`**`, `*`, `__`, `~~`, `[center]`). */
export function countVisibleProseWords(raw: string): number {
  const plain = sanitizePlainProse(raw)
    .replace(/\[center\]|\[\/center\]/g, ' ')
    .replace(/\*\*|__|~~|\*/g, '');
  const trimmed = plain.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/** Valida capítulo no frontend (espelho da validação server-side em ChapterBlocksPolicy). */
export function validateChapterBlocks(
  blocks: ChapterBlocksDto,
  chapterType: ChapterType = 'REGULAR'
): ValidationResult {
  const errors: string[] = [];

  if (!blocks || blocks.version < 1 || blocks.version > 2) {
    errors.push('Versão de blocos não suportada.');
    return { valid: false, errors };
  }

  if (!blocks.blocks || blocks.blocks.length === 0) {
    errors.push('Capítulo precisa ter pelo menos um bloco.');
    return { valid: false, errors };
  }

  let illustrationCount = 0;
  let totalVisibleChars = 0;
  let hasTextBlock = false;

  for (let i = 0; i < blocks.blocks.length; i++) {
    const block = blocks.blocks[i];

    if (block.type === 'text') {
      hasTextBlock = true;
      const count = countVisibleProseCharacters(block.content?.text ?? '');
      if (count > PROSE_EDITORIAL_POLICY.maximum) {
        errors.push(`Bloco de texto #${i + 1} excede 30.000 caracteres visíveis.`);
      }
      totalVisibleChars += count;
    } else if (block.type === 'system_box') {
      const safeTitle = sanitizePlainProse(block.content?.title ?? '');
      const safeText = sanitizePlainProse(block.content?.text ?? '');
      if (!safeTitle) {
        errors.push(`Caixa de sistema #${i + 1} precisa de título válido.`);
      } else if (Array.from(safeTitle).length > PROSE_EDITORIAL_POLICY.systemBoxTitleMax) {
        errors.push(
          `Caixa de sistema #${i + 1}: título excede ${PROSE_EDITORIAL_POLICY.systemBoxTitleMax} caracteres.`
        );
      }
      if (!safeText) {
        errors.push(`Caixa de sistema #${i + 1} precisa de texto válido.`);
      }
      const count = Array.from(safeText).length;
      if (count > PROSE_EDITORIAL_POLICY.systemBoxTextMax) {
        errors.push(`Caixa de sistema #${i + 1} excede 5.000 caracteres visíveis.`);
      }
      totalVisibleChars += count;
    } else if (block.type === 'illustration') {
      illustrationCount++;
      if (illustrationCount > PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter) {
        errors.push(
          `Capítulo excede o limite de ${PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter} ilustrações intercaladas.`
        );
      }
    } else if (block.type === 'separator') {
      // separadores não contam para limites
    } else {
      errors.push(`Tipo de bloco desconhecido na posição ${i + 1}.`);
    }
  }

  if (chapterType === 'FRONTISPIECE') {
    if (illustrationCount < 1) {
      errors.push('Frontispício precisa ter pelo menos 1 ilustração.');
    }
    if (totalVisibleChars > PROSE_EDITORIAL_POLICY.maximum) {
      errors.push(
        `Frontispício pode ter no máximo ${PROSE_EDITORIAL_POLICY.maximum} caracteres visíveis no total (encontrados: ${totalVisibleChars}).`
      );
    }
    return { valid: errors.length === 0, errors };
  }

  const minChars =
    chapterType === 'REGULAR'
      ? PROSE_EDITORIAL_POLICY.minimum
      : PROSE_EDITORIAL_POLICY.specialMinimum;
  const typeLabel = CHAPTER_TYPE_DISPLAY[chapterType] ?? 'Conteúdo especial';

  if (chapterType === 'REGULAR' && !hasTextBlock) {
    errors.push('Capítulo regular precisa ter pelo menos um bloco de texto.');
  }

  if (chapterType === 'PROLOGUE' && !hasTextBlock) {
    errors.push('Prólogo precisa ter pelo menos um bloco de texto.');
  }

  if (totalVisibleChars < minChars) {
    errors.push(
      `${typeLabel} precisa ter pelo menos ${minChars} caracteres visíveis no total (encontrados: ${totalVisibleChars}).`
    );
  }
  if (totalVisibleChars > PROSE_EDITORIAL_POLICY.maximum) {
    errors.push(
      `${typeLabel} pode ter no máximo ${PROSE_EDITORIAL_POLICY.maximum} caracteres visíveis no total (encontrados: ${totalVisibleChars}).`
    );
  }

  return { valid: errors.length === 0, errors };
}

/** Conta caracteres visíveis totais dos blocos de texto e caixas de sistema. */
export function countTotalVisibleChars(blocks: ChapterBlocksDto): number {
  if (!blocks || !blocks.blocks) return 0;
  let total = 0;
  for (const block of blocks.blocks) {
    if (block.type === 'text') {
      total += countVisibleProseCharacters(block.content?.text ?? '');
    } else if (block.type === 'system_box') {
      total += countVisibleProseCharacters(block.content?.text ?? '');
    }
  }
  return total;
}

/** Conta total de palavras visíveis nos blocos de texto e caixas de sistema. */
export function countTotalVisibleWords(blocks: ChapterBlocksDto): number {
  if (!blocks || !blocks.blocks) return 0;
  let total = 0;
  for (const block of blocks.blocks) {
    if (block.type === 'text') {
      total += countVisibleProseWords(block.content?.text ?? '');
    } else if (block.type === 'system_box') {
      total += countVisibleProseWords(block.content?.title ?? '');
      total += countVisibleProseWords(block.content?.text ?? '');
    }
  }
  return total;
}

/** Converte blocos para texto simples (fallback para compatibilidade). */
export function blocksToPlainText(blocks: ChapterBlocksDto): string {
  if (!blocks || !blocks.blocks) return '';
  const parts: string[] = [];
  for (const block of blocks.blocks) {
    if (block.type === 'text') {
      parts.push(sanitizePlainProse(block.content?.text ?? ''));
    } else if (block.type === 'system_box') {
      const safeTitle = sanitizePlainProse(block.content?.title ?? '');
      const safeText = sanitizePlainProse(block.content?.text ?? '');
      parts.push(`[${safeTitle}]\n${safeText}`);
    } else if (block.type === 'separator') {
      parts.push('---\n\n');
    }
  }
  return parts.join('\n\n');
}
