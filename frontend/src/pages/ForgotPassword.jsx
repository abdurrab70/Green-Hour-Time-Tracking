import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import AuthLayout from "../components/AuthLayout";
import { useForgotPasswordMutation, useResetPasswordMutation } from "../features/auth/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState(""); const [sent, setSent] = useState(false); const [code, setCode] = useState(""); const [password, setPassword] = useState(""); const [confirmPassword, setConfirmPassword] = useState("");
  const [forgot, { isLoading: sending }] = useForgotPasswordMutation(); const [reset, { isLoading: resetting }] = useResetPasswordMutation();
  const send = async (e) => { e.preventDefault(); try { const result = await forgot({ email }).unwrap(); toast.success(result.message); setSent(true); } catch (error) { toast.error(error?.data?.message || "Could not send recovery email."); } };
  const submitReset = async (e) => { e.preventDefault(); if (password !== confirmPassword) return toast.error("Passwords do not match."); try { const result = await reset({ email, code, password, confirmPassword }).unwrap(); toast.success(result.message); setSent(false); setCode(""); setPassword(""); setConfirmPassword(""); } catch (error) { toast.error(error?.data?.message || "Could not reset password."); } };
  return <AuthLayout title="Account recovery." subtitle="We will send a one-time sign-in link and a 6-digit reset code to your email." footer={<Link to="/login"><ArrowLeft size={14}/> Back to sign in</Link>}>
    {!sent ? <form className="auth-form" onSubmit={send}><label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="The email on your account" required/></label><button className="primary-button" disabled={sending}>{sending ? "Sending…" : "Send email"}<ArrowRight size={17}/></button></form> : <form className="auth-form" onSubmit={submitReset}><div className="sent-notice"><strong>Check your inbox</strong><span>If the account exists, a code and secure sign-in link have been sent to {email}.</span></div><label>6-digit reset code<input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="000000" required/></label><label>New password<input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" required/></label><label>Confirm new password<input type="password" minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Enter password again" required/></label><button className="primary-button" disabled={resetting}>{resetting ? "Updating password…" : "Update password"}<ArrowRight size={17}/></button><button type="button" className="text-button" onClick={() => setSent(false)}>Send another recovery email</button></form>}
  </AuthLayout>;
}
