import { Route, Routes } from 'react-router-dom'
import AppShell from './components/layout/AppShell'
import HomePage from './pages/HomePage'
import ExplorePage from './pages/ExplorePage'
import PlaceDetailsPage from './pages/PlaceDetailsPage'
import RatePage from './pages/RatePage'
import AccountPage from './pages/AccountPage'
import AddPlacePage from './pages/AddPlacePage'
import EditPlacePage from './pages/EditPlacePage'
import AdminPage from './pages/AdminPage'
import SusPage from './pages/SusPage'
import MonitoringPage from './pages/MonitoringPage'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { EmptyState, LinkButton } from './ui'

function NotFound() {
  return (
    <EmptyState title="الصفحة غير موجودة" description="ربما نُقل الرابط أو تم حذفه.">
      <LinkButton to="/">العودة إلى الرئيسية</LinkButton>
    </EmptyState>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="places/:id" element={<PlaceDetailsPage />} />
        <Route path="rate" element={<RatePage />} />
        <Route path="add-place" element={<AddPlacePage />} />
        <Route path="edit-place/:id" element={<EditPlacePage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="sus" element={<SusPage />} />
        <Route path="monitoring" element={<MonitoringPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
    </Routes>
  )
}
