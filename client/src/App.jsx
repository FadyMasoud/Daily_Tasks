import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import UserShell from './components/UserShell';
import AdminShell from './components/AdminShell';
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

export default function App() {
  return (
    <>
    <SplashScreen />
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login"    element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Admin — app-style shell on phones/tablets, classic layout on large screens */}
      <Route element={<ProtectedRoute adminOnly><AdminShell /></ProtectedRoute>}>
        <Route path="/admin/tasks"       element={<AdminTaskList />} />
        <Route path="/admin/upload"      element={<UploadTask />} />
        <Route path="/admin/submissions" element={<AdminSubmissions />} />
        <Route path="/admin/submissions/:taskId/user/:userId" element={<TaskUserDetail />} />
        <Route path="/admin/users"       element={<AdminUsers />} />
        <Route path="/admin/posts"       element={<AdminPosts />} />
        <Route path="/admin/posts/create" element={<PostEditor />} />
        <Route path="/admin/posts/:id/edit" element={<PostEditor />} />
        <Route path="/admin/menu"        element={<UserMenu />} />
      </Route>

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
