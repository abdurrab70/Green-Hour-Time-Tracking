import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { useNavigate } from "react-router-dom";
import { useGoogleLoginMutation } from "../features/auth/api";
import toast from "react-hot-toast";
import GoogleMark from "./GoogleMark";

export default function GoogleButton() {
  const [googleLogin, { isLoading }] = useGoogleLoginMutation();
  const [pendingCredential, setPendingCredential] = useState("");
  const navigate = useNavigate();
  const configured = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

  const continueWithGoogle = async () => {
    if (!pendingCredential || isLoading) return;
    try {
      await googleLogin(pendingCredential).unwrap();
      toast.success("Signed in with Google");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      toast.error(error?.data?.message || "Google sign-in failed");
      setPendingCredential("");
    }
  };

  if (!configured) {
    return (
      <button
        className="google-placeholder"
        type="button"
        disabled
        aria-label="Google sign-in is not configured"
        title="Add VITE_GOOGLE_CLIENT_ID to frontend environment"
      >
        <GoogleMark size={22} />
      </button>
    );
  }

  return (
    <>
      <div
        className={`google-login ${isLoading ? "is-loading" : ""}`}
        aria-label="Continue with Google"
      >
        <GoogleMark size={22} />
        <div className="google-login-hit-area">
          <GoogleLogin
            type="icon"
            theme="filled_black"
            shape="circle"
            size="large"
            ux_mode="popup"
            auto_select={false}
            onSuccess={({ credential }) => {
              if (credential) setPendingCredential(credential);
              else toast.error("Google did not return an account credential.");
            }}
            onError={() => toast.error("Google sign-in was cancelled or failed.")}
          />
        </div>
      </div>

      {pendingCredential && (
        <div
          className="google-confirm-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isLoading)
              setPendingCredential("");
          }}
        >
          <section
            className="google-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="google-confirm-title"
          >
            <div className="google-confirm-mark"><GoogleMark size={27} /></div>
            <p className="eyebrow">GOOGLE SIGN-IN</p>
            <h2 id="google-confirm-title">Continue with Google?</h2>
            <p>
              Your Google account is selected. Continue to securely sign in to
              Green Hour.
            </p>
            <div className="google-confirm-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={isLoading}
                onClick={() => setPendingCredential("")}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={isLoading}
                onClick={continueWithGoogle}
              >
                {isLoading ? "Continuing…" : "Continue"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
