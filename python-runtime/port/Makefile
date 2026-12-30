# Copy this port into pinned MicroPython's ports/blankspace; see build.sh.
include ../../py/mkenv.mk
QSTR_DEFS = qstrdefsport.h
include $(TOP)/py/py.mk
CC = emcc
LD = emcc
INC += -I. -I$(TOP) -I$(BUILD)
CFLAGS += $(INC) -std=c99 -Os -DNDEBUG -Wall -Werror
SRC_C = main.c
SRC_QSTR += $(SRC_C)
OBJ += $(PY_CORE_O) $(addprefix $(BUILD)/,$(SRC_C:.c=.o))
all: $(BUILD)/micropython.js
$(BUILD)/micropython.js: $(OBJ)
	$(Q)$(LD) -Os $(OBJ) -o $@ --no-entry -sASYNCIFY -sMODULARIZE=1 -sEXPORT_NAME=createBlankPython -sENVIRONMENT=worker -sDYNAMIC_EXECUTION=0 --profiling-funcs -sFILESYSTEM=0 -sALLOW_MEMORY_GROWTH=0 -sINITIAL_MEMORY=8388608 -sMAXIMUM_MEMORY=8388608 -sSTACK_SIZE=65536 -sEXPORTED_FUNCTIONS='["_bs_init","_bs_run","_malloc","_free"]' -sEXPORTED_RUNTIME_METHODS='["ccall"]'
include $(TOP)/py/mkrules.mk
