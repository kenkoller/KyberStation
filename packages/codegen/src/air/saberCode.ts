// ─── What a saber needs to write in the air ──────────────────────────
//
// ProffieOS has one style for this, `StylePOV`. It takes a single picture per
// build and finds its column from `fusor.pov_angle()`, which is only right when
// the board lies one particular way in the hilt. These templates take a picture
// each and work whichever way the board and the hilt are turned.
//
// The code goes into config.h in front of the presets, once, and only when a
// style uses it. `scripts/air-check/run.sh` plays swings through ProffieOS's own
// motion code and this, and compares with what the app draws.
//
// Written for the board's compiler (C++11). The builder refuses some things in a
// config, such as attributes and backslashes; see `services/builder/guard.mjs`.

/** Templates of ours that a style may use. ProffieOS doesn't have them. */
export const AIR_TEMPLATES = ['AirPicture', 'InTheAirF', 'InTheAirL', 'AcrossTheAirF'] as const;

export const AIR_CODE = `// Follows the blade through a swing over the top, like a windshield wiper.
// Which way the board or the hilt is turned makes no difference.
class KyberAir {
public:
  bool lit = false;    // on its way through such a swing
  bool down = false;   // the tip points down
  float angle = 0;     // degrees from upright, toward the side where a word ends
  float turning = 0;   // how fast that changes, degrees a second

  void run(bool on) {
    uint32_t now = micros();
    uint32_t passed = now - last_;
    if (passed < 200) return;  // another blade has just asked
    last_ = now;
    lit = false;
    Vec3 up = fusor.down();  // ProffieOS calls it down, but it points up
    if (!on || passed > 1000000 || up.len2() < 0.04f) {
      side_ = UNKNOWN;
      still_ = 0;
      return;
    }
    float t = (passed < 50000 ? passed : 50000) / 1000000.0f;
    up *= 1 / up.len();
    Vec3 gyro = fusor.gyro() * float(M_PI / 180);
    float speed = fusor.swing_speed();

    // Where the word ends stays the same in the room, so it turns in the hand.
    if (side_ != UNKNOWN) {
      if (speed > 20) end_ += end_.cross(gyro) * t;
      if (!level(end_, up)) side_ = UNKNOWN;
    }

    if (speed < 25) {
      // Held still, leaning to a side: the word begins there. That stays so
      // until the blade is held in a different direction or turned off.
      still_ += t;
      Vec3 leaning(1, 0, 0);
      if (still_ > 0.25f && fabsf(up.x) < 0.94f && level(leaning, up)) {
        if (side_ != HELD || fabsf(leaning.dot(end_)) < 0.75f) {
          end_ = -leaning;
          side_ = HELD;
        }
      }
      return;
    }
    still_ = 0;

    // The way the tip goes over the top. Swings that lie flat don't count.
    Vec3 axis(0, gyro.y, gyro.z);
    Vec3 way = axis.cross(up);
    if (fabsf(axis.dot(up)) > 0.5f * axis.len() || !level(way, up)) return;
    if (up.x < 0) way = -way;
    if (side_ == UNKNOWN) {
      // Not held still before: the word begins where the swing does.
      if (speed < 90) return;
      end_ = way;
      side_ = SWUNG;
      from_ = 90;
    }
    if (fabsf(way.dot(end_)) < 0.5f) return;

    down = up.x < 0;
    float upright = fabsf(up.x);
    angle = atan2f(end_.x, upright) * float(180 / M_PI);
    turning = way.dot(end_) * speed;
    if (side_ == SWUNG) {
      // From upright out to a side and then across: the word begins there.
      if (turning < -60 && from_ > -25) {
        end_ = -end_;
        angle = -angle;
        turning = -turning;
        from_ = 90;
      }
      if (angle < from_) from_ = angle;
      if (from_ > -25) return;
      if (angle > 25) side_ = HELD;
    }
    lit = speed > 40;
  }

private:
  // The part of v that is level with the ground, one long.
  static bool level(Vec3& v, const Vec3& up) {
    v -= up * v.dot(up);
    float length = v.len();
    if (length < 0.05f) return false;
    v *= 1 / length;
    return true;
  }
  enum { UNKNOWN, SWUNG, HELD } side_ = UNKNOWN;
  Vec3 end_ = Vec3(0.0f);
  uint32_t last_ = 0;
  float still_ = 0;
  float from_ = 0;
};
KyberAir kyber_air;

// The dots of a picture, column by column from left to right, each from the
// hilt to the tip. Without colors a dot is on or off. With colors, those come
// first in NUMBERS and 0 means nothing.
template<int COLUMNS_, int ROWS_, int COLORS_, uint32_t... NUMBERS>
class AirPicture {
public:
  static const int COLUMNS = COLUMNS_;
  static const int ROWS = ROWS_;
  static const int COLORS = COLORS_;
  static const uint32_t numbers[sizeof...(NUMBERS)];
  static int dot(int column, int row) {
    const int bits = COLORS_ == 0 ? 1 : COLORS_ < 4 ? 2 : 4;
    int at = (column * ROWS_ + row) * bits;
    return (numbers[COLORS_ + (at >> 5)] >> (at & 31)) & ((1 << bits) - 1);
  }
};
template<int COLUMNS_, int ROWS_, int COLORS_, uint32_t... NUMBERS>
const uint32_t AirPicture<COLUMNS_, ROWS_, COLORS_, NUMBERS...>::numbers[sizeof...(NUMBERS)] = { NUMBERS... };

// How far across the DEGREES around upright the blade is, 0 to 1.
template<int DEGREES, int MIRROR>
class KyberAirPlace {
public:
  float across(BladeBase* blade) {
    kyber_air.run(blade->is_on());
    // What is drawn now lights up one frame later and stays for another.
    uint32_t now = micros();
    uint32_t frame = now - last_;
    last_ = now;
    if (frame > 12000) frame = 12000;
    float angle = kyber_air.angle + kyber_air.turning * frame * 0.0000015f;
    float place = 0.5f + angle / DEGREES;
    return MIRROR ? 1 - place : place;
  }
private:
  uint32_t last_ = 0;
};

// Open from a blast until a swing has gone all the way across.
class KyberAirOnce {
public:
  bool open(BladeBase* blade, float place) {
    if (blast_.Detect(blade)) {
      open_ = true;
      least_ = 1;
      most_ = 0;
    }
    if (!blade->is_on()) open_ = false;
    if (!open_) return false;
    if (kyber_air.lit) {
      if (place < least_) least_ = place;
      if (place > most_) most_ = place;
      if (place >= 0 && place < 1) return true;
    }
    // Half a swing doesn't count, so the way to where it begins is free.
    if (least_ < 0.1f && most_ > 0.9f) open_ = false;
    return open_;
  }
private:
  OneshotEffectDetector<EFFECT_BLAST> blast_;
  bool open_ = false;
  float least_ = 1;
  float most_ = 0;
};

// The dots of one frame. FROM and TO are the part of the blade, in percent.
template<class PICTURE, int DEGREES, int FROM, int TO, int MIRROR, int AFTER_BLAST>
class KyberAirDots {
public:
  void run(BladeBase* blade) {
    float place = place_.across(blade);
    from_ = blade->num_leds() * FROM / 100;
    leds_ = blade->num_leds() * TO / 100 - from_;
    bool open = !AFTER_BLAST || once_.open(blade, place);
    column_ = open && kyber_air.lit && place >= 0 && place < 1 ? int(place * PICTURE::COLUMNS) : -1;
  }
  int dot(int led) {
    led -= from_;
    if (column_ < 0 || led < 0 || led >= leds_) return 0;
    int row = led * PICTURE::ROWS / leds_;
    return PICTURE::dot(column_, kyber_air.down ? PICTURE::ROWS - 1 - row : row);
  }
private:
  KyberAirPlace<DEGREES, MIRROR> place_;
  KyberAirOnce once_;
  int column_ = -1;
  int from_ = 0;
  int leds_ = 1;
};

// Usage: InTheAirF<PICTURE, DEGREES, FROM, TO, MIRROR, AFTER_BLAST>
// 32768 where the picture has a dot, otherwise 0. Dark unless the blade swings.
// With 1 for AFTER_BLAST only the first swing after a blast counts.
// return value: FUNCTION
template<class PICTURE, int DEGREES = 90, int FROM = 40, int TO = 98, int MIRROR = 0, int AFTER_BLAST = 0>
class InTheAirF : public KyberAirDots<PICTURE, DEGREES, FROM, TO, MIRROR, AFTER_BLAST> {
public:
  int getInteger(int led) { return this->dot(led) ? 32768 : 0; }
};

// Usage: InTheAirL<PICTURE, DEGREES, FROM, TO, MIRROR, AFTER_BLAST>
// The picture in its own colors, see-through where it has none.
// return value: LAYER
template<class PICTURE, int DEGREES = 90, int FROM = 40, int TO = 98, int MIRROR = 0, int AFTER_BLAST = 0>
class InTheAirL : public KyberAirDots<PICTURE, DEGREES, FROM, TO, MIRROR, AFTER_BLAST> {
public:
  RGBA_um_nod getColor(int led) {
    int dot = this->dot(led);
    if (!dot) return RGBA_um_nod::Transparent();
    uint32_t color = PICTURE::COLORS ? PICTURE::numbers[dot - 1] : 0xffffff;
    return RGBA_um_nod(Color16(Color8(color >> 16, color >> 8, color)), 32768);
  }
};

// Usage: AcrossTheAirF<DEGREES, MIRROR>
// 0 where the word begins, 32768 where it ends.
// return value: FUNCTION, same for all LEDs
template<int DEGREES = 90, int MIRROR = 0>
class AcrossTheAirFSVF {
public:
  void run(BladeBase* blade) { across_ = clampi32(place_.across(blade) * 32768, 0, 32768); }
  int calculate(BladeBase* blade) { return across_; }
private:
  KyberAirPlace<DEGREES, MIRROR> place_;
  int across_ = 0;
};
template<int DEGREES = 90, int MIRROR = 0>
using AcrossTheAirF = SingleValueAdapter<AcrossTheAirFSVF<DEGREES, MIRROR>>;
`;
