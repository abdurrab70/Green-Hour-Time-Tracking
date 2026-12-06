import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useGetMeQuery } from "../features/auth/api";

export default function ProtectedRoute() {
  const location = useLocation();
  const { data, isLoading, isError } = useGetMeQuery();
  if (isLoading) return <div className="screen-loading"><span className="loader" />Checking your session</div>;
  if (isError || !data?.user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
