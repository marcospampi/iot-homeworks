import { Component, input, linkedSignal, model, signal } from '@angular/core';
import { Devices } from '../../services/devices';
import { form, FormField, max, min, pattern, required, submit } from '@angular/forms/signals';
import { Settings } from '../../services/Device';

@Component({
  imports: [
    FormField
  ],
  selector: 'app-settings',
  styleUrl: './settings.css',
  templateUrl: './settings.html',
})
export class SettingsComponent {

  settings = model.required<Settings>();
  
  private reset_field: any;
  

  private formData = linkedSignal(() => {
    const settings = this.settings();

    const result = this.reset_field =  {
      ...settings,
      group_count: settings.group_count.toString()
    }
    return result;
  });

  form = form(this.formData, schema => {
    required(schema);
    min(schema.pan_id, 1);
    max(schema.pan_id, 2**16 - 1);
    min(schema.green_time, 1);
    min(schema.yellow_time, 1);
    min(schema.red_time, 1);
  });


  saveSettings(event: Event) {
    event.preventDefault();

    const formValue = this.form().value();
    const data = {
      ...formValue,
      group_count: Number(formValue.group_count),
    };

    this.settings.set(data);
    this.form().reset();

  }

  resetSettings(event: Event) {
    event.preventDefault();
    
    this.form().reset(this.reset_field);
  }
}
