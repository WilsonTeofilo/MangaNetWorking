import { request } from './client';
import { ChapterReadDto } from './workApi';
import { BetaReaderTokenResponse, BetaReaderTokenSummary } from '../types';

export const betaReaderApi = {
  generateToken(workId: string, chapterNumber: number): Promise<BetaReaderTokenResponse> {
    return request<BetaReaderTokenResponse>(
      `/works/${encodeURIComponent(workId)}/chapters/${chapterNumber}/beta-token`,
      { method: 'POST' }
    );
  },

  listTokens(workId: string): Promise<BetaReaderTokenSummary[]> {
    return request<BetaReaderTokenSummary[]>(
      `/works/${encodeURIComponent(workId)}/beta-tokens`
    );
  },

  revokeToken(workId: string, tokenId: string): Promise<void> {
    return request<void>(
      `/works/${encodeURIComponent(workId)}/beta-tokens/${encodeURIComponent(tokenId)}`,
      { method: 'DELETE' }
    );
  },

  readWithToken(token: string): Promise<ChapterReadDto> {
    return request<ChapterReadDto>(`/beta-reader/${encodeURIComponent(token)}`);
  },
};
