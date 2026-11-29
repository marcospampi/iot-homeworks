#include <iot_board.h>
#include "ble-service.h"
#include "semaphore.h"
#include "settings.h"
#include "display.h"
#include "timer.h"

class YellowState : public SemaphoreState {
    private:
        Timer timer;

    protected:
        void enter() {
            BLEInterfaceService::notify_semaphore_state("blinking");
            timer.reset(SEMAPHORE_YELLOW_TIME);
        }
    public:
        void loop() override {
            digitalWrite(LED_RED,    LOW);
            digitalWrite(LED_YELLOW, HIGH);
            digitalWrite(LED_GREEN,  LOW);

            display->clearDisplay();

            if(settings.is_master)
                DisplayUtils::setHeader("Master");

            DisplayUtils::drawProgressBar(timer.elapsed(),SEMAPHORE_YELLOW_TIME);
            DisplayUtils::writeCountdown("RALLENTA",((timer.remaining()+1000)/1000),false,16);

            if(timer())
                SemaphoreState::set_state(SEMAPHORE_RED);
        }
};

SemaphoreState *semaphore_state_yellow = new YellowState();
