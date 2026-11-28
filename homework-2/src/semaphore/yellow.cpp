#include <iot_board.h>
#include "ble-service.h"
#include "semaphore.h"

class YellowState : public SemaphoreState {
    protected:
        void enter() {
            BLEInterfaceService::notify_semaphore_state("blinking");
        }
    public:
        void loop() override {
            digitalWrite(LED_RED,    LOW);
            digitalWrite(LED_YELLOW, HIGH);
            digitalWrite(LED_GREEN,  LOW);

            if(millis() - timer > SEMAPHORE_YELLOW_TIME)
                SemaphoreState::set_state(SEMAPHORE_RED);
        }
};

SemaphoreState *semaphore_state_yellow = new YellowState();
