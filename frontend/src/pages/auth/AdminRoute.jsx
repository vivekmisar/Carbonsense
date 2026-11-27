import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';

export function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div style={{ maxWidth: '600px', margin: '40px auto' }}>
        <ErrorState
          title="Access Restricted"
          message="This page requires System Administrator privileges. Please login with an administrator account to access data management."
        />
      </div>
    );
  }

  return children;
}
