import { Outlet } from 'react-router-dom';
import useMediaQuery from '../hooks/useMediaQuery';
import Layout from './Layout';
import MobileShell from './mobile/MobileShell';

/**
 * App-style shell on phones and tablets, the classic web layout on large screens.
 * `classic` forces the classic layout (e.g. an admin opening a user page).
 */
export default function AppShell({ tabs, details, home, menuPath, classic = false }) {
  const isLargeScreen = useMediaQuery('(min-width: 1024px)');

  if (isLargeScreen || classic) {
    return <Layout><Outlet /></Layout>;
  }
  return <MobileShell tabs={tabs} details={details} home={home} menuPath={menuPath} />;
}
