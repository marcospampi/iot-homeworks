
import { Component, computed, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Devices } from './services/devices';
import { AsyncPipe, JsonPipe } from '@angular/common';
import { map } from 'rxjs';
import { SettingsComponent } from './components/settings/settings';
import { DeviceComponent } from './components/device-component/device-component';
import { toSignal } from '@angular/core/rxjs-interop';
@Component({
  imports: [RouterOutlet, JsonPipe, AsyncPipe, SettingsComponent, DeviceComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  svc = inject(Devices);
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
