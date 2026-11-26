import React from 'react';
import { Navigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import LoadingSpinner from './LoadingSpinner';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { authenticated, loading } = useAuth();

    if (loading) {
        return <LoadingSpinner message="Verificando sessão…" fullScreen />;
    }

    return authenticated ? <>{children}</> : <Navigate to="/login" replace/>;
}

export default ProtectedRoute
