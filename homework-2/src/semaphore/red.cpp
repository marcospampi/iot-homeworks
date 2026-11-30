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
            if(settings.rounds == 0){
                timer.reset(SEMAPHORE_LOOP_TIME * (settings.group_id + 1));
            }
            else{
                timer.reset(SEMAPHORE_LOOP_TIME * (settings.group_count - 1));
            }
            settings.rounds++;
        }
    public:
        void loop() override {
            digitalWrite(LED_RED,    HIGH);
            digitalWrite(LED_YELLOW, LOW);
            digitalWrite(LED_GREEN,  LOW);

            display->clearDisplay();

            if(settings.is_master)
                DisplayUtils::setHeader("Master");

            DisplayUtils::drawProgressBar(timer.elapsed(),timer.getInterval());
            DisplayUtils::writeCountdown("FERMATI",((timer.remaining()+1000)/1000),false,22);
        }
};

SemaphoreState *semaphore_state_red = new RedState();
