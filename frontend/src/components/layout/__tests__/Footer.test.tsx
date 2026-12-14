import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Footer } from '../Footer';

describe('SEC-07 — contato de privacidade sem aprovação comprovada', () => {
  it('preserva a seção legal sem apresentar DPO ou canal inventado', () => {
    const html = renderToString(<Footer />);
    expect(html).toContain('LEGAL &amp; PRIVACIDADE');
    expect(html).toContain('Política de Privacidade');
    expect(html).toContain('Canal de privacidade em definição');
    expect(html).not.toContain('DPO:');
    expect(html).not.toContain('privacidade@manganetworking');
  });
});
