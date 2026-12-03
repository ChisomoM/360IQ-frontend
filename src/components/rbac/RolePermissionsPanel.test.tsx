import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import type { Role, Permission } from '@/types/rbac';
import { RolePermissionsPanel } from './RolePermissionsPanel';

vi.mock('@/lib/api/crud', () => ({
  update: vi.fn(() => Promise.resolve()),
  remove: vi.fn(() => Promise.resolve()),
}));

const read: Permission = { id: 1, resource: 'documents', action: 'read' };
const write: Permission = { id: 2, resource: 'documents', action: 'write' };
const create: Permission = { id: 3, resource: 'reports', action: 'create' };
const allPermissions = [read, write, create];

const userRole: Role = { id: 'r1', name: 'User', slug: 'user', permissions: [read] };
const adminRole: Role = { id: 'r2', name: 'Admin', slug: 'admin', permissions: [read, write, create] };

const panel = (role: Role | null) => (
  <RolePermissionsPanel
    role={role}
    allPermissions={allPermissions}
    onSave={vi.fn()}
    isSaving={false}
    isOpen={role !== null}
    onOpenChange={vi.fn()}
  />
);

const checkbox = (title: string) => screen.getByTitle(title);

describe('RolePermissionsPanel', () => {
  it('opens after first rendering with no role, as RolesManagement does', () => {
    // RolesManagement mounts the panel with role=null, then passes a role when a card is opened.
    const { rerender } = render(panel(null));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(panel(userRole));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(checkbox('documents.read')).toHaveAttribute('data-state', 'checked');
    expect(checkbox('documents.write')).toHaveAttribute('data-state', 'unchecked');
    expect(screen.getByRole('button', { name: 'Save permissions' })).toBeDisabled();
  });

  it('toggles a permission and asks for confirmation before saving', () => {
    render(panel(userRole));

    fireEvent.click(checkbox('documents.write'));
    expect(checkbox('documents.write')).toHaveAttribute('data-state', 'checked');

    fireEvent.click(screen.getByRole('button', { name: 'Save permissions' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Change permissions for User?');
    expect(screen.getByRole('button', { name: 'Confirm changes' })).toBeEnabled();
  });

  it('starts from the new role when the role changes, and closes when it is cleared', () => {
    // RolesManagement keeps the last role after Cancel, so the panel goes straight from one
    // role to the next. Before the fix the first role's edits carried over to the second.
    const { rerender } = render(panel(userRole));
    fireEvent.click(checkbox('documents.write'));
    fireEvent.click(screen.getByRole('button', { name: 'Save permissions' }));

    rerender(panel(adminRole));
    expect(screen.getByRole('dialog')).toHaveTextContent('Admin');
    expect(checkbox('documents.read')).toHaveAttribute('data-state', 'checked');
    expect(checkbox('documents.write')).toHaveAttribute('data-state', 'checked');
    expect(checkbox('reports.create')).toHaveAttribute('data-state', 'checked');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save permissions' })).toBeDisabled();

    rerender(panel(null));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
