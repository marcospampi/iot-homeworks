
import { Component, computed, inject, signal } from '@angular/core';
import { DevicesService } from './services/devices-service';
import { SettingsComponent } from './components/settings/settings';
import { DeviceComponent } from './components/device-component/device-component';
@Component({
  imports: [ SettingsComponent, DeviceComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  svc = inject(DevicesService);
  devices = this.svc.devices;
  devices_count = computed(() => this.devices()?.length )
  protected readonly title = signal('ble-demo');

  togglePlay(event: Event) {
    this.svc.togglePlay();
    if (event.target instanceof HTMLButtonElement ) {
      event.target.disabled = true;
    }
  }
}
