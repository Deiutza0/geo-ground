import { useEffect, useState } from "react";
import { fetchSiteTimeline } from "../../api/endpoints.js";

// Încarcă seria de timp a unei parcele; `loading` e true cât timp rezultatul aparține altei parcele.
export default function useTimeline(siteId) {
  const [state, setState] = useState({ siteId: null, points: [], source: "" });

  useEffect(() => {
    if (!siteId) return undefined;
    let alive = true;
    fetchSiteTimeline(siteId).then(({ data, source }) => {
      if (alive) setState({ siteId, points: data, source });
    });
    return () => {
      alive = false;
    };
  }, [siteId]);

  const loading = Boolean(siteId) && state.siteId !== siteId;
  return { points: loading ? [] : state.points, source: state.source, loading };
}
