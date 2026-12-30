import { Navigate, Outlet, useLocation } from "react-router-dom";
import { AdminFullPageLoader } from "../components/AdminUi";
import { AdminAuthProvider } from "./AdminAuthContext";
import { useAdminAuth } from "./adminAuth";

export function AdminAuthLayout() {
  return (
    <AdminAuthProvider>
      <Outlet />
    </AdminAuthProvider>
  );
}

export default function RequireAdminAuth() {
  const { status } = useAdminAuth();
  const location = useLocation();

  if (status === "loading") {
    return <AdminFullPageLoader label="Verificando sesión..." />;
  }

  if (status !== "authenticated") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
