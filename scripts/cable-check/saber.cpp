// A saber on this computer: the Proffieboard's own code for its card and
// ProffieOS's own way to it, with our commands from config.h, on the image of a
// card. What comes over the cable comes in here, and the answers go out.
//
//   saber <image> [damage]     damage: spoils one byte in every so many
#include "Arduino.h"
#include "armv7m.h"
#include <chrono>
#include <fcntl.h>
#include <poll.h>
#include <unistd.h>

#define ARDUINO_ARCH_STM32L4
#define ENABLE_SD
#define CHECK_LL(...)

uint32_t millis() {
  static auto t0 = std::chrono::steady_clock::now();
  return std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - t0).count();
}
extern "C" void armv7m_core_yield(void) { usleep(20); }

// The cable. The board holds 256 bytes, in packets of 64, and spoils none; here it can.
long damage = 0;
struct Cable : Stream {
  uint8_t held[256];
  size_t from = 0, count = 0;
  long passed = 0;
  bool gone = false;
  void take() {
    while (count <= sizeof held - 64) {
      pollfd p = {0, POLLIN, 0};
      if (gone || poll(&p, 1, 0) <= 0) return;
      uint8_t packet[64];
      ssize_t n = ::read(0, packet, sizeof packet);
      if (n <= 0) { gone = true; return; }
      for (ssize_t i = 0; i < n; i++) {
        if (damage && ++passed % damage == 0) packet[i] ^= 0x40;
        held[(from + count++) % sizeof held] = packet[i];
      }
    }
  }
  int available() override { take(); return count; }
  int read() override { uint8_t c; return read(&c, 1) ? c : -1; }
  size_t read(uint8_t* b, size_t n) {
    if (n > count) n = count;
    for (size_t i = 0; i < n; i++) { b[i] = held[from]; from = (from + 1) % sizeof held; }
    count -= n;
    return n;
  }
  int peek() override { return count ? held[from] : -1; }
  void flush() override {}
  size_t write(uint8_t c) override { return ::write(1, &c, 1); }
  size_t write(const uint8_t* b, size_t n) override { return ::write(1, b, n); }
} Serial;
Print& STDOUT = Serial;

// The card.
// It has a parameter called private; common/lsfs.h does the same.
#define private c_private
#include "dosfs_core.h"
#undef private
int image;
uint32_t blocks;
static int ok(void*) { return F_NO_ERROR; }
static int info(void*, uint8_t* type, uint8_t* locked, uint32_t* count, uint32_t* unit, uint32_t* serial) {
  *type = DOSFS_MEDIA_SDHC; *locked = 0; *count = blocks; *unit = 1; *serial = 1;
  return F_NO_ERROR;
}
static int erase(void*, uint32_t, uint32_t) { return F_NO_ERROR; }
static int get(void*, uint32_t at, uint8_t* to, uint32_t n, bool) {
  return at + n <= blocks && pread(image, to, n * 512, (off_t)at * 512) == n * 512 ? F_NO_ERROR : F_ERR_READ;
}
static int put(void*, uint32_t at, const uint8_t* from, uint32_t n, volatile uint8_t* status) {
  if (status) *status = F_NO_ERROR;
  return at + n <= blocks && pwrite(image, from, n * 512, (off_t)at * 512) == n * 512 ? F_NO_ERROR : F_ERR_WRITE;
}
static int sync(void*, bool) { return F_NO_ERROR; }
static const dosfs_device_interface_t card = {ok, info, ok, erase, erase, get, put, sync};

#include "FS.cpp"
#include "common/lsfs.h"
void LOCK_SD(bool on) {
  if (on) {
    if (LSFS::IsMounted()) return;
    // As in common/sd_card.h. The computer never has it here.
    if (!LSFS::CanMount()) { STDOUT.println("SD card is busy"); return; }
    if (!LSFS::Begin()) STDOUT.println("Failed to mount SD card.");
  } else {
    LSFS::End();
    STDOUT.println("Unmounting SD Card.");
  }
}

#include "common/command_parser.h"
CommandParser* parsers = nullptr;

#define CONFIG_BOTTOM
#include "commands.h"

int main(int argc, char** argv) {
  image = open(argv[1], O_RDWR);
  blocks = lseek(image, 0, SEEK_END) / 512;
  if (argc > 2) damage = atol(argv[2]);
  dosfs_device.interface = &card;
  STDOUT.println("Welcome to ProffieOS v7.12");
  std::string line;
  while (!Serial.gone || Serial.count) {
    if (!Serial.available()) { armv7m_core_yield(); continue; }
    int c = Serial.read();
    if (c != '\n' && c != '\r') { line += (char)c; continue; }
    if (line.empty()) continue;
    size_t space = line.find(' ');
    std::string cmd = line.substr(0, space), arg = space == std::string::npos ? "" : line.substr(space + 1);
    if (line[0] == '#') STDOUT.println(line.c_str());
    else if (!CommandParser::DoParse(cmd.c_str(), arg.empty() ? nullptr : arg.c_str())) { STDOUT.print("Whut? :"); STDOUT.println(cmd.c_str()); }
    line.clear();
  }
}
