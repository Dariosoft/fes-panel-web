import { Component, inject } from '@angular/core';
import {
  CircleAlert,
  CircleCheck,
  Info,
  LucideAngularModule,
  type LucideIconData,
} from 'lucide-angular';
import { ToastService, ToastType } from '../../services/toast/toast.service';

@Component({
  selector: 'app-toast-outlet',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './toast-outlet.html',
})
export class ToastOutlet {
  private readonly toastService = inject(ToastService);

  readonly toasts = this.toastService.toasts;
  private readonly successIcon = CircleCheck;
  private readonly errorIcon = CircleAlert;
  private readonly infoIcon = Info;

  iconFor(type: ToastType): LucideIconData {
    if (type === 'success') {
      return this.successIcon;
    }
    if (type === 'error') {
      return this.errorIcon;
    }
    return this.infoIcon;
  }
}
