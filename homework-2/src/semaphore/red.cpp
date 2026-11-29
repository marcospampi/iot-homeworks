#include <iot_board.h>
#include "ble-service.h"
#include "semaphore.h"
#include "settings.h"
#include "display.h"
#include "timer.h"

class RedState : public SemaphoreState {
    private:
        Timer timer;

    protected:
        void enter() {
            BLEInterfaceService::notify_semaphore_state("red");
            timer.reset(SEMAPHORE_LOOP_TIME);
        }
    public:
        void loop() override {
            digitalWrite(LED_RED,    HIGH);
            digitalWrite(LED_YELLOW, LOW);
            digitalWrite(LED_GREEN,  LOW);

            display->clearDisplay();

            if(settings.is_master)
                DisplayUtils::setHeader("Master");

            DisplayUtils::drawProgressBar(timer.elapsed(),SEMAPHORE_LOOP_TIME);
            DisplayUtils::writeCountdown("FERMATI",((timer.remaining()+1000)/1000),false,22);
        }
};

SemaphoreState *semaphore_state_red = new RedState();
