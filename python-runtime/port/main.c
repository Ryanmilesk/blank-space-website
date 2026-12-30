// Minimal embedding of MicroPython (MIT); based on the pinned official minimal
// and webassembly ports. Full upstream license is distributed in LICENSES/.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <emscripten.h>
#include "py/builtin.h"
#include "py/compile.h"
#include "py/runtime.h"
#include "py/gc.h"
#include "py/stackctrl.h"

static unsigned char heap[2 * 1024 * 1024];
// Enforce output limits before Emscripten's newline-buffered stdio could grow.
// This fixed callback has no browser/app capability; it receives bytes only.
EM_JS(void, bs_emit, (int stream, const char *data, size_t len), {
    Module.bsWrite(stream, HEAPU8.subarray(data, data + len));
});
void bs_init(void) {
    mp_stack_ctrl_init();
    mp_stack_set_limit(32 * 1024);
    gc_init(heap, heap + sizeof(heap));
    mp_init();
}
static void error_write(void *env, const char *str, size_t len) {
    (void)env;
    bs_emit(2, str, len);
}
static const mp_print_t error_print = {NULL, error_write};
int bs_run(const char *src) {
    mp_stack_ctrl_init();
    nlr_buf_t nlr;
    if (nlr_push(&nlr) == 0) {
        mp_lexer_t *lex = mp_lexer_new_from_str_len(MP_QSTR__lt_stdin_gt_, src, strlen(src), 0);
        mp_parse_tree_t tree = mp_parse(lex, MP_PARSE_FILE_INPUT);
        mp_obj_t fun = mp_compile(&tree, MP_QSTR__lt_stdin_gt_, false);
        mp_call_function_0(fun);
        nlr_pop();
        return 0;
    }
    mp_obj_print_exception(&error_print, MP_OBJ_FROM_PTR(nlr.ret_val));
    return 1;
}
mp_uint_t mp_hal_stdout_tx_strn(const char *str, size_t len) { bs_emit(1, str, len); return len; }
void mp_hal_stdout_tx_strn_cooked(const char *str, size_t len) { bs_emit(1, str, len); }
static void scan(void *begin, void *end) { gc_collect_root((void **)begin, (void **)end - (void **)begin + 1); }
void gc_collect(void) {
    gc_collect_start();
    emscripten_scan_stack(scan);
    emscripten_scan_registers(scan);
    gc_collect_end();
}
void nlr_jump_fail(void *value) { (void)value; abort(); }
