import { Home, BookOpen, CalendarDays, History, Menu } from 'lucide-react';
import UserFeed      from '../../pages/user/UserFeed';
import UserTasksList from '../../pages/user/TasksList';
import UserCalendar  from '../../pages/user/Calendar';
import UserHistory   from '../../pages/user/History';
import UserMenu      from '../../pages/user/Menu';

// The five bottom tabs of the mobile app, in display order (Feed first).
// `title` is the top-bar title; the Feed shows the app name instead (brand).
export const USER_TABS = [
  { path: '/user/feed',     icon: Home,         label: 'tab_home',     brand: true,          Page: UserFeed },
  { path: '/user/tasks',    icon: BookOpen,     label: 'tab_tasks',    title: 'my_tasks',     Page: UserTasksList },
  { path: '/user/calendar', icon: CalendarDays, label: 'tab_calendar', title: 'nav_calendar', Page: UserCalendar },
  { path: '/user/history',  icon: History,      label: 'tab_history',  title: 'history',      Page: UserHistory },
  { path: '/user/menu',     icon: Menu,         label: 'tab_menu',     title: 'menu_title',   Page: UserMenu },
];

// Screens opened on top of a tab: they get a back arrow and hide the tab bar.
export const USER_DETAIL_SCREENS = [
  { pattern: /^\/user\/tasks\/[^/]+$/, title: 'task_detail', back: '/user/tasks' },
];
