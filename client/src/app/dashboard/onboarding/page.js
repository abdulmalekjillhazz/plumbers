"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "../../../store/authStore";
import api, { getApiErrorMessage } from "../../../lib/api";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Toast from "../../../components/ui/Toast";

export default function OnboardingPage() {
  const router = useRouter();
  const { user, organization, loading, fetchMe } = useAuthStore();

  const [step, setStep] = useState(1);
  const [practiceName, setPracticeName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [aiTone, setAiTone] = useState("Warm");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info" });

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
      return;
    }
    if (organization) {
      if (organization.onboardingCompleted) {
        router.replace("/dashboard");
        return;
      }
      // These editable fields are initialized from organization data fetched after mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPracticeName(organization.name || "");
      setPhone(organization.phone || "");
      setCity(organization.city || "");
      setStateCode(organization.state || "");
      if (organization.aiTone) setAiTone(organization.aiTone);
      if (organization.onboardingStep) setStep(organization.onboardingStep);
    }
  }, [user, organization, loading, router]);

  const handleSaveStep1 = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.patch("/onboarding/step", {
        step: 2,
        name: practiceName,
        phone,
        city,
        state: stateCode,
      });
      setStep(2);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleConnectGoogle = async () => {
    try {
      const res = await api.get("/google/auth-url");
      if (res.data?.data?.url) {
        window.location.href = res.data.data.url;
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    }
  };

  const handleCompleteOnboarding = async () => {
    try {
      setSaving(true);
      await api.patch("/onboarding/step", {
        step: 3,
        completed: true,
        aiTone,
      });
      await fetchMe();
      router.replace("/dashboard");
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
      setSaving(false);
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
    <div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117] px-4 py-12 flex items-center justify-center">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "info" })}
      />

      <div className="w-full max-w-xl bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#0FB5A6] flex items-center justify-center font-bold text-white">
              R
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-900 dark:text-white">
                Practice Setup
              </h1>
              <p className="text-[11px] text-slate-400">Step {Math.min(step, 3)} of 3</p>
            </div>
          </div>

          <Link href="/dashboard" className="text-xs font-semibold text-slate-400 hover:text-[#0FB5A6]">
            Skip for now →
          </Link>
        </div>

        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0FB5A6] transition-all duration-300"
            style={{ width: `${(Math.min(step, 3) / 3) * 100}%` }}
          />
        </div>

        {step === 1 && (
          <form onSubmit={handleSaveStep1} className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              1. Confirm Your Dental Practice Details
            </h2>
            <Input
              label="Practice Name"
              required
              value={practiceName}
              onChange={(e) => setPracticeName(e.target.value)}
              placeholder="Bright Smile Dental Studio"
            />
            <Input
              label="Office Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(512) 555-0199"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Austin"
              />
              <Input
                label="State"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                placeholder="TX"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" loading={saving}>
                Continue →
              </Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              2. Connect Google Business Profile
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Authorize ReviewPilot via official Google OAuth 2.0 to import verified reviews and publish replies directly from your dashboard. You can also connect later in Settings.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button variant="secondary" onClick={handleConnectGoogle}>
                Connect Google Business Profile
              </Button>
              <Button onClick={() => setStep(3)}>Next Step →</Button>
            </div>
          </div>
        )}

        {step >= 3 && (
          <div className="space-y-5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              3. Choose Default AI Reply Voice
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {["Warm", "Professional", "Friendly", "Concise"].map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setAiTone(tone)}
                  className={`py-3 px-4 rounded-2xl text-xs font-semibold border transition-all cursor-pointer ${
                    aiTone === tone
                      ? "border-[#0FB5A6] bg-[#ECFFFB] text-[#0FB5A6] dark:bg-[#0B1F25]"
                      : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {tone}
                </button>
              ))}
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="ghost" onClick={() => setStep(2)}>
                ← Back
              </Button>
              <Button onClick={handleCompleteOnboarding} loading={saving}>
                Finish & Go to Dashboard →
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
