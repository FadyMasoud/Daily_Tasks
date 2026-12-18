import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import UserShell from './components/UserShell';
import SplashScreen from './components/splash/SplashScreen';

import Login           from './pages/Login';
import Register        from './pages/Register';
import AdminTaskList   from './pages/admin/TaskList';
import UploadTask      from './pages/admin/UploadTask';
import AdminSubmissions from './pages/admin/Submissions';
import TaskUserDetail  from './pages/admin/TaskUserDetail';
import AdminPosts      from './pages/admin/AdminPosts';
import PostEditor      from './pages/admin/PostEditor';
import AdminUsers      from './pages/admin/Users';
import UserTasksList   from './pages/user/TasksList';
import TaskDetail      from './pages/user/TaskDetail';
import UserHistory     from './pages/user/History';
import UserCalendar    from './pages/user/Calendar';
import UserFeed        from './pages/user/UserFeed';
import UserMenu        from './pages/user/Menu';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin/tasks' : '/user/feed'} replace />;
}

function Protected({ adminOnly: onlyAdmin, children }) {
  return (
    <ProtectedRoute adminOnly={onlyAdmin}>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <>
    <SplashScreen />
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login"    element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Admin */}
      <Route path="/admin/tasks"       element={<Protected adminOnly><AdminTaskList /></Protected>} />
      <Route path="/admin/upload"      element={<Protected adminOnly><UploadTask /></Protected>} />
      <Route path="/admin/submissions" element={<Protected adminOnly><AdminSubmissions /></Protected>} />
      <Route path="/admin/submissions/:taskId/user/:userId" element={<Protected adminOnly><TaskUserDetail /></Protected>} />
      <Route path="/admin/users"       element={<Protected adminOnly><AdminUsers /></Protected>} />
      <Route path="/admin/posts"       element={<Protected adminOnly><AdminPosts /></Protected>} />
      <Route path="/admin/posts/create" element={<Protected adminOnly><PostEditor /></Protected>} />
      <Route path="/admin/posts/:id/edit" element={<Protected adminOnly><PostEditor /></Protected>} />

      {/* User — app-style shell on phones/tablets, classic layout on large screens */}
      <Route element={<ProtectedRoute><UserShell /></ProtectedRoute>}>
        <Route path="/user/feed"      element={<UserFeed />} />
        <Route path="/user/tasks"     element={<UserTasksList />} />
        <Route path="/user/tasks/:id" element={<TaskDetail />} />
        <Route path="/user/calendar"  element={<UserCalendar />} />
        <Route path="/user/history"   element={<UserHistory />} />
        <Route path="/user/menu"      element={<UserMenu />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
