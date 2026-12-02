import { ChapterType, ChapterVisibility, VolumeStatus, WorkPublicationType } from '../types';

export interface CreateWorkPayload {
  title: string;
  originalTitle?: string;
  synopsis: string;
  coverUrl?: string;
  bannerUrl?: string;
  genres: string[];
  originalAuthorDeclaration: boolean;
  format?: 'MANGA' | 'LIGHT_NOVEL';
  publicationType?: WorkPublicationType;
}

export interface CreateChapterPayload {
  chapterNumber: number;
  title: string;
  coverUrl?: string;
  pages?: string[];
  publicReleaseAt: string;
  format?: 'IMAGE_PAGES' | 'PROSE';
  content?: string;
  blocksJson?: string;
  chapterType?: ChapterType;
  authorNoteTop?: string;
  authorNoteBottom?: string;
  volumeId?: string;
  visibility?: ChapterVisibility;
}

export interface UpdateChapterPayload {
  title: string;
  coverUrl?: string;
  pages?: string[];
  content?: string;
  blocksJson?: string;
  format?: 'IMAGE_PAGES' | 'PROSE';
  chapterType?: ChapterType;
  publicReleaseAt?: string;
  authorNoteTop?: string;
  authorNoteBottom?: string;
  visibility?: ChapterVisibility;
}

/** Resumo de uma obra na lista "Minhas obras" (espelha `CreatorWorkSummaryResponseDto`). */
export interface CreatorWorkSummaryDto {
  id: string;
  title: string;
  slug: string;
  synopsis?: string | null;
  genres?: string[];
  coverUrl?: string | null;
  bannerUrl?: string | null;
  status: string;
  /** Formato da obra: MANGA (paginas) ou LIGHT_NOVEL (prosa). */
  format?: 'MANGA' | 'LIGHT_NOVEL' | null;
  publicationType?: WorkPublicationType | null;
  totalChapters: number;
  totalViews: number;
  totalLikes: number;
  totalFavorites?: number;
}

/** Projeção do item de feed (MongoDB) retornada por `GET /api/feed`. */
export interface FeedWorkDto {
  workId: string;
  title: string;
  slug: string;
  originalTitle?: string | null;
  synopsis: string;
  coverUrl?: string | null;
  bannerUrl?: string | null;
  authorId?: string | null;
  authorName?: string | null;
  authorHandle?: string | null;
  authorAvatarUrl?: string | null;
  genres: string[];
  status?: string | null;
  format?: 'MANGA' | 'LIGHT_NOVEL';
  publicationType?: WorkPublicationType | null;
  totalViews?: number | null;
  totalLikes?: number | null;
  totalFavorites?: number | null;
  totalComments?: number | null;
  totalChapters?: number | null;
  latestChapterNumber?: number | null;
  latestChapterTitle?: string | null;
  latestChapterReleaseAt?: string | null;
  latestChapterIsEarlyAccess?: boolean;
  discoveryScore?: number | null;
  trendingScore?: number | null;
  freshRelease?: boolean;
  creatorBoostMul?: number | null;
  updatedAt?: string | null;
}

export interface ChapterSummaryDto {
  id: string;
  chapterNumber: number;
  title: string;
  coverUrl?: string | null;
  publicReleaseAt?: string | null;
  isEarlyAccess: boolean;
  visibility?: ChapterVisibility;
  views: number;
  likes: number;
  format?: 'IMAGE_PAGES' | 'PROSE';
  chapterType?: ChapterType | null;
  volumeId?: string | null;
}

export interface VolumeSummaryDto {
  id: string;
  volumeNumber: number;
  title: string;
  coverUrl?: string | null;
  status: VolumeStatus;
  illustrationCount: number;
  maxIllustrations: number;
  chapters: ChapterSummaryDto[];
  /** Total de páginas publicadas (mangá). */
  pageCount?: number;
  /** Piso para finalizar o volume de mangá (140). */
  minPagesToComplete?: number;
  /** Teto de páginas do volume de mangá (250). */
  maxPages?: number;
}

export interface AuthorSummaryDto {
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string | null;
  membershipPriceBrl: number;
  isMonetized: boolean;
}

/** `GET /api/works/{slug}` */
export interface WorkDetailsDto {
  id: string;
  title: string;
  slug: string;
  originalTitle?: string | null;
  synopsis: string;
  coverUrl?: string | null;
  bannerUrl?: string | null;
  status?: string | null;
  format?: 'MANGA' | 'LIGHT_NOVEL';
  publicationType?: WorkPublicationType | null;
  genres: string[];
  totalChapters: number;
  totalViews: number;
  totalLikes: number;
  totalFavorites: number;
  author?: AuthorSummaryDto | null;
  chapters: ChapterSummaryDto[];
  volumes?: VolumeSummaryDto[];
}

/** `GET /api/works/{slug}/chapters/{chapterNumber}` */
export interface ChapterReadDto {
  locked: boolean;
  chapterId: string;
  workTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  pagesJson: string | null;
  format: 'IMAGE_PAGES' | 'PROSE';
  content?: string | null;
  blocksJson?: string | null;
  chapterType?: ChapterType | null;
  authorNoteTop?: string | null;
  authorNoteBottom?: string | null;
  visibility?: ChapterVisibility;
  likes: number;
  likedByMe?: boolean;
  authorHandle: string;
  authorId?: string | null;
  /** Apoio só aparece quando o autor é monetizado e o checkout tem credencial. */
  supportEnabled?: boolean;
  membershipPriceBrl?: number | null;
}

/**
 * Comentário da obra (espelha `WorkCommentResponseDto`).
 * `displayName` e `avatarUrl` vêm nulos quando o autor mantém o perfil privado.
 */
export interface WorkCommentDto {
  id: string;
  parentId: string | null;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  profilePublic: boolean;
  isCreator: boolean;
  /** Assinatura ativa do criador dono da obra, decidida no servidor. */
  subscriber: boolean;
  body: string;
  likesCount: number;
  replyCount: number;
  likedByMe: boolean;
  mine: boolean;
  edited: boolean;
  deleted: boolean;
  createdAt: string | null;
  editedAt: string | null;
  replies: WorkCommentDto[];
}

export interface CommentPageDto {
  items: WorkCommentDto[];
  page: number;
  size: number;
  total: number;
  hasMore: boolean;
}

export interface CommentLikeDto {
  liked: boolean;
  likesCount: number;
}

/** Formato público da obra (`MANGA` = páginas, `LIGHT_NOVEL` = prosa com blocos). */
export type WorkFormatDto = 'MANGA' | 'LIGHT_NOVEL';

/** Item de `GET /api/catalog` (allow-list explícito do backend). */
export interface CatalogWorkDto {
  id: string;
  slug: string;
  title: string;
  originalTitle?: string | null;
  synopsis?: string | null;
  coverUrl?: string | null;
  format?: WorkFormatDto | null;
  publicationType?: WorkPublicationType | null;
  genres: string[];
  status?: string | null;
  totalChapters: number;
  totalViews: number;
  totalFavorites: number;
  totalLikes: number;
  totalComments: number;
  authorName?: string | null;
  authorHandle?: string | null;
  authorAvatarUrl?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/** Página do catálogo com contadores por formato (mesmo recorte, sem o eixo de formato). */
export interface CatalogPageDto {
  items: CatalogWorkDto[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
  totalAll: number;
  totalManga: number;
  totalLightNovel: number;
}

export interface CatalogQuery {
  formato?: 'manga' | 'light-novel';
  tipoPublicacao?: 'serialized' | 'one-shot';
  genero?: string[];
  status?: 'ongoing' | 'completed' | 'hiatus';
  publico?: 'shonen' | 'seinen';
  q?: string;
  ordem?: 'relevance' | 'recent' | 'updated' | 'views' | 'title';
  ilustracoes?: boolean;
  page?: number;
  size?: number;
}

/** Lançamento já público (`GET /api/catalog/releases`). */
export interface CatalogReleaseDto {
  workId: string;
  workSlug: string;
  workTitle: string;
  coverUrl?: string | null;
  format?: WorkFormatDto | null;
  chapterId: string;
  chapterNumber: number;
  chapterTitle: string;
  chapterType?: ChapterType | null;
  publishedAt: string;
  totalChapters?: number;
  totalViews?: number;
  totalFavorites?: number;
}
