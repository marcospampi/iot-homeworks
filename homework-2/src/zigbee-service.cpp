#include "zigbee-service.h"
#include "settings.h"
#include "timer.h"
#include "task.h"
#include "queue.h"
#include "device.h"

#include <iot_board.h>

#define MAX_PEERS 16
#define ID_OFFSET 0x0001

#define HEARTBEAT_TRESHOLD 1000
#define HEARTBEAT_FREQUENCY 4 // 4 Hz = 250 ms

struct Message {
    uint8_t msgtype;
    uint8_t data;
};

struct MessageQueueItem{
    Message msg;
    int id;
};

QueueHandle_t message_queue;

Timer hearbeat_timer;

static volatile int last_up_direction = -1;
static volatile bool up_fresh = false;
static int _count_rx = 0;
static int _count_tx = 0;

// keep track of last time we heard from devices
//
// NOTE: master MUST have ID = ID_OFFSET
static int timestamp[MAX_PEERS];

void on_zigbee_receive(rx_info_t *packet) {
    int from = packet->src_addr;
    bool accept = (
        packet->panid == settings.pan_id &&                         // ] Stiamo verificando che
        ( ID_OFFSET <= from && from < ID_OFFSET + MAX_PEERS  ) &&   // ] viene da noi
        packet->payload_length == sizeof(Message)                   // } verifichiamo la dimensione

    );

    if (!accept) return;
    _count_rx++;

    Message msg;
    memcpy(&msg, packet->rx_data, sizeof(Message));

    if ( msg.msgtype == MESSAGE_GO ) {
        last_up_direction = msg.data;
        up_fresh = true;
    }

    if(settings.is_master){
        timestamp[from - ID_OFFSET] = millis();
    }
    else{
        timestamp[0] = millis();
    }
    //Serial.printf("timestamp[%d - %d] = millis() = %d;\n", from, ID_OFFSET, now);

}

void ZigBeeService::recv() {
    while(zigbee->receivePacket()) {
       on_zigbee_receive(zigbee->getRXPacket() );
    }
}

static void send_packet_task(void*);

void ZigBeeService::init() {
    //zigbee->onReceiveCallback(on_zigbee_receive);
    hearbeat_timer.reset(1000/HEARTBEAT_FREQUENCY,true);
    if(message_queue == NULL){      //creo la coda di messaggi se non é ancora stata creata
        message_queue = xQueueCreate(MAX_PEERS, sizeof(MessageQueueItem));
        xTaskCreatePinnedToCore(send_packet_task, "send_packet_task", 4096, NULL, 2, NULL,ARDUINO_RUNNING_CORE);
    }
}

void ZigBeeService::set_pan_id(int id) {
    zigbee->setPanId(id);
}

void ZigBeeService::set_peer_id(int id) {
    zigbee->setAddress(id);
}

void ZigBeeService::set_channel(int channel) {
    zigbee->setChannel(channel);
}

bool ZigBeeService::all_heartbeats_ok() {

    int curr_time = millis();

    if(settings.is_master){                                    //controllo tutti gli slaves
        for(int i = 0; i<settings.device_count; i++){
                                                               //se sono il master skippo il controllo su me stesso
            if(i == settings.peer_id - ID_OFFSET){
                continue;
            }

            if(curr_time - timestamp[i] > HEARTBEAT_TRESHOLD){
                return false;
            }
        }
        return true;
    }
    else{                                                      //controllo il master
        return (curr_time - timestamp[0] < HEARTBEAT_TRESHOLD);
    }
}

static void send_packet(int id, uint8_t msgtype, uint8_t data) {
    MessageQueueItem item;

    item.id = id;
    item.msg.msgtype = msgtype;
    item.msg.data = data;

    xQueueSendToBack(message_queue, &item, pdMS_TO_TICKS(100));
}

static void send_packet_task(void*){
    MessageQueueItem item;

    for(;;){
        if (xQueueReceive(message_queue, &item, portMAX_DELAY) == pdPASS){
            zigbee->startPacket();
            zigbee->writeBytes((uint8_t *)&item.msg, sizeof(struct Message));
            zigbee->sendPacket(item.id, true);
        }
    }
}

void ZigBeeService::send(uint8_t msgtype, uint8_t data) {

    if(settings.is_master) {
        // send to all slaves
        for(int i = 1; i < settings.device_count; i++) {
            send_packet(ID_OFFSET + i, msgtype, data);
        }
    } else {
        // send only to master
        send_packet(ID_OFFSET, msgtype, data);
    }
}

void ZigBeeService::send_heartbeat() {
    if(hearbeat_timer())
        send(MESSAGE_HEARTBEAT, 0);
}

bool ZigBeeService::should_go_up() {
    if(up_fresh) {
        up_fresh = false;
        return (settings.group_id == last_up_direction);
    }
    return false;
}


int ZigBeeService::count_rx() { return _count_rx; }
int ZigBeeService::count_tx() { return _count_tx; }
