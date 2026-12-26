// Stand-in: one thread, so nothing has to be locked.
#pragma once
#include <stdbool.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
static inline uint32_t armv7m_atomic_and(volatile uint32_t* p, uint32_t d) { uint32_t o = *p; *p = o & d; return o; }
static inline uint32_t armv7m_atomic_or(volatile uint32_t* p, uint32_t d) { uint32_t o = *p; *p = o | d; return o; }
static inline bool armv7m_atomic_compare_exchange(volatile uint32_t* p, uint32_t* expected, uint32_t d) {
  if (*p != *expected) { *expected = *p; return false; }
  *p = d;
  return true;
}
void armv7m_core_yield(void);
#ifdef __cplusplus
}
#endif
