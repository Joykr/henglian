import { buildBodyMetric, isValidHeightCm, MAX_BODY_METRICS, validateBodyMetricInput, type BodyMetricInput } from "@/lib/body-metrics";
import { DEFAULT_SLEEP_TARGET, validateCheckin } from "@/lib/checkins";
import { buildCustomExercise, isCustomExerciseId, MAX_CUSTOM_EXERCISES, validateCustomInput, type CustomExerciseInput } from "@/lib/custom-exercises";
import { parseLocalDate } from "@/lib/dates";
import { getExercise } from "@/lib/exercises";
import { MAX_HEALTH_RANGES, recoveryDatesOf, validateHealthRange } from "@/lib/health-ranges";
import { clearTemporaryMode, setDayMode, setDefaultMode, setWeekMode } from "@/lib/mode";
import { buildSampleSessions } from "@/lib/sample";
import { patchSet, pauseSession, replaceActiveExercise, resumeSession, toCompleted, validateCompletedEdit, type SetPatch } from "@/lib/session";
import { templateToDraft, validateDraft } from "@/lib/templates";
import { backupToState } from "@/lib/transfer";
import type { ActiveSession, AppState, BackupFile, CompletedSession, Exercise, ExercisePreference, ExercisePreferenceMap, Experience, Frequency, Goal, HealthRange, Mode, Skin, SleepCheckIn, Template, WeekFocusChoice, WeekFocusMap } from "@/lib/types";

const WEEK_FOCUS_CHOICES = new Set<WeekFocusChoice>(["chest", "back", "shoulders", "glutes", "legs", "arms", "core", "conditioning", "rest"]);
const PREF_RANGES: Record<Exclude<keyof ExercisePreference, "weightKg">, [number, number]> = {
  sets: [1, 8],
};

function isWeekFocusChoice(value: unknown): value is WeekFocusChoice {
  return typeof value === "string" && WEEK_FOCUS_CHOICES.has(value as WeekFocusChoice);
}

function validPreference(id: string, patch: ExercisePreference, custom: readonly Exercise[] = []): boolean {
  const exercise = getExercise(id, custom);
  if (!exercise) return false;
  for (const key of Object.keys(patch) as (keyof ExercisePreference)[]) {
    const value = patch[key];
    if (value === undefined) continue;
    if (key === "weightKg") {
      if (exercise.equipment !== "dumbbell") return false;
      if (!Number.isFinite(value) || value < 0 || value > 50 || Math.round(value * 100) / 100 !== value) return false;
      continue;
    }
    const [min, max] = PREF_RANGES[key];
    if (!Number.isInteger(value) || value < min || value > max) return false;
  }
  return true;
}

export type Action =
  | { type: "touch" }
  | { type: "set-default-mode"; mode: Mode; today: string }
  | { type: "set-day-mode"; mode: Mode; today: string }
  | { type: "set-week-mode"; mode: Mode; today: string }
  | { type: "clear-temporary"; today: string }
  | { type: "patch-settings"; goal?: Goal; experience?: Experience; frequency?: Frequency; theme?: "light" | "dark"; skin?: Skin; setupDismissed?: boolean; sleepTarget?: string; trainingStartedOn?: string; heightCm?: number }
  | { type: "save-body-metric"; input: BodyMetricInput; today: string }
  | { type: "delete-body-metric"; id: string }
  | { type: "set-week-focus"; weekKey: string; weekday: number; focus: WeekFocusChoice | null }
  | { type: "clear-week-focus"; weekKey: string }
  | { type: "patch-exercise-pref"; exerciseId: string; patch: ExercisePreference }
  | { type: "reset-exercise-pref"; exerciseId: string }
  | { type: "checkin-sleep"; checkin: SleepCheckIn; today: string }
  | { type: "delete-checkin"; id: string }
  | { type: "save-health-range"; range: HealthRange }
  | { type: "add-health-ranges"; ranges: HealthRange[] }
  | { type: "delete-health-range"; id: string }
  | { type: "replace-exercise"; exerciseIndex: number; exerciseId: string }
  | { type: "save-template"; template: Template }
  | { type: "delete-template"; id: string }
  | { type: "save-custom-exercise"; input: CustomExerciseInput }
  | { type: "delete-custom-exercise"; id: string }
  | { type: "start"; session: ActiveSession }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "patch-set"; exerciseIndex: number; setIndex: number; patch: SetPatch }
  | { type: "patch-notes"; notes: string }
  | { type: "complete" }
  | { type: "discard-active" }
  | { type: "replace-session"; session: CompletedSession; today: string }
  | { type: "delete-session"; id: string }
  | { type: "add-completed"; session: CompletedSession; today: string }
  | { type: "load-sample"; today: string }
  | { type: "clear-sample" }
  | { type: "import-merge"; backup: BackupFile }
  | { type: "import-replace"; backup: BackupFile }
  | { type: "clear-all" };

export function initialState(nowIso = "1970-01-01T00:00:00.000Z"): AppState {
  return {
    version: 1,
    updatedAt: nowIso,
    settings: {
      mode: "home",
      goal: "shape",
      experience: "some",
      frequency: 3,
      theme: "light",
      skin: "sprout",
      dayOverrides: {},
      weekOverrides: {},
      weekFocus: {},
      exercisePrefs: {},
      setupDismissed: false,
      sleepTarget: DEFAULT_SLEEP_TARGET,
      trainingStartedOn: "",
      heightCm: 0,
    },
    templates: [],
    sessions: [],
    checkins: [],
    healthRanges: [],
    customExercises: [],
    bodyMetrics: [],
    active: null,
  };
}

export function reduce(state: AppState, action: Action, nowIso: string): AppState {
  switch (action.type) {
    case "touch":
      return { ...state, updatedAt: nowIso };
    case "set-default-mode":
      return stamp({ ...state, settings: setDefaultMode(state.settings, action.mode, parseLocalDate(action.today)) }, nowIso);
    case "set-day-mode":
      return stamp({ ...state, settings: setDayMode(state.settings, parseLocalDate(action.today), action.mode) }, nowIso);
    case "set-week-mode":
      return stamp({ ...state, settings: setWeekMode(state.settings, parseLocalDate(action.today), action.mode) }, nowIso);
    case "clear-temporary":
      return stamp({ ...state, settings: clearTemporaryMode(state.settings, parseLocalDate(action.today)) }, nowIso);
    case "patch-settings": {
      const heightCm = action.heightCm === undefined
        ? state.settings.heightCm
        : action.heightCm === 0 || isValidHeightCm(action.heightCm)
          ? action.heightCm
          : state.settings.heightCm;
      return stamp({
        ...state,
        settings: {
          ...state.settings,
          goal: action.goal ?? state.settings.goal,
          experience: action.experience ?? state.settings.experience,
          frequency: action.frequency ?? state.settings.frequency,
          theme: action.theme ?? state.settings.theme,
          skin: action.skin ?? state.settings.skin,
          setupDismissed: action.setupDismissed ?? state.settings.setupDismissed,
          sleepTarget: action.sleepTarget ?? state.settings.sleepTarget,
          trainingStartedOn: action.trainingStartedOn ?? state.settings.trainingStartedOn,
          heightCm,
        },
      }, nowIso);
    }
    case "save-body-metric": {
      if (validateBodyMetricInput(action.input, action.today).length > 0) return state;
      const existing = state.bodyMetrics.find((item) => item.date === action.input.date || item.id === action.input.id);
      const metric = buildBodyMetric(action.input, nowIso, existing?.id);
      if (!metric) return state;
      const others = state.bodyMetrics.filter((item) => item.date !== metric.date && item.id !== metric.id);
      const bodyMetrics = [...others, metric]
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
        .slice(-MAX_BODY_METRICS);
      const nextHeight = metric.heightCm && isValidHeightCm(metric.heightCm) ? metric.heightCm : state.settings.heightCm;
      return stamp({
        ...state,
        bodyMetrics,
        settings: nextHeight !== state.settings.heightCm
          ? { ...state.settings, heightCm: nextHeight }
          : state.settings,
      }, nowIso);
    }
    case "delete-body-metric":
      if (!state.bodyMetrics.some((item) => item.id === action.id)) return state;
      return stamp({ ...state, bodyMetrics: state.bodyMetrics.filter((item) => item.id !== action.id) }, nowIso);
    case "set-week-focus": {
      if (!/^\d{4}-W\d{2}$/.test(action.weekKey) || !Number.isInteger(action.weekday) || action.weekday < 1 || action.weekday > 7) return state;
      if (action.focus !== null && !isWeekFocusChoice(action.focus)) return state;
      const nextMap: WeekFocusMap = { ...state.settings.weekFocus };
      const days = { ...(nextMap[action.weekKey] ?? {}) };
      const dayKey = String(action.weekday);
      if (action.focus === null) delete days[dayKey];
      else days[dayKey] = action.focus;
      if (Object.keys(days).length === 0) delete nextMap[action.weekKey];
      else nextMap[action.weekKey] = days;
      const pruned: WeekFocusMap = {};
      for (const key of Object.keys(nextMap).sort().reverse().slice(0, 12)) pruned[key] = nextMap[key];
      return stamp({ ...state, settings: { ...state.settings, weekFocus: pruned } }, nowIso);
    }
    case "clear-week-focus": {
      const nextMap = { ...state.settings.weekFocus };
      delete nextMap[action.weekKey];
      return stamp({ ...state, settings: { ...state.settings, weekFocus: nextMap } }, nowIso);
    }
    case "patch-exercise-pref": {
      if (!validPreference(action.exerciseId, action.patch, state.customExercises)) return state;
      const nextMap: ExercisePreferenceMap = { ...state.settings.exercisePrefs };
      const next: ExercisePreference = { ...(nextMap[action.exerciseId] ?? {}) };
      for (const key of Object.keys(action.patch) as (keyof ExercisePreference)[]) {
        const value = action.patch[key];
        if (value === undefined) delete next[key];
        else next[key] = value;
      }
      if (Object.keys(next).length === 0) delete nextMap[action.exerciseId];
      else nextMap[action.exerciseId] = next;
      if (Object.keys(nextMap).length > 100) return state;
      return stamp({ ...state, settings: { ...state.settings, exercisePrefs: nextMap } }, nowIso);
    }
    case "reset-exercise-pref": {
      if (!state.settings.exercisePrefs[action.exerciseId]) return state;
      const nextMap = { ...state.settings.exercisePrefs };
      delete nextMap[action.exerciseId];
      return stamp({ ...state, settings: { ...state.settings, exercisePrefs: nextMap } }, nowIso);
    }
    case "checkin-sleep": {
      if (validateCheckin(action.checkin, action.today).length > 0) return state;
      const others = state.checkins.filter((item) => item.date !== action.checkin.date);
      return stamp({ ...state, checkins: [...others, action.checkin] }, nowIso);
    }
    case "delete-checkin":
      return stamp({ ...state, checkins: state.checkins.filter((item) => item.id !== action.id) }, nowIso);
    case "save-health-range": {
      const exists = state.healthRanges.some((item) => item.id === action.range.id);
      const others = state.healthRanges.filter((item) => item.id !== action.range.id);
      if (validateHealthRange(action.range, others, recoveryDatesOf(state.sessions)).length > 0) return state;
      if (!exists && others.length >= MAX_HEALTH_RANGES) return state;
      const healthRanges = [...others, action.range].sort((a, b) => a.start.localeCompare(b.start) || a.kind.localeCompare(b.kind));
      return stamp({ ...state, healthRanges }, nowIso);
    }
    case "add-health-ranges": {
      if (action.ranges.length === 0) return state;
      const accepted: HealthRange[] = [];
      const taken = [...state.healthRanges];
      for (const range of action.ranges) {
        if (taken.some((item) => item.id === range.id)) continue;
        if (validateHealthRange(range, taken, recoveryDatesOf(state.sessions)).length > 0) continue;
        if (state.healthRanges.length + accepted.length >= MAX_HEALTH_RANGES) break;
        accepted.push(range);
        taken.push(range);
      }
      if (accepted.length === 0) return state;
      const healthRanges = [...state.healthRanges, ...accepted]
        .sort((a, b) => a.start.localeCompare(b.start) || a.kind.localeCompare(b.kind));
      return stamp({ ...state, healthRanges }, nowIso);
    }
    case "delete-health-range":
      return stamp({ ...state, healthRanges: state.healthRanges.filter((item) => item.id !== action.id) }, nowIso);
    case "save-template": {
      if (validateDraft(templateToDraft(action.template), state.customExercises).length > 0) return state;
      const exists = state.templates.some((template) => template.id === action.template.id);
      const templates = exists
        ? state.templates.map((template) => (template.id === action.template.id ? action.template : template))
        : [...state.templates, action.template];
      return stamp({ ...state, templates }, nowIso);
    }
    case "delete-template":
      return stamp({ ...state, templates: state.templates.filter((template) => template.id !== action.id) }, nowIso);
    case "save-custom-exercise": {
      const others = state.customExercises.filter((item) => item.id !== action.input.id);
      if (validateCustomInput(action.input, others).length > 0) return state;
      const exercise = buildCustomExercise(action.input);
      if (!isCustomExerciseId(exercise.id)) return state;
      if (!action.input.id && state.customExercises.length >= MAX_CUSTOM_EXERCISES) return state;
      const customExercises = action.input.id
        ? state.customExercises.map((item) => (item.id === exercise.id ? exercise : item))
        : [...state.customExercises, exercise];
      return stamp({ ...state, customExercises }, nowIso);
    }
    case "delete-custom-exercise": {
      if (!isCustomExerciseId(action.id)) return state;
      if (!state.customExercises.some((item) => item.id === action.id)) return state;
      if (state.templates.some((template) => template.exercises.some((item) => item.exerciseId === action.id))) return state;
      if (state.active?.exercises.some((item) => item.exerciseId === action.id)) return state;
      const customExercises = state.customExercises.filter((item) => item.id !== action.id);
      const nextPrefs = { ...state.settings.exercisePrefs };
      delete nextPrefs[action.id];
      return stamp({ ...state, customExercises, settings: { ...state.settings, exercisePrefs: nextPrefs } }, nowIso);
    }
    case "start":
      if (state.active) return state;
      if (state.sessions.some((session) => session.id === action.session.id)) return state;
      return stamp({ ...state, active: action.session }, nowIso);
    case "pause":
      if (!state.active) return state;
      return stamp({ ...state, active: pauseSession(state.active, nowIso) }, nowIso);
    case "resume":
      if (!state.active) return state;
      return stamp({ ...state, active: resumeSession(state.active, nowIso) }, nowIso);
    case "patch-set":
      if (!state.active) return state;
      return stamp({ ...state, active: patchSet(state.active, action.exerciseIndex, action.setIndex, action.patch) }, nowIso);
    case "replace-exercise": {
      if (!state.active) return state;
      const replaced = replaceActiveExercise(state.active, action.exerciseIndex, action.exerciseId, state.sessions, state.customExercises);
      if (!replaced) return state;
      return stamp({ ...state, active: replaced }, nowIso);
    }
    case "patch-notes":
      if (!state.active) return state;
      return stamp({ ...state, active: { ...state.active, notes: action.notes.slice(0, 200) } }, nowIso);
    case "complete": {
      if (!state.active) return state;
      if (state.sessions.some((session) => session.id === state.active?.id)) {
        return stamp({ ...state, active: null }, nowIso);
      }
      return stamp({ ...state, sessions: [...state.sessions, toCompleted(state.active, nowIso)], active: null }, nowIso);
    }
    case "discard-active":
      return stamp({ ...state, active: null }, nowIso);
    case "replace-session": {
      const current = state.sessions.find((session) => session.id === action.session.id);
      if (!current) return state;
      const next: CompletedSession = { ...action.session, id: current.id, isSample: current.isSample };
      if (validateCompletedEdit(next, action.today, state.healthRanges).length > 0) return state;
      return stamp({
        ...state,
        sessions: state.sessions.map((session) => (session.id === current.id ? next : session)),
      }, nowIso);
    }
    case "delete-session":
      return stamp({ ...state, sessions: state.sessions.filter((session) => session.id !== action.id) }, nowIso);
    case "add-completed": {
      if (action.session.isSample) return state;
      if (state.sessions.some((session) => session.id === action.session.id)) return state;
      if (validateCompletedEdit(action.session, action.today, state.healthRanges).length > 0) return state;
      return stamp({ ...state, sessions: [...state.sessions, action.session] }, nowIso);
    }
    case "load-sample":
      return stamp({
        ...state,
        sessions: [...state.sessions.filter((session) => !session.isSample), ...buildSampleSessions(action.today)],
      }, nowIso);
    case "clear-sample":
      return stamp({ ...state, sessions: state.sessions.filter((session) => !session.isSample) }, nowIso);
    case "import-merge": {
      const sessionIds = new Set(state.sessions.map((session) => session.id));
      const templateIds = new Set(state.templates.map((template) => template.id));
      const sessions = [...state.sessions, ...action.backup.sessions.filter((session) => !sessionIds.has(session.id))];
      const templates = [...state.templates, ...action.backup.templates.filter((template) => !templateIds.has(template.id))];
      const checkinDates = new Set(state.checkins.map((item) => item.date));
      const checkins = [...state.checkins, ...action.backup.checkins.filter((item) => !checkinDates.has(item.date))];
      const healthRangeIds = new Set(state.healthRanges.map((item) => item.id));
      const healthRanges = [
        ...state.healthRanges,
        ...(action.backup.healthRanges ?? []).filter((item) => !healthRangeIds.has(item.id)),
      ].slice(0, MAX_HEALTH_RANGES);
      const customIds = new Set(state.customExercises.map((item) => item.id));
      const customExercises = [
        ...state.customExercises,
        ...(action.backup.customExercises ?? []).filter((item) => !customIds.has(item.id)),
      ].slice(0, MAX_CUSTOM_EXERCISES);
      const metricDates = new Set(state.bodyMetrics.map((item) => item.date));
      const bodyMetrics = [
        ...state.bodyMetrics,
        ...(action.backup.bodyMetrics ?? []).filter((item) => !metricDates.has(item.date)),
      ]
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
        .slice(-MAX_BODY_METRICS);
      const importedActive = action.backup.active;
      const active =
        state.active || !importedActive || sessions.some((session) => session.id === importedActive.id)
          ? state.active
          : importedActive;
      return stamp({ ...state, sessions, templates, checkins, healthRanges, customExercises, bodyMetrics, active }, nowIso);
    }
    case "import-replace": {
      const replaced = backupToState(action.backup);
      return { ...replaced, updatedAt: nowIso };
    }
    case "clear-all":
      return initialState(nowIso);
    default:
      return state;
  }
}

export function reconcileActive(state: AppState, nowIso: string, gapMs = 90_000): AppState {
  if (!state.active || state.active.status !== "running") return state;
  const updated = Date.parse(state.updatedAt);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(updated) || !Number.isFinite(now) || now - updated <= gapMs) return state;
  return { ...state, active: pauseSession(state.active, state.updatedAt) };
}

function stamp(state: AppState, nowIso: string): AppState {
  return { ...state, updatedAt: nowIso };
}
