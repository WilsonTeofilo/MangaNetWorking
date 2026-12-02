import { StoryBibleCategory } from '../../../types';

export const STORY_BIBLE_CATEGORIES: Array<{ value: StoryBibleCategory; label: string }> = [
  { value: 'CHARACTER', label: 'Personagem' },
  { value: 'WORLD', label: 'Mundo' },
  { value: 'MAGIC_SYSTEM', label: 'Sistema de Magia' },
  { value: 'TIMELINE', label: 'Linha do Tempo' },
  { value: 'OTHER', label: 'Outros' },
];

export const STORY_BIBLE_CATEGORY_LABEL: Record<StoryBibleCategory, string> = {
  CHARACTER: 'Personagem',
  WORLD: 'Mundo',
  MAGIC_SYSTEM: 'Sistema de Magia',
  TIMELINE: 'Linha do Tempo',
  OTHER: 'Outros',
};

export const STORY_BIBLE_MAX_TITLE = 150;
export const STORY_BIBLE_MAX_CONTENT = 10_000;
