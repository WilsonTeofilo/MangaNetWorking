import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, ShieldAlert } from 'lucide-react';
import { betaReaderApi } from '../api/betaReaderApi';
import { ApiError } from '../api/client';
import { ChapterReadDto } from '../api/workApi';
import { ProseReaderView } from '../components/reader/ProseReaderView';
import { ReaderProseSettingsBar } from '../components/reader/ReaderProseSettingsBar';
import {
  DEFAULT_PROSE_SETTINGS,
  PROSE_THEME_STYLES,
  ProseBlock,
  ProseSettings,
  ProseTheme,
} from '../components/reader/readerTypes';
import { parsePagesJson } from '../utils/apiMappers';
import { Button } from '../components/ui/Button';

interface BetaReaderPageProps {
  token: string;
  onBackToHome: () => void;
}

const VALID_PROSE_THEMES: ProseTheme[] = ['dark', 'sepia', 'light', 'amoled'];
const noop = () => {};

export function isSafeUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/api/storage/')) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function loadInitialProseSettings(): ProseSettings {
  try {
    const raw = window.localStorage.getItem('mn-prose-settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      const rawTheme = parsed.theme as ProseTheme;
      return {
        fontSize: Number(parsed.fontSize) || DEFAULT_PROSE_SETTINGS.fontSize,
        lineHeight: Number(parsed.lineHeight) || DEFAULT_PROSE_SETTINGS.lineHeight,
        maxWidth: Number(parsed.maxWidth) || DEFAULT_PROSE_SETTINGS.maxWidth,
        serif: parsed.serif !== false,
        theme: VALID_PROSE_THEMES.includes(rawTheme) ? rawTheme : DEFAULT_PROSE_SETTINGS.theme,
      };
    }
  } catch {
    // localStorage indisponível
  }
  return DEFAULT_PROSE_SETTINGS;
}

function parseProseBlocks(blocksJson?: string | null): ProseBlock[] {
  if (!blocksJson) return [];
  try {
    const parsed = JSON.parse(blocksJson);
    return Array.isArray(parsed?.blocks) ? (parsed.blocks as ProseBlock[]) : [];
  } catch {
    return [];
  }
}

export function BetaReaderPage({ token, onBackToHome }: BetaReaderPageProps) {
  const [chapter, setChapter] = useState<ChapterReadDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [proseSettings, setProseSettings] = useState<ProseSettings>(loadInitialProseSettings);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setChapter(null);

    betaReaderApi
      .readWithToken(token)
      .then((dto) => {
        if (active) setChapter(dto);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError) {
          if (err.status === 404) {
            setErrorMsg('Link de leitura beta inválido ou revogado.');
            return;
          }
          if (err.status === 410) {
            setErrorMsg(
              'Este link de Beta Reader expirou (prazo de 48h). Solicite um novo link ao autor.'
            );
            return;
          }
        }
        setErrorMsg('Não foi possível carregar este capítulo de leitura beta no momento.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const updateProseSettings = (patch: Partial<ProseSettings>) => {
    setProseSettings((cur) => {
      const next = { ...cur, ...patch };
      try {
        window.localStorage.setItem('mn-prose-settings', JSON.stringify(next));
      } catch {
        // localStorage indisponível
      }
      return next;
    });
  };

  const proseBlocks = useMemo(
    () => (chapter?.format === 'PROSE' ? parseProseBlocks(chapter.blocksJson) : []),
    [chapter]
  );

  const safeImagePages = useMemo(() => {
    if (!chapter || chapter.format !== 'IMAGE_PAGES') return [];
    return parsePagesJson(chapter.pagesJson).filter(isSafeUrl);
  }, [chapter]);

  const isProse = chapter?.format === 'PROSE';
  const prosePalette = isProse
    ? PROSE_THEME_STYLES[proseSettings.theme] ?? PROSE_THEME_STYLES.dark
    : null;

  return (
    <div
      style={
        prosePalette
          ? { backgroundColor: prosePalette.pageBg, color: prosePalette.text }
          : undefined
      }
      className="min-h-screen bg-[var(--mn-ink)] text-[var(--mn-paper)] flex flex-col font-body transition-colors duration-200"
    >
      <header className="sticky top-0 z-40 border-b-2 border-[var(--mn-line)] bg-[var(--mn-ink)] text-[var(--mn-paper)]">
        <div className="max-w-[920px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-yellow)] text-[var(--mn-ink)] px-2 py-0.5 font-pixel text-[10px] uppercase tracking-wider shrink-0">
              LEITURA BETA PRIVADA
            </span>
            {chapter && (
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base uppercase truncate">
                  {chapter.workTitle}
                </p>
                <p className="font-body text-xs text-[var(--mn-mute)] truncate">
                  Cap. #{chapter.chapterNumber} — {chapter.chapterTitle}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isProse && (
              <ReaderProseSettingsBar settings={proseSettings} onUpdate={updateProseSettings} />
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={onBackToHome}
              className="!min-h-[36px] !px-3 !text-xs"
            >
              <ArrowLeft size={14} className="mr-1.5" />
              Voltar ao início
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[800px] mx-auto w-full py-6 px-3 flex flex-col items-center">
        {loading ? (
          <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-center">
            <BookOpen size={28} className="text-[var(--mn-yellow)] animate-pulse" aria-hidden="true" />
            <p className="font-pixel text-xs uppercase tracking-wider text-[var(--mn-mute)]">
              Carregando leitura beta...
            </p>
          </div>
        ) : errorMsg ? (
          <div
            role="alert"
            className="w-full max-w-lg my-12 border-2 border-[var(--mn-red)] bg-[var(--mn-ink-2)] p-6 text-center space-y-4 shadow-[6px_6px_0_var(--mn-ink)]"
          >
            <ShieldAlert size={32} className="mx-auto text-[var(--mn-red)]" aria-hidden="true" />
            <p className="font-display text-xl uppercase text-[var(--mn-paper)]">
              Acesso indisponível
            </p>
            <p className="font-body text-sm text-[var(--mn-mute)]">{errorMsg}</p>
            <div className="pt-2">
              <Button type="button" variant="primary" onClick={onBackToHome}>
                Voltar ao início
              </Button>
            </div>
          </div>
        ) : chapter ? (
          isProse ? (
            <ProseReaderView
              chapterNumber={chapter.chapterNumber}
              totalChapters={chapter.chapterNumber}
              hasNextChapter={false}
              nextChapterNumber={null}
              proseBlocks={proseBlocks}
              proseContent={chapter.content ?? null}
              authorNoteTop={chapter.authorNoteTop}
              authorNoteBottom={chapter.authorNoteBottom}
              proseSettings={proseSettings}
              chapterFinished={false}
              chapterLiked={false}
              chapterLikes={0}
              likePending={false}
              likeNotice={null}
              supportEnabled={false}
              membershipPriceBrl={null}
              authorId={chapter.authorId ?? ''}
              authorName={chapter.authorHandle ?? ''}
              workId=""
              workTitle={chapter.workTitle}
              onNavigateChapter={noop}
              onBack={onBackToHome}
              onReplay={noop}
              onToggleLike={noop}
              onOpenDonate={noop}
            />
          ) : (
            <div className="w-full space-y-2">
              {safeImagePages.length === 0 ? (
                <p role="status" className="p-8 text-center text-[var(--mn-mute)]">
                  Este capítulo ainda não possui páginas disponíveis.
                </p>
              ) : (
                safeImagePages.map((pageUrl, idx) => (
                  <div key={`${pageUrl}-${idx}`} className="w-full bg-[var(--mn-ink)]">
                    <img
                      src={pageUrl}
                      alt={`Página ${idx + 1} de ${chapter.workTitle}`}
                      className="w-full h-auto object-contain select-none"
                      loading="lazy"
                    />
                  </div>
                ))
              )}
            </div>
          )
        ) : null}
      </main>
    </div>
  );
}
