# 0db.ai website

## Get your own copy

Needs [Node](https://nodejs.org) 22.23 or newer.

    git clone https://github.com/varunmk28/0db-ai.git
    cd 0db-ai
    npm install
    npm run dev

Open http://localhost:4321. The page updates as you save files.

## Put your copy online

1. Push it to a new repository on your own GitHub account.
2. In Vercel, choose **Add New > Project**, pick that repository and click **Deploy**. The default settings work.

After that, every push to `main` updates your site. If an edit breaks the build, the last working version stays online.

## Change words on the site

Open the page's file from the table below, change the words and save. Keep the quotes, commas and `<tags>` around them as they are.

An apostrophe inside `'single quotes'` ends the text early. Type the curly one instead: `’`

| Page | File |
| --- | --- |
| Home | `src/pages/index.astro` |
| Components | `src/pages/platform.astro` |
| Data Matrix | `src/pages/data-matrix.astro` |
| Agentic AI Harness | `src/pages/agentic-ai-harness.astro` |
| Workflow Orchestration | `src/pages/workflow-orchestration.astro` |
| Security & Compliance | `src/pages/security.astro` |
| How We Work | `src/pages/how-we-work.astro` |
| Industries | `src/pages/industries.astro` |
| Proof | `src/pages/proof.astro` |
| About | `src/pages/about.astro` |
| Contact | `src/pages/contact.astro` |
| Solutions | `src/pages/solutions.astro` |
| Privacy, Terms, Responsible AI | `src/pages/privacy.astro`, `terms.astro`, `responsible-ai.astro` |
| Case studies, industries, components and client logos (used on several pages) | `src/data.ts` |
| Menu and footer | `src/layouts/Layout.astro` |

**Comparison table on How We Work:** its values are still dots. In `how-we-work.astro`, find `const compare`. It fills every row with the same four dots, so give each row its own four values:

    const compare = [
      ['Data stays private', 'value', 'value', 'value', 'value'],
      ['Deterministic, audited workflow', 'value', 'value', 'value', 'value'],
      // …one line per row
    ];

## Change a picture or video

Put a file with the same name in the same folder, and it replaces the old one.

- Photos: `src/assets/photos/`
- Client logos: `public/logos/`
- Videos: `public/video/`

## Contact form

Set `PUBLIC_FORM_ENDPOINT` in the Vercel project's environment variables, then redeploy. It is the URL that receives the form as a JSON POST (Formspree, Basin, your own API).
Without it, the form opens an email draft to support@0db.ai.

## For developers

Built with Astro, three.js and Lenis. `npm run build` writes the finished site to `dist/`, which any static host can serve.

- `src/styles/global.css`: colours, type and shared layout
- `src/scripts/forms.js`: the 3D shapes. Every shape is the same 2,700 cells, rearranged
- `src/scripts/chamber.js`: the 3D scene, lighting and scroll morphing
- `src/scripts/main.js`: page behaviour (headlines, menu, video, form)

A section picks its 3D shape with `data-form="…"`, using a name from the list near the end of `forms.js`.

Visitors who ask for reduced motion get still shapes. Browsers without WebGL get a flat version with every link visible.
