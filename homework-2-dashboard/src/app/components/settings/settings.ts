import { Component, linkedSignal, model } from '@angular/core';
import { form, FormField, max, min, pattern, required, validate } from '@angular/forms/signals';
import { Settings } from '../../services/device';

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
      pan_id: '0x' + settings.pan_id.toString(16).toUpperCase(),
      group_count: settings.group_count.toString()
    }
    return result;
  });

  form = form(this.formData, schema => {
    required(schema);

    validate(schema.pan_id, ({value}) => {
      const as_number = Number(value());
      const valid_pattern = /^\d+$|^0x[0-9a-f]{1,4}$/i.test(value())

      if ( (as_number < 1 || as_number > 2**16 - 1) || !valid_pattern) {
        return { kind: 'invalid-value', message: "Il valore deve essere un intero senza segno a 16bit."}
      }  
      return null;
    })
    min(schema.green_time, 1);
    min(schema.yellow_time, 1);
    min(schema.red_time, 1);
  });


  saveSettings(event: Event) {
    event.preventDefault();

    const formValue = this.form().value();
    

    let pan_id = Math.max(Math.min(Number(formValue.pan_id), 2**16 - 1), 1);
    
    const data = {
      ...formValue,
      pan_id: pan_id,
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
