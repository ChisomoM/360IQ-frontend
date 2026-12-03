import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Document } from '@/types/dms';
import { post, retrieve } from '@/lib/api/crud';
import { AddToCalendarButton } from './AddToCalendarButton';

vi.mock('@/lib/api/crud', () => ({
  post: vi.fn(),
  retrieve: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const doc = {
  id: 'd1',
  title: 'Zambezi Logistics contract',
  document_type: 'contract',
  file_path: 'contracts/zambezi.pdf',
  file_name: 'zambezi.pdf',
  file_size: 1024,
  file_type: 'application/pdf',
  visibility_level: 'department',
  status: 'active',
  version: 1,
  owner_id: 'u1',
  created_by_id: 'u1',
  created_at: '2026-12-01T08:00:00Z',
  updated_at: '2026-12-01T08:00:00Z',
  is_encrypted: false,
} satisfies Document;

describe('AddToCalendarButton', () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    vi.mocked(post).mockReset();
    vi.mocked(retrieve).mockReset();
    fetchSpy.mockReset();
    vi.stubGlobal('fetch', fetchSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('checks the calendar status and adds the event through the API layer', async () => {
    vi.mocked(retrieve).mockResolvedValue({ connected: true });
    vi.mocked(post).mockResolvedValue({});

    render(<AddToCalendarButton document={doc} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to calendar' }));

    const addEvent = await screen.findByRole('button', { name: 'Add event' });
    expect(retrieve).toHaveBeenCalledWith('CHAT_CALENDAR_STATUS');

    const eventDate = (screen.getByLabelText('Date') as HTMLInputElement).value;
    fireEvent.click(addEvent);

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('CHAT_ADD_TO_CALENDAR', {
        document_id: 'd1',
        event_date: eventDate,
      })
    );
    expect(await screen.findByText('Event added')).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('asks for the Google sign-in URL through the API layer when not connected', async () => {
    vi.mocked(retrieve).mockImplementation(async (key: string) =>
      key === 'CHAT_CALENDAR_STATUS' ? { connected: false } : {}
    );

    render(<AddToCalendarButton document={doc} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to calendar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }));

    // No auth_url in the response: the component reports it instead of redirecting
    expect(await screen.findByRole('alert')).toHaveTextContent('No OAuth URL returned');
    expect(retrieve).toHaveBeenCalledWith('GOOGLE_CALENDAR_LOGIN');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
