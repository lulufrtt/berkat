/**
 * Placeholder cleanup: Stage 4 replaced the old placeholder with the real
 * admin dashboard. NotFoundPage is the only survivor.
 */
export { AdminDashboardPage } from './admin/AdminDashboardPage'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <h1 className="text-6xl font-extrabold text-forest-700">404</h1>
      <p className="mt-3 text-forest-700">This page has been… rescued from the menu.</p>
      <a href="/" className="mt-6 rounded-xl bg-forest-700 px-6 py-3 font-semibold text-cream hover:bg-forest-800">
        Back home
      </a>
    </div>
  )
}
