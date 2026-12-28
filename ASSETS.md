# Seating geometry

The following [Poly Haven CC0 assets](https://polyhaven.com/license) supplied mesh components. The catalogue contains custom adaptations, not manufacturer CAD files. No Axon geometry or materials are bundled.

| Source | Artist | Adaptation |
| --- | --- | --- |
| [Sofa 02](https://polyhaven.com/a/sofa_02) | Kirill Sannikov | Briar tufted surround and bench |
| [Modern Arm Chair 01](https://polyhaven.com/a/modern_arm_chair_01) | Vibrant Nordic | Ellis timber sides and back brace, upholstery for conventional and modular seating |
| [Mid Century Lounge Chair](https://polyhaven.com/a/mid_century_lounge_chair) | Kuutti Siitonen | Axis and Director seat, shell, back and liner fitted to caster bases |
| [Ottoman 01](https://polyhaven.com/a/Ottoman_01) | Caspian Fortune | Ottoman, modular units, chaise, apron, headrest and daybed |
| [Throw Pillows 01](https://polyhaven.com/a/throw_pillows_01) | Serhii Khromov | Two matching accessory cushions |

The glTF mesh parts were split at connected components after applying world transforms. lib/seating-data.mjs stores each vertex count and base64 buffer. Each vertex contains eight signed little-endian 16-bit values (position XYZ, normal XYZ, UV) scaled by 10,000. Unsigned 16-bit triangle indices follow. lib/seating-parts.mjs decodes and smooths each upholstered part once, then fits it to the catalogue design. Finishes are supplied by the configurator.

Run `node scripts/bake-seating.mjs` after changing base geometry or mesh order. The bake uses 40 depth projections and stores one byte of ambient visibility per vertex, shared between repeated modules. Accessories are separate from the bake so they can be removed without leaving shadows.
