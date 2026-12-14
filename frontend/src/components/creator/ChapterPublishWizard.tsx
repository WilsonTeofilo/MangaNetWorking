import { lazy } from 'react';
import type { ChapterDraft } from './LightNovelChapterWizard';
import type { VolumeSummaryDto } from '../../api/workApi';
import type { WorkPublicationType } from '../../types';
import { useAuth } from '../../context/AuthContext';

const MangaChapterWizard = lazy(() => import('./manga/MangaChapterWizard').then(m => ({ default: m.MangaChapterWizard })));
const LightNovelChapterWizard = lazy(() => import('./LightNovelChapterWizard').then(m => ({ default: m.LightNovelChapterWizard })));

export type { ChapterDraft };

export interface ChapterPublishWizardProps {
  workId: string;
  workTitle: string;
  workFormat?: 'MANGA' | 'LIGHT_NOVEL' | null;
  publicationType?: WorkPublicationType | null;
  nextChapterNumber: number;
  /** Capítulo em edição (páginas, texto e metadados já gravados). */
  draft?: ChapterDraft | null;
  /** Números de capítulo já usados na obra (light novel: impede um segundo capítulo 0). */
  existingChapterNumbers?: number[];
  /** Volumes cadastrados da obra (para seleção e medidor de ilustrações). */
  volumes?: VolumeSummaryDto[];
  /** Publicou/editou: o painel recarrega a lista de capítulos. */
  onPublished?: (message: string) => void;
  /** Chave do rascunho local aberto pela biblioteca (autosave grava nela). */
  draftStorageKey?: string | null;
}

/**
 * Roteia para o wizard especialista conforme o formato da obra.
 * - MANGA: páginas de imagens ordenadas (MangaChapterWizard).
 * - LIGHT_NOVEL: editor de blocos tipados e ilustrações (LightNovelChapterWizard).
 */
export function ChapterPublishWizard(props: ChapterPublishWizardProps) {
  const { user } = useAuth();
  if (props.workFormat === 'LIGHT_NOVEL') {
    return <LightNovelChapterWizard key={user.uid} {...props} />;
  }
  return <MangaChapterWizard key={user.uid} {...props} publicationType={props.publicationType ?? 'SERIALIZED'} />;
}
