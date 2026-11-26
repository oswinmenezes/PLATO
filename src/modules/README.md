# Modules

Each folder is one module of the modular monolith. Rules (PLAN.md section 2):

- A module exposes a service API through its `index.ts`. Other modules import
  only from there and never query another module's tables.
- Server actions stay thin: validate input (zod), check auth (`@/lib/auth/guards`),
  call a module service.
- Only `ai/` talks to the LLM.
