#include "ble-service.h"
#include "settings.h"
#include <BLEDevice.h>
static BLEServer *server;

#define SERVICE_UUID        "e98ba5b6-9702-45ca-94e6-8707e05959e9"
static BLEService *service;

#define PAN_ID_UUID         "ed29dd09-ca4c-4e49-8f67-4cf88592da96"
static BLECharacteristic *pan_id_characteristic;

#define PEER_ID_UUID        "68c79005-c3c4-404b-8023-12e5ed8684f3"
static BLECharacteristic *peer_id_characteristic;

#define IS_MASTER_UUID      "e1f72cac-b7b5-4b88-8c18-6620715f5bbb"
static BLECharacteristic *is_master_characteristic;

#define GROUP_ID_UUID       "049d3bae-54e7-4b77-b7ca-c7e20e9aa779"
static BLECharacteristic *group_id_characteristic;

#define DEVICE_COUNT_UUID   "f048cbec-ba22-45f6-8b57-d7b1080979fd"
static BLECharacteristic *device_count_characteristic; // master only

#define GROUP_COUNT_UUID    "4ad9f30e-f4c5-45ea-b474-da6f17e46db0"
static BLECharacteristic *group_count_characteristic; // master only

#define CAN_PLAY_UUID       "bcd2aa24-9ed7-4cc2-8b51-ae0dad69df49"
static BLECharacteristic *can_play_characteristic;

#define SEMAPHORE_STATE_UUID "a2e7a989-74eb-4878-8f6d-a909eccb5617"
static BLECharacteristic *semaphore_state_characteristic;

#define DEVICE_STATE_UUID "74a30de4-67f1-4219-a13f-274decaae974"
static BLECharacteristic *device_state_characteristic;

#define RED_TIME_UUID "e09b9132-b4fa-4211-9bc9-59b257a5b585"
static BLECharacteristic *red_time_characteristic;

#define YELLOW_TIME_UUID "8ee0c6b3-8269-472c-a736-83c32b6f499c"
static BLECharacteristic *yellow_time_characteristic;

#define GREEN_TIME_UUID "89e58fc3-60ef-49f7-8428-7dc5edb5f807"
static BLECharacteristic *green_time_characteristic;

class CharacteristicCallbacks : public BLECharacteristicCallbacks {
    void onWrite(BLECharacteristic *c) {
        // passiamo solo interi
        int length = c->getLength();
        if ( length != sizeof(int)) return;

        int value = *((int*)c->getData());

        if ( c == pan_id_characteristic) {
            settings.pan_id = value;
        }
        else if ( c == peer_id_characteristic) {
            settings.peer_id = value;
        }
        else if ( c == is_master_characteristic) {
            settings.is_master = value;
        }
        else if ( c == group_id_characteristic) {
            settings.group_id = value;
        }
        else if ( c == device_count_characteristic) {
            settings.device_count = value;
        }
        else if ( c == group_count_characteristic) {
            settings.group_count = value;
        }
        else if ( c == can_play_characteristic) {
            settings.can_play = value;
        }
        else if( c == red_time_characteristic){
            settings.red_time = value;
        }
        else if( c == yellow_time_characteristic){
            settings.yellow_time = value;
        }
        else if( c == green_time_characteristic){
            settings.green_time = value;
        }

    }
} characteristic_callback;

void BLEInterfaceService::init() {
    BLEDevice::init("Gianni Vezzosi");

    server = BLEDevice::createServer();
    service = server->createService(SERVICE_UUID);

    pan_id_characteristic = service->createCharacteristic(PAN_ID_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    pan_id_characteristic->setValue(settings.pan_id);
    pan_id_characteristic->setCallbacks(&characteristic_callback);

    peer_id_characteristic = service->createCharacteristic(PEER_ID_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    peer_id_characteristic->setValue(settings.peer_id);
    peer_id_characteristic->setCallbacks(&characteristic_callback);

    is_master_characteristic = service->createCharacteristic(IS_MASTER_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    is_master_characteristic->setValue(settings.is_master);
    is_master_characteristic->setCallbacks(&characteristic_callback);

    group_id_characteristic = service->createCharacteristic(GROUP_ID_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    group_id_characteristic->setValue(settings.group_id);
    group_id_characteristic->setCallbacks(&characteristic_callback);

    device_count_characteristic = service->createCharacteristic(DEVICE_COUNT_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    device_count_characteristic->setValue(settings.device_count);
    device_count_characteristic->setCallbacks(&characteristic_callback);

    group_count_characteristic = service->createCharacteristic(GROUP_COUNT_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    group_count_characteristic->setValue(settings.group_count);
    group_count_characteristic->setCallbacks(&characteristic_callback);

    can_play_characteristic = service->createCharacteristic(CAN_PLAY_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    can_play_characteristic->setValue(false);
    can_play_characteristic->setCallbacks(&characteristic_callback);

    semaphore_state_characteristic = service->createCharacteristic(SEMAPHORE_STATE_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_NOTIFY);
    semaphore_state_characteristic->setValue("blinking");
    semaphore_state_characteristic->setCallbacks(&characteristic_callback);

    device_state_characteristic = service->createCharacteristic(DEVICE_STATE_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_NOTIFY);
    device_state_characteristic->setValue("config");
    device_state_characteristic->setCallbacks(&characteristic_callback);

    red_time_characteristic = service->createCharacteristic(RED_TIME_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    red_time_characteristic->setValue(settings.red_time);
    red_time_characteristic->setCallbacks(&characteristic_callback);

    yellow_time_characteristic = service->createCharacteristic(YELLOW_TIME_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    yellow_time_characteristic->setValue(settings.yellow_time);
    yellow_time_characteristic->setCallbacks(&characteristic_callback);

    green_time_characteristic = service->createCharacteristic(GREEN_TIME_UUID,
        BLECharacteristic::PROPERTY_READ |
        BLECharacteristic::PROPERTY_WRITE);
    green_time_characteristic->setValue(settings.green_time);
    green_time_characteristic->setCallbacks(&characteristic_callback);

    service->start();
    server->start();

    BLEAdvertising *adv = BLEDevice::getAdvertising();
    adv->addServiceUUID(SERVICE_UUID);
    adv->setScanResponse(true);
    BLEDevice::startAdvertising();
}


void BLEInterfaceService::notify_semaphore_state(const char *val) {
    semaphore_state_characteristic->setValue((const uint8_t *) val, strlen(val));
    semaphore_state_characteristic->notify();
}

void BLEInterfaceService::notify_device_state(const char *val) {
    device_state_characteristic->setValue((const uint8_t *) val, strlen(val));
    device_state_characteristic->notify();
}
