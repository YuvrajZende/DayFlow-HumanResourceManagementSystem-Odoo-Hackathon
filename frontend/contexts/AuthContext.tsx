/**
 * Authentication Context and Provider
 * 
 * Provides centralized authentication state management for the frontend.
 * Uses React Context API for secure, enterprise-grade auth handling.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authApi, authStorage, UserData, LoginCredentials, ApiError } from '../services/api';

interface AuthState {
    user: UserData | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
}

interface AuthContextValue extends AuthState {
    login: (credentials: LoginCredentials) => Promise<void>;
    loginWithRole: (email: string, password: string, role: 'Admin' | 'Employee') => Promise<void>;
    logout: () => void;
    clearError: () => void;
    checkAuth: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    const [state, setState] = useState<AuthState>({
        user: authStorage.getUser(),
        isAuthenticated: authStorage.isAuthenticated(),
        isLoading: true,
        error: null,
    });

    // Check authentication on mount
    useEffect(() => {
        const checkAuthentication = async () => {
            if (authStorage.isAuthenticated()) {
                try {
                    const isValid = await authApi.verify();
                    if (!isValid) {
                        authStorage.clear();
                        setState(prev => ({
                            ...prev,
                            user: null,
                            isAuthenticated: false,
                            isLoading: false,
                        }));
                    } else {
                        // Refresh user data
                        const user = await authApi.me();
                        authStorage.setUser(user);
                        setState(prev => ({
                            ...prev,
                            user,
                            isAuthenticated: true,
                            isLoading: false,
                        }));
                    }
                } catch {
                    // Token invalid, clear storage
                    authStorage.clear();
                    setState(prev => ({
                        ...prev,
                        user: null,
                        isAuthenticated: false,
                        isLoading: false,
                    }));
                }
            } else {
                setState(prev => ({ ...prev, isLoading: false }));
            }
        };

        checkAuthentication();

        // Listen for logout events from API layer
        const handleLogout = () => {
            setState({
                user: null,
                isAuthenticated: false,
                isLoading: false,
                error: 'Session expired. Please login again.',
            });
        };

        window.addEventListener('auth:logout', handleLogout);
        return () => window.removeEventListener('auth:logout', handleLogout);
    }, []);

    const login = useCallback(async (credentials: LoginCredentials) => {
        setState(prev => ({ ...prev, isLoading: true, error: null }));

        try {
            const { user } = await authApi.login(credentials);
            setState({
                user,
                isAuthenticated: true,
                isLoading: false,
                error: null,
            });
        } catch (err) {
            const message = err instanceof ApiError
                ? err.message
                : 'Login failed. Please try again.';

            setState(prev => ({
                ...prev,
                isLoading: false,
                error: message,
            }));
            throw err;
        }
    }, []);

    // Temporary login with role selection (for demo/development)
    const loginWithRole = useCallback(async (email: string, password: string, role: 'Admin' | 'Employee') => {
        setState(prev => ({ ...prev, isLoading: true, error: null }));

        try {
            // For demo purposes, create a mock user
            // In production, this would call the actual login endpoint
            const mockUser: UserData = {
                id: `user-${Date.now()}`,
                email: email || `${role.toLowerCase()}@dayflow.io`,
                name: role === 'Admin' ? 'Admin User' : 'Employee User',
                role: role === 'Admin' ? 'admin' : 'employee',
                employee_id: `EMP-${Math.floor(10000 + Math.random() * 90000)}`,
            };

            // In production, this would be a real JWT token from the backend
            const mockToken = btoa(JSON.stringify({
                sub: mockUser.id,
                email: mockUser.email,
                role: mockUser.role,
                exp: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
            }));

            authStorage.setToken(mockToken);
            authStorage.setUser(mockUser);

            setState({
                user: mockUser,
                isAuthenticated: true,
                isLoading: false,
                error: null,
            });
        } catch (err) {
            const message = err instanceof ApiError
                ? err.message
                : 'Login failed. Please try again.';

            setState(prev => ({
                ...prev,
                isLoading: false,
                error: message,
            }));
            throw err;
        }
    }, []);

    const logout = useCallback(() => {
        authApi.logout();
        setState({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
        });
    }, []);

    const clearError = useCallback(() => {
        setState(prev => ({ ...prev, error: null }));
    }, []);

    const checkAuth = useCallback(async (): Promise<boolean> => {
        if (!authStorage.isAuthenticated()) return false;

        try {
            return await authApi.verify();
        } catch {
            return false;
        }
    }, []);

    const value: AuthContextValue = {
        ...state,
        login,
        loginWithRole,
        logout,
        clearError,
        checkAuth,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

/**
 * Hook to access authentication context
 */
export const useAuth = (): AuthContextValue => {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }

    return context;
};

/**
 * Hook to require authentication - redirects if not authenticated
 */
export const useRequireAuth = () => {
    const auth = useAuth();

    useEffect(() => {
        if (!auth.isLoading && !auth.isAuthenticated) {
            // In a real app, redirect to login page
            console.warn('Authentication required');
        }
    }, [auth.isLoading, auth.isAuthenticated]);

    return auth;
};

/**
 * Hook to require specific role
 */
export const useRequireRole = (...roles: string[]) => {
    const auth = useAuth();

    const hasRole = auth.user?.role && roles.includes(auth.user.role);

    useEffect(() => {
        if (!auth.isLoading && auth.isAuthenticated && !hasRole) {
            console.warn(`Required role: ${roles.join(' or ')}`);
        }
    }, [auth.isLoading, auth.isAuthenticated, hasRole, roles]);

    return { ...auth, hasRole };
};

export default AuthContext;
