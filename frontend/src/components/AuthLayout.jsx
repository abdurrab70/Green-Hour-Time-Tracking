import { Link } from "react-router-dom";
import { ArrowUpRight, Download } from "lucide-react";
import BrandMark from "./BrandMark";
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-aside">
        <Link to="/login" className="brand">
          <BrandMark />
          <span>Green Hour</span>
        </Link>
        <div className="auth-pitch">
          <p className="eyebrow">TIME, WITH INTENTION</p>
          <h1>
            Make every
            <br />
            <em>hour</em> count.
          </h1>
          <p>
            A quieter way to understand where your time goes. Start a session,
            stay in flow, and see your progress clearly.
          </p>
          <div className="pitch-foot">
            <span>TRACK YOUR TIME. UNDERSTAND YOUR PROGRESS.</span>
            <ArrowUpRight size={17} />
          </div>
        </div>
        <div className="aside-index">— PERSONAL TIME TRACKER</div>
      </section>
      <section className="auth-main">
        <div className="auth-mobile-brand">
          <BrandMark /> <span>Green Hour</span>
        </div>
        <div className="auth-card">
          <h2>{title}</h2>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
          {import.meta.env.VITE_ANDROID_DOWNLOAD_URL && (
            <a
              className="auth-download-link"
              href={import.meta.env.VITE_ANDROID_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
            >
              <Download size={15} /> Download Android app
            </a>
          )}
        </div>
      </section>
    </main>
  );
}
