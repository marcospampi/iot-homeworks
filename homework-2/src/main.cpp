#include "ble-service.h"
#include "device.h"
#include "semaphore.h"
#include "settings.h"
#include "zigbee-service.h"
#include <iot_board.h>

void setup() {
  sleep(3);
  IoTBoard::init_leds(); /// uwu
  IoTBoard::init_serial();
  IoTBoard::init_display();
  IoTBoard::init_spi();
  IoTBoard::init_zigbee();


  
  
  BLEInterfaceService::init();
  ZigBeeService::init();
  DeviceState::set_state(DEVICE_CONFIG);
  SemaphoreState::set_state(SEMAPHORE_BLINKING);

}


void loop() {


  
  DeviceState::get_state()->loop();
  SemaphoreState::get_state()->loop();
  ZigBeeService::recv();

  if (IoTBoard::runEvery(500), 1) {
    display->clearDisplay();
    display->setCursor(0, 0);
    display->printf("is_master: %d\n", settings.is_master);
    display->printf("peer_id: %d\n", settings.peer_id);
    display->printf("device_count: %d\n", settings.device_count);
    display->printf("group_count: %d\n", settings.group_count);
    display->printf("can_play: %d\n", settings.can_play);
    display->printf("zigbee rx: %d\n", ZigBeeService::count_rx());
    display->printf("zigbee tx: %d\n", ZigBeeService::count_tx());
    display->display();
  }
}
