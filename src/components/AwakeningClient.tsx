"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Loader2,
  Radar,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { RadarChartCard } from "@/components/RadarChartCard";
import type { ClientHydratedProfile } from "@/lib/clientTypes";
import { useHudStore } from "@/store/useHudStore";

type Step = 1 | 2 | 3;

interface OnboardingProfileResponse {
  profile: ClientHydratedProfile;
}

interface AssessmentQuestion {
  questionId: string;
  focusSkillId: string;
  difficulty: "easy" | "medium" | "hard";
  question: string;
  options: string[];
  targetTimeSec: number;
  rationale: string;
}

interface AssessmentStartResponse {
  userId: string;
  domain: AssessmentQuestion["focusSkillId"] extends string ? string : string;
  aiMode: "simulated" | "live";
  summary: string;
  difficultyMix: string;
  questions: AssessmentQuestion[];
}

interface AssessmentSubmitResponse {
  attemptId: string;
  comprehension: {
    comprehensionRate: number;
    avgEffectiveTimeSec: number;
    pacingMultiplier: number;
  };
  xp: { awardedXp: number; level: number; rank: string };
  replanned: boolean;
  profile: ClientHydratedProfile;
}

const SKILLS = [
  { id: "python", name: "Python" },
  { id: "javascript-typescript", name: "JavaScript & TypeScript" },
  { id: "react-nextjs", name: "React & Next.js" },
  { id: "nodejs-apis", name: "Node.js & APIs" },
  { id: "sql-databases", name: "SQL & Databases" },
  { id: "data-structures-algorithms", name: "DSA" },
  { id: "system-design", name: "System Design" },
  { id: "git-collaboration", name: "Git & Collaboration" },
  { id: "machine-learning", name: "Machine Learning" },
  { id: "deep-learning", name: "Deep Learning" },
  { id: "llm-rag-agents", name: "LLM/RAG/Agents" },
  { id: "mlops-deployment", name: "MLOps" },
  { id: "data-analysis", name: "Data Analysis" },
  { id: "data-visualization", name: "Data Visualization" },
  { id: "statistics-experimentation", name: "Statistics" },
  { id: "cloud-fundamentals", name: "Cloud Fundamentals" },
  { id: "devops-cicd", name: "DevOps & CI/CD" },
  { id: "docker-containers", name: "Docker & Containers" },
  { id: "cybersecurity-fundamentals", name: "Cybersecurity" },
  { id: "uiux-design", name: "UI/UX Design" },
  { id: "figma-prototyping", name: "Figma & Prototyping" },
  { id: "product-thinking", name: "Product Thinking" },
] as const;

const INTERESTS = [
  "AI/ML",
  "Web Development",
  "Data Science",
  "Cloud/DevOps",
  "Cybersecurity",
  "UI/UX Design",
  "Product",
  "Mobile",
  "Systems",
  "Freelance",
];

const TRACKS = [
  { id: "track-job-now-upskill", name: "Job Now + Upskill" },
  { id: "track-internship-to-ppo", name: "Internship to PPO" },
  { id: "track-gate-mtech-funded", name: "GATE + M.Tech (Funded)" },
  { id: "track-ms-abroad-scholarship", name: "MS Abroad with Scholarship" },
  { id: "track-freelance-indie-studio", name: "Freelance / Indie Studio" },
];

const DOMAINS = [
  { id: "python_ai", label: "Python / AI" },
  { id: "fullstack_web", label: "Full-stack Web" },
  { id: "data_math", label: "Data / Math" },
  { id: "uiux_design", label: "UI/UX Design" },
  { id: "cs_systems", label: "CS Systems" },
  { id: "cloud_devops", label: "Cloud / DevOps" },
] as const;

const DEFAULT_SELF_RATINGS = Object.fromEntries(SKILLS.map((s) => [s.id, 45])) as Record<string, number>;

function credibilityPreview(issuer: string, status: string): { tier: string; score: string } {
  const i = issuer.toLowerCase();
  if (status === "pending") return { tier: "Tier 0.3", score: "Pending verification" };
  if (/aws|google|microsoft|coursera|nptel|ibm|meta|oracle|deeplearning/.test(i)) {
    return { tier: "Tier 1.0", score: "High credibility" };
  }
  if (status === "verified") return { tier: "Tier 0.7", score: "Verified issuer" };
  return { tier: "Tier 0.3", score: "Self-declared" };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Request failed: ${res.status}`);
  return data;
}

export function AwakeningClient() {
  const hydratedProfile = useHudStore((s) => s.hydratedProfile);
  const demoPersonas = useHudStore((s) => s.demoPersonas);
  const initialize = useHudStore((s) => s.initialize);
  const refreshProfile = useHudStore((s) => s.refreshProfile);

  const [step, setStep] = useState<Step>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeUserId, setActiveUserId] = useState<string | null>(null);

  const [profileForm, setProfileForm] = useState({
    name: "",
    educationLevel: "Undergraduate",
    degree: "",
    yearOfStudy: 3,
    weeklyHours: 10,
    targetWeeks: 24,
    learningStyle: "Mixed",
    motivationIntensity: "Standard" as "Gentle" | "Standard" | "Hardcore",
    financialBand: "Low" as "Free" | "Low" | "Medium" | "High",
    riskTolerance: "medium" as "low" | "medium" | "high",
    preferredTrackId: "track-job-now-upskill",
  });

  const [interests, setInterests] = useState<string[]>(["AI/ML"]);
  const [careerGoal, setCareerGoal] = useState("");
  const [notSure, setNotSure] = useState(false);
  const [selfRatings, setSelfRatings] = useState<Record<string, number>>(DEFAULT_SELF_RATINGS);
  const [courses, setCourses] = useState([
    { title: "Grade 8 Drawing", category: "design", stageLabel: "School", yearTaken: 2018, notes: "Early visual creativity signal." },
  ]);
  const [certificates, setCertificates] = useState([
    { title: "", issuer: "", yearEarned: 2025, url: "", skills: ["python"] as string[], verificationStatus: "self-declared" as "verified" | "self-declared" | "pending" },
  ]);

  const [domain, setDomain] = useState<(typeof DOMAINS)[number]["id"]>("python_ai");
  const [assessment, setAssessment] = useState<AssessmentStartResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, { selectedIndex: number; timeSec: number }>>({});
  const [qIndex, setQIndex] = useState(0);
  const [qStart, setQStart] = useState<number>(Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<AssessmentSubmitResponse | null>(null);

  useEffect(() => { void initialize(); }, [initialize]);
  useEffect(() => {
    if (hydratedProfile?.profile.id) setActiveUserId(hydratedProfile.profile.id);
  }, [hydratedProfile?.profile.id]);

  useEffect(() => {
    if (step !== 3 || !assessment) return;
    setQStart(Date.now());
    const t = window.setInterval(() => setElapsed(Math.floor((Date.now() - qStart) / 1000)), 250);
    return () => window.clearInterval(t);
  }, [step, assessment, qIndex, qStart]);

  const currentQuestion = assessment?.questions[qIndex];
  const canStartAssessment = Boolean(activeUserId || hydratedProfile?.profile.id);
  const seededPersonas = demoPersonas.filter((p) => p.isDemoPersona);

  const calibrationGaps = useMemo(() => {
    const skills = result?.profile.skillScores ?? hydratedProfile?.skillScores ?? [];
    return [...skills]
      .filter((s) => s.calibrationGap !== 0)
      .sort((a, b) => Math.abs(b.calibrationGap) - Math.abs(a.calibrationGap))
      .slice(0, 4);
  }, [result?.profile.skillScores, hydratedProfile?.skillScores]);

  const jumpToReassessment = async (personaKey: string) => {
    setError(null);
    setBusy(true);
    try {
      const profile = await refreshProfile({ personaKey });
      if (profile?.profile.id) setActiveUserId(profile.profile.id);
      setStep(3);
      setResult(null);
      setAssessment(null);
      setAnswers({});
      setQIndex(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load persona");
    } finally {
      setBusy(false);
    }
  };

  const submitOnboarding = async () => {
    setError(null);
    if (!profileForm.name.trim() || !profileForm.degree.trim()) {
      setError("Name and degree are required.");
      return;
    }
    if (interests.length === 0) { setError("Select at least one interest."); return; }
    const finalGoal = notSure ? "Not sure - exploring career options" : careerGoal.trim();
    if (!finalGoal) { setError("Career goal is required (or choose Not sure)."); return; }

    setBusy(true);
    try {
      const payload = {
        name: profileForm.name.trim(),
        educationLevel: profileForm.educationLevel,
        degree: profileForm.degree.trim(),
        yearOfStudy: Number(profileForm.yearOfStudy),
        careerGoal: finalGoal,
        interests,
        preferredTrackId: profileForm.preferredTrackId,
        weeklyHours: Number(profileForm.weeklyHours),
        targetWeeks: Number(profileForm.targetWeeks),
        learningStyle: profileForm.learningStyle,
        financialBand: profileForm.financialBand,
        riskTolerance: profileForm.riskTolerance,
        locationPref: "India",
        remotePref: true,
        motivationIntensity: profileForm.motivationIntensity,
        targetRoleId: null,
        selfRatings,
        certificates: certificates
          .filter((c) => c.title.trim() && c.issuer.trim() && c.skills.length > 0)
          .map((c) => ({
            title: c.title.trim(),
            issuer: c.issuer.trim(),
            yearEarned: Number(c.yearEarned),
            ...(c.url.trim() ? { url: c.url.trim() } : {}),
            skills: c.skills,
            verificationStatus: c.verificationStatus,
          })),
        pastCourses: courses.filter((c) => c.title.trim() && c.category.trim()).map((c) => ({
          ...c,
          yearTaken: Number(c.yearTaken),
        })),
      };
      const data = await postJson<OnboardingProfileResponse>("/api/profile/onboarding", payload);
      setActiveUserId(data.profile.profile.id);
      await refreshProfile({ userId: data.profile.profile.id, silent: true });
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Onboarding failed");
    } finally {
      setBusy(false);
    }
  };

  const startAssessment = async () => {
    const userId = activeUserId ?? hydratedProfile?.profile.id;
    if (!userId) { setError("No active profile. Complete Step 1/2 or select a persona."); return; }
    setError(null);
    setBusy(true);
    try {
      const data = await postJson<AssessmentStartResponse>("/api/assessment/start", {
        userId,
        domain,
        count: 6,
      });
      setAssessment(data);
      setAnswers({});
      setQIndex(0);
      setResult(null);
      setQStart(Date.now());
      setElapsed(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start assessment");
    } finally {
      setBusy(false);
    }
  };

  const pickAnswer = (selectedIndex: number) => {
    if (!currentQuestion) return;
    const timeSec = Math.max(1, Math.floor((Date.now() - qStart) / 1000));
    setAnswers((prev) => ({ ...prev, [currentQuestion.questionId]: { selectedIndex, timeSec } }));
  };

  const nextQuestion = () => {
    if (!assessment) return;
    if (qIndex < assessment.questions.length - 1) {
      setQIndex((i) => i + 1);
      setQStart(Date.now());
      setElapsed(0);
    }
  };

  const submitAssessment = async () => {
    const userId = activeUserId ?? hydratedProfile?.profile.id;
    if (!userId || !assessment) return;
    const unanswered = assessment.questions.filter((q) => !answers[q.questionId]);
    if (unanswered.length) { setError(`Answer all questions (${unanswered.length} remaining).`); return; }
    setBusy(true);
    setError(null);
    try {
      const payload = {
        userId,
        answers: assessment.questions.map((q) => ({
          questionId: q.questionId,
          selectedIndex: answers[q.questionId].selectedIndex,
          timeSec: answers[q.questionId].timeSec,
        })),
      };
      const data = await postJson<AssessmentSubmitResponse>("/api/assessment/submit", payload);
      setResult(data);
      await refreshProfile({ userId, silent: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Assessment submission failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="hud-panel-strong hud-scanlines p-6 sm:p-8">
        <span className="hud-corner hud-corner-tl" />
        <span className="hud-corner hud-corner-br" />
        <p className="hud-label">Module 01 · Awakening</p>
        <h1 className="hud-glow-text mt-2 text-4xl font-bold tracking-tight text-slate-50">Awakening Wizard</h1>
        <p className="hud-muted mt-3 max-w-3xl">Calibrate identity, collect evidence, and run the adaptive placement diagnostic.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {[1, 2, 3].map((s) => (
            <button key={s} type="button" onClick={() => setStep(s as Step)} className={`hud-chip ${step === s ? "border-cyan/50 text-cyan" : ""}`}>
              Step {s}
            </button>
          ))}
          <span className="hud-chip border-violet/30 text-violet-100">Seeded personas can jump to Step 3</span>
        </div>
      </section>

      {error ? <div className="hud-panel border-amber/30 p-3 text-sm text-amber">{error}</div> : null}

      {step === 1 ? (
        <section className="hud-panel p-5 sm:p-6 space-y-5">
          <p className="hud-label">Step 1 · Identity & Constraints</p>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm">Name<input className="hud-input mt-1" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} /></label>
            <label className="text-sm">Education level<input className="hud-input mt-1" value={profileForm.educationLevel} onChange={(e) => setProfileForm({ ...profileForm, educationLevel: e.target.value })} /></label>
            <label className="text-sm">Degree<input className="hud-input mt-1" value={profileForm.degree} onChange={(e) => setProfileForm({ ...profileForm, degree: e.target.value })} /></label>
            <label className="text-sm">Year of study<input className="hud-input mt-1" type="number" min={0} max={10} value={profileForm.yearOfStudy} onChange={(e) => setProfileForm({ ...profileForm, yearOfStudy: Number(e.target.value) })} /></label>
            <label className="text-sm">Target weeks<input className="hud-input mt-1" type="number" min={1} max={104} value={profileForm.targetWeeks} onChange={(e) => setProfileForm({ ...profileForm, targetWeeks: Number(e.target.value) })} /></label>
            <label className="text-sm">Learning style
              <select className="hud-select mt-1" value={profileForm.learningStyle} onChange={(e) => setProfileForm({ ...profileForm, learningStyle: e.target.value })}>
                {["Mixed", "Visual", "Reading", "Hands-on", "Video"].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label className="text-sm">Motivation intensity
              <select className="hud-select mt-1" value={profileForm.motivationIntensity} onChange={(e) => setProfileForm({ ...profileForm, motivationIntensity: e.target.value as "Gentle" | "Standard" | "Hardcore" })}>
                {["Gentle", "Standard", "Hardcore"].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label className="text-sm">Preferred track
              <select className="hud-select mt-1" value={profileForm.preferredTrackId} onChange={(e) => setProfileForm({ ...profileForm, preferredTrackId: e.target.value })}>
                {TRACKS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="text-sm">Financial band (optional, coarse)
              <select className="hud-select mt-1" value={profileForm.financialBand} onChange={(e) => setProfileForm({ ...profileForm, financialBand: e.target.value as "Free" | "Low" | "Medium" | "High" })}>
                {["Free", "Low", "Medium", "High"].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label className="text-sm">Risk tolerance (optional)
              <select className="hud-select mt-1" value={profileForm.riskTolerance} onChange={(e) => setProfileForm({ ...profileForm, riskTolerance: e.target.value as "low" | "medium" | "high" })}>
                {["low", "medium", "high"].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-medium">Weekly hours: <span className="text-cyan">{profileForm.weeklyHours}h</span></label>
              {profileForm.weeklyHours > 35 ? <span className="hud-chip border-amber/40 text-amber"><ShieldAlert className="h-3.5 w-3.5" />Above 35h - burnout risk</span> : null}
            </div>
            <input className="mt-3 w-full accent-cyan-400" type="range" min={1} max={60} value={profileForm.weeklyHours} onChange={(e) => setProfileForm({ ...profileForm, weeklyHours: Number(e.target.value) })} />
            <p className="mt-2 text-xs text-slate-400">Warning triggers above 35h/week. The planner caps sustainable pacing at 35h.</p>
          </div>
          <div className="flex justify-end">
            <button type="button" className="hud-button" onClick={() => setStep(2)}>Continue to Evidence <ChevronRight className="h-4 w-4" /></button>
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="hud-panel p-5 sm:p-6 space-y-6">
          <p className="hud-label">Step 2 · Evidence & Intent</p>
          <div>
            <p className="mb-2 text-sm font-medium">Interests (multi-select)</p>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((interest) => {
                const active = interests.includes(interest);
                return (
                  <button key={interest} type="button" className={`hud-chip ${active ? "border-cyan/50 text-cyan" : ""}`} onClick={() => setInterests((prev) => active ? prev.filter((i) => i !== interest) : [...prev, interest])}>
                    {interest}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm">Career goal
              <input className="hud-input mt-1" disabled={notSure} value={careerGoal} onChange={(e) => setCareerGoal(e.target.value)} placeholder="e.g. Become an AI Engineer" />
            </label>
            <label className="flex items-center gap-2 text-sm mt-6">
              <input type="checkbox" checked={notSure} onChange={(e) => setNotSure(e.target.checked)} />
              Not sure - use discovery mode
            </label>
          </div>

          <div>
            <p className="mb-3 text-sm font-medium">Self-rated skills</p>
            <div className="grid gap-3 md:grid-cols-2">
              {SKILLS.map((skill) => (
                <label key={skill.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs">
                  <div className="mb-1 flex justify-between"><span>{skill.name}</span><span className="text-cyan">{selfRatings[skill.id]}</span></div>
                  <input className="w-full accent-cyan-400" type="range" min={0} max={100} value={selfRatings[skill.id]} onChange={(e) => setSelfRatings((prev) => ({ ...prev, [skill.id]: Number(e.target.value) }))} />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between"><p className="text-sm font-medium">Past & Unrelated Courses</p><button type="button" className="hud-button" onClick={() => setCourses((p) => [...p, { title: "", category: "design", stageLabel: "School", yearTaken: 2020, notes: "" }])}>Add course</button></div>
            {courses.map((course, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg border border-white/10 p-3 md:grid-cols-5">
                <input className="hud-input md:col-span-2" placeholder="Title (e.g. Grade 8 drawing)" value={course.title} onChange={(e) => setCourses((p) => p.map((c, i) => i === idx ? { ...c, title: e.target.value } : c))} />
                <input className="hud-input" placeholder="Category" value={course.category} onChange={(e) => setCourses((p) => p.map((c, i) => i === idx ? { ...c, category: e.target.value } : c))} />
                <input className="hud-input" placeholder="Stage" value={course.stageLabel} onChange={(e) => setCourses((p) => p.map((c, i) => i === idx ? { ...c, stageLabel: e.target.value } : c))} />
                <input className="hud-input" type="number" value={course.yearTaken} onChange={(e) => setCourses((p) => p.map((c, i) => i === idx ? { ...c, yearTaken: Number(e.target.value) } : c))} />
                <input className="hud-input md:col-span-5" placeholder="Notes" value={course.notes} onChange={(e) => setCourses((p) => p.map((c, i) => i === idx ? { ...c, notes: e.target.value } : c))} />
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between"><p className="text-sm font-medium">Certificates <span className="text-slate-400">(self-declared until verified)</span></p><button type="button" className="hud-button" onClick={() => setCertificates((p) => [...p, { title: "", issuer: "", yearEarned: 2026, url: "", skills: ["python"], verificationStatus: "self-declared" }])}>Add certificate</button></div>
            {certificates.map((cert, idx) => {
              const preview = credibilityPreview(cert.issuer, cert.verificationStatus);
              return (
                <div key={idx} className="rounded-lg border border-white/10 p-3 space-y-2">
                  <div className="grid gap-2 md:grid-cols-4">
                    <input className="hud-input md:col-span-2" placeholder="Certificate title" value={cert.title} onChange={(e) => setCertificates((p) => p.map((c, i) => i === idx ? { ...c, title: e.target.value } : c))} />
                    <input className="hud-input" placeholder="Issuer" value={cert.issuer} onChange={(e) => setCertificates((p) => p.map((c, i) => i === idx ? { ...c, issuer: e.target.value } : c))} />
                    <input className="hud-input" type="number" value={cert.yearEarned} onChange={(e) => setCertificates((p) => p.map((c, i) => i === idx ? { ...c, yearEarned: Number(e.target.value) } : c))} />
                    <input className="hud-input md:col-span-2" placeholder="URL (optional)" value={cert.url} onChange={(e) => setCertificates((p) => p.map((c, i) => i === idx ? { ...c, url: e.target.value } : c))} />
                    <select className="hud-select" value={cert.verificationStatus} onChange={(e) => setCertificates((p) => p.map((c, i) => i === idx ? { ...c, verificationStatus: e.target.value as "verified" | "self-declared" | "pending" } : c))}>
                      <option value="self-declared">Self-declared</option>
                      <option value="pending">Pending</option>
                      <option value="verified">Verified</option>
                    </select>
                    <select className="hud-select" value={cert.skills[0] ?? "python"} onChange={(e) => setCertificates((p) => p.map((c, i) => i === idx ? { ...c, skills: [e.target.value] } : c))}>
                      {SKILLS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="hud-chip border-cyan/30 text-cyan"><BadgeCheck className="h-3.5 w-3.5" />{preview.tier}</span>
                    <span className="hud-chip">{preview.score}</span>
                    <span className="hud-chip border-amber/30 text-amber">Self-declared evidence</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between">
            <button type="button" className="hud-button-violet" onClick={() => setStep(1)}>Back</button>
            <button type="button" className="hud-button" disabled={busy} onClick={() => void submitOnboarding()}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Create Profile & Continue
            </button>
          </div>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="space-y-6">
          <div className="hud-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="hud-label">Step 3 · Adaptive Placement Diagnostic</p>
                <p className="hud-muted mt-1">Seeded personas can re-assess anytime without onboarding again.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {seededPersonas.map((p) => (
                  <button key={p.id} type="button" className="hud-button-violet" disabled={busy} onClick={() => void jumpToReassessment(p.personaKey ?? p.id)}>
                    Re-assess {p.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
              <label className="text-sm">Domain
                <select className="hud-select mt-1" value={domain} onChange={(e) => setDomain(e.target.value as typeof domain)}>
                  {DOMAINS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                </select>
              </label>
              <button type="button" className="hud-button mt-6" disabled={busy || !canStartAssessment} onClick={() => void startAssessment()}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BrainCircuit className="h-4 w-4" />} Start Diagnostic
              </button>
            </div>
            {assessment ? <p className="mt-3 text-xs text-slate-400">{assessment.summary} · Difficulty mix: {assessment.difficultyMix} · AI: {assessment.aiMode}</p> : null}
          </div>

          {assessment && currentQuestion && !result ? (
            <div className="hud-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="hud-chip border-cyan/30 text-cyan">Q {qIndex + 1}/{assessment.questions.length}</span>
                <span className="hud-chip"><Clock3 className="h-3.5 w-3.5" /> {elapsed}s / {currentQuestion.targetTimeSec}s</span>
                <span className={`hud-chip ${currentQuestion.difficulty === "hard" ? "border-amber/40 text-amber" : currentQuestion.difficulty === "medium" ? "border-violet/40 text-violet-100" : "border-emerald/40 text-emerald"}`}>{currentQuestion.difficulty}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-100">{currentQuestion.question}</h3>
              <p className="mt-1 text-xs text-slate-400">Focus: {currentQuestion.focusSkillId}</p>
              <div className="mt-4 space-y-2">
                {currentQuestion.options.map((opt, i) => {
                  const selected = answers[currentQuestion.questionId]?.selectedIndex === i;
                  return (
                    <button key={i} type="button" onClick={() => pickAnswer(i)} className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition ${selected ? "border-cyan/50 bg-cyan/10 text-cyan" : "border-white/10 bg-white/[0.02] hover:border-cyan/30"}`}>
                      {opt}
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex justify-between">
                <button type="button" className="hud-button-violet" disabled={qIndex === 0} onClick={() => { setQIndex((i) => Math.max(0, i - 1)); setQStart(Date.now()); setElapsed(0); }}>Previous</button>
                {qIndex < assessment.questions.length - 1 ? (
                  <button type="button" className="hud-button" onClick={nextQuestion}>Next <ArrowRight className="h-4 w-4" /></button>
                ) : (
                  <button type="button" className="hud-button" disabled={busy} onClick={() => void submitAssessment()}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Submit Diagnostic
                  </button>
                )}
              </div>
            </div>
          ) : null}

          {result ? (
            <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="hud-panel-strong hud-scanlines p-6">
                <p className="hud-label">Awakening Reveal</p>
                <h2 className="mt-2 text-2xl font-bold text-slate-50">Initial placement locked</h2>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-white/10 p-3"><p className="text-xs text-slate-400">Level</p><p className="font-mono text-2xl text-cyan">{result.profile.progress.level}</p></div>
                  <div className="rounded-lg border border-white/10 p-3"><p className="text-xs text-slate-400">Rank</p><p className="font-mono text-2xl text-amber">{result.profile.progress.rank}</p></div>
                  <div className="rounded-lg border border-white/10 p-3"><p className="text-xs text-slate-400">Comprehension</p><p className="font-mono text-xl text-emerald">{Math.round(result.comprehension.comprehensionRate * 100)}%</p></div>
                  <div className="rounded-lg border border-white/10 p-3"><p className="text-xs text-slate-400">XP Awarded</p><p className="font-mono text-xl text-violet-100">+{result.xp.awardedXp}</p></div>
                </div>
                <div className="mt-4">
                  <p className="hud-label mb-2">Calibration gaps</p>
                  <div className="space-y-2">
                    {calibrationGaps.length ? calibrationGaps.map((s) => (
                      <div key={s.skillId} className="flex items-center justify-between rounded border border-white/10 px-3 py-2 text-sm">
                        <span>{s.name}</span>
                        <span className={s.calibrationGap > 0 ? "text-amber" : "text-cyan"}>{s.calibrationGap > 0 ? `Overconfident ${s.calibrationGap}` : `Underconfident ${Math.abs(s.calibrationGap)}`}</span>
                      </div>
                    )) : <p className="text-sm text-slate-400">No major calibration gaps detected.</p>}
                  </div>
                </div>
                <button type="button" className="hud-button mt-5" onClick={() => { setAssessment(null); setResult(null); setAnswers({}); }}>
                  <RefreshCw className="h-4 w-4" /> Run Another Diagnostic
                </button>
              </motion.div>
              <RadarChartCard radar={result.profile.radar} gaps={result.profile.skillGaps} />
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="hud-panel p-4 text-xs text-slate-400 flex items-center gap-2">
        <Target className="h-4 w-4 text-cyan" /> Active profile: {hydratedProfile?.profile.name ?? "none"} {activeUserId ? `(${activeUserId.slice(0, 8)}…)` : ""}
        {hydratedProfile ? <span className="ml-auto hud-chip"><Radar className="h-3.5 w-3.5" /> Rank {hydratedProfile.progress.rank}</span> : null}
      </div>
    </div>
  );
}
