#include "device.h"
#include "ble-service.h"
#include "semaphore.h"
#include <iot_board.h>
#include "settings.h"
#include "display.h"


class ConfigState : public DeviceState {
    public:
        void enter() override {
            SemaphoreState::set_state(SEMAPHORE_BLINKING);
            BLEInterfaceService::notify_device_state("config");
            settings.rounds = 0;
        }
        void loop() override {
            if(settings.is_master)
                DisplayUtils::showMessage("Master","CONFIG",0,22);
            else
                DisplayUtils::writeText("CONFIG",22,16,2,true,true);

            if(settings.can_play) {
                set_state(DEVICE_SYNC);
            }
        }
};

DeviceState *device_state_config = new ConfigState();
