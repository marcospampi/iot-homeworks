import { OnDestroy, Signal, signal, WritableSignal } from "@angular/core";
import { concatMap, Subject, Subscriber, Subscription } from "rxjs";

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
	device_state: 'config'|'sync'|'loop';
};




export class Device {
	id!: string;
	name!: string;
	

	
	private _serializers = new Map<keyof DeviceState, CharacteristicSerializationUtil<any>>();
	private _syncing = signal(false);
	private _state!: WritableSignal<DeviceState>;
	private _queue = this.createQueue();

	public get state(): Signal<DeviceState> {
		return this._state;
	}

	public get syncing(): Signal<boolean> {
		return this._syncing;
	}



	constructor( private ble: BluetoothDevice ) {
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
			.then( gatt => gatt.getPrimaryService('e98ba5b6-9702-45ca-94e6-8707e05959e9'))
			.then( service => service.getCharacteristics() );

		// todo: handle error gracefully
		if (!characteristics) return;

		await Promise.all(characteristics.map( c => {
			const {uuid} = c;

			if ( !(uuid in uuid_to_property) ) return;
			const mapping = uuid_to_property[uuid];

			const name = mapping.name;
			const serializer = mapping.serializer(c);
			this._serializers.set(name, serializer);

			c.startNotifications().catch(console.error)
			
			const updateFn = () => serializer.read()
				.then( data => this.pathInternalState({ [name]: data }) )

			c.addEventListener('characteristicvaluechanged', (event: Event ) => {
				if ( event.target !== null && 'value' in event.target && event.target.value instanceof DataView ) {
					serializer.read(event.target.value).then( result => this.patchState({
						[name]: result
					}));
					console.log({event, uuid, name})
				}
			}) 
			return updateFn();
			

		}));

	}

	patchState(patches: Partial<DeviceState>) {
		if ( patches.group_count && this.state().group_id >=  patches.group_count ){
			this.patchState({group_id: 0});
		} 

		this.patchRemoteState(patches);
		this.pathInternalState(patches);
	}

	private patchRemoteState(patches: Partial<DeviceState>) {
		this._queue.next(patches);
	}

	private pathInternalState(patches: Partial<DeviceState>) {
		this._state.update( state => ({...state, ...patches}))
	}

	private async *createQueue(): AsyncGenerator<undefined, void, Partial<DeviceState>> {
		while ( true ) {
			const next = yield;
			this._syncing.set(true);
			for ( const [key, value] of Object.entries(next) as Array<[keyof DeviceState, any]> ) {
				// non aggiornare se lo stato è quello cachato
				// if ( this.state()[key] === value ) continue;
				await this._serializers.get(key as keyof DeviceState)?.write(value)
					.catch( error => {
						console.error({error, key, value })
					});
			}			
			this._syncing.set(false);
		}
	}
}



export interface CharacteristicSerializationUtil<T> { 
	write(value: T): Promise<void>
	read(buf?: DataView<ArrayBufferLike>): Promise<T>;
}

class IntegerIO implements CharacteristicSerializationUtil<number> {
	private tmp_buf = new DataView(new ArrayBuffer(4));
	constructor( private characteristic: BluetoothRemoteGATTCharacteristic) {}

	write(value: number ) {	
		this.tmp_buf.setUint32(0, value, true);
		return this.characteristic.writeValue(this.tmp_buf);
	}
	read(buf?: DataView<ArrayBufferLike>): Promise<number> {
		if ( buf ) return Promise.resolve(buf.getUint32(0))
		else return this.characteristic.readValue().then( result => this.read(result) );

	}
}

class MillisecondsIO implements CharacteristicSerializationUtil<number> {
	private tmp_buf = new DataView(new ArrayBuffer(4));
	constructor( private characteristic: BluetoothRemoteGATTCharacteristic) {}

	write(value: number ) {	
		this.tmp_buf.setUint32(0, Math.ceil(value * 1000), true);
		return this.characteristic.writeValue(this.tmp_buf);
	}
	read(buf?: DataView<ArrayBufferLike>): Promise<number> {
		if ( buf ) return Promise.resolve(buf.getUint32(0) / 1000 )
		else return this.characteristic.readValue().then( result => this.read(result) );

	}
}

class BooleanIO  implements CharacteristicSerializationUtil<boolean> {
	private tmp_buf = new DataView(new ArrayBuffer(4));
	constructor( private characteristic: BluetoothRemoteGATTCharacteristic) {}

	write(value: boolean ) {	

		this.tmp_buf.setUint32(0, value ? 1 : 0, true);
		return this.characteristic.writeValue(this.tmp_buf);
	}
	read(buf?: DataView<ArrayBufferLike>): Promise<boolean> {
		if ( buf ) return Promise.resolve(buf.getUint32(0) != 0 )
		else return this.characteristic.readValue().then( result => this.read(result) );
	}
}


class StringIO implements CharacteristicSerializationUtil<string> {
	private encoder = new TextEncoder();
	private decoder = new TextDecoder();
	constructor( private characteristic: BluetoothRemoteGATTCharacteristic) {
		
	}

	write(str: string ) {	
		return Promise.resolve();
		//return this.characteristic.writeValue(this.encoder.encode(str));
	}
	read(buf?: DataView<ArrayBufferLike>): Promise<string> {
		if ( buf ) return Promise.resolve(this.decoder.decode(buf));
		else return this.characteristic.readValue().then( result => this.read(result) );
	}
}

type BleMapping = {
	name: keyof DeviceState;
	serializer: (c: BluetoothRemoteGATTCharacteristic) => CharacteristicSerializationUtil<any>
}

export const uuid_to_property: Record<string, BleMapping> = {
	"ed29dd09-ca4c-4e49-8f67-4cf88592da96": {
		name: "pan_id",
		serializer: c => new IntegerIO(c)
	},
	"68c79005-c3c4-404b-8023-12e5ed8684f3": {
		name: "peer_id",
		serializer: c => new IntegerIO(c)
	},
	"e1f72cac-b7b5-4b88-8c18-6620715f5bbb": {
		name: "is_master",
		serializer: c => new BooleanIO(c)
	},

	"049d3bae-54e7-4b77-b7ca-c7e20e9aa779": {
		name: "group_id",
		serializer: c => new IntegerIO(c)
	},

	"f048cbec-ba22-45f6-8b57-d7b1080979fd": {
		name: "device_count",
		serializer: c => new IntegerIO(c)
	},

	"4ad9f30e-f4c5-45ea-b474-da6f17e46db0": {
		name: "group_count",
		serializer: c => new IntegerIO(c)
	},

	"bcd2aa24-9ed7-4cc2-8b51-ae0dad69df49": {
		name: "can_play",
		serializer: c => new IntegerIO(c)
	},

	"a2e7a989-74eb-4878-8f6d-a909eccb5617": {
		name: "semaphore_state",
		serializer: c => new StringIO(c)
	},
	"74a30de4-67f1-4219-a13f-274decaae974": {
		name: 'device_state',
		serializer: c => new StringIO(c)
	},
	"e09b9132-b4fa-4211-9bc9-59b257a5b585" : {
		name: "red_time",
		serializer: c => new MillisecondsIO(c)
	},
	"8ee0c6b3-8269-472c-a736-83c32b6f499c" : {
		name: "yellow_time",
		serializer: c => new MillisecondsIO(c)
	},
	"89e58fc3-60ef-49f7-8428-7dc5edb5f807" : {
		name: "green_time",
		serializer: c => new MillisecondsIO(c)
	}
};
