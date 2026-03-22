import React, { memo, useEffect, useMemo, useState } from "react";
import db from "../../api.js";
import { C } from "../../constants/colors.js";
import { fmtDate, stageColor } from "../../utils/helpers.js";
import {
  Avatar,
  Badge,
  Card,
  DataTable,
  Header,
  Spinner,
  Stat,
} from "../../components/ui/index.js";

const RecruiterDashboard = memo(() => {
  const [cands, setCands] = useState([]);
  const [ivs, setIvs] = useState([]);

  useEffect(() => {
    (async () => {
      const [c, i] = await Promise.all([
        db.getCandidates(),
        db.getInterviews(),
      ]);
      setCands(c);
      setIvs(i);
    })();
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const activePipeline = useMemo(
    () => cands.filter((c) => !["Hired", "Rejected"].includes(c.stage)),
    [cands],
  );
  const todayIvs = useMemo(
    () => ivs.filter((i) => i.date === today),
    [ivs, today],
  );
  const pendingFeedback = useMemo(
    () => ivs.filter((i) => i.status === "Pending Feedback"),
    [ivs],
  );
  const offerStage = useMemo(
    () => cands.filter((c) => c.stage === "Offer"),
    [cands],
  );

  if (!cands.length && !ivs.length)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );

  return (
    <div className="fade-in">
      <Header title="Recruiter Dashboard" subtitle="Your active pipeline" />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Active Pipeline"
          value={activePipeline.length}
          color={C.purple}
        />
        <Stat
          label="Today's Interviews"
          value={todayIvs.length}
          color={C.green}
        />
        <Stat
          label="Pending Feedback"
          value={pendingFeedback.length}
          color={C.primary}
        />
        <Stat label="In Offer Stage" value={offerStage.length} color={C.blue} />
      </div>
      <Card>
        <h3
          style={{
            color: C.text,
            fontSize: 14,
            fontWeight: 700,
            marginBottom: 14,
          }}
        >
          Candidates Requiring Action
        </h3>
        <DataTable
          columns={[
            {
              key: "name",
              label: "Candidate",
              render: (r) => (
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <Avatar initials={r.avatar} size={26} color={C.blue} />
                  <span>{r.name}</span>
                </div>
              ),
            },
            {
              key: "stage",
              label: "Stage",
              render: (r) => (
                <Badge label={r.stage} color={stageColor(r.stage)} />
              ),
            },
            {
              key: "score",
              label: "Score",
              render: (r) => (
                <span
                  style={{
                    fontFamily: C.mono,
                    color:
                      r.score >= 85
                        ? C.green
                        : r.score >= 70
                          ? C.primary
                          : C.red,
                  }}
                >
                  {r.score}%
                </span>
              ),
            },
            {
              key: "applied",
              label: "Applied",
              render: (r) => (
                <span
                  style={{ fontFamily: C.mono, fontSize: 11, color: C.textDim }}
                >
                  {fmtDate(r.applied)}
                </span>
              ),
            },
          ]}
          rows={cands.filter((c) =>
            ["Screening", "Interview"].includes(c.stage),
          )}
        />
      </Card>
    </div>
  );
});

export default RecruiterDashboard;
