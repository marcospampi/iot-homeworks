#include "zigbee-service.h"
#include "settings.h"

#include <iot_board.h>

#define MAX_PEERS 16
#define ID_OFFSET 0x0001

#define HEARTBEAT_TRESHOLD 1000
#define HEARTBEAT_FREQUENCY 4 // 4 Hz = 250 ms

struct Message {
    uint8_t msgtype;
    uint8_t data;
};

struct RecvMessage {
    uint16_t from;
    Message msg;
};

static volatile int last_up_direction = -1;
static volatile bool up_fresh = false;
static volatile int _count_rx = 0;
static volatile int _count_tx = 0;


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
    
    
    int now = timestamp[from - ID_OFFSET] = millis();
    //Serial.printf("timestamp[%d - %d] = millis() = %d;\n", from, ID_OFFSET, now);

}

void ZigBeeService::recv() {
    while(zigbee->receivePacket()) {
       on_zigbee_receive(zigbee->getRXPacket() );
    }
}

void ZigBeeService::init() {
    //zigbee->onReceiveCallback(on_zigbee_receive);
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
    int expected_count = settings.is_master ? settings.device_count : 1;

    int curr_time = millis();
    //Serial.printf("int cur_time = %d;\n", curr_time);
    for(int i = settings.is_master ? ID_OFFSET : 0; i < expected_count; ++i) {
        //Serial.printf("\ti = %d;\n", i);
        //Serial.printf("\t(%d - (timestamp[%d - %d] = %d) = %d) > %d ;\n", curr_time,i, 0, timestamp[i ], curr_time - timestamp[i], HEARTBEAT_TRESHOLD);
        
        if (curr_time - timestamp[i] > HEARTBEAT_TRESHOLD)
            return false;
    }
    return true;
}

// TODO create a message queue
static void send_packet(int id, struct Message *msg) {
    _count_tx++;

    zigbee->startPacket();
    zigbee->writeBytes((uint8_t *)msg, sizeof(struct Message));
    zigbee->sendPacket(id, true);

    // TODO
    // start_time = millis()
    // while( !transmissionDone && (millis() - start_time < timeout))
    //     ...
    // return transmissionDone
    // return true;
}

void ZigBeeService::send(uint8_t msgtype, uint8_t data) {
    struct Message msg = { msgtype, data };

    if(settings.is_master) {
        // send to all slaves
        for(int i = 1; i < settings.device_count; i++) {
            send_packet(ID_OFFSET + i, &msg);
        }
    } else {
        // send only to master
        send_packet(ID_OFFSET, &msg);
    }
}

void ZigBeeService::send_heartbeat() {
    if(IoTBoard::runEvery(1000 / HEARTBEAT_FREQUENCY, 7))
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