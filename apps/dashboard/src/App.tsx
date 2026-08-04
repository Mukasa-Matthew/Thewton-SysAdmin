import { Route, Routes } from 'react-router-dom'

import { RequireAuth, RequireSetupComplete } from '@/components/route-guards'
import DashboardPage from '@/pages/dashboard'
import LoginPage from '@/pages/login'
import SetupPage from '@/pages/setup'

function App() {
  return (
    <Routes>
      <Route path="/setup" element={<SetupPage />} />
      <Route
        path="/login"
        element={
          <RequireSetupComplete>
            <LoginPage />
          </RequireSetupComplete>
        }
      />
      <Route
        path="/"
        element={
          <RequireSetupComplete>
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          </RequireSetupComplete>
        }
      />
    </Routes>
  )
}

export default App
