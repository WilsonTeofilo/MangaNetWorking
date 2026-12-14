import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_PROSE_MARKS,
  PROSE_MARKS_KEY_PREFIX,
  addProseMark,
  excerptFromProseText,
  loadProseMarks as loadForAccount,
  proseMarksStorageKey as keyForAccount,
  removeProseMark,
  saveProseMarks as saveForAccount,
} from '../proseMarksStorage';
import type { ProseMark } from '../readerTypes';

const CHAPTER_ID = 'cap-123';
const ACCOUNT_ID = 'reader-a';
const proseMarksStorageKey = (chapter: string) => keyForAccount(chapter, ACCOUNT_ID);
const loadProseMarks = (chapter: string) => loadForAccount(chapter, ACCOUNT_ID);
const saveProseMarks = (chapter: string, marks: ProseMark[]) => saveForAccount(chapter, marks, ACCOUNT_ID);

function mark(blockIndex: number): ProseMark {
  return {
    id: `id-${blockIndex}`,
    blockIndex,
    excerpt: `Trecho ${blockIndex}`,
    createdAt: '2026-11-26T00:00:00.000Z',
  };
}

describe('TASK-LN-08: proseMarksStorage', () => {
  afterEach(() => vi.restoreAllMocks());
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('usa uma chave versionada por conta e capítulo', () => {
    expect(proseMarksStorageKey(CHAPTER_ID)).toBe(`${PROSE_MARKS_KEY_PREFIX}v2:${ACCOUNT_ID}:${CHAPTER_ID}`);
    expect(PROSE_MARKS_KEY_PREFIX).toBe('mn:prose-marks-');
  });

  it('adiciona até 5 marcações e bloqueia a sexta com reason=limit', () => {
    let marks: ProseMark[] = [];

    for (let i = 0; i < MAX_PROSE_MARKS; i += 1) {
      const result = addProseMark(marks, i, `Parágrafo ${i}`);
      expect(result.reason).toBeNull();
      marks = result.marks;
    }

    expect(marks).toHaveLength(MAX_PROSE_MARKS);

    const sixth = addProseMark(marks, MAX_PROSE_MARKS, 'Parágrafo 6');
    expect(sixth.reason).toBe('limit');
    expect(sixth.marks).toHaveLength(MAX_PROSE_MARKS);
  });

  it('deduplica por blockIndex', () => {
    const first = addProseMark([], 2, 'Mesmo parágrafo');
    const duplicate = addProseMark(first.marks, 2, 'Mesmo parágrafo');

    expect(duplicate.reason).toBe('duplicate');
    expect(duplicate.marks).toHaveLength(1);
  });

  it('normaliza espaços e trunca o trecho em 280 caracteres', () => {
    expect(excerptFromProseText('  linha   com\n\nespaços  ')).toBe('linha com espaços');

    const long = 'palavra '.repeat(60);
    const excerpt = excerptFromProseText(long);
    expect(excerpt.length).toBeLessThanOrEqual(280);
    expect(excerpt.endsWith('…')).toBe(true);
  });

  it('ignora JSON inválido e itens corrompidos ao carregar', () => {
    window.localStorage.setItem(proseMarksStorageKey(CHAPTER_ID), '{not-json');
    expect(loadProseMarks(CHAPTER_ID)).toEqual([]);

    window.localStorage.setItem(
      proseMarksStorageKey(CHAPTER_ID),
      JSON.stringify([
        { id: 'sem-campos' },
        { id: 'ok', blockIndex: 0, excerpt: 'Válido', createdAt: '2026-11-26T00:00:00.000Z' },
        { id: 'negativo', blockIndex: -1, excerpt: 'Inválido', createdAt: '2026-11-26T00:00:00.000Z' },
      ])
    );

    const loaded = loadProseMarks(CHAPTER_ID);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('ok');
  });

  it('persiste no máximo 5 marcações', () => {
    const many = Array.from({ length: 7 }, (_, i) => mark(i));
    const saved = saveProseMarks(CHAPTER_ID, many);

    expect(saved).toHaveLength(MAX_PROSE_MARKS);
    expect(loadProseMarks(CHAPTER_ID)).toHaveLength(MAX_PROSE_MARKS);
  });

  it('remove uma marcação pelo id', () => {
    saveProseMarks(CHAPTER_ID, [mark(0), mark(1)]);
    const remaining = removeProseMark(loadProseMarks(CHAPTER_ID), 'id-0');

    expect(remaining.map((item) => item.id)).toEqual(['id-1']);
  });

  it('não mistura marcações de capítulos diferentes', () => {
    saveProseMarks('cap-a', [mark(0)]);
    saveProseMarks('cap-b', [mark(1), mark(2)]);

    expect(loadProseMarks('cap-a')).toHaveLength(1);
    expect(loadProseMarks('cap-b')).toHaveLength(2);
  });

  it('isola A→B→A e não migra registros legados sem dono', () => {
    const legacy = `${PROSE_MARKS_KEY_PREFIX}${CHAPTER_ID}`;
    window.localStorage.setItem(legacy, JSON.stringify([mark(3)]));
    expect(loadProseMarks(CHAPTER_ID)).toEqual([]);
    saveProseMarks(CHAPTER_ID, [mark(0)]);
    expect(loadForAccount(CHAPTER_ID, 'reader-b')).toEqual([]);
    saveForAccount(CHAPTER_ID, [mark(1)], 'reader-b');
    expect(loadProseMarks(CHAPTER_ID).map(item => item.id)).toEqual(['id-0']);
    expect(loadForAccount(CHAPTER_ID, 'reader-b').map(item => item.id)).toEqual(['id-1']);
    expect(window.localStorage.getItem(legacy)).toBe(JSON.stringify([mark(3)]));
  });

  it('visitante nunca persiste ou recupera trechos, inclusive sob guest', () => {
    for (const account of [undefined, null, '', 'guest']) {
      expect(saveForAccount(CHAPTER_ID, [mark(0)], account)).toHaveLength(1);
      expect(loadForAccount(CHAPTER_ID, account)).toEqual([]);
    }
    expect(window.localStorage.length).toBe(0);
  });

  it('falhas de leitura e cota não quebram o leitor nem recuperam outra conta', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    expect(loadProseMarks(CHAPTER_ID)).toEqual([]);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(saveProseMarks(CHAPTER_ID, [mark(0)])).toHaveLength(1);
  });

  it('não expira nem apaga trechos antigos silenciosamente', () => {
    saveProseMarks(CHAPTER_ID, [mark(0)]);
    expect(loadProseMarks(CHAPTER_ID)[0].createdAt).toBe('2026-11-26T00:00:00.000Z');
  });
});
