import { Component } from '@angular/core';
import { Lock, LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-exclusivity-banner',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './exclusivity-banner.html',
  host: { class: 'block min-w-0' },
})
export class ExclusivityBanner {
  readonly lockIcon = Lock;
}
