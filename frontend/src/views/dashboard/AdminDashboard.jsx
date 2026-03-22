import React, { memo, useEffect, useState } from "react";
import db from "../../api.js";
import { C } from "../../constants/colors.js";
import { PIPELINE_STAGES } from "../../constants/config.js";
import { fmtTs } from "../../utils/helpers.js";
import {
  Badge,
  Card,
  Header,
  Spinner,
  Stat,
} from "../../components/ui/index.js";

const AdminDashboard = memo(() => {
  const [stats, setStats] = useState(null);
  const [cands, setCands] = useState([]);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    (async () => {
      const [s, c, al] = await Promise.all([
        db.stats(),
        db.getCandidates(),
        db.getAuditLog(),
      ]);
      setStats(s);
      setCands(c);
      setLogs(al);
    })();
  }, []);

  if (!stats)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );

  return (
    <div className="fade-in">
      <Header title="Admin Dashboard" subtitle="Full system overview" />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Total Jobs"
          value={stats.jobs}
          sub={`${cands.length} candidates`}
          color={C.blue}
          icon="◈"
        />
        <Stat
          label="Candidates"
          value={stats.candidates}
          sub="Across all jobs"
          color={C.purple}
          icon="◉"
        />
        <Stat
          label="Interviews"
          value={stats.interviews}
          sub="Scheduled & completed"
          color={C.green}
          icon="◷"
        />
        <Stat
          label="Offers"
          value={stats.offers}
          sub="Active offers"
          color={C.primary}
          icon="◆"
        />
        <Stat
          label="Documents"
          value={stats.documents}
          sub="Candidate files"
          color={C.cyan}
          icon="⊟"
        />
        <Stat
          label="Audit Events"
          value={stats.auditLogs}
          sub="DB operations logged"
          color={C.textMid}
          icon="📋"
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <Card>
          <h3
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 14,
            }}
          >
            Pipeline Overview
          </h3>
          {PIPELINE_STAGES.map((stage) => {
            const count = cands.filter((c) => c.stage === stage).length;
            const pct = cands.length
              ? Math.round((count / cands.length) * 100)
              : 0;
            return (
              <div key={stage} style={{ marginBottom: 11 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 4,
                  }}
                >
                  <span style={{ color: C.textMid, fontSize: 12 }}>
                    {stage}
                  </span>
                  <span
                    style={{ color: C.text, fontSize: 12, fontFamily: C.mono }}
                  >
                    {count}
                  </span>
                </div>
                <div
                  style={{
                    height: 4,
                    background: C.border,
                    borderRadius: 4,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${pct * 2.5}%`,
                      maxWidth: "100%",
                      background: `linear-gradient(90deg,${C.primary},${C.blue})`,
                      borderRadius: 4,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </Card>
        <Card>
          <h3
            style={{
              color: C.text,
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 14,
            }}
          >
            Recent DB Activity
          </h3>
          {logs.slice(0, 6).map((l, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                gap: 9,
                marginBottom: 12,
                alignItems: "flex-start",
              }}
            >
              <Badge
                label={l.action}
                color={
                  l.action === "DELETE"
                    ? "red"
                    : l.action === "INSERT"
                      ? "green"
                      : l.action === "RESET"
                        ? "amber"
                        : "blue"
                }
              />
              <div>
                <div style={{ color: C.text, fontSize: 11, lineHeight: 1.5 }}>
                  {l.detail}
                </div>
                <div
                  style={{
                    color: C.textDim,
                    fontSize: 10,
                    marginTop: 1,
                    fontFamily: C.mono,
                  }}
                >
                  {fmtTs(l.ts)}
                </div>
              </div>
            </div>
          ))}
          {logs.length === 0 && (
            <div
              style={{
                color: C.textDim,
                fontSize: 12,
                textAlign: "center",
                paddingTop: 20,
              }}
            >
              No activity yet
            </div>
          )}
          <div
            style={{
              color: C.textDim,
              fontSize: 10,
              marginTop: 8,
              fontFamily: C.mono,
              textAlign: "right",
            }}
          >
            Audit log runs in background
          </div>
        </Card>
      </div>
    </div>
  );
});

export default AdminDashboard;
