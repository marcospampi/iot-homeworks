#include "device.h"
#include "ble-service.h"
#include "semaphore.h"
#include <iot_board.h>
#include "settings.h"


class ConfigState : public DeviceState {
    public:
        void enter() override {
            SemaphoreState::set_state(SEMAPHORE_BLINKING);
            BLEInterfaceService::notify_device_state("config");
        }
        void loop() override {
            if(settings.can_play) {
                set_state(DEVICE_SYNC);
            }
        }
};

DeviceState *device_state_config = new ConfigState();
