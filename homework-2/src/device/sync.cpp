#include "device.h"
#include "semaphore.h"
#include "zigbee-service.h"
#include "ble-service.h"
#include "settings.h"
#include "display.h"

class SyncState : public DeviceState {
    public:
        void enter() override {
            BLEInterfaceService::notify_device_state("sync");
            SemaphoreState::set_state(SEMAPHORE_BLINKING);

            ZigBeeService::set_pan_id(settings.pan_id);
            ZigBeeService::set_peer_id(settings.peer_id);
            ZigBeeService::set_channel(17);

            settings.rounds = 0;
        }

        void loop() override {
            if(settings.can_play == false){
                set_state(DEVICE_CONFIG);
                return;
            }

            if(settings.is_master)
                DisplayUtils::showMessage("Master","SYNC",0,22);
            else
                DisplayUtils::writeText("SYNC",25,16,2,true,true);

            if(!settings.is_master){
                ZigBeeService::send_heartbeat();
            }

            if(ZigBeeService::all_heartbeats_ok()){
                set_state(DEVICE_LOOP);
            }
        }
};

DeviceState *device_state_sync = new SyncState();
