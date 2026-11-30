#pragma once

extern struct Settings {
    // ZigBee settings
    int pan_id;
    int peer_id;

    bool is_master;
    int group_id;

    // master only
    int device_count;
    int group_count;

    bool can_play;

    int red_time = 1000;
    int yellow_time = 1000;
    int green_time = 1000;

    int rounds = 0;         // serve a sincronizzare i tempi di attesa quando siamo in rosso
} settings;
