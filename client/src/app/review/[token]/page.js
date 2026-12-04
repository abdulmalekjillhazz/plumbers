"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import api from "../../../lib/api";
import BrandLogo from "../../../components/BrandLogo";
import styles from "./invitation.module.css";

function reviewDestination(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function Invitation({ token, retry }) {
  const [result, setResult] = useState({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await api.get(`/review-requests/public/${encodeURIComponent(token)}`, { signal: controller.signal });
        const data = res.data?.data;
        const destination = reviewDestination(data?.reviewLink);
        if (!controller.signal.aborted) {
          setResult(destination ? { status: "ready", data, destination } : { status: "invalid" });
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setResult({ status: [404, 410].includes(err.response?.status) ? "invalid" : "offline" });
        }
      }
    }
    load();
    return () => controller.abort();
  }, [token]);

  if (result.status === "loading") return <p role="status">Opening your invitation…</p>;
  if (result.status === "offline") return (
    <>
      <h1>We couldn’t load your invitation.</h1>
      <p>Check your connection and try opening it again.</p>
      <button className={styles.action} onClick={retry}>Try again</button>
    </>
  );
  if (result.status === "invalid") return (
    <>
      <h1>This invitation is unavailable.</h1>
      <p>Ask the practice that sent it for a fresh review link.</p>
    </>
  );

  const { data, destination } = result;
  const hostname = destination.hostname;
  const google = /(^|\.)google\.(com|de)$/.test(hostname) || ["maps.app.goo.gl", "g.page"].includes(hostname);
  const directReview = hostname === "search.google.com" && destination.pathname === "/local/writereview";
  function recordClick() {
    const endpoint = api.getUri({ url: `/review-requests/public/${encodeURIComponent(token)}/click` });
    void fetch(endpoint, { method: "POST", keepalive: true, referrerPolicy: "no-referrer" }).catch(() => {});
  }

  return (
    <>
      <p className={styles.from}>An invitation from</p>
      <h1>{data.practiceName || "Your practice"}</h1>
      <div className={styles.message}>
        <p>{data.customerName ? `Hello ${data.customerName},` : "Hello,"}</p>
        <p>What went well? What could we do better? If you’d like to leave a review, we’d appreciate hearing about your experience.</p>
      </div>
      <a className={styles.action} href={destination.href} referrerPolicy="no-referrer" onClick={recordClick}>
        {directReview ? "Write a Google review" : google ? "Continue to Google" : "Continue to review site"}
        <span aria-hidden="true">→</span>
      </a>
      <p className={styles.destination}>Opens {hostname}</p>
      <details className={styles.details}>
        <summary>What happens when I continue?</summary>
        <p>You choose what to write on the next site. ReviewGrin records when this invitation is opened and when its link is followed. Opening it doesn’t publish a review.</p>
      </details>
    </>
  );
}

export default function PublicReviewLandingPage() {
  const { token } = useParams();
  const [attempt, setAttempt] = useState(0);
  return (
    <main className={styles.page}>
      <article className={styles.letter}>
        <header className={styles.brand}><BrandLogo size={30} /><span>ReviewGrin</span></header>
        <div className={styles.content}>
          <Invitation key={`${token}-${attempt}`} token={token} retry={() => setAttempt((n) => n + 1)} />
        </div>
      </article>
    </main>
  );
}
