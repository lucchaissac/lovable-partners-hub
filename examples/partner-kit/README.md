# Local Partners kit

Open the running local hub at `http://127.0.0.1:5173/partners#create`, then choose Templates. The kit contains 18 templates and 52 native editable pages, including the four requested guide covers. This catalogue and its source collections are available in development only. Nothing in this iteration is published.

The QR destination is an example (`https://example.com/event`). Select the QR in the studio, change Destination URL and choose Update QR code. This regenerates the original Community QR geometry in white on transparency; the heart, finders and dot construction are reused directly. No white background tile is added.

The email signature uses Luc’s smaller, top-aligned badge from his November 30 13:24 screenshot, preserving the divider and typography.

The partner name belongs inside the original badge module. Events and online signatures use the complete Symbol construction; the email signature contains one badge. Webinar, pitch and enterprise content slides use the original Horizontal badge. Opening and closing slides retain the composed badge. The backdrop and flyer use original gallery gradients.

The certificate collection includes the original beige page, a dark counterpart and an animated gradient. The two added variants also have a separate importable source in `certificate-variants.collection.json`. PDFs are available as `exports/certificate.pdf` and `exports/certificate-dark.pdf`. New certification badge artwork is a separate Hue request and is not invented here.

The four guide covers use the gallery's nested gradient frames with subtle native perspective, following Luc's Sundance and Partners gallery references. Headlines and the original Expert badge remain face-on. Gradient crops, rounded frames, text and badge are independent editable layers. They open at `http://127.0.0.1:5173/partners#create/partner-kit-guides`; saved manual compositions are not rewritten. The linked article previews require Lovable login, so only the four supplied titles are used.

To regenerate the editable sources and preview thumbnails:

```sh
node examples/partner-guide-covers/build.mjs
node examples/partner-kit/build.mjs
```

To refresh just the guide collection and its previews, pass `partner-kit-guides` to the second command. Preview rendering retains the native crop, rounded mask and Y perspective; editable sources keep the original gradient pixels and transform settings.

The generator preserves compact WebP sources in the documents and converts them to PNG only for SVG preview rendering. Refresh the gallery deliberately after generation; generated kit writes do not reload an open studio. Opening a template creates an independent copy and does not replace saved manual edits.

Validation: production build and TypeScript checks, local kit and collection tests, native studio navigation and QR editing, PDF rendering/text extraction, and macOS Vision decoding of all three final QR compositions.
