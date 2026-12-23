# 0db.ai

Static site built with Astro, three.js and Lenis.

    npm install
    npm run dev       # http://localhost:4321
    npm run build     # writes the finished site to dist/

Upload `dist/` to any static host.

## Contact form

Set `PUBLIC_FORM_ENDPOINT` before building, in a `.env` file or in the host's settings. It is the URL that receives the form as a JSON POST (Formspree, Basin, your own API).
Without it, the form opens an email draft to support@0db.ai.

## Where things are

- `src/pages/`: one file per page, with its copy
- `src/data.ts`: components, industries, case studies and client logos used on several pages
- `src/styles/global.css`: colours, type and shared layout
- `src/scripts/forms.js`: the 3D shapes. Every shape is the same 2,700 cells, rearranged
- `src/scripts/chamber.js`: the 3D scene, lighting and scroll morphing
- `src/scripts/main.js`: page behaviour (headlines, menu, video, form)

A section picks its 3D shape with `data-form="…"`, using a name from the list near the end of `forms.js`.

Visitors who ask for reduced motion get still shapes. Browsers without WebGL get a flat version with every link visible.
