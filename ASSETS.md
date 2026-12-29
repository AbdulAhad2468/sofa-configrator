# Grid & Logic seating library

The 13 products in public/seating are complete glTF 2.0 binaries. Each file includes the full furniture geometry, material textures, per-vertex ambient shadows and a metre-scale transform. Eight more files cover the two additional Marlow widths, the opposite Aster chaise and five alternative leg designs.

These are original models authored from the catalogue pictures. The unpictured backs, hardware and undersides are interpreted details. They are visualisations, with no manufacturing or load-bearing specifications implied.

Run `npm run models` after editing scripts/sculpt.mjs, textures or design dimensions. The build script projects each design from 40 directions to bake ambient occlusion. scripts/pack.mjs embeds the fabric, hardware and grain maps. Run `npm test` before publishing the resulting GLBs.

The default scene contains the complete product. Accessories are optional nodes stored in the same file. Their parent nodes record the indices in extras.optional. The studio toggles those nodes locally. The AR route activates the selected nodes and changes material factors without rebuilding the mesh. Only the selected GLB is downloaded by the web viewer.

Studio lighting uses [Studio Small 09](https://polyhaven.com/a/studio_small_09) by Sergej Majboroda, supplied by Poly Haven under CC0.
