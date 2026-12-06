import { GoogleLogin } from "@react-oauth/google";
import { useNavigate } from "react-router-dom";
import { useGoogleLoginMutation } from "../features/auth/api";
import toast from "react-hot-toast";
import GoogleMark from "./GoogleMark";

export default function GoogleButton() {
  const [googleLogin, { isLoading }] = useGoogleLoginMutation();
  const navigate = useNavigate();
  const configured = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

  if (!configured) {
    return (
      <button
        className="google-placeholder"
        type="button"
        disabled
        aria-label="Google sign-in is not configured"
        title="Add VITE_GOOGLE_CLIENT_ID to frontend environment"
      >
        <GoogleMark size={21} />
      </button>
    );
  }

  return (
    <div className={`google-login ${isLoading ? "is-loading" : ""}`} aria-label="Continue with Google">
      <GoogleMark size={22} />
      <div className="google-login-hit-area">
      <GoogleLogin
        type="icon"
        theme="filled_black"
        shape="circle"
        size="large"
        onSuccess={async ({ credential }) => {
          try {
            await googleLogin(credential).unwrap();
            toast.success("Signed in with Google");
            navigate("/dashboard", { replace: true });
          } catch (error) {
            toast.error(error?.data?.message || "Google sign-in failed");
          }
        }}
        onError={() => toast.error("Google sign-in was cancelled or failed.")}
      />
      </div>
    </div>
  );
}
