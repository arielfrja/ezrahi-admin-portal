/** Task 5.1 — Permanent staff (organizations/{orgId}/permanent_staff). */

export type StaffRole =
  | 'event_manager' | 'route_coordinator' | 'security' | 'clinic_head'
  | 'medic' | 'guide' | 'driver' | 'tail' | string;

export interface PermanentStaff {
  staffId: string;
  name: string;
  phone: string;
  email: string;
  defaultRole: StaffRole;
  active: boolean;
  createdAt?: unknown;
}

export interface StaffForm {
  name: string;
  phone: string;
  email: string;
  defaultRole: StaffRole;
  active: boolean;
}

/** Modern base-8 role ids (PRD §4.3) — shared with the event role config. */
export const STAFF_ROLE_LABELS: Record<string, string> = {
  event_manager: 'מנהל אירוע',
  route_coordinator: 'רכז מסלול',
  security: 'קב״ט',
  clinic_head: 'מנהל מרפאה',
  medic: 'חובש',
  guide: 'מדריך',
  driver: 'נהג / לוגיסטיקה',
  tail: 'מאסף',
};

export const STAFF_ROLE_OPTIONS = Object.keys(STAFF_ROLE_LABELS);
