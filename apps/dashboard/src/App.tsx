import { Route, Routes } from 'react-router-dom'

import AppLayout from '@/components/app-layout'
import { RequireAuth, RequireSetupComplete } from '@/components/route-guards'
import AiSettingsPage from '@/pages/ai-settings'
import AlertsPage from '@/pages/alerts'
import AutomationPage from '@/pages/automation'
import DashboardPage from '@/pages/dashboard'
import LoginPage from '@/pages/login'
import MemoryPage from '@/pages/memory'
import ServerDetailPage from '@/pages/server-detail'
import ServersPage from '@/pages/servers'
import SetupPage from '@/pages/setup'
import SshKeysPage from '@/pages/ssh-keys'
import TopologyPage from '@/pages/topology'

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
        <Route path="/servers/:id" element={<ServerDetailPage />} />
        <Route path="/topology" element={<TopologyPage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/memory" element={<MemoryPage />} />
        <Route path="/automation" element={<AutomationPage />} />
        <Route path="/ssh-keys" element={<SshKeysPage />} />
        <Route path="/ai-settings" element={<AiSettingsPage />} />
      </Route>
    </Routes>
  )
}

export default App
