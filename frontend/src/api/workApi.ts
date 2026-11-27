import { request } from './client';
import { ChapterVisibility, WorkPublicationType } from '../types';
import {
  CatalogPageDto,
  CatalogQuery,
  CatalogReleaseDto,
  ChapterReadDto,
  ChapterSummaryDto,
  CreateChapterPayload,
  CreateWorkPayload,
  CreatorWorkSummaryDto,
  FeedWorkDto,
  UpdateChapterPayload,
  WorkDetailsDto,
} from './workApiTypes';
import { workVolumesCommentsApi } from './workVolumesCommentsApi';

export * from './workApiTypes';

export const workApi = {
  /**
   * Feed de descoberta (MongoDB): recomendado, em alta ou lançamentos recentes.
   * `formato` separa os trilhos: em "Tudo" o front pede os dois recortes.
   */
  getFeed(
    sort: 'recommended' | 'trending' | 'fresh' = 'recommended',
    genre?: string,
    size?: number,
    formato?: 'manga' | 'light-novel'
  ) {
    const params = new URLSearchParams();
    params.set('sort', sort);
    if (genre) params.set('genre', genre);
    if (size) params.set('size', String(size));
    if (formato) params.set('formato', formato);
    return request<FeedWorkDto[]>(`/feed?${params.toString()}`);
  },

  /**
   * Catálogo com filtro de formato no servidor, contadores e paginação.
   * A fonte é o PostgreSQL: um filtro nunca depende do último sync do feed.
   */
  getCatalog(query: CatalogQuery) {
    const params = new URLSearchParams();
    if (query.formato) params.set('formato', query.formato);
    if (query.tipoPublicacao) params.set('tipoPublicacao', query.tipoPublicacao);
    (query.genero ?? []).forEach((genero) => params.append('genero', genero));
    if (query.status) params.set('status', query.status);
    if (query.publico) params.set('publico', query.publico);
    if (query.q) params.set('q', query.q);
    if (query.ordem) params.set('ordem', query.ordem);
    if (query.ilustracoes) params.set('ilustracoes', 'true');
    params.set('page', String(query.page ?? 0));
    params.set('size', String(query.size ?? 24));
    return request<CatalogPageDto>(`/catalog?${params.toString()}`);
  },

  /** Lançamentos já públicos, mais recentes primeiro. */
  getReleases(formato?: 'manga' | 'light-novel', limit = 40) {
    const params = new URLSearchParams();
    if (formato) params.set('formato', formato);
    params.set('limit', String(limit));
    return request<CatalogReleaseDto[]>(`/catalog/releases?${params.toString()}`);
  },

  /**
   * Catálogo por obra (alias do feed para manter compatibilidade).
   */
  getWorks(genre?: string) {
    return workApi.getFeed('recommended', genre, 50);
  },

  /**
   * Detalhe de uma obra pelo slug, incluindo a lista de capítulos.
   */
  getWorkBySlug(slug: string) {
    return request<WorkDetailsDto>(`/works/${slug}`);
  },

  getWorkById(workId: string) {
    return workApi.getWorkBySlug(workId);
  },

  /**
   * Publicar nova obra com declaração de autoria mandatória.
   */
  createWork(payload: CreateWorkPayload) {
    return request('/works', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /** As obras do próprio autor (tela "Minhas obras"). */
  listMyWorks() {
    return request<CreatorWorkSummaryDto[]>('/works/mine', { method: 'GET' });
  },

  /**
   * Configuração da obra: capa, banner, categorias, título, sinopse e estado.
   * Não mexe em capítulos — cada capítulo tem o próprio fluxo de publicação.
   */
  updateWork(
    workId: string,
    payload: {
      title: string;
      synopsis: string;
      coverUrl: string;
      bannerUrl?: string;
      genres?: string[];
      format?: string;
      status?: string;
    }
  ) {
    return request(`/works/${encodeURIComponent(workId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Edição de um capítulo pelo autor: páginas (nova ordem), capa, título, texto e
   * data de lançamento.
   */
  updateChapter(workId: string, chapterNumber: number, payload: UpdateChapterPayload) {
    return request(`/works/${encodeURIComponent(workId)}/chapters/${chapterNumber}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  /** Alterna a visibilidade do capítulo entre PRIVATE (Beta Reader) e PUBLISHED (Público). */
  updateChapterVisibility(workId: string, chapterNumber: number, visibility: ChapterVisibility) {
    return request<ChapterSummaryDto>(
      `/works/${encodeURIComponent(workId)}/chapters/${chapterNumber}/visibility`,
      {
        method: 'PATCH',
        body: JSON.stringify({ visibility }),
      }
    );
  },

  /** Alterna o tipo de publicação da obra (SERIALIZED <-> ONE_SHOT) antes de publicar capítulos. */
  updatePublicationType(workId: string, publicationType: WorkPublicationType) {
    return request<{ workId: string; publicationType: WorkPublicationType }>(
      `/works/${encodeURIComponent(workId)}/publication-type`,
      {
        method: 'PATCH',
        body: JSON.stringify({ publicationType }),
      }
    );
  },

  /** Exclui um capitulo do proprio autor. */
  deleteChapter(workId: string, chapterNumber: number) {
    return request(`/works/${encodeURIComponent(workId)}/chapters/${chapterNumber}`, {
      method: 'DELETE',
    });
  },

  /** Remove a obra do autor. */
  deleteWork(workId: string) {
    return request(`/works/${encodeURIComponent(workId)}`, { method: 'DELETE' });
  },

  /**
   * Adicionar capítulo a uma obra.
   */
  createChapter(workId: string, payload: CreateChapterPayload) {
    return request(`/works/${workId}/chapters`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Leitura de capítulo com validação autoritativa de Early Access no servidor.
   * Retorna HTTP 403 quando o capítulo está em acesso antecipado e o leitor não é membro.
   */
  readChapter(slug: string, chapterNumber: number) {
    return request<ChapterReadDto>(`/works/${slug}/chapters/${chapterNumber}`);
  },

  /** Curtida real do capítulo (coração). A obra agrega a soma das curtidas. */
  toggleChapterLike(workId: string, chapterNumber: number) {
    return request<{ liked: boolean; totalLikes: number }>(
      `/works/${encodeURIComponent(workId)}/chapters/${chapterNumber}/like`,
      { method: 'POST' }
    );
  },

  /**
   * Resgate de missão da temporada de criadores com boost de algoritmo.
   */
  claimMission(missionId: string) {
    return request('/creators/workspace/missions/' + missionId + '/claim', {
      method: 'POST',
    });
  },

  ...workVolumesCommentsApi,
};
