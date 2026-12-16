import type { ReadingBlock } from "./document";
import { isAchievementNotificationsEnabled } from "../data/achievements";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const API_PREFIX = import.meta.env.VITE_API_PREFIX ?? "/api/v1";
const TOKEN_KEY = "token";
export const AUTH_EXPIRED_EVENT = "lexiease:auth-expired";

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  isActive: boolean;
  createdAt: string;
}

export interface TokenResponse {
  access_token: string;
  token_type?: string;
}

export class ApiError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const apiUrl = (path: string, prefix = true) =>
  `${API_URL}${prefix ? API_PREFIX : ""}${path.startsWith("/") ? path : "/" + path}`;

function errorMessage(detail: unknown, fallback: string): string {
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) =>
        typeof item === "object" && item !== null && "msg" in item
          ? String((item as { msg: unknown }).msg)
          : null,
      )
      .filter((value): value is string => Boolean(value));
    if (messages.length) return messages.join(", ");
  }
  return fallback;
}

export async function apiRequest(path: string, init?: RequestInit, prefix = true): Promise<Response> {
  const headers = new Headers(init?.headers);
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (!isFormData && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const token = tokenStore.get();
  if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(apiUrl(path, prefix), { ...init, headers });

  if (!res.ok) {
    if (
      res.status === 401
      && token
      && typeof window !== "undefined"
      && !path.startsWith("/auth/login")
      && !path.startsWith("/auth/google")
      && !path.startsWith("/auth/register")
    ) {
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { token } }));
    }
    let message = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { detail?: unknown };
      message = errorMessage(body?.detail, message);
    } catch {
      // Keep the status-based fallback when the response is not JSON.
    }
    const rawRetryAfter = res.headers?.get?.("Retry-After");
    const parsedRetryAfter = rawRetryAfter ? Number(rawRetryAfter) : NaN;
    const retryAfterSeconds = Number.isFinite(parsedRetryAfter) && parsedRetryAfter > 0
      ? parsedRetryAfter
      : undefined;
    throw new ApiError(message, res.status, retryAfterSeconds);
  }

  return res;
}

export async function apiFetch<T>(path: string, init?: RequestInit, prefix = true): Promise<T> {
  const res = await apiRequest(path, init, prefix);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const health = () => apiFetch<{ status: string }>("/health", undefined, false);
export const listUsers = () => apiFetch<unknown[]>("/users/");

export const login = (email: string, password: string) =>
  apiFetch<TokenResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

export const loginWithGoogle = (idToken: string) =>
  apiFetch<TokenResponse>("/auth/google", {
    method: "POST",
    body: JSON.stringify({ idToken }),
  });

export const register = (email: string, full_name: string | null, password: string) =>
  apiFetch<AuthUser>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, fullName: full_name?.trim() || null, password }),
  });

export const getMe = () => apiFetch<AuthUser>("/auth/me");

/** Sửa hồ sơ của chính mình (backend chỉ cho sửa tài khoản đang đăng nhập). */
export const updateUser = (userId: number, changes: { fullName?: string }) =>
  apiFetch<AuthUser>(`/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });

/** Xoá vĩnh viễn tài khoản đang đăng nhập. */
export const deleteUser = (userId: number) => apiFetch<void>(`/users/${userId}`, { method: "DELETE" });

export interface AchievementProgress {
  xp: number;
  level: number;
  maxLevel?: number;
  rankTitle?: string;
  xpToNextLevel: number;
  nextLevelXp: number;
  levelProgressPercent: number;
  streakDays: number;
  lastLoginDate: string | null;
  completedLessons: string[];
  totalStudySeconds: number;
  pdfUploadCount: number;
  achievements: string[];
  updatedAt: string;
}

export interface LearningEventInput {
  eventKey: string;
  eventType:
    | "lesson_completed"
    | "correct_answer"
    | "phonics_time"
    | "vocab_saved"
    | "practice_completed"
    | "theme_changed"
    | "font_changed"
    | "ruler_used"
    | "tts_used"
    | "explain_used"
    | "summary_used"
    | "highlight_used"
    | "library_visited"
    | "feedback_sent";
  lessonId?: string;
  durationSeconds?: number;
}

const PENDING_XP_EVENTS_KEY = "lexiease:pending-xp-events";

export function clearPendingXpEvents(): void {
  try {
    window.localStorage.removeItem(PENDING_XP_EVENTS_KEY);
  } catch {
    // Ignore storage errors
  }
}

function isRetryableXpError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return true;
  return err.status === 408 || err.status === 429 || err.status >= 500;
}

function readPendingXpEvents(): LearningEventInput[] {
  try {
    const raw = window.localStorage.getItem(PENDING_XP_EVENTS_KEY);
    return raw ? (JSON.parse(raw) as LearningEventInput[]) : [];
  } catch {
    return [];
  }
}

function writePendingXpEvents(events: LearningEventInput[]): void {
  try {
    if (events.length === 0) {
      window.localStorage.removeItem(PENDING_XP_EVENTS_KEY);
    } else {
      window.localStorage.setItem(PENDING_XP_EVENTS_KEY, JSON.stringify(events.slice(-50)));
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function postLearningEvent(event: LearningEventInput) {
  return apiFetch<{ accepted: boolean; awardedXp: number; totalXp: number }>("/me/achievements/events", {
    method: "POST",
    body: JSON.stringify(event),
  });
}

export const getAchievementProgress = () => apiFetch<AchievementProgress>("/me/achievements");
export const recordLearningEvent = async (event: LearningEventInput) => {
  if (!tokenStore.get()) {
    return { accepted: false, awardedXp: 0, totalXp: 0 };
  }
  const pending = readPendingXpEvents();
  if (pending.length > 0) {
    const remaining: LearningEventInput[] = [];
    for (const queued of pending) {
      try {
        await postLearningEvent(queued);
      } catch (queuedErr) {
        if (isRetryableXpError(queuedErr)) remaining.push(queued);
      }
    }
    writePendingXpEvents(remaining);
  }
  try {
    const result = await postLearningEvent(event);
    if (result.accepted && result.awardedXp >= 25 && typeof window !== "undefined" && window.location.pathname !== "/achievement" && isAchievementNotificationsEnabled()) {
      try {
        window.localStorage.setItem("lexiease:nav-dot:achievement", "1");
        window.dispatchEvent(new Event("lexiease:nav-badges-changed"));
      } catch {
        // Ignore storage errors
      }
    }
    return result;
  } catch (err) {
    if (isRetryableXpError(err)) {
      const current = readPendingXpEvents();
      if (!current.some((item) => item.eventKey === event.eventKey)) {
        writePendingXpEvents([...current, event]);
      }
    }
    throw err;
  }
};

export type FontFamily = "inter" | "lexend" | "arial" | "verdana" | "opendyslexic" | "merriweather";
export type ThemeName = "white" | "cream" | "mint" | "blue" | "dark" | "navy";

export interface FocusSettings {
  enabled: boolean;
  dimOpacity: number;
  followPointer: boolean;
  lineCount: 1 | 2 | 3;
}

export interface SpeechSettings {
  /** voiceURI của Web Speech API; rỗng = trình duyệt tự chọn giọng tiếng Việt. */
  voiceUri: string;
  rate: number;
  /** Âm lượng 0–1 cho mọi âm thanh của app. */
  volume: number;
}

export interface DisplaySettings {
  fontFamily: FontFamily;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  theme: ThemeName;
  columnWidth: number;
  focus: FocusSettings;
  /** true: luôn tắt hiệu ứng chuyển động; false: theo cài đặt của thiết bị. */
  reduceMotion: boolean;
  speech: SpeechSettings;
}

// Dữ liệu đã lưu có thể chứa phông hoặc màu của phiên bản cũ.
export type StoredDisplaySettings = Omit<DisplaySettings, "fontFamily" | "theme"> & {
  fontFamily: string;
  theme: string;
};

export interface DisplaySettingsRead {
  version: number;
  updatedAt: string;
  display: StoredDisplaySettings;
}

export const getDisplaySettings = () => apiFetch<DisplaySettingsRead>("/me/display-settings");

export const saveDisplaySettings = (display: DisplaySettings) =>
  apiFetch<DisplaySettingsRead>("/me/display-settings", {
    method: "PUT",
    body: JSON.stringify({ display }),
  });

export interface ExtractedText {
  text: string;
  source: "pdf" | "image" | "word";
  pageCount: number | null;
  charCount: number;
  ocrUsed: boolean;
  sourceText?: string;
  blocks?: ReadingBlock[];
  warnings?: string[];
  skippedOcrPages?: number[];
  pdfUploadCount?: number | null;
  newAchievements?: string[];
  awardedXp?: number;
}

export const extractText = (file: File, signal?: AbortSignal) => {
  const body = new FormData();
  body.append("file", file);
  return apiFetch<ExtractedText>("/documents/extract-text", {
    method: "POST",
    body,
    signal,
  });
};
