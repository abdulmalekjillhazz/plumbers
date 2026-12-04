"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import api, { getApiErrorMessage } from "../../../lib/api";
import Button from "../../../components/ui/Button";
import BrandLogo from "../../../components/BrandLogo";

export default function PublicReviewLandingPage() {
  const params = useParams();
  const token = params?.token;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [invitation, setInvitation] = useState(null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (!token) return;
    const loadInvitation = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/review-requests/public/${token}`);
        setInvitation(res.data?.data || null);
      } catch (err) {
        setError(getApiErrorMessage(err, "This review invitation link is invalid or has expired."));
      } finally {
        setLoading(false);
      }
    };
    loadInvitation();
  }, [token]);

  const handleLeaveReview = async () => {
    if (!token || !invitation?.reviewLink) return;
    try {
      setRedirecting(true);
      const res = await api.post(`/review-requests/public/${token}/click`);
      window.location.href = res.data?.reviewLink || invitation.reviewLink;
    } catch {
      window.location.href = invitation.reviewLink;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7FAFD] dark:bg-[#0D1117]">
        <div className="h-8 w-8 border-3 border-[#0FB5A6]/20 border-t-[#0FB5A6] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7FAFD] dark:bg-[#0D1117] px-4 py-12">
      <div className="w-full max-w-md bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-xl text-center space-y-5">
        <div className="flex justify-center">
          <BrandLogo size={40} />
        </div>
        {error ? (
          <>
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 text-xl">
              !
            </div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Invitation Unavailable
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {error}
            </p>
          </>
        ) : (
          <>
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0FB5A6]/15 text-[#0FB5A6] text-2xl">
              ★
            </div>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">
              Thank You, {invitation?.customerName || "Valued Patient"}!
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Your honest feedback helps{" "}
              <strong className="text-slate-900 dark:text-white">
                {invitation?.practiceName || "our dental practice"}
              </strong>{" "}
              continue improving patient care and helps others in our community find us on Google.
            </p>
            <div className="pt-2">
              <Button size="lg" loading={redirecting} onClick={handleLeaveReview} className="w-full">
                Share Your Honest Review on Google →
              </Button>
            </div>
            <p className="text-[11px] text-slate-400">
              Takes less than 30 seconds on Google Maps.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
