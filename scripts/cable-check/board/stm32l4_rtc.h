// Stand-in: always the same moment.
#pragma once
#include <stdint.h>
typedef struct { uint8_t second, minute, hour, day, month, year; } stm32l4_rtc_time_t;
static inline void stm32l4_rtc_get_time(stm32l4_rtc_time_t* t) { t->second = 0; t->minute = 0; t->hour = 12; t->day = 25; t->month = 12; t->year = 26; }
