#include <iot_board.h>
#include "ble-service.h"
#include "semaphore.h"

class RedState : public SemaphoreState {
    protected:
        void enter() {
            BLEInterfaceService::notify_semaphore_state("red");
        }
    public:
        void loop() override {
            digitalWrite(LED_RED,    HIGH);
            digitalWrite(LED_YELLOW, LOW);
            digitalWrite(LED_GREEN,  LOW);
        }
};

SemaphoreState *semaphore_state_red = new RedState();
