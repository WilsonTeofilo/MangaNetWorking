import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Heart,
  Loader2,
} from 'lucide-react';
import { Chapter, ChapterType, VolumeSummary, Work } from '../../types';
import { Sticker } from '../ui/Sticker';
import { isChapterEarlyAccess } from '../../utils/discoveryAlgorithm';

const CHAPTER_TYPE_BADGE: Partial<Record<ChapterType, string>> = {
  FRONTISPIECE: 'Abertura Ilustrada',
  PROLOGUE: 'Prólogo',
  INTERLUDE: 'Interlúdio',
  EPILOGUE: 'Epílogo',
  AFTERWORD: 'Posfácio',
  SPECIAL: 'Especial',
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function isRecentRelease(publicReleaseAt?: string): boolean {
  if (!publicReleaseAt) return false;
  const publishedMs = new Date(publicReleaseAt).getTime();
  if (Number.isNaN(publishedMs)) return false;
  const now = Date.now();
  return publishedMs <= now && now - publishedMs <= SEVEN_DAYS_MS;
}

function formatVolumeHeading(vol: VolumeSummary): string {
  const base = `Volume ${vol.volumeNumber}`;
  const trimmed = vol.title?.trim();
  if (!trimmed || trimmed.toLowerCase() === base.toLowerCase()) {
    return base;
  }
  return `${base} — ${trimmed}`;
}

export interface VolumeAccordionItemProps {
  volume: VolumeSummary;
  workFormat: Work['format'];
  workCoverUrl?: string;
  isExpanded: boolean;
  onToggle: (volumeId: string) => void;
  resumeChapter?: Chapter;
  chapterFinished: boolean;
  isMember: boolean;
  isUserVip: boolean;
  onChapterClick: (chapter: Chapter) => void;
  offlineChapterIds: Set<string>;
  downloadingChapterId: string | null;
  onDownloadOffline: (e: React.MouseEvent, chapter: Chapter) => void;
}

export function VolumeAccordionItem({
  volume,
  workFormat,
  workCoverUrl,
  isExpanded,
  onToggle,
  resumeChapter,
  chapterFinished,
  isMember,
  isUserVip,
  onChapterClick,
  offlineChapterIds,
  downloadingChapterId,
  onDownloadOffline,
}: VolumeAccordionItemProps) {
  const coverSrc = volume.coverUrl || workCoverUrl;
  const isCompleted = volume.status === 'COMPLETED';
  const chapterCount = volume.chapters.length;
  const isManga = workFormat === 'MANGA';
  const maxIllustrations = volume.maxIllustrations > 0 ? volume.maxIllustrations : 18;
  const pageCount = volume.pageCount ?? 0;
  const maxPages = (volume.maxPages ?? 0) > 0 ? (volume.maxPages as number) : 250;
  const minPages = (volume.minPagesToComplete ?? 0) > 0 ? (volume.minPagesToComplete as number) : 140;
  const meterValue = isManga ? pageCount : volume.illustrationCount;
  const meterMax = isManga ? maxPages : maxIllustrations;
  const meterPercent = meterMax > 0 ? Math.min(100, Math.round((meterValue / meterMax) * 100)) : 0;
  const meterLabel = isManga
    ? `${pageCount} / ${maxPages} páginas · mín. ${minPages}`
    : `${volume.illustrationCount} / ${maxIllustrations} ilustrações`;
  const meterTone = isManga && pageCount >= minPages ? 'var(--mn-ok)' : 'var(--mn-yellow)';

  return (
    <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)]">
      <button
        type="button"
        onClick={() => onToggle(volume.id)}
        aria-expanded={isExpanded}
        aria-controls={`volume-panel-${volume.id}`}
        className="w-full flex items-center justify-between gap-3 p-3.5 bg-[var(--mn-ink-2)] hover:bg-[var(--mn-ink-3)] transition-colors text-left"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          {coverSrc ? (
            <img
              src={coverSrc}
              alt={formatVolumeHeading(volume)}
              className="w-11 h-16 object-cover border border-[var(--mn-line)] shrink-0"
              loading="lazy"
            />
          ) : (
            <div className="w-11 h-16 border border-[var(--mn-line)] bg-[var(--mn-ink)] flex items-center justify-center shrink-0 text-[var(--mn-mute)]">
              <BookOpen size={16} />
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg sm:text-xl text-[var(--mn-paper)] uppercase tracking-wide truncate">
                {formatVolumeHeading(volume)}
              </h3>
              <span
                className={`px-2 py-0.5 font-pixel text-[11px] uppercase border ${
                  isCompleted
                    ? 'border-[var(--mn-ok)] text-[var(--mn-ok)] bg-[var(--mn-ok)]/10'
                    : 'border-[var(--mn-yellow)] text-[var(--mn-yellow)] bg-[var(--mn-yellow)]/10'
                }`}
              >
                {isCompleted ? 'FINALIZADO' : 'EM ANDAMENTO'}
              </span>
            </div>
            <p className="font-body text-xs text-[var(--mn-mute)] tabular-nums">
              {`${chapterCount} ${chapterCount === 1 ? 'capítulo' : 'capítulos'}`}
            </p>
            <div className="space-y-1">
              <p className="font-pixel text-[11px] uppercase tracking-wide text-[var(--mn-mute)] tabular-nums">
                {meterLabel}
              </p>
              <div
                role="progressbar"
                aria-label={
                  isManga ? 'Páginas publicadas no volume' : 'Ilustrações usadas no volume'
                }
                aria-valuemin={0}
                aria-valuemax={meterMax}
                aria-valuenow={Math.min(meterValue, meterMax)}
                className="h-1.5 w-40 max-w-full border border-[var(--mn-line)] bg-[var(--mn-ink)]"
              >
                <div
                  className="h-full transition-all"
                  style={{ width: `${meterPercent}%`, backgroundColor: meterTone }}
                />
              </div>
            </div>
          </div>
        </div>

        <span className="p-1.5 text-[var(--mn-mute)] shrink-0">
          {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </span>
      </button>

      {isExpanded && (
        <div id={`volume-panel-${volume.id}`} className="border-t-2 border-[var(--mn-line)]">
          {volume.chapters.length === 0 ? (
            <p className="p-4 font-body text-xs text-[var(--mn-mute)]">
              Nenhum capítulo publicado neste volume ainda.
            </p>
          ) : (
            volume.chapters.map((chap) => {
              const isLocked = isChapterEarlyAccess(chap) && !isMember;
              const isResumeTarget = resumeChapter?.id === chap.id && !chapterFinished;
              const isRead =
                (resumeChapter?.id === chap.id && chapterFinished) ||
                (resumeChapter !== undefined && chap.number < resumeChapter.number);
              const isNew =
                !isResumeTarget &&
                !isRead &&
                !isLocked &&
                isRecentRelease(chap.publicReleaseAt);
              const typeLabel = chap.chapterType
                ? CHAPTER_TYPE_BADGE[chap.chapterType]
                : undefined;

              return (
                <div
                  key={chap.id}
                  onClick={() => onChapterClick(chap)}
                  className={`flex items-center justify-between p-3.5 border-b last:border-b-0 border-[var(--mn-line)] hover:bg-[var(--mn-ink-2)] cursor-pointer group transition-colors ${
                    isResumeTarget ? 'bg-[var(--mn-yellow)]/5' : ''
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="font-display text-2xl text-[var(--mn-yellow)] tracking-tight w-12 text-center shrink-0 tabular-nums">
                      #{chap.number < 10 ? `0${chap.number}` : chap.number}
                    </span>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display text-lg text-[var(--mn-paper)] group-hover:text-[var(--mn-yellow)] transition-colors uppercase truncate">
                          {chap.title}
                        </h4>

                        {typeLabel && (
                          <span className="px-1.5 py-0.5 font-pixel text-[10px] uppercase border border-[var(--mn-line)] text-[var(--mn-mute)] bg-[var(--mn-ink-2)]">
                            {typeLabel}
                          </span>
                        )}

                        {isResumeTarget && (
                          <span className="px-2 py-0.5 font-pixel text-[10px] uppercase bg-[var(--mn-yellow)] text-[var(--mn-ink)] font-bold">
                            Continuar de onde parou
                          </span>
                        )}

                        {isRead && (
                          <span className="px-1.5 py-0.5 font-pixel text-[10px] uppercase border border-[var(--mn-line)] text-[var(--mn-mute)] opacity-75">
                            Lido
                          </span>
                        )}

                        {isNew && (
                          <span className="px-1.5 py-0.5 font-pixel text-[10px] uppercase border border-[var(--mn-ok)] text-[var(--mn-ok)] bg-[var(--mn-ok)]/10">
                            Novo
                          </span>
                        )}
                      </div>

                      <p className="font-body text-xs text-[var(--mn-mute)] tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          {chap.format === 'PROSE'
                            ? 'Light novel · prosa'
                            : 'Mangá · páginas ilustradas'}
                        </span>
                        <span
                          className="inline-flex items-center gap-1"
                          title="Visualizações do capítulo"
                        >
                          <Eye size={12} aria-hidden="true" />
                          {Number(chap.views ?? 0).toLocaleString('pt-BR')}
                        </span>
                        <span
                          className="inline-flex items-center gap-1"
                          title="Curtidas do capítulo"
                        >
                          <Heart size={12} aria-hidden="true" />
                          {Number(chap.likes ?? 0).toLocaleString('pt-BR')}
                        </span>
                      </p>

                      {chap.isEarlyAccess && (
                        <p className="font-pixel text-[12px] uppercase text-[var(--mn-ok)]">
                          {isLocked
                            ? `LANÇAMENTO EM ${new Date(chap.publicReleaseAt).toLocaleDateString('pt-BR')} · ANTECIPADO PARA MEMBROS`
                            : `LANÇAMENTO EM ${new Date(chap.publicReleaseAt).toLocaleDateString('pt-BR')}`}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {chap.format !== 'PROSE' && (
                      <button
                        type="button"
                        onClick={(e) => onDownloadOffline(e, chap)}
                        title={
                          offlineChapterIds.has(chap.id)
                            ? 'Capítulo salvo para leitura offline (Clique para remover)'
                            : isUserVip
                            ? 'Baixar capítulo para leitura offline'
                            : 'Recurso exclusivo para assinantes VIP MangaNetWorking'
                        }
                        className={`p-1.5 border transition-all flex items-center gap-1.5 font-pixel text-[12px] uppercase ${
                          offlineChapterIds.has(chap.id)
                            ? 'border-[var(--mn-ok)] bg-[var(--mn-ok)]/10 text-[var(--mn-ok)]'
                            : 'border-[var(--mn-line)] text-[var(--mn-mute)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)]'
                        }`}
                      >
                        {downloadingChapterId === chap.id ? (
                          <Loader2 size={13} className="animate-spin text-[var(--mn-yellow)]" />
                        ) : offlineChapterIds.has(chap.id) ? (
                          <>
                            <CheckCircle2 size={13} />
                            <span className="hidden sm:inline">OFFLINE</span>
                          </>
                        ) : (
                          <>
                            <Download size={13} />
                            <span className="hidden sm:inline">BAIXAR</span>
                          </>
                        )}
                      </button>
                    )}

                    {isLocked ? (
                      <Sticker kind="members" />
                    ) : (
                      <span className="font-pixel text-[12px] text-[var(--mn-mute)] group-hover:text-[var(--mn-yellow)]">
                        LER →
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
