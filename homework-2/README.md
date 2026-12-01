# Realizzazione di semafori smart
Come parte di un _compito_ da svolgere in gruppo per il corso universitario di IoT (UniCT/DMI), è stato realizzato un firmware per la gestione di un gruppo di semafori su di un incrocio stradale.

Il firmware realizzato sfrutta la tecnologia **ZigBee** (IEEE 802.15.4) per la realizzazione di una rete tra i dispositivi **ESP32** forniti, affiancata da una interfaccia **Bluetooth Low Energy (BLE)** per comunicare con una _dashboard_ di controllo. Su questa architettura è stato sviluppato un protocollo *master/slave* per la coordinazione dei gruppi semaforici.

## Protocollo realizzato
È stato scelto di sfruttare le caratteristiche della rete **ZigBee** (operante sul canale `17`, identificata tramite `pan_id` e indirizzamento `peer_id` a partire dall'indirizzo base `0x0001`) per distinguere il ruolo del _master_, il quale coordina se stesso e gli altri _slave_ nell'alternanza dei gruppi semaforici.

Ogni semaforo all'avvio parte nello stato di **`DEVICE_CONFIG`** con i LED in modalità **`SEMAPHORE_BLINKING`** (*lampeggiante giallo*), rimanendo in attesa che l'utente completi la configurazione tramite la _dashboard_ **BLE** e imposti il flag `can_play` a vero. Una volta avviato, il dispositivo entra nello stato di **`DEVICE_SYNC`**, nel quale gli _slave_ inviano periodicamente messaggi di `MESSAGE_HEARTBEAT` verso il _master_ fino a quando tutti i nodi attesi non risultano allineati, permettendo così l'ingresso nello stato operativo **`DEVICE_LOOP`**.

Ogni qualvolta il _master_ rileva che uno o più _slave_ non inviano il proprio `heartbeat` entro la soglia massima di `1000 ms`, rientra nello stato di **`DEVICE_SYNC`**, riportando i LED in _lampeggiante giallo_ (`SEMAPHORE_BLINKING`) ad indicazione di un errore di sincronizzazione nella rete. Analogamente, quando uno _slave_ non riceve più segnali dal _master_ entro lo stesso timeout (o quando dalla _dashboard_ viene disattivato `can_play`), entra nel medesimo stato di ripristino.

Si nota che un semaforo in **`SEMAPHORE_GREEN`**, allo scadere del proprio timer, cambierà sempre colore da _verde_, in _giallo_ (**`SEMAPHORE_YELLOW`**) e infine _rosso_ (**`SEMAPHORE_RED`**): in questo modo, qualunque errore o disconnessione vi possa essere durante il ciclo, l'incrocio non dovrebbe mai rimanere impegnato contemporaneamente da più direzioni.

![Grafo di stato](state_machine.jpg)

### Coordinazione da parte del master
Il nodo _master_ è responsabile di coordinare gli _slave_ e se stesso; in particolare, ogni nodo attivo trasmette periodicamente un messaggio di `MESSAGE_HEARTBEAT` con frequenza di `4 Hz` (ogni `250 ms`), e alla ricezione di ciascun pacchetto viene aggiornato il relativo _timestamp_.

Qualora il _master_ si trovi nello stato di **`DEVICE_SYNC`**, controllerà continuamente tramite `all_heartbeats_ok()` che tutti i _timestamp_ dei `device_count` dispositivi configurati siano recenti (differenza inferiore a `1000 ms`): una volta superato il controllo, passerà nello stato di **`DEVICE_LOOP`** inizializzando il proprio stato semaforico in **`SEMAPHORE_RED`**.

Quando il _master_ entra nel ciclo operativo, orchestra se stesso e gli altri _slave_ incrementando ciclicamente un contatore di gruppo (`group_counter` modulo `group_count`) a ogni intervallo `SEMAPHORE_LOOP_TIME` (pari alla somma dei tempi di rosso, giallo e verde) e inviando agli _slave_ il comando `MESSAGE_GO` con l'identificativo del gruppo da abilitare. Il _master_ interpreta il comando anche per sé, attivando **`SEMAPHORE_GREEN`** quando il contatore coincide con il proprio `group_id`, mentre gli _slave_ alla ricezione del `MESSAGE_GO` verificano tramite `should_go_up()` se il messaggio è destinato al proprio gruppo e avviano la sequenza verde-giallo-rosso: .

Su ciascun dispositivo è inoltre presente un display OLED che mostra in tempo reale il ruolo del nodo (`Master`), lo stato corrente (`CONFIG`, `SYNC`), una barra di avanzamento e il conto alla rovescia per ciascuna fase semaforica (`SGASA BRO` sul verde, `RALLENTA` sul giallo e `FERMATI` sul rosso).

### Configurazione e Dashboard BLE
A differenza di una configurazione statica hardcoded, tutti i parametri operativi del nodo vengono impostati dinamicamente in fase di **`DEVICE_CONFIG`** tramite una **dashboard** che comunica con l'ESP32 via **Bluetooth Low Energy**.

Dalla dashboard è possibile leggere e scrivere le seguenti caratteristiche BLE:
- **Parametri di rete ZigBee**: `PAN_ID` (identificativo della rete) e `PEER_ID` (indirizzo univoco del nodo, con `0x0001` riservato al master);
- **Ruolo e topologia**: `IS_MASTER` (flag per impostare il nodo come master o slave), `GROUP_ID` (gruppo semaforico di appartenenza del singolo nodo), `DEVICE_COUNT` e `GROUP_COUNT` (numero totale di dispositivi e di gruppi nell'incrocio, configurabili sul master);
- **Temporizzazioni semaforiche**: `RED_TIME`, `YELLOW_TIME` e `GREEN_TIME` (durata in millisecondi di ciascuna fase luminosa);
- **Controllo esecuzione e telemetria**: `CAN_PLAY` (comando di avvio/arresto per passare da `CONFIG` a `SYNC`/`LOOP` o viceversa) e le caratteristiche in notifica `SEMAPHORE_STATE` e `DEVICE_STATE` per monitorare sulla dashboard lo stato live di ogni semaforo.

### Autori
- [Vulcalien](https://github.com/Vulcalien)
- [fabrizio-07](https://github.com/fabrizio-07)
- [marcospampi](https://github.com/marcospampi)
