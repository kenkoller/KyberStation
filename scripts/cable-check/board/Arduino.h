// Stand-in for the parts of Arduino that the card's code and our commands use.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>
#define HEX 16
class Print {
public:
  virtual ~Print() {}
  virtual size_t write(uint8_t c) = 0;
  virtual size_t write(const uint8_t* b, size_t n) { for (size_t i = 0; i < n; i++) write(b[i]); return n; }
  void print(const char* s) { write((const uint8_t*)s, strlen(s)); }
  void print(uint32_t v, int base = 10) { char t[16]; snprintf(t, sizeof t, base == HEX ? "%X" : "%u", v); print(t); }
  template<class T> void println(T v) { print(v); print("\r\n"); }
  void println(uint32_t v, int base) { print(v, base); print("\r\n"); }
};
class Stream : public Print {
public:
  virtual int available() = 0;
  virtual int read() = 0;
  virtual int peek() = 0;
  virtual void flush() = 0;
  virtual size_t readBytes(char* b, size_t n) { return 0; }
};
class String : public std::string { public: using std::string::string; };
uint32_t millis();
