import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { ConfigGuard } from '@/components/layout/ConfigGuard'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { GroupAccessGate } from '@/components/groups/GroupAccessGate'
import { AuthPage } from '@/pages/AuthPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { NewGroupPage } from '@/pages/NewGroupPage'
import { GroupPage } from '@/pages/GroupPage'
import { NewOptionPage } from '@/pages/NewOptionPage'

function App() {
  return (
    <ConfigGuard>
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/groups/new"
          element={
            <ProtectedRoute>
              <NewGroupPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/groups/:id"
          element={
            <ProtectedRoute>
              <GroupAccessGate>
                <GroupPage />
              </GroupAccessGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="/groups/:id/options/new"
          element={
            <ProtectedRoute>
              <GroupAccessGate>
                <NewOptionPage />
              </GroupAccessGate>
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#fff',
            color: '#1e293b',
            border: '1px solid #e2e8f0',
          },
          success: {
            iconTheme: { primary: '#6366f1', secondary: '#fff' },
          },
        }}
      />
    </BrowserRouter>
    </ConfigGuard>
  )
}

export default App
