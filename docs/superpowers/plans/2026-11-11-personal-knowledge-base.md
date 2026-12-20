# Personal Knowledge Base Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a personal knowledge base to the existing learning site, with standalone Markdown entries, course backlinks, tags, full-text search, entry links/backlinks, and local persistence.

**Architecture:** Keep the existing single-source `AppState` in localStorage. Add a `knowledge` collection to that state so export/import keeps working. Put pure filtering/linking logic in `src/knowledge/model.ts` and UI in a new `/knowledge` page. Existing lesson notes remain unchanged, but can be imported into the knowledge base without duplication.

**Tech Stack:** React 18, TypeScript, React Router 6, existing Markdown renderer, CSS variables from `src/styles/global.css`.

**Spec:** The approved recommendation from the conversation, scoped as a small extension of the existing site rather than a separate product.

**Status:** Implemented and verified on 2026-11-11.

## Global Constraints

- Do not modify the user's existing uncommitted Dashboard files.
- Preserve the incumbent visual system: CSS variables, compact controls, existing panel/button vocabulary.
- Knowledge data lives in the same localStorage state as notes and progress.
- No new runtime dependencies.
- No AI/graph view in this iteration.

## Review Focus

- Search with no matches must offer recovery actions, not a blank result.
- Importing lesson notes twice must not create duplicate knowledge entries.
- Deleting an entry that is referenced by other entries must leave valid dangling references and not crash backlink rendering.
- Editing a course-linked entry must preserve its source link.
- Knowledge entries must survive export/import and page reloads.

### Task 1: Data Model and Pure Helpers

**Files:**

- Create: `src/knowledge/model.ts`
- Create: `scripts/knowledge-model.test.mjs`
- Modify: `src/types.ts`
- Modify: `package.json`

**Interfaces:**

- `KnowledgeSource`: `{ kind: 'lesson' | 'exercise'; courseId: string; chapterId: string; targetId: string; title: string }`
- `KnowledgeEntry`: `{ id; title; content; tags: string[]; links: string[]; source?: KnowledgeSource; originNoteId?: string; createdAt; updatedAt }`
- `normalizeTags(input: string): string[]`
- `entryFromNote(note: Note, now?: number): KnowledgeEntry`
- `filterKnowledgeEntries(entries: KnowledgeEntry[], query: string, tag?: string): KnowledgeEntry[]`
- `backlinksFor(entries: KnowledgeEntry[], entryId: string): KnowledgeEntry[]`
- `knowledgeStats(entries: KnowledgeEntry[]): { total: number; linked: number; tags: number }`

- [ ] **Step 1: Write failing tests** for tag normalization, note conversion, search across title/content/tags, tag filtering, backlinks, and stats.
- [ ] **Step 2: Run `node --experimental-strip-types --test scripts/knowledge-model.test.mjs` and verify the missing-module failure.**
- [ ] **Step 3: Implement the types and pure helpers.**
- [ ] **Step 4: Re-run the test and verify all cases pass.**

### Task 2: Persistent Store Integration

**Files:**

- Modify: `src/store/studyState.ts`

**Interfaces:**

- `createKnowledgeEntry(input: { title: string; content: string; tags?: string[]; links?: string[]; source?: KnowledgeSource }): string`
- `updateKnowledgeEntry(id: string, patch: Partial<Pick<KnowledgeEntry, 'title' | 'content' | 'tags' | 'links'>>): void`
- `deleteKnowledgeEntry(id: string): void`
- `importNotesToKnowledge(): number`
- `knowledgeEntryForNote(noteId: string): KnowledgeEntry | undefined`
- `createKnowledgeFromNote(note: Note): string | undefined`

- [ ] **Step 1: Add `knowledge: {}` to default state and migration paths.**
- [ ] **Step 2: Preserve knowledge entries when resetting learning progress.**
- [ ] **Step 3: Add CRUD and note-import functions using the pure helpers.**
- [ ] **Step 4: Run typecheck.**

### Task 3: Knowledge Base Page and Navigation

**Files:**

- Create: `src/pages/KnowledgePage.tsx`
- Create: `src/pages/knowledge.css`
- Modify: `src/App.tsx`
- Modify: `src/components/AppLayout.tsx`

**Interfaces:**

- Route: `/knowledge`
- Page reads `useStudyState().knowledge`.
- Search uses `useDeferredValue`.
- Detail panel shows outgoing links, backlinks, and source route.
- Editor supports title, Markdown content, comma/Enter tags, and related-entry checkboxes.

- [ ] **Step 1: Add the route and sidebar entry with a live entry count.**
- [ ] **Step 2: Build the empty state, import action, search/tag filters, and result list.**
- [ ] **Step 3: Build the read/edit detail panel with save, cancel, and delete.**
- [ ] **Step 4: Add source-course links and backlink sections.**
- [ ] **Step 5: Add responsive CSS matching the existing design tokens.**
- [ ] **Step 6: Run typecheck and browser verification.**

### Task 4: Bridge Lesson Notes

**Files:**

- Modify: `src/components/NotePanel.tsx`

**Interfaces:**

- The note panel gets a secondary action: `存入知识库`.
- If the note was already imported, the action is disabled and reads `已存入知识库`.

- [ ] **Step 1: Add the note-to-knowledge action with a clear saved state.**
- [ ] **Step 2: Verify a note can be saved, imported, and found at `/knowledge`.**

### Task 5: Documentation and Verification

**Files:**

- Modify: `README.md`
- Create: `scripts/e2e-knowledge.mjs`
- Modify: `package.json`

- [ ] **Step 1: Document the `/knowledge` route and data model.**
- [ ] **Step 2: Add an E2E script covering create, search, tag filter, course import, persistence, and reload.**
- [ ] **Step 3: Run unit tests, typecheck, build, and the E2E script.**
- [ ] **Step 4: Run the Impeccable detector against the changed UI and address actionable findings.**
