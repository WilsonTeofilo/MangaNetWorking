import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  ProseInlineRenderer,
  countProseWords,
  estimateReadingMinutes,
} from '../ProseInlineRenderer';
import { ProseBlock } from '../readerTypes';

describe('ProseInlineRenderer', () => {
  it('renderiza negrito, itálico, sublinhado, tachado e centralizado em JSX seguro', () => {
    const html = renderToString(
      <ProseInlineRenderer
        text={'**Negrito** *Itálico* __Sublinhado__ ~~Tachado~~\n[center]Centralizado[/center]'}
      />
    );

    expect(html).toContain('<strong class="font-bold">Negrito</strong>');
    expect(html).toContain('<em class="italic">Itálico</em>');
    expect(html).toContain('class="underline underline-offset-4">Sublinhado</span>');
    expect(html).toContain('class="line-through opacity-75">Tachado</del>');
    expect(html).toContain('class="block text-center my-1">Centralizado</span>');
  });

  it('escapa HTML bruto sem executar script (zero dangerouslySetInnerHTML)', () => {
    const html = renderToString(
      <ProseInlineRenderer text={'Olá <script>alert("xss")</script> **seguro**'} />
    );

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(html).toContain('<strong class="font-bold">seguro</strong>');
  });

  it('calcula contagem de palavras e tempo estimado (~230 palavras/min) sem notas do autor', () => {
    const words230 = Array.from({ length: 230 }, (_, i) => `palavra${i}`).join(' ');
    const blocks: ProseBlock[] = [
      { type: 'text', content: { text: `**${words230}**` } },
      { type: 'system_box', content: { title: 'STATUS', text: 'Nível 10' } },
      { type: 'separator', content: { style: 'scene' } },
    ];

    const total = countProseWords(blocks);
    expect(total).toBe(233);
    expect(estimateReadingMinutes(total)).toBe(1);
    expect(estimateReadingMinutes(460)).toBe(2);
  });
});
