/** Whether a user account is active. The users API sends is_active; older shapes used status. */
export function isActiveUser(user: { is_active?: boolean; status?: string | number }): boolean {
  if (typeof user.is_active === 'boolean') return user.is_active;
  return user.status === 'active' || user.status === 1 || user.status === '1';
}
