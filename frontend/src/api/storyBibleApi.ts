import { request } from './client';
import { CreateStoryBibleNote, StoryBibleNote } from '../types';

export const storyBibleApi = {
  list(workId: string): Promise<StoryBibleNote[]> {
    return request<StoryBibleNote[]>(
      `/works/${encodeURIComponent(workId)}/story-bible`
    );
  },

  create(workId: string, body: CreateStoryBibleNote): Promise<StoryBibleNote> {
    return request<StoryBibleNote>(
      `/works/${encodeURIComponent(workId)}/story-bible`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  update(
    workId: string,
    noteId: string,
    body: Partial<CreateStoryBibleNote>
  ): Promise<StoryBibleNote> {
    return request<StoryBibleNote>(
      `/works/${encodeURIComponent(workId)}/story-bible/${encodeURIComponent(noteId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    );
  },

  remove(workId: string, noteId: string): Promise<void> {
    return request<void>(
      `/works/${encodeURIComponent(workId)}/story-bible/${encodeURIComponent(noteId)}`,
      { method: 'DELETE' }
    );
  },
};
