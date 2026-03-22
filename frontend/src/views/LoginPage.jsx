import React, { memo, useEffect, useState } from "react";
import db from "../api.js";
import { C } from "../constants/colors.js";
import { Btn, Input } from "../components/ui/index.js";

const LoginPage = memo(({ onLogin }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [logoText, setLogoText] = useState("RecruitIO");
  const [tagline, setTagline] = useState(
    "Enterprise Applicant Tracking System",
  );

  useEffect(() => {
    db.getSettings()
      .then((s) => {
        if (s?.branding?.logoText) setLogoText(s.branding.logoText);
        if (s?.branding?.tagline) setTagline(s.branding.tagline);
      })
      .catch(() => {
        // Settings require auth - use defaults until logged in
      });
  }, []);

  const quick = [
    { label: "Admin", email: "admin@recruit.io", color: C.primary },
    { label: "Recruiter", email: "recruiter@recruit.io", color: C.blue },
    { label: "Manager", email: "manager@recruit.io", color: C.purple },
    { label: "Interviewer", email: "interviewer@recruit.io", color: C.green },
    { label: "Candidate", email: "candidate@recruit.io", color: "#ec4899" },
  ];

  const handleLogin = async () => {
    setLoading(true);
    setError("");
    try {
      const found = await db.login(email, password);
      onLogin(found);
    } catch (err) {
      setError(err.message || "Login failed — please try again.");
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Outfit',sans-serif",
        padding: 20,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -200,
          right: -200,
          width: 600,
          height: 600,
          borderRadius: "50%",
          background:
            "radial-gradient(circle,rgba(245,158,11,.04) 0%,transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -150,
          left: -150,
          width: 500,
          height: 500,
          borderRadius: "50%",
          background:
            "radial-gradient(circle,rgba(59,130,246,.05) 0%,transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div className="fade-in" style={{ width: "100%", maxWidth: 440 }}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 11,
              marginBottom: 10,
              background: `linear-gradient(135deg,${C.primaryBg},rgba(59,130,246,.08))`,
              border: `1px solid ${C.border}`,
              borderRadius: 14,
              padding: "9px 18px",
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: `linear-gradient(135deg,${C.primary},#f97316)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 17,
              }}
            >
              ◈
            </div>
            <span
              style={{
                fontSize: 21,
                fontWeight: 800,
                color: C.text,
                letterSpacing: "-.02em",
              }}
            >
              {logoText}
            </span>
          </div>
          <p style={{ color: C.textDim, fontSize: 13 }}>{tagline}</p>
        </div>

        <div
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 18,
            padding: 30,
          }}
        >
          <h2
            style={{
              color: C.text,
              fontSize: 19,
              fontWeight: 700,
              marginBottom: 5,
            }}
          >
            Sign in
          </h2>
          <p style={{ color: C.textDim, fontSize: 12, marginBottom: 24 }}>
            Access your workspace
          </p>
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="your@email.com"
            icon="✉"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !loading && handleLogin()}
            placeholder="••••••••"
            icon="🔒"
          />
          {error && (
            <div
              style={{
                background: C.redBg,
                border: `1px solid rgba(239,68,68,.3)`,
                borderRadius: 8,
                padding: "9px 13px",
                marginBottom: 14,
                color: C.red,
                fontSize: 12,
              }}
            >
              ⚠ {error}
            </div>
          )}
          <Btn
            onClick={handleLogin}
            size="lg"
            style={{ width: "100%", justifyContent: "center", marginBottom: 6 }}
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign In →"}
          </Btn>
          <div
            style={{
              marginTop: 24,
              paddingTop: 20,
              borderTop: `1px solid ${C.border}`,
            }}
          >
            <p
              style={{
                color: C.textDim,
                fontSize: 10,
                textAlign: "center",
                marginBottom: 10,
                textTransform: "uppercase",
                letterSpacing: ".08em",
              }}
            >
              Quick Demo Access
            </p>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              {quick.map((q) => (
                <button
                  key={q.label}
                  onClick={() => {
                    setEmail(q.email);
                    setPassword(q.label === "Admin" ? "admin123" : "pass123");
                    setError("");
                  }}
                  style={{
                    flex: 1,
                    minWidth: 68,
                    padding: "7px 8px",
                    borderRadius: 7,
                    cursor: "pointer",
                    background: `${q.color}11`,
                    border: `1px solid ${q.color}33`,
                    color: q.color,
                    fontSize: 11,
                    fontWeight: 600,
                    fontFamily: "'Outfit',sans-serif",
                    transition: "all .2s",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = `${q.color}22`)
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = `${q.color}11`)
                  }
                >
                  {q.label}
                </button>
              ))}
            </div>
            <p
              style={{
                color: C.textDim,
                fontSize: 10,
                textAlign: "center",
                marginTop: 8,
              }}
            >
              Admin:{" "}
              <code style={{ fontFamily: C.mono, color: C.primary }}>
                admin123
              </code>{" "}
              · Others:{" "}
              <code style={{ fontFamily: C.mono, color: C.blue }}>pass123</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});

export default LoginPage;
