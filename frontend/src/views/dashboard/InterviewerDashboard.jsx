import React, { memo, useCallback, useEffect, useMemo, useState } from "react";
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
import { statusColor } from "../../utils/helpers.js";

const InterviewerDashboard = memo(({ user }) => {
  const [ivs, setIvs] = useState([]);
  const [cands, setCands] = useState([]);

  useEffect(() => {
    (async () => {
      const [i, c] = await Promise.all([
        db.getInterviews(),
        db.getCandidates(),
      ]);
      setIvs(i.filter((x) => x.interviewerIds.includes(user.id)));
      setCands(c);
    })();
  }, [user.id]);

  const candsMap = useMemo(() => new Map(cands.map((c) => [c.id, c])), [cands]);
  const getCandName = useCallback(
    (id) => candsMap.get(id)?.name || id,
    [candsMap],
  );
  const getCandAvatar = useCallback(
    (id) => candsMap.get(id)?.avatar || "?",
    [candsMap],
  );

  return (
    <div className="fade-in">
      <Header
        title="My Interview Dashboard"
        subtitle={`Welcome, ${user.name}`}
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
          label="Upcoming"
          value={ivs.filter((i) => i.status === "Scheduled").length}
          color={C.blue}
        />
        <Stat
          label="Pending Feedback"
          value={ivs.filter((i) => i.status === "Pending Feedback").length}
          color={C.primary}
        />
        <Stat
          label="Completed"
          value={ivs.filter((i) => i.status === "Completed").length}
          color={C.green}
        />
      </div>
      <Card>
        <DataTable
          columns={[
            {
              key: "candidateId",
              label: "Candidate",
              render: (r) => (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Avatar
                    initials={getCandAvatar(r.candidateId)}
                    size={26}
                    color={C.green}
                  />
                  <span style={{ color: C.text, fontWeight: 600 }}>
                    {getCandName(r.candidateId)}
                  </span>
                </div>
              ),
            },
            { key: "type", label: "Type" },
            {
              key: "date",
              label: "Date/Time",
              render: (r) => (
                <span style={{ fontFamily: C.mono, fontSize: 11 }}>
                  {r.date} · {r.time}
                </span>
              ),
            },
            {
              key: "status",
              label: "Status",
              render: (r) => (
                <Badge label={r.status} color={statusColor(r.status)} />
              ),
            },
            {
              key: "rating",
              label: "Rating",
              render: (r) =>
                r.rating ? (
                  <span style={{ color: C.primary, fontFamily: C.mono }}>
                    {"★".repeat(r.rating)}
                    {"☆".repeat(5 - r.rating)}
                  </span>
                ) : (
                  <span style={{ color: C.textDim, fontSize: 11 }}>—</span>
                ),
            },
          ]}
          rows={ivs}
        />
      </Card>
    </div>
  );
});

export default InterviewerDashboard;
