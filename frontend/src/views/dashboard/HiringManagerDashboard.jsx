import React, { memo, useEffect, useMemo, useState } from "react";
import db from "../../api.js";
import { C } from "../../constants/colors.js";
import {
  Avatar,
  Badge,
  Card,
  DataTable,
  Header,
  Spinner,
  Stat,
} from "../../components/ui/index.js";
import { stageColor } from "../../utils/helpers.js";

const HiringManagerDashboard = memo(() => {
  const [cands, setCands] = useState([]);
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    Promise.all([db.getCandidates(), db.getJobs()]).then(([c, j]) => {
      setCands(c);
      setJobs(j);
    });
  }, []);

  const shortlisted = useMemo(
    () => cands.filter((c) => ["Interview", "Offer"].includes(c.stage)),
    [cands],
  );
  const openJobs = useMemo(
    () => jobs.filter((j) => j.status === "published"),
    [jobs],
  );

  if (!cands.length)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );

  return (
    <div className="fade-in">
      <Header
        title="Hiring Manager Dashboard"
        subtitle="Your department's recruitment snapshot"
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Open Roles"
          value={openJobs.length}
          sub="Published jobs"
          color={C.blue}
        />
        <Stat
          label="Shortlisted"
          value={shortlisted.length}
          sub="Interview + Offer"
          color={C.purple}
        />
        <Stat
          label="Offers to Approve"
          value={cands.filter((c) => c.stage === "Offer").length}
          color={C.primary}
        />
        <Stat
          label="Hired (Total)"
          value={cands.filter((c) => c.stage === "Hired").length}
          color={C.green}
        />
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
          Candidates Needing Review
        </h3>
        <DataTable
          columns={[
            {
              key: "name",
              label: "Candidate",
              render: (r) => (
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <Avatar initials={r.avatar} size={26} color={C.purple} />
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
              label: "AI Score",
              render: (r) => (
                <span style={{ fontFamily: C.mono, color: C.green }}>
                  {r.score}%
                </span>
              ),
            },
          ]}
          rows={shortlisted}
        />
      </Card>
    </div>
  );
});

export default HiringManagerDashboard;
