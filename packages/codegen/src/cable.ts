// ─── What our page and the saber say to each other over the cable ────
//
// ProffieOS has no way to put a file on the card over USB. With the card shared
// as a drive (the usual build for these boards) the computer opens it at every
// plug-in, and then somebody has to eject it before the saber can read it
// again, or restart for new software. So software built by the app gets a few
// commands of its own: the card stays with the saber until it is asked for, and
// files come over the cable. `apps/web/lib/install/cable.ts` is the other side.
//
// It goes into the file for the builder only, not into the config.h people
// download. The builder refuses attributes and backslashes in a config; see
// `services/builder/guard.mjs`.

/** Every piece of a file is checked, and sent again when it arrived damaged. */
export const CABLE_PIECE = 16 * 1024;

/**
 * How many bytes of a piece the saber asks for at once. It never gets more than
 * it asked for, and always asks for as many as it has room for in one go: the
 * board's own code for USB holds 256 bytes, and when some of them are left
 * behind while more come in, it loses track, copies a nonsense amount and hangs
 * until its power goes off (seen on a real saber on 2026-12-26;
 * `scripts/cable-check` runs that code).
 */
const CABLE_BURST = 1024;

const BEGIN = '// ── Files over the cable (KyberStation) ──';

const CABLE_CODE = `${BEGIN}
#ifdef CONFIG_BOTTOM
#if defined(ENABLE_SD) && defined(ARDUINO_ARCH_STM32L4)
class KyberCable : public CommandParser {
public:
  // The board can say "ejected" to the computer. It does so from the start, so
  // the card doesn't open there by itself and the saber can always read it.
  KyberCable() { Share(false); }

  bool Parse(const char* cmd, const char* arg) override {
    // "on" lets the computer open the card as a drive. Ejecting it there turns
    // that off again. Without an argument it only answers, and leaves the card alone.
    if (!strcmp(cmd, "kyber_drive")) {
      if (arg) Share(!strcmp(arg, "on"));
      STDOUT.println(dosfs_device.lock & DOSFS_DEVICE_LOCK_EJECTED ? "kyber_drive off" : "kyber_drive on");
      return true;
    }
    if (!strcmp(cmd, "kyber_sum") && arg) {
      Sum(arg);
      return true;
    }
    if (!strcmp(cmd, "kyber_put") && arg) {
      Put(arg);
      return true;
    }
    return false;
  }

private:
  static void Share(bool on) {
    if (on) {
      armv7m_atomic_and(&dosfs_device.lock, ~(uint32_t)DOSFS_DEVICE_LOCK_EJECTED);
    } else {
      armv7m_atomic_or(&dosfs_device.lock, DOSFS_DEVICE_LOCK_EJECTED);
    }
  }

  // The usual CRC-32, half a byte at a time.
  static uint32_t Add(uint32_t sum, const uint8_t* part, size_t n) {
    static const uint32_t steps[16] = {
      0x00000000, 0x1db71064, 0x3b6e20c8, 0x26d930ac, 0x76dc4190, 0x6b6b51f4, 0x4db26158, 0x5005713c,
      0xedb88320, 0xf00f9344, 0xd6d6a3e8, 0xcb61b38c, 0x9b64c2b0, 0x86d3d2d4, 0xa00ae278, 0xbdbdf21c
    };
    for (size_t i = 0; i < n; i++) {
      sum ^= part[i];
      sum = (sum >> 4) ^ steps[sum & 15];
      sum = (sum >> 4) ^ steps[sum & 15];
    }
    return sum;
  }

  // kyber_sum <file>: how long it is and its sum, or "none".
  void Sum(const char* path) {
    uint8_t part[512];
    uint32_t sum = 0xffffffff;
    size_t bytes = 0;
    LOCK_SD(true);
    File f = LSFS::Exists(path) ? LSFS::Open(path) : File();
    bool there = f;
    while (there) {
      size_t n = f.read(part, sizeof(part));
      if (n == 0 || n > sizeof(part)) break;
      sum = Add(sum, part, n);
      bytes += n;
    }
    if (there) f.close();
    LOCK_SD(false);
    STDOUT.print("kyber_sum ");
    if (there) {
      STDOUT.print((uint32_t)bytes);
      STDOUT.print(" ");
      STDOUT.println((uint32_t)~sum, HEX);
    } else {
      STDOUT.println("none");
    }
  }

  // kyber_put <offset> <bytes> <sum> <file>: puts bytes into that file, and
  // starting at 0 makes it anew. It asks for them with "next" and how many.
  // All of them are taken in, also when the card is full.
  void Put(const char* arg) {
    char* rest;
    uint32_t offset = strtoul(arg, &rest, 10);
    uint32_t left = strtoul(rest, &rest, 10);
    uint32_t wanted = strtoul(rest, &rest, 16);
    while (*rest == ' ') rest++;
    uint8_t part[${CABLE_BURST}];  // a card writes whole blocks of 512 much faster
    size_t full = 0;
    size_t due = 0;  // asked for and not here yet
    uint32_t sum = 0xffffffff;
    LOCK_SD(true);
    File f = offset ? LSFS::OpenRW(rest) : LSFS::OpenForWrite(rest);
    bool good = f && (offset == 0 || f.seek(offset));
    uint32_t heard = millis();
    while (left && millis() - heard < 3000) {
      if (due == 0) {
        due = left < sizeof(part) ? left : sizeof(part);
        STDOUT.print("kyber_put next ");
        STDOUT.println((uint32_t)due);
        heard = millis();
      }
      if (!Serial.available()) {
        armv7m_core_yield();
        continue;
      }
      // Everything there is: "due" is also the room left in "part".
      size_t n = Serial.read(part + full, due);
      heard = millis();
      left -= n;
      due -= n;
      full += n;
      if (due) continue;
      sum = Add(sum, part, full);
      if (good && f.write(part, full) != full) good = false;
      full = 0;
    }
    if (f) f.close();
    LOCK_SD(false);
    STDOUT.println(left ? "kyber_put late" : ~sum != wanted ? "kyber_put again" : good ? "kyber_put ok" : "kyber_put full");
  }
};
KyberCable kyber_cable;
#endif
#endif
`;

/** The config.h with the commands in it, for software our own page builds and talks to. */
export const withCable = (config: string): string =>
  config.includes(BEGIN) ? config : `${config.trimEnd()}\n\n${CABLE_CODE}`;
