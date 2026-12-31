import { BiometricConfig } from "@/lib/types";

export interface BiometricHealthResult {
  online: boolean;
  serviceUrl: string;
  engineMode?: string;
  modelsLoaded?: Record<string, boolean>;
  warning?: string | null;
  error?: string;
}

function buildHeaders(config: BiometricConfig): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.apiKey?.trim()) {
    headers["X-Biometric-Key"] = config.apiKey.trim();
  }
  return headers;
}

export async function checkBiometricHealth(
  config: BiometricConfig
): Promise<BiometricHealthResult> {
  const baseUrl = config.serviceUrl.replace(/\/+$/, "");
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${baseUrl}/health`, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        online: false,
        serviceUrl: baseUrl,
        error: `Service returned HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    return {
      online: true,
      serviceUrl: baseUrl,
      engineMode: data.engine_mode || data.status || "online",
      modelsLoaded: {
        scrfd: Boolean(data.scrfd_loaded ?? data.detector_loaded),
        arcface: Boolean(data.arcface_loaded ?? data.recognizer_loaded),
        liveness: Boolean(data.liveness_loaded),
      },
      warning: data.warning ?? null,
    };
  } catch (err) {
    return {
      online: false,
      serviceUrl: baseUrl,
      error:
        err instanceof Error
          ? err.name === "AbortError"
            ? "Connection timed out (3s)"
            : err.message
          : "Unreachable",
    };
  }
}

export async function callBiometricEnrollExtract(
  config: BiometricConfig,
  images: string[]
) {
  const baseUrl = config.serviceUrl.replace(/\/+$/, "");
  const res = await fetch(`${baseUrl}/v1/enroll/extract`, {
    method: "POST",
    headers: buildHeaders(config),
    body: JSON.stringify({
      images,
      require_liveness: config.requireLiveness,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || `Enroll extract failed (HTTP ${res.status})`);
  }
  return data;
}

export async function callBiometricIdentify(
  config: BiometricConfig,
  image: string,
  candidates: { staff_id: string; embedding: number[] }[]
) {
  const baseUrl = config.serviceUrl.replace(/\/+$/, "");
  const res = await fetch(`${baseUrl}/v1/identify`, {
    method: "POST",
    headers: buildHeaders(config),
    body: JSON.stringify({
      image,
      candidates,
      match_threshold: config.matchThreshold,
      require_liveness: config.requireLiveness,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || `Identify failed (HTTP ${res.status})`);
  }
  return data;
}

export async function callBiometricDetect(
  config: BiometricConfig,
  image: string
) {
  const baseUrl = config.serviceUrl.replace(/\/+$/, "");
  const res = await fetch(`${baseUrl}/v1/detect`, {
    method: "POST",
    headers: buildHeaders(config),
    body: JSON.stringify({ image }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || `Detect failed (HTTP ${res.status})`);
  }
  return data;
}
