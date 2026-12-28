# Grid & Logic sofa configurator

Next.js App Router application with a Three.js studio and ten original sofa designs. The previous `/index.html` and `/ar.html` links redirect to their current routes.

## Development

Use Node.js 20.9 or later.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm test` to check configuration validation, geometry and GLB export. Run `npm run build` and `npm start` for a production build.

## Studio

Switch between the white and black interface themes. Choose a sofa and configure its width, height, depth, seat cushions, upholstery, legs and accessories. The sectional also offers a reversible chaise. Copy a configuration link or download a PNG and text specification.

The **View at home** page loads a GLB generated from the same configuration, including selected accessories. It can also be downloaded. Room placement requires a compatible device and browser, and normally an HTTPS deployment. Studio fabric microtexture is previewed in the studio renderer. The downloadable GLB retains geometry, colours and material finish.
