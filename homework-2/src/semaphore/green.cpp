#include <iot_board.h>
#include "ble-service.h"
#include "semaphore.h"
#include "settings.h"
#include "display.h"
#include "timer.h"

class GreenState : public SemaphoreState {
    private:
        Timer timer;

    protected:
        void enter() {
            BLEInterfaceService::notify_semaphore_state("green");
            timer.reset(SEMAPHORE_GREEN_TIME);
        }
        public:
        void loop() override {
            digitalWrite(LED_RED,    LOW);
            digitalWrite(LED_YELLOW, LOW);
            digitalWrite(LED_GREEN,  HIGH);

            display->clearDisplay();

            if(settings.is_master)
                DisplayUtils::setHeader("Master");

            DisplayUtils::drawProgressBar(timer.elapsed(),SEMAPHORE_GREEN_TIME);
            DisplayUtils::writeCountdown("SGASA BRO",((timer.remaining()+1000)/1000),false,10);

            if(timer())
                SemaphoreState::set_state(SEMAPHORE_YELLOW);
        }
};

SemaphoreState *semaphore_state_green = new GreenState();
