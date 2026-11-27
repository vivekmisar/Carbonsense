import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { FilterProvider } from './context/FilterContext.jsx';
import { ProtectedRoute } from './pages/auth/ProtectedRoute.jsx';
import { AppLayout } from './components/layout/AppLayout.jsx';
import { Skeleton } from './components/ui/Skeleton.jsx';

const LoginPage = lazy(() => import('./pages/auth/LoginPage.jsx').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage.jsx').then((m) => ({ default: m.RegisterPage })));
const OverviewPage = lazy(() => import('./pages/OverviewPage.jsx').then((m) => ({ default: m.OverviewPage })));
const IndustriesPage = lazy(() => import('./pages/IndustriesPage.jsx').then((m) => ({ default: m.IndustriesPage })));
const IndustryDetailPage = lazy(() => import('./pages/IndustryDetailPage.jsx').then((m) => ({ default: m.IndustryDetailPage })));
const AnomaliesPage = lazy(() => import('./pages/AnomaliesPage.jsx').then((m) => ({ default: m.AnomaliesPage })));
const CompliancePage = lazy(() => import('./pages/CompliancePage.jsx').then((m) => ({ default: m.CompliancePage })));
const RecommendationsPage = lazy(() => import('./pages/RecommendationsPage.jsx').then((m) => ({ default: m.RecommendationsPage })));
const ModelEvaluationPage = lazy(() => import('./pages/ModelEvaluationPage.jsx').then((m) => ({ default: m.ModelEvaluationPage })));
const CalculatorPage = lazy(() => import('./pages/CalculatorPage.jsx').then((m) => ({ default: m.CalculatorPage })));
const DataManagementPage = lazy(() => import('./pages/DataManagementPage.jsx').then((m) => ({ default: m.DataManagementPage })));
const MethodologyPage = lazy(() => import('./pages/MethodologyPage.jsx').then((m) => ({ default: m.MethodologyPage })));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage.jsx').then((m) => ({ default: m.ProjectsPage })));
const ProjectLayout = lazy(() => import('./pages/ProjectPages.jsx').then((m) => ({ default: m.ProjectLayout })));
const ProjectSetupPage = lazy(() => import('./pages/ProjectPages.jsx').then((m) => ({ default: m.ProjectSetupPage })));

export default function App() {
  return <BrowserRouter>
    <AuthProvider>
      <FilterProvider>
        <Suspense fallback={<main style={{ padding: 24 }}><Skeleton height={220} /></main>}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route index element={<ProjectsPage />} />
              <Route path="projects" element={<ProjectsPage />} />
            </Route>
            <Route path="/projects/:projectId" element={<ProtectedRoute><ProjectLayout /></ProtectedRoute>}>
              <Route index element={<ProjectSetupPage />} />
              <Route path="setup" element={<ProjectSetupPage />} />
              <Route path="dashboard" element={<OverviewPage />} />
              <Route path="industries" element={<IndustriesPage />} />
              <Route path="industries/:id" element={<IndustryDetailPage />} />
              <Route path="anomalies" element={<AnomaliesPage />} />
              <Route path="compliance" element={<CompliancePage />} />
              <Route path="recommendations" element={<RecommendationsPage />} />
              <Route path="model-evaluation" element={<ModelEvaluationPage />} />
              <Route path="calculator" element={<CalculatorPage />} />
              <Route path="data" element={<DataManagementPage />} />
              <Route path="methodology" element={<MethodologyPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </FilterProvider>
    </AuthProvider>
  </BrowserRouter>;
}
