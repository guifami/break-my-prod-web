import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Incident, Phase, phaseOf } from './domain/incident';
import { McpInvite } from './features/mcp-invite/mcp-invite';
import { OnCall } from './features/on-call/on-call';
import { ShopFloor } from './features/shop-floor/shop-floor';
import { TrackRecord } from './features/track-record/track-record';
import { WarRoom } from './features/war-room/war-room';
import { ApiConfig } from './infrastructure/api-config';
import { IncidentStore } from './state/incident-store';
import { ShopMonitor } from './state/shop-monitor';
import { Curtain } from './ui/curtain';

const SKIES: Record<Phase, string> = {
  calm: '#6cc5ff',
  broken: '#ff5a3c',
  deciding: '#ffc629',
  solved: '#58dba0',
  beaten: '#b39bff',
  closed: '#c9ced8',
};

@Component({
  selector: 'app-root',
  imports: [McpInvite, OnCall, ShopFloor, TrackRecord, WarRoom],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App implements OnInit {
  protected readonly store = inject(IncidentStore);
  protected readonly shop = inject(ShopMonitor);
  protected readonly curtain = inject(Curtain);
  protected readonly config = inject(ApiConfig);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** What is on the screen. It follows the store, with a transition when the phase changes. */
  protected readonly scene = signal<{ phase: Phase; incident: Incident | null }>({
    phase: 'calm',
    incident: null,
  });
  protected readonly sky = computed(() => SKIES[this.scene().phase]);

  protected readonly sync = effect(() => {
    const incident = this.store.incident();
    const phase = phaseOf(incident);
    const show = () => this.scene.set({ phase, incident });
    if (phase === untracked(this.scene).phase) {
      show();
    } else {
      this.shop.readNow();
      this.curtain.change(() => {
        show();
        this.meta.updateTag({ name: 'theme-color', content: this.sky() });
        // The button that had the focus is gone, so the new headline takes it.
        setTimeout(() => this.focusHeadline());
      });
    }
  });

  ngOnInit(): void {
    this.store.start();
  }

  /** It never interrupts someone who is using the page or reading the sections below. */
  private focusHeadline(): void {
    const { scrollY, innerHeight } = this.document.defaultView!;
    if (this.document.activeElement === this.document.body && scrollY < innerHeight) {
      this.host.nativeElement.querySelector('h1')!.focus();
    }
  }
}
