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

}
