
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
  devices = toSignal(this.svc.getDevices(), {initialValue: []});
  devices_count = computed(() => this.devices()?.length )
  protected readonly title = signal('ble-demo');

  togglePlay(event: Event) {
    if ( this.svc.settings().device_count < 1 ) return;

    this.svc.settings.update( state =>({...state, can_play: !state.can_play }));
    if ( event.target instanceof HTMLButtonElement ) {
      const target = event.target;
      target.disabled = true;
      setTimeout(() => {
        target.disabled = false;
      }, 1000);
    }
  }
}
