<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


# CropShop Frontend Project Instructions

## Project Overview
This is the frontend of CropShop, a Farm-to-Home Harvest Pre-Order Platform.

The platform connects verified farmer groups and agricultural operators directly with buyers so buyers can pre-order upcoming harvests.

## Technology Stack
- Next.js App Router
- TypeScript
- React
- Tailwind CSS
- shadcn/ui
- Framer Motion
- Lucide React

## Important Existing Components
- The project already has a Navbar component.
- The project already has a Footer component.
- Always inspect and reuse these components.
- Never create duplicate Navbar or Footer components.
- Do not redesign existing components unless explicitly requested.

## Coding Rules
1. Inspect the existing project structure before making changes.
2. Read existing files before modifying them.
3. Reuse existing components, functions, and utilities.
4. Preserve the current design unless a redesign is requested.
5. Avoid unnecessary changes to unrelated files.
6. Write clean, beginner-friendly, maintainable TypeScript.
7. Make pages responsive on mobile, tablet, and desktop.
8. Use proper loading, error, and empty states.
9. Use reusable components instead of repeating code.
10. Never use fake API responses when real backend integration is required.

## Development Rules
- Implement one feature at a time.
- Explain which files will be created or modified.
- Do not overwrite working code unnecessarily.
- Check for TypeScript and build errors after implementation.
- Follow the installed Next.js documentation before using Next.js APIs.

## Important Instruction
Before implementing any feature, inspect the existing code and understand how the current application works. Ask before making major architectural or design changes.
