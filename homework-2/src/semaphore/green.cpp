#include <iot_board.h>
#include "ble-service.h"
#include "semaphore.h"

class GreenState : public SemaphoreState {
    protected:
        void enter() {
            BLEInterfaceService::notify_semaphore_state("green");
        }    
        public:
        void loop() override {
            digitalWrite(LED_RED,    LOW);
            digitalWrite(LED_YELLOW, LOW);
            digitalWrite(LED_GREEN,  HIGH);

            if(millis() - timer > SEMAPHORE_GREEN_TIME)
                SemaphoreState::set_state(SEMAPHORE_YELLOW);
        }
};

SemaphoreState *semaphore_state_green = new GreenState();
