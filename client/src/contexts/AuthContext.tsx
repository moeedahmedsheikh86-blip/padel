import React, { createContext, useContext, useState, useEffect } from 'react';
import { getMe, login as apiLogin } from '../api';

interface AuthContextType {
    user: any | null;
    token: string | null;
    login: (credentials: any) => Promise<void>;
    logout: () => void;
    isLoading: boolean;
    hasPermission: (resource: string, action: string) => boolean;
    businessName?: string;
    isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<any | null>(null);
    const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const initAuth = async () => {
            if (token) {
                try {
                    const data = await getMe();
                    setUser(data.user);
                } catch (err) {
                    console.error('Failed to restore session', err);
                    logout();
                }
            }
            setIsLoading(false);
        };
        initAuth();
    }, [token]);

    const login = async (credentials: any) => {
        const data = await apiLogin(credentials);
        localStorage.setItem('token', data.token);
        setToken(data.token);
        setUser(data.user);
    };

    const logout = () => {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
    };

    const hasPermission = (resource: string, action: string) => {
        if (!user) return false;
        if (user.role === 'Admin') return true;

        const permission = user.permissions?.find((p: any) => p.resource === resource);
        return !!permission?.[action];
    };

    return (
        <AuthContext.Provider value={{
            user,
            token,
            login,
            logout,
            isLoading,
            hasPermission,
            businessName: user?.businessName || 'Platform',
            isSuperAdmin: !!user?.isSuperAdmin
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
};
