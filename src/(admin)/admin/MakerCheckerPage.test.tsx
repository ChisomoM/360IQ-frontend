import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import MakerCheckerPage from './MakerCheckerPage';

vi.mock('@/lib/context/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', permissions: [] } }),
}));

// A rule exactly as the API returns it (snake_case).
const rule = {
  id: 'r1',
  name: 'User deletion needs 2 approvals',
  action_code: 'user.delete',
  resource: 'user',
  action: 'delete',
  required_approvals: 2,
  approver_slug: 'super_admin',
  is_active: true,
};

vi.mock('@/lib/api/crud', () => ({
  list: vi.fn((key: string) => Promise.resolve(key === 'MAKER_CHECKER_RULES' ? [rule] : [])),
  remove: vi.fn(),
  post: vi.fn(),
  update: vi.fn(),
}));

describe('MakerCheckerPage rules', () => {
  it('shows the approvals, approver and active state the API returns', async () => {
    render(<MakerCheckerPage />);
    expect(await screen.findByText('User deletion needs 2 approvals')).toBeInTheDocument();
    expect(screen.getByText('super_admin')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /Deactivate User deletion/ })).toBeChecked();
  });
});
