import React, { memo, useEffect, useState } from "react";
import db from "../../api.js";
import { C } from "../../constants/colors.js";
import { PIPELINE_STAGES } from "../../constants/config.js";
import { fmtDate } from "../../utils/helpers.js";
import {
  Badge,
  Card,
  Header,
  Spinner,
  Stat,
} from "../../components/ui/index.js";

const CandidateDashboard = memo(({ user }) => {
  const [docs, setDocs] = useState([]);
  const [myCands, setMyCands] = useState([]);
  const [myIvs, setMyIvs] = useState([]);
  const [myOffers, setMyOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [allDocs, allCands, allIvs, allOffers] = await Promise.all([
        db.getDocuments(),
        db.getCandidates(),
        db.getInterviews(),
        db.getOffers(),
      ]);
      const myC = allCands.filter(
        (c) => c.email === user.email || c.name === user.name,
      );
      const myCIds = new Set(myC.map((c) => c.id));
      setDocs(
        allDocs.filter(
          (d) => d.candidateId === user.id || myCIds.has(d.candidateId),
        ),
      );
      setMyCands(myC);
      setMyIvs(allIvs.filter((iv) => myCIds.has(iv.candidateId)));
      setMyOffers(allOffers.filter((o) => myCIds.has(o.candidateId)));
      setLoading(false);
    })();
  }, [user.id, user.email, user.name]);

  if (loading)
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
        <Spinner />
      </div>
    );

  return (
    <div className="fade-in">
      <Header
        title={`Welcome back, ${user.name.split(" ")[0]} 👋`}
        subtitle="Your application snapshot"
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <Stat
          label="Applications"
          value={myCands.length}
          sub="Active applications"
          color={C.blue}
          icon="◈"
        />
        <Stat
          label="Interviews"
          value={myIvs.length}
          sub={`${myIvs.filter((i) => i.status === "Scheduled").length} upcoming`}
          color={C.green}
          icon="◷"
        />
        <Stat
          label="Documents"
          value={docs.length}
          sub="Uploaded files"
          color={C.cyan}
          icon="⊟"
        />
        <Stat
          label="Offers"
          value={myOffers.length}
          sub={myOffers.filter((o) => o.status === "Sent").length + " pending"}
          color={C.primary}
          icon="◆"
        />
      </div>

      {myCands.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {myCands.map((app) => {
            const stageIdx = PIPELINE_STAGES.indexOf(app.stage);
            return (
              <Card key={app.id}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: 14,
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div>
                    <div
                      style={{
                        color: C.textDim,
                        fontSize: 10,
                        marginBottom: 3,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                      }}
                    >
                      Application
                    </div>
                    <div
                      style={{ color: C.text, fontSize: 15, fontWeight: 700 }}
                    >
                      Applied {fmtDate(app.applied)}
                    </div>
                    <div
                      style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}
                    >
                      Source: {app.source}
                    </div>
                  </div>
                  <div
                    style={{ display: "flex", gap: 7, alignItems: "center" }}
                  >
                    <Badge label={app.stage} color="blue" />
                    <Badge
                      label={`${app.score}% match`}
                      color={app.score >= 85 ? "green" : "amber"}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card style={{ textAlign: "center", padding: "40px 20px" }}>
          <div style={{ fontSize: 38, marginBottom: 12, opacity: 0.2 }}>◈</div>
          <div
            style={{
              color: C.textMid,
              fontSize: 15,
              fontWeight: 600,
              marginBottom: 6,
            }}
          >
            No applications yet
          </div>
          <div style={{ color: C.textDim, fontSize: 12 }}>
            Your applications will appear here once a recruiter creates your
            profile
          </div>
        </Card>
      )}
    </div>
  );
});

export default CandidateDashboard;
