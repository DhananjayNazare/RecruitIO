import React, { memo, useMemo } from "react";
import { C } from "../../constants/colors.js";
import { ROLE_COLOR, ROLE_LABEL } from "../../constants/config.js";
import { Avatar } from "../ui/index.js";

const Sidebar = memo(
  ({
    user,
    view,
    setView,
    onLogout,
    collapsed,
    setCollapsed,
    logoText = "RecruitIO",
  }) => {
    const NAV = {
      admin: [
        { id: "dashboard", i: "⬡", l: "Dashboard" },
        { id: "jobs", i: "◈", l: "Job Requisitions" },
        { id: "candidates", i: "◉", l: "Candidates" },
        { id: "pipeline", i: "⧉", l: "Pipeline" },
        { id: "interviews", i: "◷", l: "Interviews" },
        { id: "offers", i: "◆", l: "Offers" },
        { id: "analytics", i: "◎", l: "Analytics" },
        { id: "ai_screening", i: "🤖", l: "AI Screening" },
        { id: "comms", i: "📡", l: "Communications" },
        { id: "users", i: "◑", l: "Users" },
        { id: "settings", i: "⊙", l: "Settings" },
      ],
      recruiter: [
        { id: "dashboard", i: "⬡", l: "Dashboard" },
        { id: "jobs", i: "◈", l: "Jobs" },
        { id: "candidates", i: "◉", l: "Candidates" },
        { id: "pipeline", i: "⧉", l: "Pipeline" },
        { id: "interviews", i: "◷", l: "Interviews" },
        { id: "offers", i: "◆", l: "Offers" },
        { id: "analytics", i: "◎", l: "Analytics" },
        { id: "ai_screening", i: "🤖", l: "AI Screening" },
      ],
      hiring_manager: [
        { id: "dashboard", i: "⬡", l: "Dashboard" },
        { id: "jobs", i: "◈", l: "My Openings" },
        { id: "pipeline", i: "⧉", l: "Pipeline" },
        { id: "interviews", i: "◷", l: "Interviews" },
        { id: "offers", i: "◆", l: "Offers" },
      ],
      interviewer: [
        { id: "dashboard", i: "⬡", l: "Dashboard" },
        { id: "interviews", i: "◷", l: "My Interviews" },
      ],
      candidate: [
        { id: "dashboard", i: "⬡", l: "My Dashboard" },
        { id: "job_search", i: "🔍", l: "Find Jobs" },
        { id: "my_applications", i: "◈", l: "Applications" },
        { id: "my_interviews", i: "◷", l: "My Interviews" },
        { id: "my_offers", i: "◆", l: "My Offers" },
        { id: "my_documents", i: "⊟", l: "Documents" },
      ],
    };

    const items = useMemo(() => NAV[user.role] || [], [user.role]);
    const rc = ROLE_COLOR[user.role] || C.blue;

    return (
      <div
        style={{
          width: collapsed ? 60 : 216,
          background: C.surface,
          borderRight: `1px solid ${C.border}`,
          display: "flex",
          flexDirection: "column",
          height: "100vh",
          transition: "width .3s ease",
          position: "fixed",
          left: 0,
          top: 0,
          zIndex: 100,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            padding: collapsed ? "18px 12px" : "18px",
            borderBottom: `1px solid ${C.border}`,
            display: "flex",
            alignItems: "center",
            gap: 9,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 7,
              background: `linear-gradient(135deg,${C.primary},#f97316)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 15,
              flexShrink: 0,
            }}
          >
            ◈
          </div>
          {!collapsed && (
            <span
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: C.text,
                letterSpacing: "-.02em",
                whiteSpace: "nowrap",
              }}
            >
              {logoText}
            </span>
          )}
        </div>
        <nav style={{ flex: 1, padding: "10px 8px", overflowY: "auto" }}>
          {items.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                title={collapsed ? item.l : ""}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  padding: collapsed ? "9px 12px" : "9px 11px",
                  borderRadius: 8,
                  marginBottom: 2,
                  border: "none",
                  cursor: "pointer",
                  textAlign: "left",
                  background: active ? `${rc}18` : "transparent",
                  color: active ? rc : C.textMid,
                  fontFamily: "'Outfit',sans-serif",
                  fontWeight: active ? 600 : 400,
                  fontSize: 12,
                  transition: "all .15s",
                  borderLeft: active
                    ? `2px solid ${rc}`
                    : "2px solid transparent",
                }}
                onMouseEnter={(e) => {
                  if (!active)
                    e.currentTarget.style.background = "rgba(255,255,255,.04)";
                }}
                onMouseLeave={(e) => {
                  if (!active) e.currentTarget.style.background = "transparent";
                }}
              >
                <span
                  style={{
                    fontSize: 15,
                    flexShrink: 0,
                    width: 18,
                    textAlign: "center",
                  }}
                >
                  {item.i}
                </span>
                {!collapsed && (
                  <span
                    style={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {item.l}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div
          style={{
            padding: collapsed ? "10px 8px" : "14px 12px",
            borderTop: `1px solid ${C.border}`,
          }}
        >
          {!collapsed && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                marginBottom: 10,
              }}
            >
              <Avatar initials={user.avatar} size={32} color={rc} />
              <div style={{ overflow: "hidden" }}>
                <div
                  style={{
                    color: C.text,
                    fontSize: 12,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {user.name}
                </div>
                <div
                  style={{
                    color: rc,
                    fontSize: 9,
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: ".06em",
                  }}
                >
                  {ROLE_LABEL[user.role]}
                </div>
              </div>
            </div>
          )}
          <div style={{ display: "flex", gap: 5 }}>
            <button
              onClick={() => setCollapsed(!collapsed)}
              style={{
                flex: collapsed ? 1 : 0,
                padding: "6px 9px",
                borderRadius: 6,
                background: "rgba(255,255,255,.04)",
                border: `1px solid ${C.border}`,
                color: C.textMid,
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              {collapsed ? "→" : "←"}
            </button>
            {!collapsed && (
              <button
                onClick={onLogout}
                style={{
                  flex: 1,
                  padding: "6px 10px",
                  borderRadius: 6,
                  background: C.redBg,
                  border: `1px solid rgba(239,68,68,.2)`,
                  color: C.red,
                  cursor: "pointer",
                  fontSize: 11,
                  fontFamily: "'Outfit',sans-serif",
                  fontWeight: 500,
                }}
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </div>
    );
  },
);

export default Sidebar;
