import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { BackofficeRoutes } from './backoffice/routes/backoffice-routes'

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/*" element={<BackofficeRoutes />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
