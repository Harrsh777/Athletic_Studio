"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CameraOff,
  ScanFace,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  ArrowLeft,
  Users,
  UserCog,
  RefreshCw,
  Search,
  Maximize2,
  Minimize2,
  X,
  Smartphone,
} from "lucide-react";
import { useGym } from "@/lib/store";
import { formatINR } from "@/lib/format";

interface ScanResult {
  ok: boolean;
  title: string;
  subtitle: string;
  severity: "green" | "amber" | "red";
  confidence?: number;
  time: string;
}

export default function BiometricKioskPage() {
  const { state, checkInMember, toggleStaffAttendance, refreshFromServer } = useGym();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mobileVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<"member" | "staff">("member");
  const [cameraOn, setCameraOn] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [health, setHealth] = useState<{
    online: boolean;
    serviceUrl: string;
    enrolledCount?: number;
    engineMode?: string;
    error?: string;
  } | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [lookup, setLookup] = useState("");

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browser may block fullscreen if not allowed
    }
  };

  const fetchHealth = async () => {
    try {
      const res = await fetch("/api/biometric/health", { cache: "no-store" });
      const data = await res.json();
      setHealth(data);
    } catch {
      setHealth({ online: false, serviceUrl: "http://127.0.0.1:8010", error: "API unreachable" });
    }
  };

  useEffect(() => {
    fetchHealth();
    const t = setInterval(fetchHealth, 15000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (showMobilePreview && cameraOn && mobileVideoRef.current && streamRef.current) {
      mobileVideoRef.current.srcObject = streamRef.current;
      mobileVideoRef.current.play().catch(() => {});
    }
  }, [showMobilePreview, cameraOn]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (mobileVideoRef.current) {
        mobileVideoRef.current.srcObject = stream;
        mobileVideoRef.current.play().catch(() => {});
      }
      setCameraOn(true);
    } catch {
      setResult({
        ok: false,
        title: "Camera Permission Needed",
        subtitle: "Allow webcam access or use the instant Phone / Name lookup panel on the right.",
        severity: "amber",
        time: new Date().toLocaleTimeString(),
      });
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (mobileVideoRef.current) {
      mobileVideoRef.current.srcObject = null;
    }
    setCameraOn(false);
  };

  const captureFrameBase64 = (): string | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraOn) return null;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  };

  const handleFaceScan = async () => {
    const frame = captureFrameBase64();
    if (!frame) {
      setResult({
        ok: false,
        title: "Start Camera First",
        subtitle: "Click Start Camera to capture a live frame for SCRFD + ArcFace matching.",
        severity: "amber",
        time: new Date().toLocaleTimeString(),
      });
      return;
    }

    setScanning(true);
    try {
      const res = await fetch("/api/biometric/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: frame, targetType: mode }),
      });
      const data = await res.json();
      await refreshFromServer();

      if (data.ok) {
        const isOut = data.action === "check_out";
        setResult({
          ok: true,
          title: isOut ? `Checked Out — ${data.personName}` : `Checked In — ${data.personName}`,
          subtitle:
            mode === "staff"
              ? data.message || `${data.role} attendance recorded`
              : data.message || `Expires ${data.expiryDate}`,
          severity: "green",
          confidence: data.confidence,
          time: data.time || new Date().toLocaleTimeString(),
        });
      } else if (data.decision === "already_marked") {
        setResult({
          ok: false,
          title: `Already Marked — ${data.personName}`,
          subtitle: data.message || "Attendance already completed for today.",
          severity: "amber",
          confidence: data.confidence,
          time: data.time || new Date().toLocaleTimeString(),
        });
      } else if (data.decision === "match" && data.status === "blocked") {
        setResult({
          ok: false,
          title: `Stop — ${data.personName}`,
          subtitle: `${data.message} • Dues: ${formatINR(data.balanceDue || 0)}`,
          severity: "red",
          confidence: data.confidence,
          time: data.time || new Date().toLocaleTimeString(),
        });
      } else {
        setResult({
          ok: false,
          title: data.decision === "service_offline" ? "Biometric AI Service Offline" : "Not Matched",
          subtitle: data.message || "Try again or use manual lookup.",
          severity: "amber",
          time: new Date().toLocaleTimeString(),
        });
      }
    } catch {
      setResult({
        ok: false,
        title: "Scan Error",
        subtitle: "Could not contact biometric proxy endpoint.",
        severity: "amber",
        time: new Date().toLocaleTimeString(),
      });
    } finally {
      setScanning(false);
    }
  };

  const filteredMembers = state.members
    .filter(
      (m) =>
        m.name.toLowerCase().includes(lookup.toLowerCase()) ||
        m.phone.includes(lookup) ||
        m.code.toLowerCase().includes(lookup.toLowerCase())
    )
    .slice(0, 8);

  const filteredStaff = state.staff.filter(
    (s) =>
      s.name.toLowerCase().includes(lookup.toLowerCase()) ||
      s.role.toLowerCase().includes(lookup.toLowerCase())
  );

  return (
    <div className="studio-admin fixed inset-0 h-screen w-screen overflow-hidden bg-[#0c0a0a] text-[#f3ece6] select-none">
      {/* Full-bleed Live Camera Stage */}
      <div className="absolute inset-0 bg-[#0c0a0a]">
        <video
          ref={videoRef}
          muted
          playsInline
          className={`h-full w-full object-cover ${cameraOn ? "block" : "hidden"}`}
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Atmospheric edge scrims for readability over video */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0c0a0a]/85 via-transparent to-[#0c0a0a]/90" />

        {!cameraOn && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-[6px] border-2 border-[#3b3232] bg-[#191515] text-[#e3131f]">
              <ScanFace className="h-12 w-12" />
            </div>
            <h2 className="font-display text-5xl sm:text-7xl font-black leading-[0.9] text-[#f3ece6]">
              Camera Ready
            </h2>
            <p className="mt-4 max-w-md text-sm sm:text-base text-[#bdb1aa]">
              Start webcam to perform live face detection, liveness &amp; ArcFace matching via Zexovo Biometric Service.
            </p>
            <button
              onClick={startCamera}
              className="mt-8 inline-flex items-center gap-2.5 rounded-[4px] bg-[#e3131f] px-8 py-4 text-base font-bold text-white hover:bg-[#c10d18] transition"
            >
              <Camera className="h-5 w-5" /> Start Camera
            </button>
          </div>
        )}

        {/* Face Target Reticle when camera is live */}
        {cameraOn && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-72 w-56 sm:h-80 sm:w-64">
              <span className="absolute top-0 left-0 h-10 w-10 border-t-4 border-l-4 border-[#e3131f]" />
              <span className="absolute top-0 right-0 h-10 w-10 border-t-4 border-r-4 border-[#e3131f]" />
              <span className="absolute bottom-0 left-0 h-10 w-10 border-b-4 border-l-4 border-[#e3131f]" />
              <span className="absolute bottom-0 right-0 h-10 w-10 border-b-4 border-r-4 border-[#e3131f]" />
              {scanning && (
                <div className="absolute inset-x-2 top-1/2 h-0.5 bg-[#e3131f] shadow-[0_0_20px_#e3131f] animate-pulse" />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Top Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#3b3232] bg-[#191515]/90 px-3 py-2 text-xs font-bold text-[#f3ece6] hover:bg-[#f3ece6] hover:text-[#0c0a0a] transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Admin
          </Link>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-black leading-none text-[#f3ece6] flex items-center gap-2">
              <ScanFace className="h-5 w-5 text-[#e3131f]" />
              Biometric Check-In Kiosk
            </h1>
            <p className="hidden sm:block text-[11px] text-[#bdb1aa] mt-0.5">
              Powered by Zexovo FastAPI SCRFD + ArcFace ({health?.serviceUrl || "http://127.0.0.1:8010"})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-[4px] px-3 py-2 text-xs font-bold border ${
              health?.online
                ? "border-[#f3ece6]/50 bg-[#0c0a0a]/80 text-[#f3ece6]"
                : "border-[#e3131f]/70 bg-[#e3131f]/15 text-[#ffb4b8]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                health?.online ? "bg-[#f3ece6] animate-pulse" : "bg-[#e3131f]"
              }`}
            />
            {health?.online
              ? `AI Online (${health.engineMode || "ready"}) • ${health.enrolledCount ?? 0} enrolled`
              : "AI Offline — Fallback Active"}
          </span>

          <button
            onClick={fetchHealth}
            className="rounded-[4px] border border-[#3b3232] bg-[#191515]/90 p-2 text-[#f3ece6] hover:border-[#e3131f] transition"
            title="Recheck biometric service"
            aria-label="Recheck biometric service"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            onClick={() => setShowMobilePreview((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-bold transition ${
              showMobilePreview
                ? "border-[#f3ece6] bg-[#f3ece6] text-[#0c0a0a]"
                : "border-[#3b3232] bg-[#191515]/90 text-[#f3ece6] hover:border-[#f3ece6]"
            }`}
            title="Toggle mobile phone preview"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Mobile Preview</span>
          </button>

          <button
            onClick={() => setDrawerOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-bold transition ${
              drawerOpen
                ? "border-[#e3131f] bg-[#e3131f] text-white"
                : "border-[#3b3232] bg-[#191515]/90 text-[#f3ece6] hover:border-[#e3131f]"
            }`}
          >
            <Search className="h-3.5 w-3.5" /> Fallback Lookup
          </button>

          <button
            onClick={toggleFullscreen}
            className="rounded-[4px] border border-[#3b3232] bg-[#191515]/90 p-2 text-[#f3ece6] hover:border-[#f3ece6] transition"
            title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Floating Small Mobile Phone Preview */}
      {showMobilePreview && (
        <div
          className={`fixed bottom-24 right-4 sm:right-6 z-20 flex flex-col items-center transition-opacity ${
            drawerOpen ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
          aria-label="Mobile phone preview of kiosk"
        >
          <div className="mb-1.5 flex w-full items-center justify-between px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#bdb1aa]">
            <span className="inline-flex items-center gap-1">
              <Smartphone className="h-3 w-3 text-[#e3131f]" /> Phone View
            </span>
            <button
              onClick={() => setShowMobilePreview(false)}
              className="hover:text-[#f3ece6]"
              aria-label="Hide phone preview"
            >
              <X className="h-3 w-3" />
            </button>
          </div>

          {/* Phone Bezel */}
          <div className="relative h-[380px] w-[190px] rounded-[28px] border-[5px] border-[#3b3232] bg-[#0c0a0a] shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col">
            {/* Dynamic Island */}
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 h-3.5 w-16 rounded-full bg-black border border-[#262020]" />

            {/* Status Bar */}
            <div className="relative z-10 flex items-center justify-between px-3.5 pt-2.5 pb-1 text-[9px] font-bold text-[#f3ece6]/90">
              <span>9:41</span>
              <span className="inline-flex items-center gap-1">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health?.online ? "bg-[#f3ece6]" : "bg-[#e3131f]"
                  }`}
                />
                {health?.online ? "AI" : "OFF"}
              </span>
            </div>

            {/* Mini App Header */}
            <div className="relative z-10 px-2.5 pb-1.5 border-b border-[#3b3232]/80 flex items-center justify-between">
              <span className="font-display text-[15px] font-black leading-none text-[#f3ece6]">
                Athletic Studio
              </span>
              <span className="rounded-[2px] bg-[#e3131f] px-1 py-0.5 text-[7px] font-bold uppercase text-white">
                {mode === "member" ? "Member" : "Staff"}
              </span>
            </div>

            {/* Mini Live Screen */}
            <div className="relative flex-1 bg-[#120f0f] overflow-hidden flex items-center justify-center">
              <video
                ref={mobileVideoRef}
                muted
                playsInline
                className={`h-full w-full object-cover ${cameraOn ? "block" : "hidden"}`}
              />
              {!cameraOn ? (
                <div className="px-3 text-center">
                  <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#3b3232] bg-[#191515] text-[#e3131f]">
                    <ScanFace className="h-5 w-5" />
                  </div>
                  <div className="font-display text-lg font-black leading-none text-[#f3ece6]">
                    Camera Ready
                  </div>
                  <p className="mt-1 text-[8px] leading-tight text-[#bdb1aa]">
                    Tap below to start face check-in
                  </p>
                </div>
              ) : (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-28 w-24">
                    <span className="absolute top-0 left-0 h-4 w-4 border-t-2 border-l-2 border-[#e3131f]" />
                    <span className="absolute top-0 right-0 h-4 w-4 border-t-2 border-r-2 border-[#e3131f]" />
                    <span className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-[#e3131f]" />
                    <span className="absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-[#e3131f]" />
                    {scanning && (
                      <div className="absolute inset-x-1 top-1/2 h-0.5 bg-[#e3131f] animate-pulse" />
                    )}
                  </div>
                </div>
              )}

              {/* Mini Result Toast */}
              {result && (
                <div
                  className={`absolute inset-x-2 bottom-2 rounded-[3px] border-l-2 px-2 py-1.5 text-[8px] backdrop-blur-sm ${
                    result.severity === "green"
                      ? "bg-[#191515]/95 border-[#f3ece6] text-[#f3ece6]"
                      : "bg-[#e3131f]/95 border-white text-white"
                  }`}
                >
                  <div className="font-bold truncate">{result.title}</div>
                  <div className="opacity-80 truncate">{result.subtitle}</div>
                </div>
              )}
            </div>

            {/* Mini Bottom Controls */}
            <div className="bg-[#0c0a0a] border-t border-[#3b3232] p-2 space-y-1.5">
              <div className="grid grid-cols-2 gap-1 text-[8px] font-bold">
                <button
                  onClick={() => setMode("member")}
                  className={`rounded-[2px] py-1 transition ${
                    mode === "member"
                      ? "bg-[#e3131f] text-white"
                      : "bg-[#191515] text-[#bdb1aa]"
                  }`}
                >
                  Member
                </button>
                <button
                  onClick={() => setMode("staff")}
                  className={`rounded-[2px] py-1 transition ${
                    mode === "staff"
                      ? "bg-[#e3131f] text-white"
                      : "bg-[#191515] text-[#bdb1aa]"
                  }`}
                >
                  Staff
                </button>
              </div>
              <button
                onClick={cameraOn ? handleFaceScan : startCamera}
                disabled={scanning}
                className="w-full rounded-[3px] bg-[#e3131f] py-1.5 text-[9px] font-bold text-white hover:bg-[#c10d18] transition disabled:opacity-60"
              >
                {!cameraOn ? "Start Camera" : scanning ? "Scanning..." : "Scan Face"}
              </button>
              {/* Home Indicator */}
              <div className="mx-auto mt-1 h-1 w-14 rounded-full bg-[#3b3232]" />
            </div>
          </div>
        </div>
      )}

      {/* Floating Scan Result Banner */}
      {result && (
        <div className="absolute inset-x-4 bottom-28 z-20 mx-auto max-w-xl">
          <div
            className={`rounded-[6px] border border-l-4 p-4 flex items-start gap-3 shadow-2xl backdrop-blur-md ${
              result.severity === "green"
                ? "border-[#3b3232] border-l-[#f3ece6] bg-[#191515]/95 text-[#f3ece6]"
                : result.severity === "red"
                ? "border-[#e3131f] border-l-[#e3131f] bg-[#e3131f]/95 text-white"
                : "border-[#e3131f]/60 border-l-[#e3131f] bg-[#191515]/95 text-[#f3ece6]"
            }`}
          >
            {result.severity === "green" ? (
              <CheckCircle2 className="h-6 w-6 text-[#f3ece6] shrink-0 mt-0.5" />
            ) : result.severity === "red" ? (
              <XCircle className="h-6 w-6 text-white shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-6 w-6 text-[#e3131f] shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-2xl font-black leading-none">{result.title}</p>
                <span className="text-[11px] opacity-80 tabular-nums">{result.time}</span>
              </div>
              <p className="text-xs opacity-90 mt-1">{result.subtitle}</p>
              {result.confidence !== undefined && (
                <p className="text-[11px] opacity-75 mt-1">
                  Match Confidence: {Math.round(result.confidence * 100)}%
                </p>
              )}
            </div>
            <button
              onClick={() => setResult(null)}
              className="p-1 opacity-70 hover:opacity-100"
              aria-label="Dismiss result"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Bottom Control Dock */}
      <footer className="absolute inset-x-0 bottom-0 z-20 px-4 py-5 sm:px-6 flex flex-wrap items-center justify-between gap-3">
        {/* Mode Switcher */}
        <div className="inline-flex rounded-[4px] border border-[#3b3232] bg-[#191515]/90 p-1">
          <button
            onClick={() => setMode("member")}
            className={`flex items-center gap-2 rounded-[3px] px-4 py-2 text-xs font-bold transition ${
              mode === "member"
                ? "bg-[#e3131f] text-white"
                : "text-[#bdb1aa] hover:text-[#f3ece6]"
            }`}
          >
            <Users className="h-4 w-4" /> Member Entry
          </button>
          <button
            onClick={() => setMode("staff")}
            className={`flex items-center gap-2 rounded-[3px] px-4 py-2 text-xs font-bold transition ${
              mode === "staff"
                ? "bg-[#e3131f] text-white"
                : "text-[#bdb1aa] hover:text-[#f3ece6]"
            }`}
          >
            <UserCog className="h-4 w-4" /> Staff Attendance
          </button>
        </div>

        {/* Camera Controls */}
        <div className="flex items-center gap-2.5">
          {!cameraOn ? (
            <button
              onClick={startCamera}
              className="inline-flex items-center gap-2 rounded-[4px] bg-[#e3131f] px-6 py-3 text-sm font-bold text-white hover:bg-[#c10d18] transition"
            >
              <Camera className="h-4 w-4" /> Start Camera
            </button>
          ) : (
            <>
              <button
                onClick={handleFaceScan}
                disabled={scanning}
                className="inline-flex items-center gap-2 rounded-[4px] bg-[#e3131f] px-6 py-3 text-sm font-bold text-white hover:bg-[#c10d18] transition disabled:opacity-60"
              >
                <ScanFace className="h-4 w-4" />
                {scanning
                  ? "Matching Face..."
                  : `Scan Face (${mode === "member" ? "Member" : "Staff"})`}
              </button>
              <button
                onClick={stopCamera}
                className="inline-flex items-center gap-2 rounded-[4px] border border-[#f3ece6] bg-[#0c0a0a]/80 px-4 py-3 text-sm font-bold text-[#f3ece6] hover:bg-[#f3ece6] hover:text-[#0c0a0a] transition"
              >
                <CameraOff className="h-4 w-4" /> Stop
              </button>
            </>
          )}
        </div>
      </footer>

      {/* Slide-over Fallback Lookup Drawer */}
      <aside
        className={`fixed inset-y-0 right-0 z-30 w-full max-w-md bg-[#191515] border-l border-[#3b3232] shadow-2xl flex flex-col transition-transform duration-200 ${
          drawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
        aria-label="Fallback lookup drawer"
      >
        <div className="flex items-center justify-between border-b border-[#3b3232] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#e3131f]" />
            <h2 className="font-display text-2xl font-black text-[#f3ece6]">
              Instant {mode === "member" ? "Member" : "Staff"} Fallback
            </h2>
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            className="rounded-[4px] border border-[#3b3232] p-1.5 text-[#bdb1aa] hover:text-white"
            aria-label="Close lookup drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 flex-1 flex flex-col min-h-0">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#bdb1aa]" />
            <input
              type="text"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              placeholder={
                mode === "member"
                  ? "Search name, phone or ID (e.g. IPF-101)"
                  : "Search staff name or role"
              }
              className="w-full rounded-[4px] border border-[#75665f] bg-[#0c0a0a] pl-9 pr-3 py-2.5 text-sm text-[#f3ece6] placeholder:text-[#8f7f79] focus:border-[#e3131f] focus:outline-none"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {mode === "member"
              ? filteredMembers.map((m) => {
                  const issue =
                    m.status === "expired" ||
                    m.status === "grace_period" ||
                    m.status === "frozen";
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 rounded-[4px] border border-[#3b3232] bg-[#0c0a0a] p-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#f3ece6] truncate">{m.name}</div>
                        <div className="text-[11px] text-[#bdb1aa]">
                          {m.code} • {m.status.replace("_", " ")}
                          {m.balanceDue + m.lateFee > 0 && (
                            <span className="text-[#ff6a70]">
                              {" "}
                              • Due {formatINR(m.balanceDue + m.lateFee)}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          checkInMember(m.id, "Face Check-In");
                          setResult({
                            ok: !issue,
                            title: issue ? `Alert Raised — ${m.name}` : `Welcome, ${m.name}!`,
                            subtitle: issue
                              ? `Status: ${m.status.replace("_", " ")} • Pending ${formatINR(
                                  m.balanceDue + m.lateFee
                                )}`
                              : `Check-in logged via Kiosk • Expires ${m.expiryDate}`,
                            severity: issue ? (m.status === "frozen" ? "amber" : "red") : "green",
                            time: new Date().toLocaleTimeString(),
                          });
                        }}
                        className={`rounded-[4px] px-3 py-1.5 text-xs font-bold shrink-0 transition ${
                          issue
                            ? "bg-[#e3131f]/20 text-[#ffb4b8] border border-[#e3131f]/50 hover:bg-[#e3131f] hover:text-white"
                            : "bg-[#e3131f] text-white hover:bg-[#c10d18]"
                        }`}
                      >
                        Check In
                      </button>
                    </div>
                  );
                })
              : filteredStaff.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-[4px] border border-[#3b3232] bg-[#0c0a0a] p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#f3ece6] truncate">{s.name}</div>
                      <div className="text-[11px] text-[#bdb1aa]">
                        {s.role} •{" "}
                        {s.presentToday ? `In at ${s.lastCheckIn || "today"}` : "Not checked in"}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        toggleStaffAttendance(s.id);
                        setResult({
                          ok: true,
                          title: s.presentToday
                            ? `Checked Out — ${s.name}`
                            : `Checked In — ${s.name}`,
                          subtitle: `${s.role} attendance updated in real time`,
                          severity: "green",
                          time: new Date().toLocaleTimeString(),
                        });
                      }}
                      className={`rounded-[4px] px-3 py-1.5 text-xs font-bold shrink-0 transition ${
                        s.presentToday
                          ? "border border-[#3b3232] bg-[#191515] text-[#f3ece6] hover:bg-[#f3ece6] hover:text-[#0c0a0a]"
                          : "bg-[#e3131f] text-white hover:bg-[#c10d18]"
                      }`}
                    >
                      {s.presentToday ? "Check Out" : "Check In"}
                    </button>
                  </div>
                ))}
          </div>

          <div className="mt-4 rounded-[4px] border border-[#3b3232] bg-[#0c0a0a] p-3.5 text-xs text-[#bdb1aa] space-y-1.5">
            <div className="font-bold text-[#f3ece6]">To start local Biometric AI Service:</div>
            <code className="block rounded-[3px] bg-[#191515] p-2 text-[#f3ece6] font-mono text-[11px] select-text">
              cd D:\Personal\gym_management\biometric-service
              <br />
              uvicorn app.main:app --host 127.0.0.1 --port 8010
            </code>
          </div>
        </div>
      </aside>
    </div>
  );
}
