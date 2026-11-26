import { BrowserRouter, Routes, Route, Navigate } from "react-router"
import AddDomains from "./pages/AddDomains"
import ViewDomains from "./pages/ViewDomains"
import RemoveDomains from "./pages/RemoveDomains"
import Login from "./pages/Login"
import Users from "./pages/Users"
import ProtectedRoute from "./components/ProtectedRoute"
import { AuthProvider } from "./components/AuthProvider"

const ProtectedRoutes = [
  {
    path: "/add-domains",
    element: <AddDomains />
  },
  {
    path: "/remove-domains",
    element: <RemoveDomains />
  },
  {
    path: "/view-domains",
    element: <ViewDomains />
  },
  {
    path: "/users",
    element: <Users />
  }
]

// Rotas antigas de usuários, unificadas em /users
const LegacyUserRoutes = ["/config", "/create-user", "/gerenciar-usuarios", "/manage-users"]

function App() {

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          {ProtectedRoutes.map(({ path, element }) => (
            <Route
              key={path}
              path={path}
              element={
                <ProtectedRoute>
                  {element}
                </ProtectedRoute>
              }
            />
          ))}
          {LegacyUserRoutes.map(path => (
            <Route key={path} path={path} element={<Navigate to="/users" replace />} />
          ))}
          <Route path="/" element={<Navigate to="/view-domains" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
