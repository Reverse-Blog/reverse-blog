## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Code Quality

Write code for people first: it should be easy to read, review, debug, and extend.

- Use daisyUI components and utility classes for all UI work by default. Prefer daisyUI's existing component patterns before adding custom CSS or one-off styling.
- Prefer clear, descriptive names over clever abbreviations.
- Keep functions and components small, focused, and named by what they do.
- Follow the existing project structure and style before introducing new patterns.
- Avoid over-engineering, hidden magic, and abstractions that do not reduce real duplication or complexity.
- Make data flow obvious. Prefer explicit props, parameters, and return values over shared mutable state.
- Handle loading, empty, and error states where a user-facing flow can reach them.
- Use TypeScript types or Astro/frontmatter interfaces when they clarify component contracts.
- Keep styling maintainable: reuse existing CSS conventions, avoid one-off hacks, and make responsive behavior intentional.
- Keep project card descriptions concise and similar in length so cards look evenly filled.
- Write comments only when they explain why something exists or clarify non-obvious logic.
- Before finishing, run the smallest relevant check such as formatting, linting, type checking, or a production build when available.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
