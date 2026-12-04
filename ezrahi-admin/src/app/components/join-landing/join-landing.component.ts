import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Public (unauthenticated) landing page for field invite links.
 *  Shown when the app is not installed or the https link opens in a browser. */
@Component({
  selector: 'app-join-landing',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="wrap" dir="rtl">
      <h1>אזרחי — הצטרפות לאירוע</h1>
      @if (code()) {
        <p class="lead">קיבלת הזמנה לאירוע. התקינו את אפליקציית אזרחי והצטרפו באמצעות הקוד:</p>
        <div class="code">{{ code() }}</div>
        <p class="hint">אפשר גם להדביק את הקוד במסך „הצטרפות לאירוע” באפליקציה.</p>
        <div class="actions">
          <a class="primary" [href]="appLink()">פתח באפליקציה</a>
          <a class="secondary" [href]="installUrl" target="_blank" rel="noopener">התקן אפליקציה</a>
          <button type="button" class="secondary" (click)="copyCode()">העתק קוד</button>
        </div>
        @if (copied()) { <p class="hint">הקוד הועתק.</p> }
      } @else {
        <p class="lead">הקישור אינו תקין — חסר קוד הזמנה.</p>
      }
    </div>
  `,
  styles: [`
    .wrap { max-width: 560px; margin: 8vh auto; padding: 24px; font-family: inherit; }
    h1 { font-size: 26px; margin-bottom: 12px; }
    .lead { color: #555; line-height: 1.6; }
    .code { font: 700 40px/1.2 monospace; letter-spacing: 6px; padding: 20px; margin: 20px 0;
            text-align: center; border: 2px dashed #1565c0; border-radius: 12px; color: #1565c0; }
    .hint { color: #777; font-size: 14px; }
    .actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 24px; }
    a, button { padding: 12px 18px; border-radius: 8px; font-size: 16px; cursor: pointer; text-decoration: none; }
    .primary { background: #1565c0; color: white; }
    .secondary { background: #eef4fb; color: #1565c0; border: 1px solid #1565c0; }
  `],
})
export class JoinLandingComponent implements OnInit {
  readonly code = signal('');
  readonly eventId = signal('');
  readonly copied = signal(false);
  readonly appLink = computed(() =>
    `ezrahi://join?code=${this.code()}&eventId=${this.eventId()}`);

  // Replace with the Play Store listing once published; until then this is
  // the package search URL, which always resolves on Android.
  readonly installUrl =
    'https://play.google.com/store/apps/details?id=com.arielfaridja.ezrahi';

  constructor(private readonly route: ActivatedRoute) {}

  ngOnInit(): void {
    this.code.set(this.route.snapshot.queryParamMap.get('code') ?? '');
    this.eventId.set(this.route.snapshot.queryParamMap.get('eventId') ?? '');
  }

  copyCode(): void {
    void navigator.clipboard?.writeText(this.code()).then(() => this.copied.set(true));
  }
}
