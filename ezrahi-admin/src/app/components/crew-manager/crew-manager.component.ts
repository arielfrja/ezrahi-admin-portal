import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { AppLoaderComponent } from '../app-loader/app-loader.component';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';
import {
  CrewEditDialogComponent,
  CrewEditDialogResult,
} from '../crew-edit-dialog/crew-edit-dialog.component';
import { LiveService, LiveParticipant } from '../../services/live.service';
import { EventService } from '../../services/event.service';
import { InviteService } from '../../services/invite.service';
import {
  BASE_ROLES,
  EventRoleConfig,
  FieldEvent,
  defaultRolesConfig,
  rolesForEvent,
} from '../../models/event.model';
import { RoleInvite, inviteLink, inviteWhatsAppText } from '../../models/invite.model';
import { PILOT_ROLE_LABELS, personName, presenceLabel } from '../../utils/labels';

/**
 * /org/activities/:id/crew — the single crew-management surface (merged the
 * former /invites screen into it): crew table with add (role invite) /
 * edit / change role / remove, plus the per-event roles editor and the
 * existing invite links.
 */
@Component({
  selector: 'app-crew-manager',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTableModule,
    MatSnackBarModule,
    MatTooltipModule,
    AppLoaderComponent,
  ],
  template: `
    <div class="page" dir="rtl">
      <div class="head">
        <div>
          <h2>ניהול צוות — {{ event()?.name ?? '…' }}</h2>
          <p class="sub">כל הפעולות לניהול הצוות באירוע. השתמשו בכפתורים שמשמאל לפתיחת עורך התפקידים והזמנות חדשות.</p>
        </div>
        <div class="ops">
          <button mat-stroked-button type="button" (click)="rolesOpen.set(!rolesOpen())">
            <mat-icon>badge</mat-icon> {{ rolesOpen() ? 'סגור תפקידים' : 'תפקידי האירוע' }}
          </button>
          <button mat-flat-button color="primary" type="button" (click)="inviteOpen.set(!inviteOpen())">
            <mat-icon>person_add</mat-icon> {{ inviteOpen() ? 'סגור הזמנות' : 'הוספת איש צוות' }}
          </button>
        </div>
      </div>

      @if (rolesOpen()) {
        <mat-card class="card roles-card">
          <div class="roles-head">
            <div>
              <h3>תפקידי האירוע</h3>
              <p class="sub2">שמות, צבעים והרשאות לאירוע הזה בלבד — 8 התפקידים הקבועים נשארים קבועים. הדגלים בהפקת הזמנה נקבעים אוטומטית לפי התפקיד.</p>
            </div>
            <div class="row">
              <button mat-stroked-button type="button" (click)="resetRoles()" [disabled]="rolesSaving()">ברירת מחדל</button>
              <button mat-flat-button color="primary" type="button" (click)="saveRoles()" [disabled]="rolesSaving() || !rolesDirty()">
                @if (rolesSaving()) { <app-loader size="sm" color="#fff"></app-loader> } @else { שמור תפקידים }
              </button>
            </div>
          </div>
          <div class="role-grid">
            <div class="role-row head">
              <span>תפקיד</span>
              <span>שם מותאם</span>
              <span>צבע</span>
              <span>ניהולי</span>
              <span>מזמין</span>
              <span>רואה</span>
            </div>
            @for (r of roles(); track r.id; let i = $index) {
              <div class="role-row">
                <span class="base-role">{{ baseTitle(r.id) }}</span>
                <input
                  class="title-input"
                  [value]="r.title"
                  [placeholder]="baseTitle(r.id)"
                  (input)="setRoleField(i, 'title', $any($event.target).value)" />
                <input
                  class="color-input"
                  type="color"
                  [value]="r.color"
                  (input)="setRoleField(i, 'color', $any($event.target).value)" />
                <mat-checkbox
                  [checked]="r.isManagerial"
                  (change)="setRoleField(i, 'isManagerial', $event.checked)"></mat-checkbox>
                <mat-checkbox
                  [checked]="r.canInvite"
                  (change)="setRoleField(i, 'canInvite', $event.checked)"></mat-checkbox>
                <mat-select
                  class="vis-select"
                  multiple
                  [value]="r.visibleRoles"
                  placeholder="כולם"
                  (selectionChange)="setRoleField(i, 'visibleRoles', $event.value)">
                  @for (o of roles(); track o.id) {
                    @if (o.id !== r.id) {
                      <mat-option [value]="o.id">{{ o.title }}</mat-option>
                    }
                  }
                </mat-select>
              </div>
            }
          </div>
        </mat-card>
      }

      @if (inviteOpen()) {
        <mat-card class="card invite-card">
          <div class="invite-grid">
            <mat-form-field appearance="outline">
              <mat-label>תפקיד להזמנה</mat-label>
              <mat-select [value]="inviteRole()" (selectionChange)="setInviteRole($event.value)">
                @for (r of roles(); track r.id) {
                  <mat-option [value]="r.id">{{ r.title }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <div class="flag-chips">
              <span class="chip" [class.on]="inviteRoleCfg()?.isManagerial">ניהולי</span>
              <span class="chip" [class.on]="inviteRoleCfg()?.canInvite">מורשה להזמין</span>
              <span class="hint">נקבע אוטומטית לפי התפקיד</span>
            </div>
            <mat-form-field appearance="outline" class="uses-field">
              <mat-label>מכסת שימושים (ריק = ללא הגבלה)</mat-label>
              <input matInput type="number" min="1" dir="ltr" [value]="maxUses()"
                (input)="maxUses.set(parseUses($any($event.target).value))" />
            </mat-form-field>
            <button mat-flat-button color="primary" (click)="createInvite()" [disabled]="inviteBusy()">
              @if (inviteBusy()) { <app-loader size="sm" color="#fff"></app-loader> } @else { הפק קישור הזמנה }
            </button>
          </div>
          @if (lastInviteCode()) {
            <div class="result">
              <p><strong>קוד:</strong> <code dir="ltr">{{ lastInviteCode() }}</code></p>
              <p class="link" dir="ltr">{{ inviteLinkFor(lastInviteCode()) }}</p>
              <div class="row">
                <button mat-stroked-button (click)="copyInvite()">העתק קישור וקוד</button>
                <button mat-flat-button color="primary" (click)="shareInvite()">שתף בוואטסאפ</button>
              </div>
            </div>
          }

          <h3 class="invites-title">קישורי הזמנה קיימים</h3>
          <div class="table-wrap">
            @if (invitesLoading()) {
              <div class="loading-block"><app-loader size="lg"></app-loader> טוען הזמנות…</div>
            } @else {
            <table mat-table [dataSource]="invites()">
              <ng-container matColumnDef="code">
                <th mat-header-cell *matHeaderCellDef>קוד</th>
                <td mat-cell *matCellDef="let i"><code dir="ltr">{{ i.code }}</code></td>
              </ng-container>
              <ng-container matColumnDef="role">
                <th mat-header-cell *matHeaderCellDef>תפקיד</th>
                <td mat-cell *matCellDef="let i">{{ roleTitle(i.targetRole) }}</td>
              </ng-container>
              <ng-container matColumnDef="flags">
                <th mat-header-cell *matHeaderCellDef>דגלים</th>
                <td mat-cell *matCellDef="let i">{{ i.isManagerial ? 'ניהולי' : '' }} {{ i.canInvite ? '+מזמין' : '' }}</td>
              </ng-container>
              <ng-container matColumnDef="uses">
                <th mat-header-cell *matHeaderCellDef>ניצול</th>
                <td mat-cell *matCellDef="let i">{{ i.uses }}{{ i.maxUses ? '/' + i.maxUses : '' }}</td>
              </ng-container>
              <ng-container matColumnDef="active">
                <th mat-header-cell *matHeaderCellDef>פעיל</th>
                <td mat-cell *matCellDef="let i">
                  <mat-slide-toggle [checked]="i.active" [disabled]="busyCode() === i.code" (change)="toggleInvite(i, $event.checked)"></mat-slide-toggle>
                </td>
              </ng-container>
              <ng-container matColumnDef="share">
                <th mat-header-cell *matHeaderCellDef class="edge-col">שיתוף</th>
                <td mat-cell *matCellDef="let i" class="edge-col">
                  <button mat-icon-button color="primary" (click)="shareRow(i)" title="שתף בוואטסאפ">
                    <mat-icon>share</mat-icon>
                  </button>
                </td>
              </ng-container>
              <tr mat-header-row *matHeaderRowDef="inviteCols"></tr>
              <tr mat-row *matRowDef="let row; columns: inviteCols;"></tr>
            </table>
            @if (!invites().length) { <p class="empty">אין קישורי הזמנה עדיין.</p> }
            }
          </div>
        </mat-card>
      }

      <div class="mat-elevation-z2 table-wrap crew-wrap">
        @if (loading()) {
          <div class="loading-block"><app-loader size="lg"></app-loader> טוען צוות…</div>
        } @else {
        <table mat-table [dataSource]="crew()">
          <ng-container matColumnDef="name">
            <th mat-header-cell *matHeaderCellDef>שם</th>
            <td mat-cell *matCellDef="let p" class="who">
              <span class="dot" [style.background]="colorFor(p.role)"></span>
              <strong>{{ displayName(p) }}</strong>
              @if (!p.name) { <span class="hint">(ללא שם — לחצו עריכה)</span> }
            </td>
          </ng-container>
          <ng-container matColumnDef="role">
            <th mat-header-cell *matHeaderCellDef>תפקיד</th>
            <td mat-cell *matCellDef="let p">
              <mat-select class="role-select" [value]="p.role" [disabled]="busyUid() === p.uid"
                (selectionChange)="changeRole(p, $event.value)">
                @if (isUnknownRole(p.role)) {
                  <mat-option [value]="p.role" disabled>{{ pilotLabel(p.role) }} (מדור קודם)</mat-option>
                }
                @for (r of roles(); track r.id) {
                  <mat-option [value]="r.id">{{ r.title }}</mat-option>
                }
              </mat-select>
            </td>
          </ng-container>
          <ng-container matColumnDef="phone">
            <th mat-header-cell *matHeaderCellDef>טלפון</th>
            <td mat-cell *matCellDef="let p" class="phone">
              @if (p.phone) {
                <span class="phone-actions">
                  <a mat-icon-button [href]="'tel:' + p.phone" matTooltip="חייג"><mat-icon>call</mat-icon></a>
                  <a mat-icon-button [href]="waLink(p.phone)" target="_blank" rel="noopener" matTooltip="הודעה"><mat-icon>chat</mat-icon></a>
                </span>
                <span dir="ltr">{{ p.phone }}</span>
              } @else {
                <span class="hint">—</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef>סטטוס</th>
            <td mat-cell *matCellDef="let p">
              <span class="badge" [ngClass]="p.status">{{ presenceLabel(p.status) }}</span>
            </td>
          </ng-container>
          <ng-container matColumnDef="ops">
            <th mat-header-cell *matHeaderCellDef class="edge-col">פעולות</th>
            <td mat-cell *matCellDef="let p" class="edge-col">
              <button mat-icon-button color="primary" (click)="editCrew(p)" matTooltip="עריכת שם/טלפון">
                <mat-icon>edit</mat-icon>
              </button>
              @if (p.status !== 'REMOVED') {
                <button mat-icon-button color="warn" (click)="removeCrew(p)" matTooltip="הסרה מהאירוע">
                  <mat-icon>person_remove</mat-icon>
                </button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="cols"></tr>
          <tr mat-row *matRowDef="let row; columns: cols;"></tr>
        </table>
        @if (!crew().length) {
          <p class="empty">אין אנשי צוות עדיין — הוסיפו בהזמנה מלמעלה.</p>
        }
        }
      </div>
    </div>
  `,
  styles: [`
    .page { max-width: 1000px; margin: 0 auto; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    h2 { margin: 0; } .sub { margin: 2px 0 0; color: #64748b; font-size: 13px; }
    .ops { display: flex; gap: 8px; align-items: center; }
    .card { padding: 16px; margin: 12px 0 16px; }
    .invite-grid { display: grid; grid-template-columns: 260px 1fr 220px auto; gap: 12px; align-items: center; }
    .uses-field { width: 220px; }
    .flag-chips { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .chip { font-size: 12px; padding: 3px 10px; border-radius: 999px; background: #f1f5f9; color: #64748b; }
    .chip.on { background: #dcfce7; color: #15803d; font-weight: 600; }
    .hint { color: #94a3b8; font-size: 12px; }
    .result { margin-top: 12px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px; }
    .link { word-break: break-all; color: #1d4ed8; }
    .row { display: flex; gap: 8px; margin-top: 8px; }
    .invites-title { margin: 18px 0 8px; font-size: 15px; }
    .table-wrap { background: #fff; border-radius: 8px; overflow: hidden; }
    .crew-wrap { margin-top: 4px; }
    table { width: 100%; }
    .who { white-space: nowrap; }
    .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; flex: none; margin-left: 8px; vertical-align: middle; }
    .role-select { width: 160px; display: block; }
    .phone { white-space: nowrap; }
    .phone-actions { float: left; display: inline-flex; align-items: center; }
    .phone-actions a { vertical-align: middle; }
    .badge { font-size: 12px; font-weight: 700; padding: 2px 10px; border-radius: 999px; background: #e0f2fe; color: #075985; }
    .badge.REMOVED { background: #fee2e2; color: #991b1b; }
    /* Last column of a table: hug the row's end edge (left in RTL), never absorb spare width. */
    th.edge-col, td.edge-col { width: 1%; white-space: nowrap; text-align: end; padding-inline-end: 4px; }
    .badge.OFFLINE { background: #f1f5f9; color: #64748b; }
    .empty { text-align: center; color: #64748b; padding: 24px; }
    .loading-block { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 40px; color: #64748b; }
    .roles-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    .roles-head h3 { margin: 0 0 2px; font-size: 16px; }
    .sub2 { margin: 0; color: #64748b; font-size: 12px; }
    .role-grid { display: flex; flex-direction: column; gap: 2px; }
    .role-row { display: grid; grid-template-columns: 130px 1fr 56px 72px 72px 190px; gap: 10px; align-items: center; padding: 4px 0; }
    .role-row.head { font-size: 12px; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 4px; }
    .base-role { font-weight: 500; font-size: 13px; }
    .title-input { padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 6px; font: inherit; font-size: 13px; width: 100%; box-sizing: border-box; }
    .color-input { width: 44px; height: 30px; padding: 2px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff; cursor: pointer; }
    .vis-select { font-size: 13px; }
  `],
})
export class CrewManagerComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private live = inject(LiveService);
  private events = inject(EventService);
  private invitesSvc = inject(InviteService);
  private snack = inject(MatSnackBar);
  private dialog = inject(MatDialog);

  cols = ['name', 'role', 'phone', 'status', 'ops'];
  inviteCols = ['code', 'role', 'flags', 'uses', 'active', 'share'];
  eventId = signal<string>('');
  event = signal<FieldEvent | null>(null);
  crew = signal<LiveParticipant[]>([]);
  loading = signal(true);
  busyUid = signal<string | null>(null);

  inviteOpen = signal(false);
  inviteRole = signal<string>('guide');
  inviteBusy = signal(false);
  maxUses = signal<number | null>(null);
  lastInviteCode = signal<string>('');
  invites = signal<RoleInvite[]>([]);
  invitesLoading = signal(true);
  busyCode = signal<string | null>(null);

  rolesOpen = signal(false);
  /** Draft of the event's 8 roles (base + this-event overrides). */
  roles = signal<EventRoleConfig[]>(defaultRolesConfig());
  rolesSaving = signal(false);
  rolesDirty = signal(false);
  private rolesSeeded = false;

  inviteRoleCfg = computed(() => this.roles().find((r) => r.id === this.inviteRole()));

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.eventId.set(id);
    this.events.watchEvent(id, (e) => {
      this.event.set(e);
      // Seed the role editor once so live snapshots don't clobber local edits.
      if (!this.rolesSeeded && e) {
        this.roles.set(rolesForEvent(e));
        this.rolesSeeded = true;
      }
    });
    this.live.watchParticipants(id).subscribe({
      next: (list) => {
        this.crew.set(list);
        this.loading.set(false);
      },
      error: (e: Error) => {
        this.snack.open('שגיאה בטעינת הצוות: ' + e.message, 'סגור', { duration: 3500 });
        this.loading.set(false);
      },
    });
    this.invitesSvc.watchInvites(id).subscribe({
      next: (list) => {
        this.invites.set(list);
        this.invitesLoading.set(false);
      },
      error: (e: Error) => {
        this.snack.open('שגיאה בטעינת הזמנות: ' + e.message, 'סגור', { duration: 3500 });
        this.invitesLoading.set(false);
      },
    });
  }

  // ---- display helpers -----------------------------------------------------

  colorFor(role: string): string {
    return this.roles().find((r) => r.id === role)?.color ?? '#16a34a';
  }

  roleTitle(role: string): string {
    return this.roles().find((r) => r.id === role)?.title ?? PILOT_ROLE_LABELS[role] ?? role;
  }

  isUnknownRole(role: string): boolean {
    return !this.roles().some((r) => r.id === role);
  }

  pilotLabel(role: string): string {
    return PILOT_ROLE_LABELS[role] ?? role;
  }

  baseTitle(id: string): string {
    return BASE_ROLES.find((r) => r.id === id)?.title ?? id;
  }

  displayName(p: LiveParticipant): string {
    return personName(p.name, p.phone);
  }

  presenceLabel(status: string): string {
    return presenceLabel(status);
  }

  waLink(phone: string): string {
    return `https://wa.me/${phone.replace(/[^\d]/g, '')}`;
  }

  // ---- roles editor ----------------------------------------------------------

  setRoleField<K extends keyof EventRoleConfig>(idx: number, key: K, value: EventRoleConfig[K]): void {
    this.roles.update((list) => list.map((r, i) => (i === idx ? { ...r, [key]: value } : r)));
    this.rolesDirty.set(true);
  }

  resetRoles(): void {
    this.roles.set(defaultRolesConfig());
    this.rolesDirty.set(true);
  }

  async saveRoles(): Promise<void> {
    this.rolesSaving.set(true);
    try {
      await this.events.updateEvent(this.eventId(), { rolesConfig: this.roles() });
      this.rolesDirty.set(false);
      this.rolesSeeded = false; // re-seed from the saved snapshot
      this.snack.open('תפקידי האירוע נשמרו.', 'אישור', { duration: 2500 });
    } catch (e: unknown) {
      this.snack.open('שמירה נכשלה: ' + (e instanceof Error ? e.message : ''), 'סגור', { duration: 3500 });
    } finally {
      this.rolesSaving.set(false);
    }
  }

  // ---- crew actions ----------------------------------------------------------

  async changeRole(p: LiveParticipant, role: string): Promise<void> {
    if (role === p.role) return;
    this.busyUid.set(p.uid);
    try {
      await this.live.setParticipantRole(this.eventId(), p.uid, role);
      this.snack.open(`${this.displayName(p)} → ${this.roleTitle(role)}`, 'אישור', { duration: 2500 });
    } catch {
      this.snack.open('שינוי תפקיד נכשל.', 'סגור', { duration: 3000 });
    } finally {
      this.busyUid.set(null);
    }
  }

  editCrew(p: LiveParticipant): void {
    const ref = this.dialog.open(CrewEditDialogComponent, {
      width: '380px',
      data: { uid: p.uid, name: p.name, phone: p.phone, roleTitle: this.roleTitle(p.role) },
    });
    ref.afterClosed().subscribe(async (result: CrewEditDialogResult | null) => {
      if (!result) return;
      this.busyUid.set(p.uid);
      try {
        await this.live.updateParticipant(this.eventId(), p.uid, result);
        this.snack.open('הפרטים עודכנו.', 'אישור', { duration: 2500 });
      } catch {
        this.snack.open('עדכון נכשל.', 'סגור', { duration: 3000 });
      } finally {
        this.busyUid.set(null);
      }
    });
  }

  removeCrew(p: LiveParticipant): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: { title: 'הסרת איש צוות', message: `להסיר את ${this.displayName(p)} מהאירוע? הסמן שלו יוסתר מהמפה.` },
    });
    ref.afterClosed().subscribe(async (yes: boolean) => {
      if (!yes) return;
      this.busyUid.set(p.uid);
      try {
        await this.live.setParticipantStatus(this.eventId(), p.uid, 'REMOVED');
        this.snack.open('הוסר מהאירוע.', 'אישור', { duration: 2500 });
      } catch {
        this.snack.open('הסרה נכשלה.', 'סגור', { duration: 3000 });
      } finally {
        this.busyUid.set(null);
      }
    });
  }

  // ---- invite creation -------------------------------------------------------

  setInviteRole(role: string): void {
    this.inviteRole.set(role);
  }

  parseUses(value: unknown): number | null {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  async createInvite(): Promise<void> {
    const cfg = this.inviteRoleCfg();
    if (!cfg) return;
    this.inviteBusy.set(true);
    try {
      // Flags come from the per-event role config automatically.
      const code = await this.invitesSvc.createInvite(this.eventId(), {
        targetRole: cfg.id,
        isManagerial: cfg.isManagerial,
        canInvite: cfg.canInvite,
        maxUses: this.maxUses(),
      });
      this.lastInviteCode.set(code);
      this.snack.open('קישור ההזמנה הופק.', 'אישור', { duration: 2500 });
    } catch (e: unknown) {
      this.snack.open('הפקה נכשלה: ' + (e instanceof Error ? e.message : ''), 'סגור', { duration: 3500 });
    } finally {
      this.inviteBusy.set(false);
    }
  }

  inviteLinkFor(code: string): string {
    return inviteLink(code, this.eventId());
  }

  copyInvite(): void {
    const code = this.lastInviteCode();
    const text = `${code} ${inviteLink(code, this.eventId())}`;
    void navigator.clipboard?.writeText(text).then(
      () => this.snack.open('הועתק.', 'אישור', { duration: 2000 }),
      () => this.snack.open(text, 'סגור', { duration: 6000 }),
    );
  }

  shareInvite(): void {
    const code = this.lastInviteCode();
    const text = inviteWhatsAppText(
      this.event()?.name ?? '',
      this.roleTitle(this.inviteRole()),
      code,
      this.eventId(),
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener');
  }

  shareRow(i: RoleInvite): void {
    const text = inviteWhatsAppText(this.event()?.name ?? '', this.roleTitle(i.targetRole), i.code, this.eventId());
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener');
  }

  async toggleInvite(i: RoleInvite, active: boolean): Promise<void> {
    this.busyCode.set(i.code);
    try {
      await this.invitesSvc.setInviteActive(this.eventId(), i.code, active);
    } catch {
      this.snack.open('עדכון נכשל.', 'סגור', { duration: 3000 });
    } finally {
      this.busyCode.set(null);
    }
  }
}
