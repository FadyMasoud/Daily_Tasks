import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useMediaQuery from '../hooks/useMediaQuery';
import Layout from './Layout';
import MobileShell from './mobile/MobileShell';

// User side: app-style shell on phones and tablets, the classic web layout on
// large screens. Admins browsing user pages always get the classic layout.
export default function UserShell() {
  const { user } = useAuth();
  const isLargeScreen = useMediaQuery('(min-width: 1024px)');

  if (isLargeScreen || user?.role === 'admin') {
    return <Layout><Outlet /></Layout>;
  }
  return <MobileShell />;
}
