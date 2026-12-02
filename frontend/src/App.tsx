import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './AuthContext';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import ProjectsPage from './pages/ProjectsPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import PendingTasksPage from './pages/PendingTasksPage';
import SettingsPage from './pages/SettingsPage';

const SplashScreen = () => (
  <div style={{
    height: '100vh', display: 'flex', alignItems: 'center',
    justifyContent: 'center', background: 'var(--bg)',
    flexDirection: 'column', gap: 16,
  }}>
    <div style={{ background: 'var(--accent)', padding: 12, display: 'flex', borderRadius: 8 }}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
        stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 2 7 12 12 22 7 12 2"/>
        <polyline points="2 17 12 22 22 17"/>
        <polyline points="2 12 12 17 22 12"/>
      </svg>
    </div>
    <span style={{
      fontFamily: "'IBM Plex Mono', monospace",
      color: 'var(--text2)', fontSize: 13, letterSpacing: '0.06em',
    }}>
      Loading TaskFlow…
    </span>
    <span className="spinner" />
  </div>
);

const PrivateRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <SplashScreen />;
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
};

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <SplashScreen />;
  return isAuthenticated ? <Navigate to="/" replace /> : <>{children}</>;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/login" element={<PublicRoute><AuthPage /></PublicRoute>} />
    <Route path="/" element={
      <PrivateRoute><Layout><Dashboard /></Layout></PrivateRoute>
    } />
    <Route path="/projects" element={
      <PrivateRoute><Layout><ProjectsPage /></Layout></PrivateRoute>
    } />
    <Route path="/pending" element={
      <PrivateRoute><Layout><PendingTasksPage /></Layout></PrivateRoute>
    } />
    <Route path="/projects/:id" element={
      <PrivateRoute><Layout><ProjectDetailPage /></Layout></PrivateRoute>
    } />
    <Route path="/settings" element={
      <PrivateRoute><Layout><SettingsPage /></Layout></PrivateRoute>
    } />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--bg2)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            fontFamily: 'var(--font-sans)',
            fontSize: 13,
            boxShadow: '0 8px 24px rgba(23,37,45,0.12)',
          },
          success: { iconTheme: { primary: '#18794e', secondary: '#ffffff' } },
          error:   { iconTheme: { primary: '#b42318', secondary: '#ffffff' } },
        }}
      />
      <AppRoutes />
    </BrowserRouter>
  </AuthProvider>
);

export default App;