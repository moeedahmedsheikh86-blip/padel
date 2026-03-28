import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Courts from './pages/Courts';
import Bookings from './pages/Bookings';
import Customers from './pages/Customers';
import Settings from './pages/Settings';
import Login from './pages/Login';
import SuperAdmin from './pages/SuperAdmin';
import ProtectedRoute from './components/ProtectedRoute';
import WidgetEmbed from './pages/WidgetEmbed';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/embed/:widgetId" element={<WidgetEmbed />} />
      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={<Dashboard />} />
        <Route path="courts" element={
          <ProtectedRoute resource="courts">
            <Courts />
          </ProtectedRoute>
        } />
        <Route path="bookings" element={
          <ProtectedRoute resource="bookings">
            <Bookings />
          </ProtectedRoute>
        } />
        <Route path="customers" element={
          <ProtectedRoute resource="customers">
            <Customers />
          </ProtectedRoute>
        } />
        <Route path="settings" element={
          <ProtectedRoute resource="settings">
            <Settings />
          </ProtectedRoute>
        } />
        <Route path="/super-admin" element={
          <ProtectedRoute requireSuperAdmin={true}>
            <SuperAdmin />
          </ProtectedRoute>
        } />
      </Route>
    </Routes>
  );
}

export default App;
