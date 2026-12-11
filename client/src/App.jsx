import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Spinner from './components/Spinner'
import Login from './pages/Login'
import Home from './pages/Home'
import CreateLead from './pages/CreateLead'
import EditLead from './pages/EditLead'
import MyLeads from './pages/MyLeads'
import LeadDetail from './pages/LeadDetail'
import AllLeads from './pages/AllLeads'
import AddStaff from './pages/AddStaff'
import Account from './pages/Account'
import Bin from './pages/Bin'

function Protected({ adminOnly = false, children }) {
  const { user, loading } = useAuth()
  if (loading) return <Spinner full />
  if (!user) return <Navigate to="/login" replace />
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />
  return <Layout>{children}</Layout>
}

export default function App() {
  const { user, loading } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={loading ? <Spinner full /> : user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<Protected><Home /></Protected>} />
      <Route path="/leads/new" element={<Protected><CreateLead /></Protected>} />
      <Route path="/leads/mine" element={<Protected><MyLeads /></Protected>} />
      <Route path="/leads/:id" element={<Protected><LeadDetail /></Protected>} />
      <Route path="/leads/:id/edit" element={<Protected><EditLead /></Protected>} />
      <Route path="/account" element={<Protected><Account /></Protected>} />
      <Route path="/admin/leads" element={<Protected adminOnly><AllLeads /></Protected>} />
      <Route path="/admin/bin" element={<Protected adminOnly><Bin /></Protected>} />
      <Route path="/admin/staff" element={<Protected adminOnly><AddStaff /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
