# Grid & Logic sofa storefront

A white furniture storefront, 13 seating designs and a Three.js studio. The catalog lives at `/`, products at `/sofas/[slug]`, and the studio at `/studio`. Previously shared root configuration links redirect into the studio with their options.

## Development

Use Node.js 20.9 or later.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm test` to check configuration validation, model dimensions and textured GLB export. Run `npm run build` and `npm start` for production.

## Studio and room preview

Each model has standard dimensions. Choose upholstery colours, frame finishes and compatible accessories. Switch the studio between white and black, share the configuration, or download the PNG and specification. The room viewer and 3D download use the same configured, metre-scale geometry and upholstery maps. Floor placement at fixed scale requires a compatible phone and HTTPS.

The catalog uses generated product illustrations. Linen, velvet, bouclé and leather maps use the CC0 [Rough Linen](https://polyhaven.com/a/rough_linen), [Velour Velvet](https://polyhaven.com/a/velour_velvet), [Wool Bouclé](https://polyhaven.com/a/wool_boucle) and [Brown Leather](https://polyhaven.com/a/brown_leather) materials from Poly Haven.
