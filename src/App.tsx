import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { LandingPage } from './pages/public/LandingPage'
import { ImpactPage } from './pages/public/ImpactPage'
import { LoginPage, RegisterPage } from './pages/public/AuthPages'
import { CustomerHomePage } from './pages/customer/CustomerHomePage'
import { MarketplacePage } from './pages/customer/MarketplacePage'
import { ListingDetailPage } from './pages/customer/ListingDetailPage'
import { VendorDashboardPage } from './pages/vendor/VendorDashboardPage'
import { VendorProfilePage } from './pages/vendor/VendorProfilePage'
import { VendorListingsPage } from './pages/vendor/VendorListingsPage'
import { VendorReservationsPage } from './pages/vendor/VendorReservationsPage'
import { ListingFormPage } from './pages/vendor/ListingFormPage'
import { ReservationPage } from './pages/customer/ReservationPage'
import { ReservationHistoryPage } from './pages/customer/ReservationHistoryPage'
import { YourProfilePage } from './pages/customer/YourProfilePage'
import { AdminDashboardPage, NotFoundPage } from './pages/PlaceholderPages'

/** Redirects authenticated users from auth pages to their home. */
function GuestOnly({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return null
  if (session) return <Navigate to="/" replace />
  return <>{children}</>
}

/**
 * Post-login landing. Users with a *selected* role go to their dashboard;
 * users whose role is provisional (auto-assigned at signup, not yet chosen
 * on "Your Profile") see the profile page to pick buyer/seller.
 */
function RoleHome() {
  const { profile, loading, session } = useAuth()
  if (loading) return null
  if (!session) return <LandingPage />
  if (profile?.role_selected) {
    if (profile.role === 'vendor') return <VendorDashboardPage />
    if (profile.role === 'admin') return <AdminDashboardPage />
    if (profile.role === 'customer') return <CustomerHomePage />
  }
  return <YourProfilePage />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RoleHome />} />
          <Route path="/impact" element={<ImpactPage />} />
          <Route
            path="/login"
            element={
              <GuestOnly>
                <LoginPage />
              </GuestOnly>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnly>
                <RegisterPage />
              </GuestOnly>
            }
          />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/marketplace/:id" element={<ListingDetailPage />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <YourProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app"
            element={
              <ProtectedRoute role="customer">
                <CustomerHomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor"
            element={
              <ProtectedRoute role="vendor">
                <VendorDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/profile"
            element={
              <ProtectedRoute role="vendor">
                <VendorProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/listings"
            element={
              <ProtectedRoute role="vendor">
                <VendorListingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/listings/new"
            element={
              <ProtectedRoute role="vendor">
                <ListingFormPage mode="create" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/listings/:id/edit"
            element={
              <ProtectedRoute role="vendor">
                <ListingFormPage mode="edit" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/reservations"
            element={
              <ProtectedRoute role="vendor">
                <VendorReservationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reservations"
            element={
              <ProtectedRoute>
                <ReservationHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reservations/:id"
            element={
              <ProtectedRoute>
                <ReservationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="admin">
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
