# Neopixel blades people can buy: sourced facts for the blade picker

All pages read 2026-12-24. The blade picker (`apps/web/lib/bladeCatalogue.ts`) and the battery list (`apps/web/lib/batteryTypes.ts`) are made from this file.

**How far to trust a row ("Read" column)**
- **P** = I opened the seller's or maker's own page (or datasheet) and the number is on it.
- **S** = the shop's page refused automated reading (Shopify shops answered "too many requests" every time, also after waiting). The number comes from the text a search engine holds for that same page. Good enough to list, but open the page once in a browser before shipping it as a named product.
- "not published" = the maker's page or text does not give the number. Nothing here is estimated unless it says **worked out**.

**Two things to know before using the numbers**
1. **LED count = the number that goes in the config**, i.e. one strip's count. Most blades have 2 strips (or a 2- or 4-sided stick) wired in parallel, so a "132" blade holds 264 or more LEDs. Power draw must use the real total, the preview and the config use one strip's count.
2. **Lengths are quoted three ways**: whole blade with tip (Sabertrio, SaberBay Quantum, SaberMach), strip only (KR stick, Quantum strip), or a round number (32", 36"). None is the length you see above the hilt; part sits in the blade holder.

---

## 1a. Blades with a published LED count (best candidates for the picker)

| Maker / shop | Blade | Length | LED count (config) | Outer diameter | Wall | Strips | Tip | Diffusion | Connector | In stock? | Read | URL |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| The Custom Saber Shop | 1" Quantum Pixel Show Blade | 29.25" / 33" / 35.5" | 108 / 123 / 132 | 1" | not published (SKU says THIN) | 4 in parallel (forum; shop says top- and side-facing LEDs, up to 526 in all) | parabolic | foam + plastic film | not published | yes | P | https://www.thecustomsabershop.com/Blades/Pixel-Blade-Supplies/Blade-Builder-Bundles/Quantum-Pixel-Show-Blade-1-OD-X-36-long ; strips: https://crucible.hubbe.net/t/quantum-pixel-blades-options/7145 |
| The Custom Saber Shop | Quantum Strip (bare) | 28.375" / 32.5" / 34.625" | 108 / 123 / 132 | fits 1" and 7/8" | n/a | up to 262 top + 264 side LEDs, SK6812 | lit tip | n/a | solder pads | yes (options) | P | https://www.thecustomsabershop.com/Blades/Pixel-Blade-Supplies/Pixel-Blade-Components/1-Thin-Walled-Blades/QuantumStrip |
| The Custom Saber Shop | KR Pixel Show blade V2, 1" | 35.375" (fixed) | 132 | 1" | not published | 2 sides (see next row) | parabolic | foam + plastic film | not published | yes | P | https://www.thecustomsabershop.com/Product/Index/1678 |
| The Custom Saber Shop | KR Pixel Stick V2 (bare) | 34.75" | 132 per side, 264 in all | fits 1" and 7/8" | n/a | 2 sides | n/a | n/a | not published | yes | P | https://www.thecustomsabershop.com/Blades/Pixel-Blades/Pixel-Blade-Components/1-Thin-Walled-Blades/KR-Pixel-Stick-V2-3475 |
| The Saber Armory | Complete KR v3.5 PixelStick blade | 82 cm (they say about 33") / 88 cm (about 35.5") | 125 / 134 | 1" | thin | not published for v3.5 (v3: 4 in parallel per forum) | hollow parabolic | unsanded tube | not published | sold out | S | https://thesaberarmory.com/products/complete-v3-5-pixel-stick-1-od-thin-walled-neopixel-blade |
| The Saber Armory | KR V3 Pixel Stick (bare) | 82 / 88 cm | 122 / 132 | not published | n/a | see above | n/a | n/a | not published | not checked | S | https://thesaberarmory.com/products/v3-kr-pixel-stick-rigid-led-pcb-strip |
| The Saber Armory | KR V2 Pixel Stick (bare) | 72 / 82 / 88 cm | 108 / 122 / 132 | not published | n/a | 264 LEDs in the longest = 2 sides | n/a | n/a | not published | not checked | S | https://thesaberarmory.com/products/v2-kr-pixel-stick-rigid-264-led-pcb-strip |
| Saberproject (DE) | Neopixel Blade | 28" (72 cm) / 32" (82 cm) / 34.5" (88 cm) | 108 / 122 / 132 | 1" or 7/8" | not published | KR Pixel Stick V2 (2 sides), 150 LEDs/m | parabolic | trans-white tube | TCSS blade-side | not checked | S | https://shop.saberproject.de/en/products/neopixel-blade-lightsaber |
| Saberforge | Pixel Blade | 26" / 32" / 37" / 40" | 90 (help page: 90-95) / 116 / 135 / 144 | 1" (inside 0.75") | 0.125" (thick) | double-sided strip (their Etsy text only) | threaded; shape not published | opaque tube, foam core (Etsy text) | their own "Pixel" cores | not checked | counts **P**, rest S | https://help.saberforge.com/article/71-my-pixel-blade-is-not-lighting-up ; https://saberforge.com/products/pixel-blade |
| Padawan Outpost | Neopixel blades (incl. Grade B) | 28" / 32" / 36" | 96 / 114 / 144 | 1" or 7/8" | 2 mm (1" blade) | not published | not published | foam round the strip | not published | Grade B sold out | S | https://padawanoutpost.com/en-us/products/combat-saber-blade-1-inch-grade-b ; https://padawanoutpost.com/en-us/products/combat-saber-blades-1-inch |
| SaberBay | SaberTec Quantum Blade | 29.5" / 33.5" / 35" with tip | 108 / 123 / 132 | 1" or 7/8" | thin | 262 top + 264 side LEDs (526) | **parabolic or bullet** | foam (kits) | not published | not checked | S | https://www.saberbay.com/products/sabertec-quantum-led-strip-diy-blade-kit |
| SaberMach | N-pixel blade (sold with hilts such as Enma, Heirloom V2) | 32" (813 mm) | not published; 144 LEDs per metre | 1" | 2 mm | 2 | bullet | not published | not published | not checked | P | https://www.sabermach.com/product/enma/ ; https://www.sabermach.com/product/heirloom-v2/ |
| Tritium strip (electronics123) | Tritium blade strip with tip light (bare) | 82 cm | set 477 | strip 9 mm wide, 1.6 mm thick | n/a | two side-facing rows plus top/bottom; 460 LEDs/m | one LED at the tip | n/a | solder | not stated | P | https://www.electronics123.com/shop/tritium-blade-strip-with-tip-light-460-leds-meter-82cm-length-12191 |
| CCSabers (general guide, not one product) | "standard 36-inch" blade | 36" | 132 or 144 | - | - | - | - | - | - | - | S | https://www.ccsabers.com/blogs/ccsabers-blog/proffieboard-saber-setup-guide |
| Neosabers (general guide) | their blades | "depends on length" (92 cm standard) | up to 128 per side, 256 in all | - | - | 2 sides | - | - | - | - | S | https://neosabers.com/blogs/news/what-is-a-neopixel-lightsaber |
| Golden Harvest v4 guide (general) | any | any | usually 110 to 135 | - | - | - | - | - | - | - | S | https://cdn.shopify.com/s/files/1/0643/7444/0178/files/Quick-Setup-Guide-GHv4.pdf |

## 1b. Blades with no published LED count

| Maker / shop | Blade | Lengths | Diameter | Wall | Strips | Tip | Other | In stock? | Read | URL |
|---|---|---|---|---|---|---|---|---|---|---|
| Sabertrio | Mid Grade Neo Blade | 24" to 36" (24, 30, 32, 36 seen); whole blade with tip | 1" (25.4 mm) | 1.8 mm | 2 (WS2812B) | parabolic | Sabertrio connector | not checked | S | https://sabertrio.com/products/mid-grade-neo-blade |
| Sabertrio | Heavy Grade Neo Blade | 30" / 32" / 36", plus a 40" listing | 1" | 3.2 mm | 2 (WS2812B) | parabolic | full contact | not checked | S | https://sabertrio.com/products/heavy-grade-neo-blade ; https://sabertrio.com/products/heavy-grade-40-neo-blade |
| Sabertrio | Mid Grade Neo Blade Mini | 5" / 16" / 20" / 24" | 7/8" (22.2 mm) | 1.8 mm | not published | not published | the 5" is the Krosgaard side blade | not checked | S | https://sabertrio.com/products/mid-grade-neo-blade-mini |
| Vader's Vault | 1" Pixel Blade | 30" / 32" / 34" / 36" | 1" | not published | not published | lit parabolic | Plecter/TCSS/Shtok connector | out of stock | P | https://vadersvault.com/1-pixel-blade |
| Vader's Vault | 7/8" Pixel Blade | 30" / 32" / 34" / 36" | 7/8" | not published | not published | lit parabolic | same connector | out of stock | P | https://vadersvault.com/7-8-pixel-blade/ |
| Electrum Sabercrafts | Pixel Blade | 28" / 32" / 36" | not published | thin | 2 | not published | trans-white tube, light duelling | made to order, 3 weeks | S (site did not answer) | https://electrumsabers.com/pixel-blade/ |
| 89sabers (via CCSabers) | Neopixel Blade | 30 cm (12") / 90 cm (36") | 1" or 7/8" | not published | not published | rounded | needs matching connector | not checked | S | https://www.ccsabers.com/products/89sabers-neopixel-blade |
| 89sabers (via SaberBay) | 1" and 7/8" Neopixel blade | 32" / 36" | 1" or 7/8" | not published | not published | shine-through parabolic | show blade, glossy trans-white | not checked | S | https://www.saberbay.com/products/1-neopixel-show-89sabers-blade |
| 89sabers (via The Saber Armory) | Show Display Blade | 35.5" (90 cm) | 1" or 7/8" | not published | flexible strips, number not published | not published | - | not checked | S | https://thesaberarmory.com/products/complete-neopixel-show-display-blade-1-or-7-8 |
| LGT (via CCSabers) | LGT Neopixel Blade | 32" / 36" (92 cm) | 1" or 7/8" | "heavy grade"; 2 mm or 3 mm in their blog | not published | not published | Proffie, Xenopixel, GH V4 | not checked | S | https://www.ccsabers.com/products/lgt-neopixel-blade |
| TXQ (via CCSabers) | TXQ Neopixel Blade | 32" / 36" | 1" or 7/8" | 2 mm on TXQ hilt pages, not on the blade's own page | not published | not published | - | not checked | S | https://www.ccsabers.com/products/txq-neopixel-blade |
| The Saber Factory | Neopixel replacement | 28" (72) / 32" (82) / 36" (92 cm) | 1" or 7/8" | 1": 3 mm; 7/8": 2 mm | double-sided strip | **bullet; round on request** | Xeno3, Proffie, GH | not checked | S | https://www.thesaberfactory.com/products/blade-neopixel-replacement |
| Selecta Sabers | Blade for NeoPixel | 28" (72) / 32" (82) / 36" (92 cm) | 1" | 3 mm | not published | bullet | - | unclear | P | https://selectasabers.com/products/blade-for-pixel |
| Artsabers | 1" Pixel Blade | 36" (92 cm) | 1" | not published | not published | not published | Xenopixel V3, SNV4 Pro, Proffie 2.2 | unclear | P | https://artsabers.com/?p=79412 |
| Ultrasabers | NeoPixel String Blade | not published | not published | not published | not published | not published | sold as a NeoPixel blade; the page shows only price and photos. Their Mid Grade, Heavy Grade and UltraEdge blades are separate products, not listed as pixel blades | yes | P | https://ultrasabers.com/?p=1607868 |

**Tubes sold for building your own (The Custom Saber Shop, all P):** 1" thin = 7/8" inside, 1/16" wall; 1" thick = 3/4" inside, 1/8" wall; 7/8" thin = 3/4" inside, 1/16" wall. All cut to any inch from 24" to 39".
https://www.thecustomsabershop.com/Blades/Blade-Supplies/1-OD-Thin-Walled-/1-Thin-walled-Trans-White-PolyC-40-long · https://www.thecustomsabershop.com/Blades/Blade-Supplies/1-OD-Thick-Walled/1-Thick-walled-Trans-White-PolyC-40-long · https://www.thecustomsabershop.com/Blades/Blade-Supplies/78-OD-Thin-Walled/78-Thin-walled-Trans-White-PolyC-40-long

**The Custom Saber Shop is winding down**: its front page says it is not closing yet, but nothing is restocked once sold out (P, https://www.thecustomsabershop.com/). Call these "KR Pixel Stick" and "Quantum" in the picker, not by the shop's name.

**No usable Neopixel blade page found:** KR Sabers (own site has no blade listing I could find; the KR sticks are sold by the shops above), Korbanth, Shtok Custom Worx (makes the NPXL connector), Solo's Hold, ZIASabers (page refused), NSabers round blades. No 3/4" Neopixel blade was found anywhere: offer 7/8" and 1" only.

---

## 2. Tip shapes

| Name shops use | Who uses it on a Neopixel blade | Profile | Published size | Read | URL |
|---|---|---|---|---|---|
| **Parabolic** (also "hollow parabolic", "lit parabolic") | TCSS, Vader's Vault, Sabertrio, Saberproject, Saber Armory, SaberBay | Shops only name it. Shouldered plug, hollow so the last LED sits inside | tip length **not published** by any shop | P/S | https://www.thecustomsabershop.com/Blades/Pixel-Blades/Pixel-Blade-Components/1-Thin-Walled-Blades/1-Thin-walled-Trans-White-parabolic-Pixel-blade-tip |
| **Bullet** | SaberMach, Selecta, The Saber Factory (standard), SaberBay Quantum (choice) | not described | not published | P/S | https://www.sabermach.com/product/enma/ |
| **Round / rounded** | The Saber Factory (on request), 89sabers via CCSabers | not described | not published | S | https://www.thesaberfactory.com/products/blade-neopixel-replacement |
| **Pointed** | none found; Ultrasabers sells it for its Mid Grade, Ultra Edge and Ultra FX blades | not described | 1" outside, 7/8" shoulder; length not published | P | https://ultrasabers.com/?p=23913 |
| Threaded | Saberforge | a way of fixing it, not a shape | not published | S | https://saberforge.com/products/pixel-blade |
| Hemispherical, short, flat | no shop found using these names for Neopixel | - | - | - | - |

- **Most common on Neopixel blades: parabolic** (6 of the shops above; bullet 4; round 2). This counts shops I could check, not sales.
- **Tip length, worked out, not published:** TCSS's finished KR blade is 35.375" and the page for its strip recommends a 34.5" tube. That leaves 0.875" of tip beyond the tube, on both the 1" and 7/8" versions, so about 0.9 to 1 times the diameter. Use it as the default for "parabolic". Sources: https://www.thecustomsabershop.com/Product/Index/1678 and the KR Pixel Stick V2 page above.
- For bullet, round and pointed there is no published figure. Any proportion in the drawing is our design choice; label it so in the code.

---

## 3. Flat and sword-shaped Neopixel blades

| Maker | Blade | Length | Width x thickness | LED layout | LED count | Other | Read | URL |
|---|---|---|---|---|---|---|---|---|
| SaberMach | DS Pixel Flat Blade (Darksaber) | 685 mm (27") | 37.5 x 9.6 mm | 5050 strips on **both sides** of the blade | not published | fits a 1" holder; socket 1.5/2/2.5"; made to order, 6-8 weeks | P | https://www.sabermach.com/product/ds-pixel-flat-blade-custom-made-to-order/ |
| SuperNeox / NSabers | Saber flat blade (katana style) | 31.7" | 1.7" x 0.5" | one strip **running round the blade** | not published | SNV4, SNV4 Pro, Proffie | S | https://superneox.com/products/saber-replaceable-flat-blade ; https://nsabers.com/products/flat-blade |
| Artsabers | Darksaber blade | 36" | not published | inner strip, dark core with lit edges | not published | SNV4 Pro or Proffie 2.2 | P | https://artsabers.com/?p=85006 |
| TXQ (CCSabers) | Darksaber V2 / SE | 32" | not published | not published | not published | comes with the saber | S | https://www.ccsabers.com/products/darksaber |
| CCSabers | Dark Saber | 84 cm | 1.2 cm thick, 1" base | not published | not published | comes with the saber | S | https://www.ccsabers.com/products/dark-saber-rgb-neopixel-saber-copy |
| Padawan Outpost | Model Mando / Darksaber Spin | 76 cm / 84.5 cm | Spin: 1.2 cm thick | not published | not published | comes with the saber | S | https://padawanoutpost.com/products/combat-saber-model-darksaber |
| CCSabers | Nichirin Sword (curved katana) | 75 cm | not published | strip along the whole blade | not published | SNV4 Pro, Proffie 2.2 | S | https://www.ccsabers.com/products/nichirin-sword-neopixel-saber |

**No maker publishes an LED count for a flat blade.** The picker must ask the owner, and can point to ProffieOS's `LengthFinder<>` (https://pod.hubbe.net/howto/how-many-leds-does-my-blade-have.html, P).

**Layouts ProffieOS supports:**
- Two strips in parallel: both edges show the same thing, config holds one strip's count.
- Up one strip, down the other on one data line: `SubBlade(0, 99, ...)` + `SubBladeReverse(100, 199, NULL)` for 2 x 100 LEDs; `maxLedsPerStrip` must cover the total. P: https://github.com/profezzorn/ProffieOS/wiki/SubBladeReverse
- Which of the two a sold flat blade uses is **not published**.

### Covers on flat blades

Many flat blades have something opaque on their flat sides, so the light shows only along an edge, or through openings. The covers in the app (`apps/web/lib/blade/flatBlade.ts`) come from this list.

- **P** and **S** as above. **Photo** = our own reading of the pictures on that page, not something the page says.
- **No maker says how much of the width is covered.** The percentages the app starts with are read from photos.

| Kind | Who | What is covered, and with what | Where the LEDs are | Read | URL |
|---|---|---|---|---|---|
| Middle, wide edge | SaberMach DS Pixel Flat Blade (sold) | matte black vinyl film on a machined polycarbonate blade. Photo: over the middle up to the tip; a thin line stays open along the back, a clearly wider one along the cutting edge and the slanted end. A nylon collar with a slanted point covers the bottom | strips on both sides, inside | P + photo | https://www.sabermach.com/product/ds-pixel-flat-blade-custom-made-to-order/ |
| Middle, wide edge with lightning | Artsabers Darksaber blade (sold) | a "black-core". Photo: thin line along the back, wide cutting edge with lightning-like branches into the dark part | one strip inside | P + photo | https://artsabers.com/?p=85006 ; on a whole saber: https://artsabers.com/?p=78785 |
| Middle, plain or with lightning | SaberBay Darksaber blade (sold in runs) | replaceable black graphic with a matte laminate, lightning or solid black, on machined polycarbonate | one 12 mm strip up one side | S | https://www.therpf.com/forums/threads/saberbay-machined-alu-darksaber-live-action-run-now-taking-reserves.336532/post-5231095 |
| Middle | CCSabers / TXQ Darksaber V2 (sold) | black paint, thicker than on V1 so no light comes through it | not published | S | https://ccsabers.com/products/darksaber |
| Middle, even line all around | Adafruit DIY Darksaber (build) | four printed pieces, two per side, on double-sided tape, with dark tape over the seam against leaks. Photo: a thin line of the same width all around | two strips back to back in a slot in the middle, facing the two flat sides | P + photo | https://learn.adafruit.com/ble-darksaber-propmaker/blade-assembly ; https://learn.adafruit.com/ble-darksaber-propmaker/3d-printing |
| Middle | I Like To Make Stuff Darksaber (build) | black acrylic on both sides of a clear center | in a channel in the center; light leaves at the edges | S | https://iliketomakestuff.com/?p=28246 |
| Middle with a cut design | Instructables DIY Darksaber (build) | black vinyl with a design cut into it, both sides | in two hollow layers of four 2 mm acrylic layers | S | https://www.instructables.com/DIY-Darksaber |
| Back, one lit edge | The Saber Factory Carbon Light Katana (sold) | a carbon fiber spine with a soft plastic edge. That only the edge lights is our reading | not published | S | https://www.thesaberfactory.com/products/the-carbon-light-katana |
| Openings | Kamui Cosplay Shadowmourne (build; a hollow axe, not a flat blade) | runes cut out of opaque Worbla over a diffuser | behind the diffuser | P | https://www.kamuicosplay.com/2015/07/24/shadowmourne-no-time-for-farming/ |
| Metal look | Instructables Glowing Reaper Scythe (build) | acrylic painted metallic, with the paint sanded off the edge so that it glows | not noted | S | https://instructables.com/Glowing-Reaper-Skythe |
| Metal look | Instructables Radiance sword (build) | light leaves at an edge cut at 45 degrees | not noted | S | https://www.instructables.com/DOTA2-glowing-Radiance-sword |
| None, engraved | Artsabers Dark Katana (sold) | nothing. Photo: the whole blade is lit and an engraved pattern is brighter | not published | P + photo | https://artsabers.com/?p=91618 |
| None mentioned | CCSabers Nichirin, SuperNeox flat blade, The Saber Factory Ronin (sold) | no cover in the text we could read | Nichirin: along the blade; SuperNeox: around it | S | https://www.ccsabers.com/products/nichirin-sword-neopixel-saber ; https://superneox.com/products/saber-replaceable-flat-blade ; https://www.thesaberfactory.com/products/the-ronin-saber |

**Not found for sale:** a Neopixel flat blade with a metal or metal-look core, one with a pattern of openings, or one covered only near the hilt (SaberMach's collar comes closest). The app offers these because people build them or ask for them, and names no shop with them.

**Outlines**
- **Slanted end:** straight back, the cutting edge runs toward it over roughly the last 15 to 20%, then a short steep cut (photo, SaberMach). The usual one in the app.
- **Curved:** Artsabers Dark Katana (photo: a gentle curve) and CCSabers Nichirin (S). No curve is published in inches; the one drawn is our choice.
- **Straight with a sword tip:** The Saber Factory Ronin, as a straight chokuto (S).
- **Two edges and a point:** builds only. Adafruit's Guardian sword has a strip that goes up and loops back, LEDs facing outward (P, https://learn.adafruit.com/breath-of-the-wild-guardian-sword-led-3d-printed.md?view=all); its Master Sword has a point in the middle and glows all over (P + photo, https://learn.adafruit.com/zelda-master-sword/overview).

---

## 4. Crossguard and staff sabers

### Side blades (quillons)
| Source | Side blade length | LED count | Wiring | Read | URL |
|---|---|---|---|---|---|
| Sabertrio Krosgaard | 5" with tip, 7/8", 1.8 mm wall | not published (side blade length can be changed in the saber's menu) | not published | S | https://sabertrio.com/pages/krosgaard |
| SuperNeox crossguard, NSabers Kylo | 5" (12.5 cm) | not published | not published | S | https://superneox.com/products/crossguard-lightsaber ; https://nsabers.com/products/kylo-saber |
| 89sabers Kylo V2 | not published (main 90 cm) | not published | not published | S | https://www.ccsabers.com/products/89sabers-kylo-neopixel-saber |
| ProffieOS documentation example | not stated | 13 (LEDs 2-14) and 12 (15-26); main blade 119 (27-145); 146 in all | **in series**, one data pin, split with `SubBlade` | P | https://pod.hubbe.net/config/blades/blade-configuration.html |
| Forum, factory-built Cal crossguard | not stated | main 128; pommel 30 | crossguard **in parallel** with the main blade on data 1, so it copies the main blade; pommel on data 2 | P | https://crucible.hubbe.net/t/crossguard-config-just-2-blades/5158 |
| Forum helper's sample for a Kylo | not stated | 25 (an example, not a measured count) | side blades together on **data 2**, own power pad | P | https://crucible.hubbe.net/t/kylo-ren-crossguard-blades-font-install-help/2272 |

All three wirings exist. The picker needs: "side blades copy the main blade" / "own data pin" / "in series before the main blade". 5" is the only length found. Offer the count as an editable field.

### Staff and dual sabers
| Type | Example | Facts | Read | URL |
|---|---|---|---|---|
| Two sabers joined by a coupler, one board each | 89sabers Maul | two hilts, each its own Proffieboard V3.9, two 7/8" blades, coupler included | S | https://www.ccsabers.com/products/89sabers-dm |
| Two hilts, coupler | TXQ Darth Maul (V2.2), Padawan Outpost Maul V2 | TXQ: 7/8", 32" or 36". Padawan: 2 x 36" (or 32", 28") | S | https://www.ccsabers.com/products/txq-darth-maul ; https://padawanoutpost.com/products/combat-saber-model-maul-v2 |
| One fixed double hilt | LGT Maul Rebels | cannot be joined to a second saber; boards not published | S | https://www.ccsabers.com/products/maul-rebels-rgb-neopixel-saber-1 |
| One board driving two blades | hobby build in a Korbanth hilt | one Proffieboard, a battery at each end, 10-pole connector; LED counts not given | P | https://crucible.hubbe.net/t/fett263s-exar-kun-dual-blade-staff-single-proffieboard-saber/2841 |

- Controlling the two ends separately from one board is listed for the **ProffieOS 8.10 beta** (S, https://crucible.hubbe.net/t/proffieos-8-10-beta-call-for-testers/6380). For 7.x there is a proof of concept (S, https://crucible.hubbe.net/t/proof-of-concept-secondary-ignition-retraction-effect-for-staff-dual-blade-sabers-for-proffieos7/2146).
- For shop-bought staffs the normal case is two separate sabers, so the same config goes on both boards.

---

## 5. Crystal chambers and accent lights

| Source | LEDs | Wiring | Read | URL |
|---|---|---|---|---|
| ProffieOS source, worked example | 3 accents, 1 crystal chamber, 5 on the hilt-side connector | all in series on **data 2**, own power pad (LED 6); main blade of 144 alone on data 1 | P | https://raw.githubusercontent.com/profezzorn/ProffieOS/master/blades/sub_blade.h |
| ProffieOS documentation | 1 crystal/accent + 134 blade | in series **before** the blade on data 1 | P | https://pod.hubbe.net/config/blades/subblade.html |
| ProffieOS documentation | 1 accent + 8 battery display + 100 blade | in series on data 1 | P | https://pod.hubbe.net/config/blades/subblade.html |
| Forum | 3 accents | in series on data 2 (recommended there) | P | https://crucible.hubbe.net/t/accent-led-wiring-and-configuration/6185 |
| Forum example | 1 crystal + 16 on an NPXL connector + 132 blade = 149 | in series on data 1; `maxLedsPerStrip` raised to 149 | P | https://crucible.hubbe.net/t/keep-inline-neopixel-always-on-while-blade-of/4920 |
| Forum post | 38 in one home-made chamber | not stated | S | https://cal1.lr.ggtyler.dev/r/lightsabers/comments/1gqxu57/led_ring_for_crystal_chamber |

- Typical: **1 LED** for a crystal, **1 to 3** accents, 5 or 16 on a lit connector.
- **Blade ID only works on data 1 with nothing between the board and the blade.** Accents in series before the blade break it; put them on another pin. P: https://pod.hubbe.net/howto/blade-id.html
- Each section counts as its own blade: `NUM_BLADES` and the number of styles per preset must match (P, sub_blade.h above).

---

## 6. Batteries

Current is the maker's figure for the bare cell or for the protected battery, as noted. For a protected battery its protection circuit is the real limit.

| Size | Battery | Capacity (typical / minimum) | Max continuous discharge | Protected | Source type | Read | URL |
|---|---|---|---|---|---|---|---|
| 18650 | KeepPower P1831R | 3120 / 3000 mAh | 15 A | yes | maker | P | https://www.keeppower.com/product/max-15a-discharge-keeppower-18650-3120mah-protected-li-ion-rechargeable-battery-p1831r-2/ |
| 18650 | TCSS "Sony 3120 mAh 15 A" (Sony VTC6 cell, built by KeepPower) | 3120 mAh | 15 A | yes | shop | P | https://www.thecustomsabershop.com/Electronics/Batteries-and-Packs/Li-ion-37V/Sony-Li-Ion-18650-37V-15A-3120mAh-PCB-Protected-Rechargeable-Battery |
| 18650 | Sony VTC6 (bare cell) | 3120 / 3000 mAh | 15 A; 30 A only while under 80 C | no | test site quoting datasheet | P | https://lygte-info.dk/review/batteries2012/Sony%20US18650VTC6%203000mAh%20(Green)%20UK.html |
| 18650 | Samsung 30Q | 3000 mAh rated | 15 A | no | test site quoting datasheet | P | https://lygte-info.dk/review/batteries2012/Samsung%20INR18650-30Q%203000mAh%20(Pink)%20UK.html |
| 18650 | LG HG2 | 3000 mAh nominal | 20 A | no | test site quoting datasheet | P | https://lygte-info.dk/review/batteries2012/LG%2018650%20HG2%203000mAh%20(Brown)%20UK.html |
| 18650 | Molicel P28A | 2800 / 2700 mAh | 35 A "maximum" (sheet does not say continuous) | no | datasheet | P | https://www.rosebatteries.com/hubfs/INR18650P28A-V2-80093.pdf |
| 18650 | KeepPower P1826J ... P1835J (ordinary protected) | 2600 to 3500 mAh | 8 A | yes | maker's 2016 list | P | https://www.keeppower.com.cn/UploadFiles/20160227155232.pdf |
| 21700 | KeepPower 5000 mAh 15 A (sold by TCSS) | 5000 mAh | 15 A (shop does not say continuous) | yes | shop | P | https://www.thecustomsabershop.com/Electronics/Batteries-and-Packs/Li-ion-37V/Keeppower-Li-Ion-21700-37V-15A-5000mAh-PCB-Protected-Rechargeable-Battery |
| 21700 | Molicel P42A | 4200 / 4000 mAh | 45 A continuous | no | datasheet | P | https://www.rcscomponents.kiev.ua/datasheets/INR21700P42A-V4-80092.pdf |
| 21700 | Molicel P45B | 4500 / 4350 mAh | 45 A, cell must stay under 80 C | no | shop | P | https://www.18650batterystore.com/products/molicel-p45b |
| 21700 | Samsung 40T | 4000 / 3900 mAh (standard / rated) | 35 A, or 45 A with 80 C cut-off | no | test site quoting datasheet | P | https://lygte-info.dk/review/batteries2012/Samsung%20INR21700-40T%204000mAh%20(Cyan)%20UK.html |
| 21700 | Samsung 50E | 4900 / 4753 mAh (standard / at 1C) | 9.8 A | no | test site quoting datasheet | P | https://lygte-info.dk/review/batteries2012/Samsung%20INR21700-50E%205000mAh%20(Cyan)%20UK.html |
| 18500 | KeepPower P18500R | 1500 / 1400 mAh | 15 A | yes | maker | P | https://www.keeppower.com/product/max-15a-discharge-keeppower-18500-1500mah-protected-li-ion-rechargeable-battery-p18500r/ |
| 18500 | KeepPower P1850C2 | 2000 / 1950 mAh | not published | yes | maker | P | https://www.keeppower.com/product/keeppower-18500-2000mah-protected-li-ion-rechargeable-battery-p1850c2/ |
| 18500 | TCSS 1400 mAh module | 1400 mAh | not published | yes | shop | P | https://www.thecustomsabershop.com/Electronics/Batteries-and-Packs/Li-ion-37V |
| 18350 | KeepPower P18350R | 1200 / 1150 mAh | 10 A | yes | maker | P | https://keeppower.com/product/max-10a-discharge-keeppower-18350-1200mah-protected-li-ion-rechargeable-battery-p18350r/ |
| 18350 | Vapcell F14 | 1400 / 1350 mAh | 3 A | no | test site quoting maker | P | https://lygte-info.dk/review/batteries2012/Vapcell%20INR18350%201400mAh%20F14%20%28Green%29%202021%20UK.html |
| 14500 | Vapcell H10 | 1000 / 900 mAh | 10 A | no | test site quoting maker | P | https://lygte-info.dk/review/batteries2012/Vapcell%20INR14500%20H10%201000mAh%20(Purple)%202020%20UK.html |
| 14500 | KeepPower P1450C2 | 1000 / 950 mAh | not published | yes | maker | P | https://keeppower.com/product/keeppower-14500-1000mah-protected-li-ion-rechargeable-battery-p1450c2/ |
| 14500 | KeepPower P1450C / P1450J | 800 / 840 mAh | 4 A | yes | maker's 2016 list | P | https://www.keeppower.com.cn/UploadFiles/20160227155232.pdf |

**What saber makers ask for or include**
- Sabertrio: 15 A continuous or more for a Neopixel blade (S, https://sabertrio.com/pages/changing-the-battery).
- SaberMach: KeepPower 18650, 3000 mAh, 15 A; 35 to 45 minutes (P, https://www.sabermach.com/product/enma/).
- 89sabers via CCSabers: one 18650, about 60 minutes; mAh and A not published (S, https://www.ccsabers.com/products/89sabers-survivor-neopixel-saber-1).
- NSabers: 18650, 3200 mAh; A not published (S, https://nsabers.com/products/revan-neopixel).
- Ultrasabers: 18650 for pixel sabers, 14500 in some compact setups; no mAh or A given (P, https://ultrasabers.com/holocron/lightsaber-battery-types/).
- Sensible default for an unknown saber: 18650, 3000 mAh, 15 A.

---

## 7. Doubts

1. **Same length, different counts.** 32" (82 cm) is given as 114 (Padawan), 116 (Saberforge), 122 (KR V2/V3), 123 (Quantum, "33"") and 125 (KR v3.5). 36" is 132 (KR, Quantum), 134 (KR v3.5) or 144 (Padawan). Length alone cannot set the count: fill it in from the chosen product and let the owner change it.
2. **Inches and centimetres do not always match.** Saberproject calls 82 cm 32" and 88 cm 34.5" (correct, strip length). The Saber Armory calls the same 82 and 88 cm "about 33"" and "about 35.5"", which fits the finished blade with its tip. Quantum: strip 34.625", finished blade 35.5" (TCSS) or 35" (SaberBay).
3. **KR Pixel Stick: 132 or 264 in the config?** The shops say 132. The ProffieOS wiki describes a KR stick with 264 LEDs in one chain, alternating sides, split with `SubBladeWithStride` (https://github.com/profezzorn/ProffieOS/wiki/SubBlade). Probably different versions; I found no page that says which.
4. **Tritium strip:** the spec sheet says 356 LEDs, the setup note says 477, and 460 per metre over 82 cm would be 377. A forum user counted 474 (S, https://crucible.hubbe.net/t/high-led-count-blades-and-how-to-make-them-smoother/4026). 356 may belong to another version.
5. **89sabers tip:** "rounded" at CCSabers, "parabolic" at SaberBay. The 89sabers LED count is not published by any of three resellers.
6. **Vader's Vault 7/8" blade:** the title says 7/8", the text says 1". Probably copied text.
7. **LGT:** a CCSabers blog table says 50 to 72 LEDs per blade, far below every other source for 32-36" blades. Do not use it.
8. **CCSabers flat blade "about 75 mm wide"** against 37.5 mm (SaberMach) and 1.7" = 43 mm (SuperNeox). Do not use the 75 mm.
9. **SuperNeox flat blade "W0.5 x H1.7"** is read here as 0.5" thick and 1.7" wide; the page does not explain it.
10. **SaberMach:** strip width is 8 mm in one place and 10 mm in another; Crusader V3 lists both a 32" and a 36" blade.
11. **Molicel P28A 35 A:** an independent tester says it is not a true continuous rating (S, https://www.e-cigarette-forum.com/threads/bench-test-results-molicel-p28a-2021-dated-35a-2800mah-18650.974024/). The same tester puts the Samsung 40T at 25 A and the P45B at about 35 A (S).
12. **KeepPower P1835R (3500 mAh, "15 A")**: the maker withdrew it because it could not hold 15 A for long (P, https://www.keeppower.com/blog/clarification-on-the-controversial-product-p1835r/). Leave it out, and distrust other 3500 mAh 18650s sold as 15 A.
13. **KeepPower's 2016 list** is old; newer versions of the same sizes may differ.
14. **Not checked:** stock for every S row.
