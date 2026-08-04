import { Route, Routes } from 'react-router-dom'

import AppLayout from '@/components/app-layout'
import { RequireAuth, RequireSetupComplete } from '@/components/route-guards'
import DashboardPage from '@/pages/dashboard'
import LoginPage from '@/pages/login'
import ServersPage from '@/pages/servers'
import SetupPage from '@/pages/setup'
import SshKeysPage from '@/pages/ssh-keys'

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
        element={
          <RequireSetupComplete>
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          </RequireSetupComplete>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/servers" element={<ServersPage />} />
        <Route path="/ssh-keys" element={<SshKeysPage />} />
      </Route>
    </Routes>
  )
}

export default App
