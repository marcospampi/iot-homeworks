import { OnDestroy, Signal, signal, WritableSignal } from "@angular/core";
import { concatMap, map, Subject, Subscriber, Subscription } from "rxjs";

export type Settings = {
	pan_id: number;
	device_count: number;
	group_count: number;
	green_time: number;
	yellow_time: number;
	red_time: number;
	can_play: boolean;
}
export type DeviceState = Settings & {
	pan_id: number;
	peer_id: number;
	is_master: boolean;
	group_id: number;
	device_count: number;
	group_count: number;
	can_play: boolean;
	semaphore_state: 'red' | 'yellow' | 'green' | 'blinking';
	device_state: 'config' | 'sync' | 'loop';
};




export class Device {
	id!: string;
	name!: string;



	private _helpers = new Map<keyof DeviceState, BaseCharacteristicHelper<any>>();
	private _syncing = signal(false);
	private _state!: WritableSignal<DeviceState>;
	private _queue = this.createQueue();

	public get state(): Signal<DeviceState> {
		return this._state;
	}

	public get syncing(): Signal<boolean> {
		return this._syncing;
	}



	constructor(private ble: BluetoothDevice) {
		this.id = ble.id;
		this.name = ble.name ?? 'Zio Pippo';
		this._state = signal({
			pan_id: 0,
			peer_id: 0,
			is_master: false,
			group_id: 0,
			device_count: 0,
			group_count: 0,
			can_play: false,
			semaphore_state: 'blinking',
			device_state: 'config',
			red_time: 1,
			yellow_time: 1,
			green_time: 1
		});



		//his._write_queue_subscription.add(
		//	this._write_queue.pipe(
		//		concatMap( next => this.processWriteQueue(next) )
		//	).subscribe()
		//;

		this.ble.addEventListener('gattserverdisconnected', this.cleanup.bind(this));
	}

	public static async create(ble: BluetoothDevice) {
		const device = new Device(ble);
		await device.init();
		return device;
	}

	public cleanup() {
		this._queue.return();
	}

	private async init() {
		const characteristics = await
			this.ble.gatt?.connect()
				.then(gatt => gatt.getPrimaryService('e98ba5b6-9702-45ca-94e6-8707e05959e9'))
				.then(service => service.getCharacteristics());

		// todo: handle error gracefully
		if (!characteristics) return;

		await Promise.all(characteristics.map(async characteristic => {
			const { uuid } = characteristic;

			if (!(uuid in characteristics_descriptors)) return;
			const descriptor = characteristics_descriptors[uuid];

			const name = descriptor.name;
			const helper = new descriptor.helper(characteristic, descriptor)
			this._helpers.set(name, helper);

		
			
			if ( helper.subscriptable === true ) {
				await characteristic.startNotifications().catch(console.error)
				characteristic.addEventListener('characteristicvaluechanged', (event: Event) => {
					if (event.target !== null && 'value' in event.target && event.target.value instanceof DataView) {
						helper.read(event.target.value).then(result => this.patchState({
							[name]: result
						}));
						console.log({ event, uuid, name })
					}
				})
			}
			if ( helper.readable === true ) {
				await helper.read()
						.then(data => this.patchInternalState({ [name]: data }))
			}
			return;


		}));

	}

	patchState(patches: Partial<DeviceState>) {

		if (patches.group_count && this.state().group_id >= patches.group_count) {
			this.patchState({ group_id: 0 });
		}

		this.patchRemoteState(patches);
		this.patchInternalState(patches);
	}

	private patchRemoteState(patches: Partial<DeviceState>) {
		this._queue.next(patches);
	}

	private patchInternalState(patches: Partial<DeviceState>) {
		this._state.update(state => ({ ...state, ...patches }))
	}

	private async *createQueue(): AsyncGenerator<undefined, void, Partial<DeviceState>> {
		while (true) {
			const next = yield;
			this._syncing.set(true);
			for (const [key, value] of Object.entries(next) as Array<[keyof DeviceState, any]>) {
				const helper = this._helpers.get(key as keyof DeviceState);

				if ( helper?.writable ) {
					await helper.write(value)
						.catch(error => {
							console.error({ error, key, value })
						});
				}
			}
			this._syncing.set(false);
		}
	}
}



abstract class BaseCharacteristicHelper<T> {
	name: keyof Settings;
  readable?: boolean;
  writable?: boolean;
  subscriptable?: boolean;	
	constructor(protected characteristic: BluetoothRemoteGATTCharacteristic, descriptor: CharacteristicDescriptor){
		this.name = descriptor.name as any;
		this.readable = descriptor.readable;
		this.writable = descriptor.writable;
		this.subscriptable = descriptor.subscriptable;
	}

	abstract write(value: T): Promise<void>
	abstract read(buf?: DataView<ArrayBufferLike>): Promise<T>;
}

class IntegerCharacteristicHelper extends BaseCharacteristicHelper<number> {
	private tmp_buf = new DataView(new ArrayBuffer(4));

	write(value: number) {
		this.tmp_buf.setUint32(0, value , true);
		return this.characteristic.writeValue(this.tmp_buf);
	}
	read(buf?: DataView<ArrayBufferLike>): Promise<number> {
		if (buf) {
			return Promise.resolve(buf.getUint32(0, true));
		}
		else {
			return this.characteristic.readValue().then(result => this.read(result));
		}

	}
}

class MillisecondsCharacteristicHelper extends IntegerCharacteristicHelper {

	override write(value: number) {
		return super.write(value * 1000);
	}
	override read(buf?: DataView<ArrayBufferLike>): Promise<number> {
		return super.read(buf).then( result => result / 1000 );
	}
}

class BooleanCharacteristicsHelper extends BaseCharacteristicHelper<boolean> {
	integer!: IntegerCharacteristicHelper;
	constructor(characteristic: BluetoothRemoteGATTCharacteristic, descriptor: CharacteristicDescriptor){
		super(characteristic, descriptor);
		this.integer = new IntegerCharacteristicHelper(characteristic, descriptor);
	}
	
	write(value: boolean) {
		return this.integer.write(value ? 1 : 0);
	}
	read(buf?: DataView<ArrayBufferLike>): Promise<boolean> {
		return this.integer.read(buf).then( next => next != 0);
	}
}


class StringCharacteristicsHelper extends BaseCharacteristicHelper<string> {
	private encoder = new TextEncoder();
	private decoder = new TextDecoder();

	write(str: string) {
		return this.characteristic.writeValue(this.encoder.encode(str));
	}
	read(buf?: DataView<ArrayBufferLike>): Promise<string> {
		if (buf) return Promise.resolve(this.decoder.decode(buf));
		else return this.characteristic.readValue().then(result => this.read(result));
	}
}

type HelperConstructor = {
	new(characteristic: BluetoothRemoteGATTCharacteristic, descriptor: CharacteristicDescriptor): BaseCharacteristicHelper<any>;
};

type CharacteristicDescriptor = {
	name: keyof DeviceState;
	helper: HelperConstructor
	readable?: boolean;
	writable?: boolean;
	subscriptable?: boolean;
}



export const characteristics_descriptors: Record<string, CharacteristicDescriptor> = {
	"ed29dd09-ca4c-4e49-8f67-4cf88592da96": {
		name: "pan_id",
		helper: IntegerCharacteristicHelper,
		writable: true,
		readable: true
	},
	"68c79005-c3c4-404b-8023-12e5ed8684f3": {
		name: "peer_id",
		helper: IntegerCharacteristicHelper,
		writable: true,
		readable: true

	},
	"e1f72cac-b7b5-4b88-8c18-6620715f5bbb": {
		name: "is_master",
		helper: BooleanCharacteristicsHelper,
		writable: true,
		readable: true

	},

	"049d3bae-54e7-4b77-b7ca-c7e20e9aa779": {
		name: "group_id",
		helper: IntegerCharacteristicHelper,
		writable: true,
		readable: true
	},

	"f048cbec-ba22-45f6-8b57-d7b1080979fd": {
		name: "device_count",
		helper: IntegerCharacteristicHelper,
		writable: true,
		readable: true

	},

	"4ad9f30e-f4c5-45ea-b474-da6f17e46db0": {
		name: "group_count",
		helper: IntegerCharacteristicHelper,
		writable: true,
		readable: true

	},

	"bcd2aa24-9ed7-4cc2-8b51-ae0dad69df49": {
		name: "can_play",
		helper: IntegerCharacteristicHelper,
		writable: true,
		readable: true,
		subscriptable: true

	},

	"a2e7a989-74eb-4878-8f6d-a909eccb5617": {
		name: "semaphore_state",
		helper:  StringCharacteristicsHelper,
		subscriptable: true,
		readable: true

	},
	"74a30de4-67f1-4219-a13f-274decaae974": {
		name: 'device_state',
		helper: StringCharacteristicsHelper,
		subscriptable: true,
		readable: true

	},
	"e09b9132-b4fa-4211-9bc9-59b257a5b585": {
		name: "red_time",
		helper: MillisecondsCharacteristicHelper,
		readable: true,
		writable: true
	},
	"8ee0c6b3-8269-472c-a736-83c32b6f499c": {
		name: "yellow_time",
		helper: MillisecondsCharacteristicHelper,
		readable: true,
		writable: true
	},
	"89e58fc3-60ef-49f7-8428-7dc5edb5f807": {
		name: "green_time",
		helper: MillisecondsCharacteristicHelper,
		readable: true,
		writable: true
	}
};
