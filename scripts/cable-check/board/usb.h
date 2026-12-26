// What the board's code for bytes from USB (stm32l4_usbd_cdc.c) needs around it.
#pragma once
#include <stdint.h>
#include <string.h>
#define USBD_CDC_DATA_MAX_PACKET_SIZE 64
#define USBD_CDC_EVENT_RECEIVE 1
enum { USBD_CDC_STATE_INIT = 1, USBD_CDC_STATE_RESET, USBD_CDC_STATE_READY };
struct stm32l4_usbd_cdc_t {
  uint8_t* rx_data;
  uint16_t rx_size, rx_read, rx_write, rx_wrap;
  uint32_t rx_count;
  int state;
  uint32_t events;
  void (*callback)(void*, uint32_t);
  void* context;
  void* device;
};
struct stm32l4_usbd_cdc_device_t {
  stm32l4_usbd_cdc_t* instances[1];
  uint8_t rx_busy;
};
/** Where the next packet goes. */
static uint8_t* armed;
static void stm32l4_usbd_cdc_setrxbuffer(stm32l4_usbd_cdc_device_t* d) {
  armed = &d->instances[0]->rx_data[d->instances[0]->rx_write];
  d->rx_busy = 1;
}
#ifndef armv7m_atomic_add
#define armv7m_atomic_add(p, n) (*(p) += (n))
#define armv7m_atomic_sub(p, n) (*(p) -= (n))
#endif
