import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface ProtectedRouteProps {
    children: React.ReactNode;
    resource?: string;
    action?: 'canView' | 'canCreate' | 'canEdit' | 'canDelete';
    requireSuperAdmin?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, resource, action = 'canView', requireSuperAdmin = false }) => {
    const { user, isLoading, hasPermission, isSuperAdmin } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <div className="flex h-screen items-center justify-center">Loading authentication...</div>;
    }

    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (requireSuperAdmin && !isSuperAdmin) {
        return <div className="p-8 text-center text-red-600">Access Denied: Super Admin privileges required.</div>;
    }

    if (resource && !hasPermission(resource, action)) {
        return <div className="p-8 text-center text-red-600">You do not have permission to access this page.</div>;
    }

    return <>{children}</>;
};

export default ProtectedRoute;
