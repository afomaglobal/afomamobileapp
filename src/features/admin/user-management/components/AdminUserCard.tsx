import { ListCard, ListText } from '../../../../components/list/ListCard';
import type { AdminUserListItem } from '../types/adminUserManagement';
import {
  formatAdminUserDisplayName,
  getAdminUserInitials,
  resolveAdminUserAvatarUrl,
} from '../utils/adminUserDisplay';
import { isUserWaiting, userEmail, userRoleText, userSocial, userStatus } from '../utils/adminUserList';

export interface AdminUserCardProps {
  user: AdminUserListItem;
  onPress: (user: AdminUserListItem) => void;
  onMenuPress: (user: AdminUserListItem) => void;
  isBusy?: boolean;
}

export function AdminUserCard({ user, onPress, onMenuPress, isBusy = false }: AdminUserCardProps) {
  const name = formatAdminUserDisplayName(user);
  const email = userEmail(user);
  const social = isUserWaiting(user) ? userSocial(user) : '';

  return (
    <ListCard
      title={name}
      image={resolveAdminUserAvatarUrl(user) ?? null}
      initials={getAdminUserInitials(user)}
      status={userStatus(user)}
      busy={isBusy}
      onPress={() => onPress(user)}
      onMenuPress={() => onMenuPress(user)}
    >
      {email ? <ListText>{email}</ListText> : null}
      <ListText>{userRoleText(user)}</ListText>
      {social ? <ListText>{social}</ListText> : null}
    </ListCard>
  );
}
