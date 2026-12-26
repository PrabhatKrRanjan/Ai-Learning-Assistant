# Frontend — AI Learning Assistant

Single-page application built with React 19, Vite 8, React Router v7, Tailwind CSS v4, and Axios. Features **Editorial Light** and **Dark Focus** themes with **Space Grotesk**, **Plus Jakarta Sans**, and **JetBrains Mono** typography, plus responsive desktop/tablet/mobile navigation. Deployed on Cloudflare Pages.

For the full product overview, screenshots, architecture, and deployment guide, see the [root README](../README.md).

## Scripts

```bash
npm run dev       # Start Vite dev server
npm run build     # Build production bundle into dist/
npm run preview   # Preview production build locally
npm run lint      # Run ESLint
```

## Environment Setup

Copy `.env.example` to `.env` and set your backend URL (no trailing slash):

```bash
cp .env.example .env
```

```env
VITE_API_URL=http://localhost:8000
```

## Route Map

All route pages are lazy-loaded via `React.lazy` and `Suspense` in `src/App.jsx`.

| Path | Page | Access |
| :--- | :--- | :--- |
| `/login` | `LoginPage` | Public |
| `/register` | `RegisterPage` | Public |
| `/forgot-password` | `ForgotPasswordPage` | Public |
| `/reset-password/:token` | `ResetPasswordPage` | Public |
| `/dashboard` | `DashboardPage` | Protected |
| `/documents` | `DocumentListPage` | Protected |
| `/documents/:id` | `DocumentDetailPage` | Protected |
| `/flashcards` | `FlashcardsListPage` | Protected |
| `/documents/:id/flashcards` | `FlashcardPage` | Protected |
| `/quizzes` | `QuizzesListPage` | Protected |
| `/quizzes/:quizId` | `QuizTakePage` | Protected |
| `/quizzes/:quizId/results` | `QuizResultPage` | Protected |
| `/profile` | `ProfilePage` | Protected |
| `*` | `NotFoundPage` | Public |

## Folder Summary

- `src/components/ai/` — Document workspace tabs:
  - `StudyNotesTab.jsx` — Two-pass chapter notes reader, batch controls (`Generate All (N)`), mobile horizontal chip strip
  - `MermaidDiagram.jsx` — Lazy theme-aware Mermaid renderer, numbered walkthrough, zoom modal via `createPortal`
  - `ChatInterface.jsx` — Grounded Q&A chat with source-aware citations (`Page X` / `Photo X` / hidden for topics)
  - `AIActions.jsx` — Summary & Concept Explainer triggers plus persistent **Saved History** (`All` / `Summaries` / `Concepts` filters, view modal, copy, inline delete confirm)
  - `FlashcardTab.jsx` & `QuizTab.jsx` — Chapter & difficulty-scoped generation inside a study set
- `src/components/auth/` — Split editorial brand panel (`AuthLayout.jsx`) and route guard (`ProtectedRoute.jsx`)
- `src/components/common/` — Shared UI primitives (`Modal` via `createPortal`, portal-positioned `ExportMenu`, `MarkdownRenderer` with `normalizeMarkdownTables()`, `EmptyState`, `PageHeader`, `Spinner`)
- `src/components/documents/` — Unified 3-tab study set creator (`CreateStudySetModal.jsx`: `PDF | Photos | Topic`) and photo viewer (`ImageGalleryViewer.jsx`)
- `src/components/layout/` — App shell (`AppLayout.jsx`, `Header.jsx`, `Sidebar.jsx`, mobile `BottomNav.jsx`)
- `src/context/` — `AuthContext.jsx` (session persistence) and `ThemeContext.jsx` (Light/Dark persistence with no-flash boot script in `index.html`)
- `src/pages/` — Route-level views grouped by feature (including Dashboard Quick Start bar, `Continue Studying` hero, 10-week heatmap, and mobile Sign Out inside `ProfilePage`)
- `src/services/` — Thin domain API modules wrapping `axiosInstance`
- `src/utils/` — Centralized `apiPaths.js`, `axiosInstance.js` (150s timeout for Render cold starts), `mermaidHelper.js`, `exportStudyNotes.js` (Markdown, offline HTML booklet, forced-light iframe PDF print bridge), and `passwordValidation.js`

## Styling & Themes

- **Editorial Light (default)**: `#FAF9F6` canvas, `#FFFFFF` cards, `#E7E5E0` borders, `#0F766E` Forest Teal accent
- **Dark Focus**: `#0B0F14` obsidian canvas, `#131A23` cards, `#1F2937` borders, `#10B981` Emerald accent
- **Typography**: `Space Grotesk` (headings / `--font-display`), `Plus Jakarta Sans` (body), `JetBrains Mono` (badges, counters, code)
- **Print Safety**: `@media print` forces light colors regardless of active theme
