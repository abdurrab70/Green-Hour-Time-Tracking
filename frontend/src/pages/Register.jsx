import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import AuthLayout from "../components/AuthLayout";
import GoogleButton from "../components/GoogleButton";
import { useRegisterMutation } from "../features/auth/api";

export default function Register() {
  const [form, setForm] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [show, setShow] = useState(false);
  const [register, { isLoading }] = useRegisterMutation();
  const navigate = useNavigate();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword)
      return toast.error("Passwords do not match.");
    try {
      await register(form).unwrap();
      toast.success("Your account is ready.");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      toast.error(error?.data?.message || "Unable to create your account.");
    }
  };
  return (
    <AuthLayout
      title="Start with intention."
      subtitle="Create your account and make your time visible."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login">
            Sign in <ArrowRight size={14} />
          </Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <div className="form-grid">
          <label>
            Full name
            <input
              name="name"
              value={form.name}
              onChange={update}
              minLength={4}
              maxLength={32}
              placeholder="Your name"
              required
            />
          </label>
          <label>
            Username
            <input
              name="username"
              value={form.username}
              onChange={update}
              minLength={4}
              maxLength={32}
              pattern="[A-Za-z0-9_]+"
              placeholder="your_username"
              required
            />
          </label>
        </div>
        <label>
          Email address
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={update}
            placeholder="you@example.com"
            required
          />
        </label>
        <label>
          Password
          <div className="password-wrap">
            <input
              type={show ? "text" : "password"}
              name="password"
              value={form.password}
              onChange={update}
              minLength={6}
              maxLength={72}
              placeholder="At least 6 characters"
              required
            />
            <button
              type="button"
              className="icon-button"
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </label>
        <label>
          Confirm password
          <input
            type={show ? "text" : "password"}
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={update}
            minLength={6}
            placeholder="Enter password again"
            required
          />
        </label>
        <button className="primary-button" disabled={isLoading}>
          {isLoading ? "Creating account…" : "Create account"}
          <ArrowRight size={17} />
        </button>
      </form>
      <div className="auth-divider"><span>OR CONTINUE WITH</span></div>
      <div className="auth-google-row">
        <GoogleButton />
      </div>
    </AuthLayout>
  );
}
