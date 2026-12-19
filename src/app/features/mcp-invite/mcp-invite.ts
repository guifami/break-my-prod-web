import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Sharing } from '../../ui/sharing';

@Component({
  selector: 'app-mcp-invite',
  templateUrl: './mcp-invite.html',
  styleUrl: './mcp-invite.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class McpInvite {
  readonly url = input.required<string>();

  private readonly sharing = inject(Sharing);
  protected readonly copied = signal(false);

  protected async copy(): Promise<void> {
    this.copied.set(await this.sharing.copy(this.url()));
  }
}
