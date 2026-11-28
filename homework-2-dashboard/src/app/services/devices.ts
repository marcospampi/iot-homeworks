import { computed, inject, OnDestroy, Service, signal, Signal } from '@angular/core';
import { Device, DeviceState, Settings, uuid_to_property } from './Device';
import { BehaviorSubject, firstValueFrom, Observable, Subscription } from 'rxjs';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';

const UUID_BLE_SERVICE = 'e98ba5b6-9702-45ca-94e6-8707e05959e9';

const DEFAULT_SETTINGS = {
	device_count: 0,
	pan_id: 0xCAFE,
	group_count: 2,
	green_time: 4,
	yellow_time: 2,
	red_time: 1,
	can_play: false,
};
@Service()
export class Devices implements OnDestroy {
	private counter = 1;
	private devices_map = new Map<string, Device>();

	private devices$ = new BehaviorSubject<Device[]>([]);
	private subscriptions = new Subscription();

	public settings = signal(DEFAULT_SETTINGS);
	public devices = toSignal(this.devices$, { initialValue: [] });

	public devices_state = computed(() => {
		const devices = this.devices();
		const loop = devices.length > 0 && devices.every(next => next.state().device_state === 'loop');
		const config = devices.length > 0 && devices.every(next => next.state().device_state === 'config');

		if (loop) return 'loop';
		else if (config) return 'config';
		else return 'indeterminate'
	})



	constructor() {
		this.subscriptions.add(
			toObservable(this.settings)
				.subscribe(change => this.patchAll({ ...change }))
		);

	}
	ngOnDestroy(): void {
		this.subscriptions.unsubscribe();
	}
	public togglePlay() {
		if (this.devices_state() === 'indeterminate') return;
		this.settings.update(state => ({ ...state, can_play: !state.can_play }));
	}
	public getDevices(): Observable<Array<Device>> {
		return this.devices$.asObservable();
	}
	public requestDevice() {
		const requestPromise = navigator.bluetooth.requestDevice({
			filters: [{ services: [UUID_BLE_SERVICE] }]
		});

		return requestPromise.then(
			device => this.addDevice(device)
		);
	}

	private async addDevice(bleDevice: BluetoothDevice) {

		const device = await Device.create(bleDevice);
		device.patchState({
			is_master: this.counter === 1,
			peer_id: this.counter++,
		});
		this.devices_map.set(bleDevice.id, device)
		bleDevice.addEventListener('gattserverdisconnected', ev => this.removeDevice(bleDevice));

		this._update();

	}

	private _update() {
		const new_array = Array.from(this.devices_map.values());
		this.devices$.next(
			new_array
		);
		this.settings.update(state => ({ ...state, device_count: new_array.length }))
	}

	private removeDevice(device: BluetoothDevice) {
		this.devices_map.delete(device.id);
		this._update();
	}

	private patchAll(data: Partial<Settings>) {
		const devices = this.devices$.value;
		for (const device of devices)
			device.patchState(data);
	}




}
