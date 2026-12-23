import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CredPathProvider } from './context/CredPathContext';
import { AppLayout } from './components/layout/AppLayout';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import AnalysisPage from './pages/AnalysisPage';
import ActionPlanPage from './pages/ActionPlanPage';
import SimulatorPage from './pages/SimulatorPage';
import ProgressPage from './pages/ProgressPage';
import AccountPage from './pages/AccountPage';

export default function App() {
  return (
    <BrowserRouter>
      <CredPathProvider>
        <AppLayout>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/analysis" element={<AnalysisPage />} />
            <Route path="/actions" element={<ActionPlanPage defaultView="recommendations" />} />
            {/* Legacy URL kept working — opens Action plan directly on Recommendations */}
            <Route path="/recommendations" element={<ActionPlanPage defaultView="recommendations" />} />
            <Route path="/simulator" element={<SimulatorPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppLayout>
      </CredPathProvider>
    </BrowserRouter>
  );
}
