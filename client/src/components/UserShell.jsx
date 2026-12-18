import { useAuth } from '../context/AuthContext';
import AppShell from './AppShell';
import { USER_TABS, USER_DETAIL_SCREENS } from './mobile/userTabs';

// User side. Admins browsing user pages always get the classic layout.
export default function UserShell() {
  const { user } = useAuth();
  return (
    <AppShell
      tabs={USER_TABS}
      details={USER_DETAIL_SCREENS}
      home="/user/feed"
      menuPath="/user/menu"
      classic={user?.role === 'admin'}
    />
  );
}
