#include "py/obj.h"
mp_uint_t mp_hal_stdout_tx_strn(const char *str, size_t len);
static inline void mp_hal_delay_ms(mp_uint_t ms) { (void)ms; }
static inline void mp_hal_delay_us(mp_uint_t us) { (void)us; }
static inline mp_uint_t mp_hal_ticks_ms(void) { return 0; }
static inline mp_uint_t mp_hal_ticks_us(void) { return 0; }
static inline mp_uint_t mp_hal_ticks_cpu(void) { return 0; }
