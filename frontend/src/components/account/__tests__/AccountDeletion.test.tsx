import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountSecurityTab } from '../AccountSecurityTab';
import { userApi } from '../../../api/authApi';
import { offlineStorage } from '../../../services/offlineStorage';

vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({
  user: { uid: 'delete-owner', username: 'owner' }, saveProfile: vi.fn(), logout: vi.fn(), refreshSession: vi.fn(),
}) }));
vi.mock('../../../api/authApi', () => ({ userApi: { deleteMyAccount: vi.fn() }, authApi: {} }));
vi.mock('../../../services/offlineStorage', () => ({ offlineStorage: { clearAccountData: vi.fn() } }));

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<AccountSecurityTab />));
  vi.spyOn(window, 'alert').mockImplementation(() => {});
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); });

async function click(label: string) {
  const button = [...container.querySelectorAll('button')].find(b => b.textContent?.trim() === label)!;
  await act(async () => { button.click(); await Promise.resolve(); });
}

describe('SEC-06 — exclusão confirmada antes da limpeza local', () => {
  it('falha da API preserva os rascunhos locais', async () => {
    vi.mocked(userApi.deleteMyAccount).mockRejectedValueOnce(new Error('server unavailable'));
    await click('EXCLUIR CONTA');
    await click('CONFIRMAR EXCLUSÃO');
    expect(offlineStorage.clearAccountData).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Não foi possível confirmar a exclusão');
  });

  it('limpa apenas a conta confirmada e sinaliza limpeza incompleta do navegador', async () => {
    vi.mocked(userApi.deleteMyAccount).mockResolvedValueOnce({});
    vi.mocked(offlineStorage.clearAccountData).mockResolvedValueOnce(false);
    await click('EXCLUIR CONTA');
    await click('CONFIRMAR EXCLUSÃO');
    expect(offlineStorage.clearAccountData).toHaveBeenCalledWith('delete-owner');
    expect(userApi.deleteMyAccount).toHaveBeenCalledBefore(vi.mocked(offlineStorage.clearAccountData));
    expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('excluída no servidor'));
  });
});
