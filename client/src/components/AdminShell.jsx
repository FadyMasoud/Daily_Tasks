import AppShell from './AppShell';
import { ADMIN_TABS, ADMIN_DETAIL_SCREENS } from './mobile/adminTabs';

// Admin side: same app-style shell as users on phones/tablets.
export default function AdminShell() {
  return (
    <AppShell
      tabs={ADMIN_TABS}
      details={ADMIN_DETAIL_SCREENS}
      home="/admin/tasks"
      menuPath="/admin/menu"
    />
  );
}
