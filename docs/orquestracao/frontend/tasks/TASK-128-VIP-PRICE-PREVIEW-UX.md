# TASK-128 — Preço Dinâmico & UX de Abertura do Modal VIP

## Contexto & Motivação
Atualmente, o `VipModal.tsx` exibe `—` (travessão) no campo de preço e só atualiza `priceBrl` quando o usuário clica no botão "ASSINAR VIA CHECKOUT PRO", momento em que já é redirecionado sumariamente para o Mercado Pago. Isso causa má experiência de usuário (o leitor não sabe o preço da assinatura antes de clicar).

Com a disponibilização do endpoint `GET /api/monetization/mercadopago/vip/price` (TASK-129), o modal deve carregar o preço imediatamente ao abrir.

## Objetivos
1. **API Client:**
   - Adicionar em `authApi.ts` (ou módulo de monetização apropriado) a função:
     `getVipPrice: async (): Promise<number>` (ou `{ priceBrl: number }`) chamando `GET /api/monetization/mercadopago/vip/price`.
2. **VipModal:**
   - No `VipModal.tsx`, adicionar `useEffect` que, ao detectar `vipData.isOpen === true` e `priceBrl === null`:
     - Dispara a consulta de preço em background.
     - Atualiza o estado `priceBrl`.
   - Enquanto carrega, exibir um estado de loading sutil (ex.: `...`) sem quebrar o layout.
   - Tratar erro de forma silenciosa ou elegante (caso a requisição falhe, não travar o modal).
3. **Testes:**
   - Garantir que os testes do Vitest (`npm test` / `npx vitest run`) continuem passando. Adicionar teste cobrindo a renderização do modal com o preço carregado.

## Critérios de Aceite
- [x] `VipModal` carrega e exibe o preço real em BRL (ex.: `R$ 14,90/mês`) logo ao ser aberto, sem exigir clique do usuário.
- [x] Não há mais travessão `—` persistente na abertura do modal.
- [x] O fluxo de redirecionamento para o Mercado Pago ao clicar em "ASSINAR" continua funcionando normalmente.
- [x] `npx vitest run` passa 100% verde no frontend.

---
*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
