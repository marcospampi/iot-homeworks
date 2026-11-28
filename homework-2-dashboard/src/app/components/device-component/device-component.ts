import { Component, computed, input } from '@angular/core';
import { Device } from '../../services/Device';

@Component({
  imports: [],
  selector: 'device',
  styleUrl: './device-component.css',
  templateUrl: './device-component.html',
})
export class DeviceComponent {
  device = input.required <Device>();

  state = computed(() => this.device().state() );

  groups = computed(() => {
    const grop_count = this.state().group_count;
    return new Array(grop_count).fill(1).map( (_, i) => i );
  });


  updateGroupId(event: Event ) {
    if ( !(event.target instanceof HTMLSelectElement) ) return;
    this.device().patchState({group_id: Number(event.target.value)});
  }
}
