import { ListChecks, Inbox, Newspaper, Users, Menu } from 'lucide-react';
import AdminTaskList    from '../../pages/admin/TaskList';
import AdminSubmissions from '../../pages/admin/Submissions';
import AdminPosts       from '../../pages/admin/AdminPosts';
import AdminUsers       from '../../pages/admin/Users';
import AppMenu          from '../../pages/user/Menu';

// The five bottom tabs of the admin app, in display order.
export const ADMIN_TABS = [
  { path: '/admin/tasks',       icon: ListChecks, label: 'tab_readings', title: 'task_list',   Page: AdminTaskList },
  { path: '/admin/submissions', icon: Inbox,      label: 'tab_answers',  title: 'submissions', Page: AdminSubmissions },
  { path: '/admin/posts',       icon: Newspaper,  label: 'tab_posts',    title: 'reflections', Page: AdminPosts },
  { path: '/admin/users',       icon: Users,      label: 'tab_users',    title: 'users_title', Page: AdminUsers },
  { path: '/admin/menu',        icon: Menu,       label: 'tab_menu',     title: 'menu_title',  Page: AppMenu },
];

// Screens opened on top of a tab: back arrow, no tab bar.
export const ADMIN_DETAIL_SCREENS = [
  { pattern: /^\/admin\/upload$/,                    title: q => (q.get('edit') ? 'edit_task' : 'upload_task'), back: '/admin/tasks' },
  { pattern: /^\/admin\/posts\/create$/,             title: 'new_reflection',  back: '/admin/posts' },
  { pattern: /^\/admin\/posts\/[^/]+\/edit$/,        title: 'edit_reflection', back: '/admin/posts' },
  { pattern: /^\/admin\/submissions\/[^/]+\/user\/[^/]+$/, title: 'answer_detail', back: '/admin/submissions' },
];
