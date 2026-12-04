/** Task 5.3 — Hierarchical role invites (events/{id}/invites, doc id == 6-digit code). */

export interface RoleInvite {
  code: string;
  targetRole: string;
  isManagerial: boolean;
  canInvite: boolean;
  createdBy: string;
  /** Auto direct-superior when the creator is managerial. */
  parentManagerUid?: string | null;
  maxUses?: number | null;
  uses: number;
  active: boolean;
  createdAt?: unknown;
}

export interface CreateInviteRequest {
  targetRole: string;
  isManagerial: boolean;
  canInvite: boolean;
  maxUses?: number | null;
}

/** Public landing page on the deployed portal domain. Shows the code and an
 *  "Open in app" / "Install" fallback when the app is not installed.
 *  eventId lets the app GET the invite doc directly (rules allow `get` but not
 *  collection-group `list` for field users). */
export function inviteLink(code: string, eventId: string): string {
  return `https://ezrahi-admin-portal.web.app/join?code=${code}&eventId=${eventId}`;
}

export function inviteWhatsAppText(eventName: string, roleTitle: string, code: string, eventId: string): string {
  const link = inviteLink(code, eventId);
  return encodeURIComponent(
    `הוזמנת לאירוע "${eventName}" בתפקיד ${roleTitle}.\nקוד הצטרפות: ${code}\nקישור: ${link}`,
  );
}
