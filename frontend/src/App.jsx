import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { Toaster } from "react-hot-toast";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import MagicLogin from "./pages/MagicLogin";
import Dashboard from "./pages/Dashboard";

export default function App() {
  return <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || "google-client-id-not-configured"}>
    <BrowserRouter><Toaster position="top-right" toastOptions={{ style: { background: "#39434D", color: "#F0F3F5", border: "1px solid #53606B", borderRadius: 0 } }}/>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace/>}/>
        <Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/><Route path="/forgot-password" element={<ForgotPassword/>}/><Route path="/auth/magic/:token" element={<MagicLogin/>}/>
        <Route element={<ProtectedRoute/>}><Route path="/dashboard" element={<Dashboard/>}/></Route>
        <Route path="*" element={<Navigate to="/dashboard" replace/>}/>
      </Routes>
    </BrowserRouter>
  </GoogleOAuthProvider>;
}
