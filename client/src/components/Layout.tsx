import { Link, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Calendar, Users, Settings, MapPin, LogOut, User, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Layout = () => {
    const { user, logout, hasPermission, businessName, isSuperAdmin } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="flex h-screen bg-gray-100">
            {/* Sidebar */}
            <aside className="w-64 bg-white shadow-md flex flex-col">
                <div className="p-4 border-b">
                    <h1 className="text-xl font-bold text-blue-600">{businessName || 'PadelManager'}</h1>
                </div>
                <nav className="p-4 space-y-2 flex-1">
                    {isSuperAdmin && (
                        <Link to="/super-admin" className="flex items-center space-x-2 p-2 hover:bg-blue-50 rounded text-blue-700 bg-blue-50/50 mb-4 border border-blue-100">
                            <ShieldCheck size={20} />
                            <span className="font-semibold">Platform Mgmt</span>
                        </Link>
                    )}
                    {hasPermission('dashboard', 'canView') && (
                        <Link to="/" className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded text-gray-700">
                            <LayoutDashboard size={20} />
                            <span>Dashboard</span>
                        </Link>
                    )}
                    {hasPermission('courts', 'canView') && (
                        <Link to="/courts" className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded text-gray-700">
                            <MapPin size={20} />
                            <span>Courts</span>
                        </Link>
                    )}
                    {hasPermission('bookings', 'canView') && (
                        <Link to="/bookings" className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded text-gray-700">
                            <Calendar size={20} />
                            <span>Bookings</span>
                        </Link>
                    )}
                    {hasPermission('customers', 'canView') && (
                        <Link to="/customers" className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded text-gray-700">
                            <Users size={20} />
                            <span>Customers</span>
                        </Link>
                    )}
                    {hasPermission('settings', 'canView') && (
                        <Link to="/settings" className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded text-gray-700">
                            <Settings size={20} />
                            <span>Settings</span>
                        </Link>
                    )}
                </nav>

                {/* User Info & Logout */}
                <div className="p-4 border-t border-gray-100">
                    <div className="flex items-center space-x-3 mb-4 p-2">
                        <div className="bg-indigo-100 p-2 rounded-full text-indigo-600">
                            <User size={20} />
                        </div>
                        <div className="overflow-hidden">
                            <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
                            <p className="text-xs text-gray-500 truncate">{user?.role}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="flex items-center space-x-2 w-full p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                    >
                        <LogOut size={20} />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto p-8">
                <Outlet />
            </main>
        </div>
    );
};

export default Layout;
