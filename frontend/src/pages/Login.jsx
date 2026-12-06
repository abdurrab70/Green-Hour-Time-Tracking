import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import AuthLayout from "../components/AuthLayout";
import GoogleButton from "../components/GoogleButton";
import { useLoginMutation } from "../features/auth/api";

export default function Login() {
  const [form, setForm] = useState({ identifier: "", password: "", rememberMe: true });
  const [show, setShow] = useState(false);
  const [login, { isLoading }] = useLoginMutation();
  const navigate = useNavigate(); const location = useLocation();
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.type === "checkbox" ? event.target.checked : event.target.value });
  const submit = async (event) => { event.preventDefault(); try { await login(form).unwrap(); toast.success("Welcome back."); navigate(location.state?.from?.pathname || "/dashboard", { replace: true }); } catch (error) { toast.error(error?.data?.message || "Unable to sign in."); } };
  return <AuthLayout title="Welcome back." subtitle="Sign in to pick up right where you left off." footer={<>New to Green Hour? <Link to="/register">Create an account <ArrowRight size={14}/></Link></>}>
    <form className="auth-form" onSubmit={submit}>
      <label>Email or username<input name="identifier" value={form.identifier} onChange={update} placeholder="you@example.com" autoComplete="username" required /></label>
      <label>Password<div className="password-wrap"><input name="password" type={show ? "text" : "password"} value={form.password} onChange={update} placeholder="Enter your password" autoComplete="current-password" required /><button type="button" className="icon-button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
      <div className="form-between"><label className="check-label"><input type="checkbox" name="rememberMe" checked={form.rememberMe} onChange={update}/> <span>Remember me</span></label><Link to="/forgot-password">Forgot password?</Link></div>
      <button className="primary-button" disabled={isLoading}>{isLoading ? "Signing in…" : "Sign in"}<ArrowRight size={17}/></button>
    </form>
    <div className="auth-divider"><span>OR CONTINUE WITH</span></div>
    <div className="auth-google-row"><GoogleButton /></div>
  </AuthLayout>;
}
