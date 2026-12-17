import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SettingsPage from '../../src/components/Settings/SettingsPage';
import { useAccountsStore } from '../../src/store/accounts';
import { useToastStore } from '../../src/store/toast';
import { encryptData } from '../../src/utils/crypto';
import type { Account } from '../../src/types';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      resolvedLanguage: 'zh-CN',
      language: 'zh-CN',
      changeLanguage: vi.fn(),
    },
  }),
}));

vi.mock('../../src/api/client', () => ({
  apiGet: vi.fn(async () => ({ port: 8080 })),
}));

const sampleAccount: Account = {
  authMethod: 'native',
  nativeState: 'anisette-state',
  email: 'user@example.com',
  password: 'secret-password',
  appleId: 'user@example.com',
  store: '143441',
  firstName: 'Test',
  lastName: 'User',
  passwordToken: 'pwd-token',
  directoryServicesIdentifier: '123456789',
  cookies: [],
  deviceIdentifier: 'aabbccddeeff',
};

describe('SettingsPage account import (iOS Safari / PWA regression)', () => {
  beforeEach(async () => {
    const state = useAccountsStore.getState();
    for (const acc of state.accounts) {
      await state.removeAccount(acc.email);
    }
    await state.loadAccounts();
    useToastStore.setState({ toasts: [] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('renders a direct-touch file input without display:none or restrictive accept filtering', () => {
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    const importLabel = screen.getByText('settings.data.importBtn').closest('label');
    expect(importLabel).not.toBeNull();
    const fileInput = importLabel!.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();
    expect(fileInput.className).not.toContain('hidden');
    expect(fileInput).not.toHaveAttribute('accept');
  });

  it('opens the password modal immediately, does not clear input.value until FileReader finishes, and imports encrypted backups on form submit', async () => {
    const encrypted = await encryptData(
      {
        format: 'asspp.accounts',
        version: 1,
        accounts: [sampleAccount],
      },
      'backup-pass',
    );
    const file = new File([`\uFEFF${encrypted}\r\n`], 'asspp-accounts.backup.enc', {
      type: 'application/octet-stream',
    });

    const originalReadAsArrayBuffer = FileReader.prototype.readAsArrayBuffer;
    let fileInputElement: HTMLInputElement | null = null;
    let valueWasClearedDuringRead = false;

    vi.spyOn(FileReader.prototype, 'readAsArrayBuffer').mockImplementation(function (
      this: FileReader,
      blob: Blob,
    ) {
      queueMicrotask(() => {
        if (fileInputElement && fileInputElement.value === '') {
          valueWasClearedDuringRead = true;
        }
        originalReadAsArrayBuffer.call(this, blob);
      });
    });

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    const importLabel = screen.getByText('settings.data.importBtn').closest('label')!;
    fileInputElement = importLabel.querySelector('input[type="file"]') as HTMLInputElement;

    Object.defineProperty(fileInputElement, 'value', {
      configurable: true,
      writable: true,
      value: 'C:\\fakepath\\asspp-accounts.backup.enc',
    });

    fireEvent.change(fileInputElement, { target: { files: [file] } });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('asspp-accounts.backup.enc')).toBeInTheDocument();

    const submitButton = screen.getByRole('button', { name: 'settings.data.confirmBtn' });
    await waitFor(() => {
      expect(fileInputElement?.value).toBe('');
    });
    expect(valueWasClearedDuringRead).toBe(false);

    const passwordInput = screen.getByLabelText('settings.data.passwordPrompt');
    fireEvent.change(passwordInput, { target: { value: 'backup-pass' } });
    expect(submitButton).not.toBeDisabled();

    fireEvent.submit(passwordInput.closest('form')!);

    await waitFor(
      () => {
        expect(useAccountsStore.getState().accounts).toHaveLength(1);
      },
      { timeout: 5000 },
    );
    expect(useAccountsStore.getState().accounts[0].email).toBe('user@example.com');
    expect(useAccountsStore.getState().accounts[0].nativeState).toBe('anisette-state');
    expect(
      useToastStore.getState().toasts.some((t) => t.message === 'settings.data.importSuccess'),
    ).toBe(true);
  });

  it('surfaces an explicit error inside the modal and via toast if reading the file fails', async () => {
    vi.spyOn(FileReader.prototype, 'readAsArrayBuffer').mockImplementation(function (
      this: FileReader,
    ) {
      queueMicrotask(() => {
        if (this.onerror) {
          this.onerror(new ProgressEvent('error') as ProgressEvent<FileReader>);
        }
      });
    });

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    const importLabel = screen.getByText('settings.data.importBtn').closest('label')!;
    const fileInput = importLabel.querySelector('input[type="file"]') as HTMLInputElement;
    const unreadable = new File(['x'], 'unreadable.enc');

    fireEvent.change(fileInput, { target: { files: [unreadable] } });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('settings.data.importReadFailed')).toBeInTheDocument();
    });
    expect(
      useToastStore
        .getState()
        .toasts.some((t) => t.message === 'settings.data.importReadFailed'),
    ).toBe(true);
  });

  it('detects and overwrites case-insensitive duplicate emails without creating duplicate records', async () => {
    await useAccountsStore.getState().addAccount({
      ...sampleAccount,
      email: 'User@Example.com',
      firstName: 'OldName',
    });

    const encrypted = await encryptData(
      {
        format: 'asspp.accounts',
        version: 1,
        accounts: [{ ...sampleAccount, email: 'user@example.com', firstName: 'NewName' }],
      },
      'pass123',
    );
    const file = new File([encrypted], 'asspp-accounts.backup.enc');

    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );

    const importLabel = screen.getByText('settings.data.importBtn').closest('label')!;
    const fileInput = importLabel.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [file] } });

    const passwordInput = await screen.findByLabelText('settings.data.passwordPrompt');
    await waitFor(() => {
      expect(fileInput.value).toBe('');
    });
    fireEvent.change(passwordInput, { target: { value: 'pass123' } });
    fireEvent.submit(passwordInput.closest('form')!);

    const overwriteBtn = await screen.findByRole(
      'button',
      {
        name: 'settings.data.conflictOverwrite',
      },
      { timeout: 5000 },
    );
    fireEvent.click(overwriteBtn);

    await waitFor(() => {
      const saved = useAccountsStore.getState().accounts;
      expect(saved).toHaveLength(1);
      expect(saved[0].email).toBe('user@example.com');
      expect(saved[0].firstName).toBe('NewName');
    });
  });
});
