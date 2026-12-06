import { useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useMagicLoginMutation } from "../features/auth/api";

export default function MagicLogin() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [magicLogin] = useMagicLoginMutation();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    magicLogin(token).unwrap()
      .then(() => {
        toast.success("You are signed in.");
        navigate("/dashboard", { replace: true });
      })
      .catch((error) => {
        toast.error(error?.data?.message || "This sign-in link has expired.");
        navigate("/login", { replace: true });
      });
  }, [token, magicLogin, navigate]);

  return <div className="screen-loading"><span className="loader"/>Verifying your secure sign-in link…</div>;
}
