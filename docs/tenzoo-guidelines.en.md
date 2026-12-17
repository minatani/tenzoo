# Tactile graphics guidelines in tenzoo

[日本語](tenzoo-guidelines.md) | English

This page shows how tenzoo's checks and drawing defaults relate to tactile graphics guidelines from abroad.
tenzoo's guidelines come mainly from 『まねて覚える点図入門』 (dot graphics) and Polly Edman, "Tactile Graphics"
(AFB, 1992; swell paper and thermoform masters). Here are the further guidelines read, and what was and was not taken into tenzoo.

## Guidelines read

| Guideline | Status |
|---|---|
| BANA (Braille Authority of North America), "Guidelines and Standards for Tactile Graphics", 2022 edition ([brailleauthority.org](https://www.brailleauthority.org/guidelines-and-standards-tactile-graphics)) | Read and applied. Section numbers are written with "§" below |
| Round Table on Information Access for People with Print Disabilities, "Guidelines for Producing Accessible Graphics", May 2022 ([printdisability.org/guidelines](https://printdisability.org/guidelines/); an update of "Guidelines for Conveying Visual Information", 2005) | Read and applied. Pages are written as p. below |

BANA's figures are in inches; the mm values are the conversions given in the guidelines (1/8 in. = 3 mm, 1/4 in. = 6 mm, 3/8 in. = 1 cm, 1/2 in. = 1.25 cm).

## BANA

### Taken into tenzoo

| BANA guideline | Section | tenzoo |
|---|---|---|
| At most five area textures, five line styles and five kinds of point symbols in one graphic; with more, use letter keys and a key | §3.2.2 | Check "too many kinds" (dot graphics, swell paper, masters). Per page, it counts the area styles, the line styles (line kind and dot size and spacing; width on swell paper; also height on masters) and the marker shapes, and reports six or more |
| Symbols of the same shape must differ in size by 25 to 30 percent to be perceived as different | §8.6.5 | Check "markers close in size" (all modes): pairs of markers of the same shape whose scales differ by less than 25% |
| To tell different-shaped symbols apart, symbols at least 1/4 in. (6 mm) | §3.4.3.11, §5.9.3.2 | Swell-paper and master checks: when a page has markers of different shapes, markers smaller than 6 mm per side are reported (with one shape only, Edman's 5.1 mm as before) |
| Bars of a bar graph 3/8 in. (10 mm) to 1 in. (25 mm) wide | §6.6.6.7 | A chart wizard warning |
| Grid lines no closer than 3/8 in. (1 cm), or the grid looks like an area texture | §3.4.3.9, §6.6.1.1 | A chart wizard warning (horizontal guide lines closer than 10 mm) |
| A solid arrowhead is an isosceles triangle with a point of 30° to 45°, attached to the shaft | §3.4.3.7 | Arrowhead "塗る（細長い）" (filled, slim; `arrowHead: 'slim'`): a filled triangle with a 40° point, barbs twice as long in dot graphics and 1.25 times on swell paper and masters. The existing "solid" (a 90° point) stays as the wide-based shape Edman recommends |

### Already the same or close

| BANA guideline | Section | tenzoo |
|---|---|---|
| Dashes 1/4 to 3/8 in. (6 mm to 1 cm) long, spaced about half the dash length | §3.4.3.3 | Dashed lines on swell paper and masters: 6 mm dashes with 3 mm gaps (as Edman) |
| A break (blank space) where lines cross other lines or textures improves clarity (not needed where the contrast is clear) | §2.11 | "Clearance around" (dot graphics, swell paper). Masters do not cut crossing lines; height tells them apart |
| 1/8 in. (3 mm) blank space around labels in an area texture | §3.4.3.13, App. D | Swell-paper and master check "3 mm around markers and braille in textured areas" (as Edman) |
| Symbols or labels no closer than 1/8 in. (3 mm); closer ones are perceived as one | §8.5.3, §8.6.5, §3.4.3.11 | The 3 mm clearance on swell paper and masters; in dot graphics the 6 mm marker check |
| Areas at least 1/4 sq. in. (the text gives "6 square millimeters", but 1/4 sq. in. is about 161 mm²) | §3.4.3.1 | Areas narrower than 13 mm are reported (Edman; stricter) |
| Primary lines at least 1/2 in. (1.25 cm) long | §3.4.3.2 | Dashed, dotted and double lines shorter than 13 mm are reported (Edman). Solid lines are not checked, since they are also used for ticks and small parts |
| Grid lines least distinct, axes stronger, plotted lines strongest | §3.4.3.8, §6.6.4.4, §6.6.4.6 | Line roles of the chart wizard (guide lines are sparse small-dot lines, plotted lines the 1st to 3rd graph lines) |
| Circle graph key in clockwise order from 12:00 | §6.3.7.2 | The chart wizard's pie chart (clockwise from 12 o'clock) |
| Readability improves with a variety of heights and textures | §2.22 | The thermoform master drawing mode (heights) |
| Clay masters without overhangs, as low as possible, at most 1/4 in. (6 mm) high; small holes in the master for a better vacuum | App. D | Master mode: shapes cannot have undercuts, shapes over 5 mm are reported (Edman; lower), air holes in the base |
| A 3D printer needs high resolution for braille dots and fine dot patterns; labels belong on a smooth, flat surface | §4.1.3 | On masters, the clearance around braille cuts the lines and areas below down to the base, so braille stands on the flat base |
| Labels are placed horizontally | §5.10.1 | Braille is horizontal only |
| A freestanding graphic needs a tactile cue for the top (cutting off the top right-hand corner is preferred) | §2.23 | The "reading-direction arrow" for landscape figures (top right corner). Corner cutting is only described |

### Not taken in

| BANA guideline | Section | Reason |
|---|---|---|
| Letter keys of two or three cells, one of them with dot 3 or dot 6; single-letter keys not recommended | §5.8.1 | A rule for English braille (UEB, Nemeth). Japanese tactile graphics often use one-cell keys such as ア and イ, so it is not checked. Whether short keys using only the top of the cell get lost in a texture is left to visual review |
| Lead lines are the least significant line, preferably 3/4 to 1-1/2 in. (2 to 3.75 cm) long, straight, without arrowheads; one end touches the component, the other is 1/8 in. (3 mm) from the label | §3.4.3.5, §3.4.3.6 | tenzoo cannot tell lead lines from other lines, so this is not checked automatically; use it as a drawing guideline |
| Labels 1/8 to 1/4 in. (3–6 mm) from any other component, otherwise a 3/4 in. (2 cm) lead line | §3.4.3.12 | Dot graphics use 16–24 dots (about 5.5–8.3 mm) from 『まねて覚える点図入門』 |
| Tick marks 1/4 in. (6 mm) on each side of the axis | §3.4.3.4, §6.6.1.2 | The chart wizard follows the Japanese dot graphics book (tick dots 6 dots from the axis) |
| Open arrowheads as two sides of an equilateral triangle, with the shaft 1/8 in. (3 mm) from the apex | §3.4.3.7 | Not provided yet (tenzoo's open arrowheads are narrow or wide barbs attached to the shaft) |
| Key sample sizes (area 1/2 × 1 in., line 1 in., point at least 1/4 in.) and key order (areas, lines, points, letter keys, numeric keys) | §3.4.3.14, §5.7.1, §5.9 | tenzoo does not build keys automatically; use them as drawing guidelines |
| Page size (11.5 × 11 in., 40 cells × 25 lines), titles, transcriber's notes, page numbering and other formats | §3.4.2, Unit 5 | US braille textbook formats; not taken in |
| A "north line" along the north edge of a map is more useful than a north arrow | §8.5.8 | Not supported |

## Round Table

The Round Table guidelines cover conveying graphics as a whole: descriptions (alt text, audio), clear print, 3D models and
sonification as well as tactile graphics. They give few figures; for tactile graphics they stress checking by touch,
simplifying and making elements tactually distinct. tenzoo takes in the parts about tactile graphics (swell paper,
embossing, masters) and 3D printing.

### Taken into tenzoo

| Round Table guideline | Page | tenzoo |
|---|---|---|
| A space of at least 3 mm must surround all of the braille cells, including the empty dot positions | p. 25 | The swell-paper and master check "braille with lines or areas closer than 3 mm" now measures from the cell outline (the area of all six dot positions) instead of the raised dots. For example, a line below あ (dot 1 only) is checked against the positions of dots 3 and 6 |
| If text occupies more than around 20% of the braille page, it may be better to place it on the preceding facing page | p. 25 | Check "too much braille" (all modes): the area of the braille cell outlines exceeds 20% of the page |
| Circles in a line should be larger than 2 mm or smaller than 0.5 mm to avoid confusion with braille | p. 23 (Fig. 4.2) | Swell-paper and master check "dotted lines like braille": dotted lines with dots 0.5–2 mm across and spacing under 3.5 mm (close to braille dot spacing; this condition is tenzoo's) |
| Large black areas on swell paper may bubble and create a distracting texture; dark grey may work better. Hatching is preferred for bars | p. 25, p. 103 | Swell-paper export option "塗った面を濃い灰色（黒 75%）にする" (filled areas in dark grey; lines, dots and braille stay black). The chart wizard's bars already use patterns, not solid fill |

### Already the same or close

| Round Table guideline | Page | tenzoo |
|---|---|---|
| The most important lines solid and thick with white space on either side; minor lines thin and dashed or lower, with a gap where they cross major lines | p. 22 | "Clearance around" (dot graphics, swell paper); masters use height |
| Thickness: 1.0 vs 2.0 point double and 0.5 vs 1.0 point contrast well, 0.5 vs 0.75 point poorly (results depend on the paper; check by touch) | pp. 22–23 (Fig. 4.1) | Swell widths 0.6, 1, 1.5, 2.2 mm (about 1.5 times apart); the check uses Edman's 25% step. Fig. 4.1 uses very thin lines (0.18–0.7 mm), where even 1.5 times is poorly distinguished; the thinner the lines, the larger the step should be |
| About seven textures can be told apart on swell paper | p. 24 (Fig. 4.2) | The check uses BANA's five (stricter) |
| Filled or textured shapes are easier than outlines only | p. 24 | Swell paper uses solid areas as the basis (Edman) |
| Leave sufficient space between elements so they are perceived as separate | p. 24 | The 3 mm clearance and 6 mm parallel-line checks |
| Braille labels as close as possible to the item, with a 3 mm gap | p. 24 | The 3 mm check on swell paper and masters; 16–24 dots in dot graphics |
| Avoid lead lines; if needed, straight, tactually discernible, not crossing other lines, generally thinner (or dotted) | p. 24 | Dotted lines are for auxiliary lines such as lead lines (Edman). Lead lines are not checked automatically |
| Braille labels horizontal (exceptions for roads and axis labels) | p. 25 | Braille is horizontal only |
| Grid lines add clutter; include only those needed, much less prominent than graph lines | p. 103 | The chart wizard's guide lines (sparse small-dot lines) and its grid warnings |
| The y-axis title usually horizontal at the top in braille | p. 103 | The chart wizard puts the y-axis name above the axis |
| 3D print base plates at least 0.8 mm; avoid overhangs needing supports; shapes on top feel smoothest with a flat top | p. 30 | Master bases of 1 mm or more (1, 1.5, 2, 3 mm), no undercuts, flat-topped lines and areas. The same for 3D-printed tactile graphics touched as printed, with a note on export |
| Give the title, caption, key and the direction for reading ("flowchart from left to right") before the graphic | p. 21 | Script `title()`, the reading-direction arrow for landscape figures; key placement is decided per figure |

### Not taken in

| Round Table guideline | Page | Reason |
|---|---|---|
| Two-cell abbreviations with mnemonic properties and dots in both the upper and lower cells | p. 25 | As BANA §5.8, a rule for English braille; Japanese tactile graphics also use one-cell keys such as ア, so it is not checked |
| Braille fonts (Swell Braille at 24 point and so on) | p. 25 | tenzoo draws braille from dot positions, not from a font |
| 3D model pathways and gaps at least finger width, heights no greater than finger length; rounded features (braille) smoothest printed on the side | p. 30 | Guidelines for 3D models touched directly; they often do not apply to vacuum-forming masters covered by a sheet. 3D-printed tactile graphics touched as printed are flat plates, and no finger width or length is given in numbers, so nothing is checked. Braille stands upright on the base (printing on the side is mentioned in the documentation) |
| Writing descriptions, alt text, audio and descriptions per kind of graphic | chapters | tenzoo makes tactile graphics and does not cover these |
