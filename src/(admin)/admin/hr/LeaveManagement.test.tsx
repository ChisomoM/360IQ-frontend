import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { LeaveRequest } from '@/types/hr';
import LeaveManagement from './LeaveManagement';

const auth = vi.hoisted(() => ({ permissions: [] as string[] }));

vi.mock('@/lib/context/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', permissions: auth.permissions } }),
}));

const pending: LeaveRequest = {
  id: 'l1',
  staff_id: 's1',
  staff: { id: 's1', first_name: 'Bwalya', last_name: 'Mwansa', email: 'bwalya@example.com' },
  leave_type: 'annual',
  start_date: '2026-12-14',
  end_date: '2026-12-18',
  total_days: 5,
  reason: 'Family visit',
  status: 'pending',
  created_at: '2026-12-01T08:00:00Z',
  updated_at: '2026-12-01T08:00:00Z',
};

vi.mock('@/lib/api/hr', () => ({
  listLeaveRequests: vi.fn(() => Promise.resolve([pending])),
  createLeaveRequest: vi.fn(),
  approveLeaveRequest: vi.fn(),
  rejectLeaveRequest: vi.fn(),
}));

describe('LeaveManagement permissions', () => {
  beforeEach(() => {
    auth.permissions = [];
  });

  it('shows approve and reject to a user with hr.leave.manage', async () => {
    auth.permissions = ['hr.leave.manage'];
    render(<LeaveManagement />);
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
  });

  it('hides them from a user without it', async () => {
    render(<LeaveManagement />);
    await waitFor(() => expect(screen.getByText('Bwalya Mwansa')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });
});
