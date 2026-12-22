# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.9.7] - 2026-12-22

### Fixed
- **Deleted Dishes Coming Back**: A deleted dish could reappear after the next sync, and a dish deleted on one device could be put back by another. Deletes now stick on every device. Dishes that already came back need deleting once more.
- **Older Edits Overwriting Newer Ones**: When two devices edited the same dish, an older edit still waiting to upload could replace the newer one in the cloud. The newer edit now wins.

### Technical
- `mergeCloudMeals` and `applyCloudChanges` in `offline-storage.ts` replace the per-dish merge in `cloud-sync.ts`. Each compares cloud dishes, local dishes and the sync queue in one IndexedDB transaction.
- A dish and its queued sync operation are written in one transaction, and queue updates no longer read and write in separate steps.
- The merge reads from the server only (`getDocsFromServer`), and never deletes local dishes when the cloud is empty.
- Added `__tests__/sync-devices.test.ts`, which syncs two simulated devices through a simulated cloud.
- Updated visible app/export version references to `0.9.7`.
- Service worker cache version bumped from `dish-diary-static-v8` to `dish-diary-static-v9`.

## [0.9.6] - 2026-12-21

### Fixed
- **Security Updates**: Upgraded the Firebase JS SDK from 13.4.0 to 13.5.1 to pick up a Firestore security fix, and refreshed the rest of the dependency tree to patched releases.

### Technical
- Cloud Functions package (`functions/`) upgraded to `firebase-admin` 14.7.0 and `firebase-functions` 7.4.1 on Node 22; the stub now uses the modular `firebase-admin/app` API. No functions are deployed, so nothing changes in production. Removed the unused `firebase-functions-test` dev dependency (it does not support `firebase-admin` 14 yet). `npm audit` in `functions/` drops from 54 findings to 0.
- Updated visible app/export version references to `0.9.6`.
- Service worker cache version bumped from `dish-diary-static-v7` to `dish-diary-static-v8`.

## [0.9.5] - 2026-11-26

### Added
- **Times Made Column**: The Dishes list now shows how many times each dish has been made, in a narrow "Made" column next to Last Made.
- **Sort by Times Made**: New sort options "Times made: most first" and "Times made: fewest first" (ties break alphabetically).

### Technical
- Rebalanced Dishes table column widths for the new column; expanded row content now spans five columns.
- Added a Dishes page test for the count column and times-made sorting.
- Updated visible app/export version references to `0.9.5`.
- Service worker cache version bumped from `dish-diary-static-v6` to `dish-diary-static-v7`.

## [0.9.4] - 2026-10-31

### Changed
- **Firebase 13**: Upgraded the Firebase JS SDK from 12.19.0 to 13.1.0. Includes an Auth fix that keeps the saved session through transient server errors at startup instead of signing the user out.

### Technical
- Upgraded `@firebase/rules-unit-testing` from 5.x to 6.0.0, which is required alongside Firebase 13 (5.x only accepts `firebase@^12`, so installs failed with a peer dependency conflict).
- Updated visible app/export version references to `0.9.4`.
- Service worker cache version bumped from `dish-diary-static-v5` to `dish-diary-static-v6`.

## [0.9.3] - 2026-09-24

### Fixed
- **Signed Out on Every Launch**: App startup called `signInAnonymously` unconditionally, which replaced a signed-in email account with a new anonymous user on every reload. Startup now waits for the saved session to restore and only signs in anonymously when nobody is signed in.
- **Sign In Creating Accounts**: "Sign In" linked the anonymous user to the entered credentials, so a mistyped email silently created a new account. Sign-in is now a plain sign-in; local dishes are still merged into the account by cloud sync.
- **Off-by-One Dates**: The default dish date and the History edit form used the UTC date (`toISOString`), showing yesterday for much of the day in timezones far from UTC (e.g. NZ mornings). Saving a History edit without touching the date could also move the dish back a day. All date inputs now use the local date.
- **Stale Data Across Components**: Calendar, History and the dish-name suggestions each kept their own copy of the dishes, so editing or deleting in one left the others out of date. They now share one store.
- **Sync Overwrote Newer Cloud Edits**: On sign-in, the merge could re-save the stale local copy of a dish right after applying a newer cloud version, reverting the local copy and pushing old data back to the cloud.
- **Lost Edits During Sync**: An edit made while its dish was being uploaded could be dropped from the sync queue and marked synced. Completion is now checked atomically and the newer edit stays queued.
- **Firestore Date Type**: Queued uploads sent dates as plain `{seconds, nanoseconds}` maps (lost in IndexedDB) instead of Firestore Timestamps.
- **Autocomplete First Keystroke**: Suggestions didn't appear until the second character, and pressing Enter while suggestions were showing did nothing.
- **Double Hide Confirmation**: Hiding a dish asked for confirmation twice, and a hidden dish's button said "Hide" while actually unhiding it.
- **Blank Dish Names**: History and Calendar inline edits could save an empty dish name.
- **Escape Key**: Escape now closes confirm dialogs and cancels tag entry (the tag input used the deprecated `onKeyPress`, which never fires for Escape).
- **Tag Rename Duplicates**: Renaming a tag to one a dish already had no longer leaves a duplicate tag on that dish.

### Changed
- **Faster Sign-In**: Sign-in returns as soon as authentication succeeds, and the first sync keeps running in the background.
- **Faster Sync**: Queued changes upload in concurrent batches instead of one network round trip at a time, and a realtime listener that's already running isn't torn down and re-read.
- **Live Sync Updates**: Dishes synced from another device now appear without reloading the page.
- **Keyboard Suggestions**: Arrow keys highlight dish-name suggestions and Enter picks the highlighted one.
- **No Loading Flicker**: Lists no longer flash "Loading..." after each add or edit, and revisiting a page shows cached dishes immediately while they refresh.
- **Dishes Empty States**: The empty list now says whether you have no dishes yet, your filters match nothing (with a Clear filters button), or everything is hidden (with a Show hidden button).
- **Terminology**: Remaining "meal" wording in the UI changed to "dish".
- **Faster Dishes List**: Tag colour settings are read from browser storage once per page instead of once per dish row, and refresh when changed in another tab.

### Technical
- `useMeals` is backed by a module-level store (`useSyncExternalStore`) with request deduplication; added `addMeal` and a `dish-diary:meals-changed` window event (`src/lib/meal-events.ts`).
- Sync queue merging uses the `entityId` index instead of scanning the whole queue; bulk by-name operations write meals and queue items in one atomic transaction.
- Added `completeSyncItem`, `getSyncQueueCount` and `normalizeMealDate` to `offline-storage.ts`; sync status polling counts the queue instead of loading it.
- Added `src/utils/date.ts` (`toLocalDateKey` / `fromLocalDateKey`).
- Added `src/hooks/useTagColors.ts`, a shared `useSyncExternalStore` cache of tag management data used by `IdeasTableRow`; exported `TAG_MANAGEMENT_STORAGE_KEY` from `tag-manager.ts`.
- Added `__tests__/sync-queue.test.ts` (fake-indexeddb) plus new tests for auth startup, sync merge/upload, the shared store, autocomplete keyboard use and Dishes page states.
- Updated visible app/export version references to `0.9.3`.
- Service worker cache version bumped from `dish-diary-static-v4` to `dish-diary-static-v5`.

## [0.9.2] - 2026-05-22

### Changed
- **Dishes Default Sort**: Sort order on the Dishes page now defaults to "Last made: oldest first" so meal planning surfaces dishes you haven't had recently without any extra interaction.
- **Always-Visible Sort Dropdown**: The sort control is moved out of the collapsible filter panel into a persistent toolbar row at the top of the page, accessible without opening the filters.
- **Compact Dish List**: Reduced table cell padding and widened the Dish name column (30% → 42%) while narrowing Last Made (15% → 11%) and Tags (45% → 37%), fitting more dishes on screen at once.

### Technical
- Updated visible app/export version references to `0.9.2`.

## [0.9.1] - 2026-04-06

### Added
- **Dish Sorting Controls**: Added Dishes page sort options for newest first, oldest first, and alphabetical ordering so filtered lists can be reviewed in the most useful order.
- **Dish Sorting Test Coverage**: Added page-level tests covering oldest-first and alphabetical dish sorting.

### Fixed
- **Validation Lint Warnings**: Removed seven pre-existing unused catch variable warnings in validation utilities without changing validation behavior.

### Technical
- Updated visible app/export version references to `0.9.1`.
- Service worker cache version bumped from `dish-diary-static-v3` to `dish-diary-static-v4`.

## [0.9.0] - 2026-02-25

### Added
- **Account-Based Cloud Sync**: Added robust bidirectional Firebase sync for signed-in email/password users with account-scoped Firestore storage at `users/{uid}/meals/{mealId}`.
- **Cloud Sync Engine**: Added centralized sync orchestration with initial merge, queued writes, retry tracking, online recovery, and realtime remote updates.
- **Cloud Sync UI**: Replaced backup-focused account panel with a sync panel supporting email/password sign-in, sign-out, sync status, pending queue visibility, and manual `Sync Now`.
- **Sync Test Coverage**: Added `__tests__/cloud-sync.test.ts` and updated account/app/index tests for new sync/auth behavior.

### Changed
- **Local Storage Metadata**: Extended `Meal` with `updatedAtMs` and `syncState`; extended sync queue records with entity metadata, target UID, and error details.
- **Mutation Pipeline**: Local create/update/delete operations now enqueue sync actions automatically while preserving local-first writes.
- **Home Page Data Writes**: Removed direct Firestore `addDoc` pending-sync path from the add-dish page in favor of queue-driven sync.
- **App Startup**: App now initializes cloud sync lifecycle on boot while retaining anonymous auth bootstrap for local continuity.
- **Firestore Rules Documentation**: Updated rules guidance and tests to enforce account-scoped user paths.

### Technical
- Added `src/lib/cloud-sync.ts` as the sync lifecycle controller.
- Added storage helpers for queue item updates, queue UID assignment, remote upsert/delete apply, and sync-state updates.
- Updated visible app/export version references to `0.9.0`.

## [0.8.2] - 2026-02-08

### Changed
- **React Query Optimization**: Removed double cache invalidation on meal save — optimistic update is no longer immediately overwritten by a refetch
- **Static Timestamp Import**: Replaced dynamic `require('firebase/firestore')` in useIdeasQuery with module-level import, eliminating per-query overhead
- **Ideas Query Caching**: Empty meals array is now treated as valid cached state instead of preventing query execution
- **Memoized Computed Values**: `visibleIdeas`, `hiddenIdeas`, and `allTags` in useIdeasQuery are now wrapped in `useMemo`
- **Tags Page Grouping**: `groupedTags` computation wrapped in `useMemo` to prevent recalculation on every render
- **Tag Extraction Optimization**: `allExistingTags` now computed once at parent (dishes page) and passed as prop, eliminating O(n²) per-row extraction
- **Calendar Day Cell Extraction**: Extracted memoized `CalendarDayCell` component and hoisted constant arrays to module scope
- **Dialog Props Memoization**: `useConfirmDialog` now returns memoized `dialogProps` object to prevent unnecessary re-renders
- **Lazy Loaded Components**: CalendarView, DataExport, DataImport, DataValidation, and CategoryManagementModal are now lazy-loaded with Suspense
- **Firestore Count Query**: Cloud backup status now uses `getCountFromServer()` instead of downloading all meal documents for a count
- **Cursor-Based Tag Queries**: `getAllTagStrings`, `getMealsByTag`, and `deleteTag` now use IndexedDB cursors instead of loading all meals into memory
- **Batched Import Operations**: Import executor now batches meal saves in groups of 100 instead of individual transactions

### Fixed
- **Stale Service Worker Cache**: Replaced `/history` with `/tags` in SW static files list; updated cache version to v3
- **Stale PWA Shortcut**: Updated manifest.json history shortcut to point to `/dishes` page

### Removed
- **Dead Notification CSS**: Removed ~270 lines of unused notification settings styles (feature removed in v0.6.2)
- **Dead Notification SW Code**: Removed ~105 lines of unused push/notificationclick handlers from service worker

### Technical
- Service worker cache version bumped from `dish-diary-static-v2` to `dish-diary-static-v3`
- Export manager version updated from `0.6.5` to `0.8.2`
- Added `React.memo` wrapper to CalendarDayCell with pre-computed props
- `useConfirmDialog` callbacks wrapped in `useCallback` for stable references
- Import executor collects meals to save, then batch-writes them in groups of 100
- Firestore backup uses `getCountFromServer` aggregation query for status checks

## [0.8.1] - 2025-11-04

### Added
- **Calendar Emoji Indicators**: Calendar cells now surface a single leading emoji from that day's meals when available, making it easy to spot themed dishes at a glance.
- **Unit Test Coverage**: Added CalendarView tests ensuring only one emoji renders per day and that emoji extraction falls back gracefully.

### Changed
- **Calendar Layout Tweaks**: Updated calendar day styling to stack the date number with the optional emoji without disrupting existing interactions or accessibility labels.

## [0.8.0] - 2025-10-11

### Added
- **Bulk Edit Functionality**: Rename all instances of a dish across all dates from the Dishes page
- **Bulk Delete Functionality**: Delete all instances of a dish with single action from expanded row
- **Edit Name Interface**: Inline edit form appears when edit button clicked, with save/cancel controls
- **Delete Confirmation Dialog**: Shows instance count and requires confirmation before bulk deletion
- **Hide Confirmation Dialog**: Added confirmation when hiding dishes for improved safety and consistency

### Changed
- **Horizontal Action Buttons**: Edit, Delete, and Hide buttons now arranged in single horizontal row
- **Conditional Edit Form**: Edit form hidden by default, only appears when edit pencil icon clicked
- **Button Color Scheme**: Yellow (warning) for edit, red (danger) for delete, blue (primary) for hide
- **Consistent Terminology**: Changed "Edit Meal Name:" to "Edit Dish Name:" for app-wide consistency
- **Left-Aligned Labels**: Edit form label now left-aligned for better visual hierarchy

### Fixed
- **Edit Input Overflow**: Fixed edit field extending beyond parent container with proper box-sizing and max-width constraints
- **Hide UX Consistency**: Hide action now always shows confirmation dialog, matching delete behavior

### Technical
- Added `updateMealNameByName()` and `deleteMealsByName()` functions in offline-storage.ts using mealName index for O(log n) performance
- Implemented optimistic UI updates in useMeals and useIdeas hooks for bulk operations
- Added `warning` and `primary` button variants to ActionButton component
- Created horizontal `.action-row` layout in ExpandableRowContent component
- Enhanced CSS with `.edit-name-input` constraints (`box-sizing: border-box`, `max-width: 100%`)
- Used atomic IndexedDB transactions for bulk operations to ensure data consistency
- Removed unused `onDirectHide` prop from component interfaces

## [0.7.0] - 2025-10-09

### Added
- **Calendar View on Home Screen**: Interactive monthly calendar showing all recorded dishes with visual date indicators
- **Visual Dish Indicators**: Days with recorded dishes display with light blue background for quick scanning
- **Day Selection Interface**: Click any day with a dish to view all dishes recorded for that date
- **Active Day Highlighting**: Selected days show darker blue background with white text to indicate active state
- **Month Navigation**: Navigate between months using arrow buttons to view historical and future dish data
- **Dish Count Summary**: Monthly summary displaying total number of dishes recorded for the displayed month
- **Inline Dish Management**: Edit and delete dishes directly from calendar view with familiar controls
- **Multi-Dish Support**: Calendar displays all dishes when multiple entries exist for a single day
- **Date Context Display**: Selected date shows formatted display (e.g., "Tuesday, October 7") above dish list

### Changed
- **Home Screen Layout**: Calendar now positioned between dish entry form and history accordion for better workflow
- **Unified Data Refresh**: Calendar automatically updates when new dishes are added, matching history behavior

### Technical
- Created CalendarView component (300+ lines) with comprehensive state management
- Implemented calendar grid generation with proper week alignment and month boundary handling
- Added meal grouping by date (YYYY-MM-DD) for efficient data organization
- Integrated edit/delete functionality reusing ActionButton and ConfirmDialog components
- Added 210+ lines of responsive CSS with mobile-optimized calendar grid and interactions
- Calendar uses useMeals hook for data operations (updateMealData, deleteMealData)
- Proper Firebase Timestamp handling for date comparisons and display formatting
- Empty days non-interactive (clicking does nothing) per UX requirements
- Selected day remains active on re-click (no de-selection) for consistent interaction model

## [0.6.5] - 2025-10-08

### Fixed
- **Tag Count Accuracy**: Fixed bug where tags with duplicates in the same dish's tag array were being double-counted
- **Tag Deduplication**: Tag counting now properly deduplicates tags within each meal before counting

### Changed
- **Category-Based Tag Organization**: Tags page now groups tags under category headings (Cuisine, Protein, Cooking Method, Dietary, etc.)
- **Uncategorised Section**: Tags without a category are grouped under "Uncategorised" heading
- **Accordion UI**: Each category section is now an expandable/collapsible accordion (all start open by default)
- **Category Count Badges**: Category headers display tag count for that category

### Technical
- Added tag deduplication logic using `Array.from(new Set(...))` for accurate counting (src/lib/tag-manager.ts:93)
- Implemented category grouping logic with Map-based organization (src/pages/tags.tsx:136-157)
- Added accordion state management with `collapsedCategories` Set (src/pages/tags.tsx:22)
- Added 60+ lines of category accordion CSS styling with gradient headers and hover effects (src/styles/globals.css:2200-2258)

## [0.6.4] - 2025-10-08

### Added
- **Comprehensive Test Suite Expansion**: Added 62 new tests across validation and hooks (+117% increase)
- **Validation Test Coverage**: 45 new tests for input sanitization, schema validation, and error handling
  - XSS protection with HTML sanitization tests
  - Meal, email, and password schema validation
  - Edge case handling with invalid inputs
  - Date validation with dynamic current date compatibility
- **Hook Test Coverage**: 17 new tests for useMeals hook functionality
  - Load/reload operations with proper sorting
  - Optimistic updates for all CRUD operations
  - Comprehensive error handling scenarios
  - State management verification

### Technical
- **Test Results**: Increased passing tests from 53 to 115 (100% pass rate)
- **Coverage Improvements**: Statements +1.9%, Functions +4.43%, Lines +1.98%
- **Code Quality**: All tests follow best practices with proper mocking and assertions
- **Maintainability**: Tests cover critical user flows and error paths for better confidence

## [0.6.3] - 2025-10-07

### Added
- **AND/OR Tag Filter Toggle**: Added toggle to switch between OR logic (any selected tag) and AND logic (all selected tags) when filtering by multiple tags
- **Toggle appears automatically** when 2+ tags are selected, defaults to OR mode for backwards compatibility

### Changed
- **Improved Date Filter Label**: Changed "Last made" to "Last made...days ago" when no filter is selected for better clarity
- **Toggle-off Date Filter**: Clicking a selected date filter button now deselects it, providing an alternative way to clear the filter

### Technical
- Added tag filter mode state management with OR/AND logic support
- Implemented conditional rendering of tag logic toggle based on selection count
- Added CSS styling for tag logic toggle buttons with selected states and hover effects
- Enhanced filter logic to support both tag matching modes in useMemo dependency array

## [0.6.2] - 2025-10-07

### Removed
- **Dinner Reminder System**: Removed non-functional push notification feature including all related code and infrastructure
- Deleted notification-manager.ts, NotificationSettings component, and firebase-messaging-sw.js
- Removed Firebase Cloud Functions for reminder scheduling (reminders.ts, sendDueDinnerReminders)
- Removed GitHub Actions workflow for Firebase reminder deployment
- Removed luxon dependency from Cloud Functions package
- Cleaned up Firebase Cloud Messaging (FCM) integration code from firebase.ts
- Removed VAPID key environment variable requirement

### Changed
- Simplified codebase by removing ~1000+ lines of non-functional notification code
- Updated CLAUDE.md to remove notification system documentation
- Cleaned up localStorage usage (removed notification preferences)

### Technical
- Reduced complexity in firebase.ts by removing FCM initialization and token management
- Simplified DataManagement component by removing NotificationSettings section
- Removed notification initialization from home page startup
- Updated functions/package.json to remove luxon and @types/luxon dependencies

## [0.6.1] - 2025-10-04

### Changed
- **Date Filter UX Improvement**: Replaced dropdown menu with inline button chips (7, 14, 21, 28 days) for faster interaction
- **Exclusive Date Selection**: Date filter chips now work like radio buttons - selecting one automatically deselects others
- **Dynamic Label**: Label displays "Last made X+ days ago" when a date filter is active
- **Simplified Time Ranges**: Focused on meal planning-relevant periods (7, 14, 21, 28 days) instead of broader ranges

### Technical
- Replaced `<select>` dropdown with button chip interface matching tag filter pattern
- Added date-filter-chip CSS classes with blue selected state and hover transitions
- Simplified date filter logic for 4 focused time periods instead of 6

## [0.6.0] - 2025-10-04

### Added
- **Meal Planning Filters**: Comprehensive filtering system for the Dishes page to support meal planning workflows
- **Date-Based Filtering**: Filter dishes by "last made" date with 6 time range options (7, 14, 30, 60, 90+ days ago)
- **Tag-Based Filtering**: Multi-select tag filter with clickable tag chips and OR logic (shows dishes with ANY selected tag)
- **Combined Filter Logic**: All filters work together seamlessly (date + tags + show hidden) with AND logic
- **Smart Count Display**: Shows "X of Y dishes" when filters are active, "X unique dishes" when filters are cleared
- **Filter UI Panel**: Clean, organized filter panel with sections for "Last made", "Tags", and "Show Hidden"

### Changed
- **Filter Button Visibility**: Filter button now always visible (not just when hidden dishes exist)
- **Enhanced Filter Panel**: Redesigned filter interface matching modern design patterns with proper sections and labels
- **Filter Organization**: Grouped filter controls into logical sections with clear visual hierarchy

### Technical
- Added date filtering with millisecond-based cutoff calculations for precise time-based filtering
- Implemented tag filtering with Set-based selection state for optimal performance
- Added 100+ lines of responsive CSS for filter UI components (dropdown, tag chips, sections)
- Blue selected state for tag filter chips with smooth hover transitions
- Memoized filter logic to prevent unnecessary re-calculations

## [0.5.0] - 2025-10-02

### Added
- **React Query Data Management**: Implemented @tanstack/react-query for enhanced data management with intelligent caching, optimistic updates, and background synchronization
- **Modular Architecture**: Split large files into focused modules for better maintainability and development experience
- **Enhanced Query Hooks**: New useMealsQuery and useIdeasQuery hooks with automatic cache management and error handling
- **Mutation System**: Comprehensive mutation hooks for all data operations with optimistic updates and rollback on errors

### Changed
- **BREAKING**: Import Manager split into modular components (ImportParser, ConflictResolver, ImportExecutor)
- **BREAKING**: Data Validator restructured into focused modules (ValidatorUtils, IntegrityChecker)
- **Component Architecture**: IdeasTableRow split into TagManagementSection and ExpandableRowContent for better reusability
- **Performance Optimization**: React Query reduces unnecessary re-renders and API calls with intelligent caching
- **Developer Experience**: Large files (732/694/351 lines) split into focused modules under 200 lines each

### Technical
- **Backwards Compatibility**: All existing imports maintained via re-export pattern
- **Enhanced Caching**: 5-minute stale time with 10-minute garbage collection for optimal performance
- **Error Recovery**: Automatic retry logic with exponential backoff for failed operations
- **Type Safety**: Full TypeScript coverage maintained across all modular components
- **Tree Shaking**: Better bundle optimization with modular imports

### Dependencies
- Added @tanstack/react-query ^5.90.2 for enhanced data management

## [0.4.5] - 2025-09-28

### Added
- **Data Management Dashboard**: Unified status headers, compact stats, and drag-and-drop importing for the Cloud Backup and Import panels make the settings area easier to scan and use.
- **Notification Testing Tools**: Added UI controls to schedule a server-driven dinner reminder test and clear it without leaving the app.

### Changed
- **Import Pipeline Hardening**: Tightened type guards, normalized metadata, and improved conflict summaries when restoring meals from JSON, CSV, or backup exports.
- **Notification Controls**: Reworked toggle logic to better surface browser support, permission state, and reminder timing in one place.

### Fixed
- **Reminder Lifecycle**: Ensured disabling reminders clears scheduled jobs and surfaces clearer feedback when browser permissions block activation.
- **Modal Cleanup**: Confirm dialogs now always restore the document scroll state even if confirm handlers throw.

## [0.4.4] - 2025-09-27

### Fixed
- **Firebase Configuration**: Ensured client bundles receive populated Firebase environment variables by deriving the config and missing-variable checks from a single injected env map.
- **Regression Coverage**: Added Jest coverage that mimics the compiled env map to confirm `isFirebaseConfigured` stays true when values are present.

## [0.4.2] - 2025-09-27

### Removed
- **BREAKING**: Removed legacy database layer (mealsStore.ts) completely
- **BREAKING**: Removed database migration system (database-migration.ts)
- **Legacy Migration Logic**: Eliminated migration calls from useMeals hook

### Fixed
- **Test Reliability**: Eliminated migration error noise in test output
- **Test Mocking**: Removed obsolete migration function mocks from test files
- **System Complexity**: Significantly reduced codebase complexity by removing dual database system

### Technical
- **Code Reduction**: Removed 187+ lines of legacy database and migration code
- **Single Database**: Now uses only enhanced IndexedDB storage system (offline-storage.ts)
- **Simplified Architecture**: Eliminated potential data consistency issues between storage systems
- **Performance**: Faster app startup without migration checks on every load

### Security
- **Risk Elimination**: Removed potential data loss scenarios from dual database conflicts
- **Data Integrity**: Single source of truth for all meal data

## [0.4.1] - 2025-09-27

### Fixed
- **TypeScript Configuration**: Fixed ESLint warnings by adding "type": "module" to package.json and renaming jest.config.js to jest.config.cjs
- **Type Safety**: Replaced 75+ instances of `any` types with proper TypeScript types across test files
- **Test Mocking**: Fixed authentication test mocking and App component test with proper AppProps typing

### Changed
- **Performance Optimization**: Added React.memo to Navigation and ActionButton components to prevent unnecessary re-renders
- **Performance Optimization**: Added useCallback to frequently used functions in index.tsx (loadSuggestions, handleMealNameChange, selectSuggestion)
- **Error Handling**: Standardized error parameter patterns in validation.ts, replacing `(err: any)` with proper types

### Technical
- **Code Quality**: Removed 8+ unused imports and variables across multiple files
- **Bundle Optimization**: Cleaned up dead code for better maintainability
- **Developer Experience**: Added displayName properties to memoized components for better debugging
- **Build System**: Enhanced ES module compatibility with proper Jest configuration

## [0.4.3] - 2025-09-27

### Fixed
- **Code Quality**: Comprehensive ESLint cleanup reducing warnings from 89 to 49
- **TypeScript Safety**: Replaced 'any' types with proper TypeScript types where possible
- **React Hooks**: Fixed useCallback dependency warnings in components
- **Error Handling**: Standardized catch block error variable declarations
- **Unused Code**: Removed unused imports, variables, and function parameters

### Technical
- **ES Modules**: Converted Jest configuration to CommonJS for ES module compatibility
- **Build System**: Updated next.config.js to next.config.mjs for ES module support
- **Component Performance**: Added React.memo to Navigation and ActionButton components
- **Type Safety**: Improved TypeScript type annotations throughout codebase
- **Code Standards**: Enhanced linting compliance and code consistency

## [0.4.0] - 2025-09-25

### Added
- **Firebase Cloud Functions Infrastructure**: Complete setup for server-side dinner reminder scheduling with `sendDueDinnerReminders` function
- **GitHub Actions Deployment**: Automated deployment workflow for Firebase Cloud Functions on push to main
- **Production-Ready Reminder Scheduling**: Cloud-based reminder system that works independently of client app state

### Changed
- **BREAKING**: Upgraded Firebase Functions runtime from Node.js 18 to Node.js 20 for better performance and security
- **Firebase Functions v6**: Updated to latest firebase-functions SDK with new scheduler syntax (`functions.scheduler.onSchedule`)
- **Enhanced Notification Infrastructure**: Server-side reminder dispatch with proper error handling and retry logic

### Technical
- Added comprehensive Cloud Functions package with TypeScript support and proper dependency management
- Implemented automated CI/CD pipeline for serverless function deployments
- Enhanced notification system architecture with cloud-based scheduling for 24/7 operation
- Added Firestore integration for notification subscription management and delivery tracking

## [0.3.9] - 2025-09-24

### Added
- **Dinner Reminder Push Notifications**: Implemented full push notification flow with Firebase Cloud Messaging so users receive an actionable 8 pm reminder even when the app is closed.
- **Notification Settings UI**: Added Data page controls to toggle dinner reminders, adjust reminder time, and manage browser notification permissions.

### Technical
- Introduced `NotificationManager` infrastructure, background-capable service worker logic, and service API for sharing Firebase configuration across the app and worker.
- Persisted reminder preferences in `localStorage` and enhanced service worker handling to support Add Meal/Dismiss actions from notifications.

## [0.3.8] - 2025-09-23

### Maintenance
- Removed unused `eslint-plugin-next` dependency now that the flat config relies on explicit plugin imports only.
- Aligned `jest-util` with the rest of the Jest 29 toolchain to avoid future compatibility surprises.
- Updated `@typescript-eslint/parser` to stay in lockstep with the matching ESLint plugin release.

### Dependencies
- Upgraded Firebase SDK to `12.3.0`, including the accompanying security rules testing utilities.
- Bumped Zod to `4.1.11` for the latest schema validation fixes.
- Updated `ts-jest` to `29.4.4` to pick up TypeScript 5.9 compatibility improvements.
- Refreshed low-level utilities such as `debug@4.4.3` and `error-ex@1.3.4` as part of the dependency sweep.

## [0.3.7] - 2025-09-21

### Added
- **Tag Autocomplete**: Added smart autocomplete to tag input in Dishes page with substring matching for existing tags
- **Intelligent Tag Suggestions**: Type any part of a tag name (including emoji-prefixed tags) to see matching suggestions
- **Enhanced Tag Management**: Streamlined tag addition with autocomplete dropdown showing up to 5 relevant suggestions

### Technical
- Implemented memoized tag extraction from all dishes for optimal performance
- Added substring-based filtering (not just prefix matching) for better tag discovery
- Created reusable tag autocomplete UI components with proper focus/blur handling
- Enhanced IdeasTableRow component with autocomplete functionality and CSS styling

## [0.3.6] - 2025-09-20

### Fixed
- **History Auto-Refresh**: Fixed history not updating instantly after adding new meal - now shows new dishes immediately without manual refresh
- **Streamlined Show/Hide UX**: Removed unnecessary confirmation modal when showing hidden dishes - now shows directly as it's easily reversible
- **Smart Filter Visibility**: Magnifying glass filter button now only appears when there are actually hidden dishes to show

### Changed
- **Improved UX Flow**: Filter options only visible when relevant, reducing UI clutter for new users
- **Instant Visual Feedback**: Adding dishes now immediately reflects in history accordion without page refresh

### Technical
- Added refresh trigger system between main page and HistoryAccordion component
- Enhanced useMeals hook integration for real-time data updates
- Optimized filter button conditional rendering logic

## [0.3.5] - 2025-09-18

### Changed
- **BREAKING**: Complete terminology update from "meals/ideas" to "dishes" throughout the application
- **Home Screen**: Updated "Meal Name" to "Dish name" and "Add Meal" to "Add Dish"
- **History Interface**: All references changed from "meals" to "dishes"
- **Navigation**: Ideas page renamed to Dishes in navigation and routing
- **File Structure**: Renamed ideas.tsx to dishes.tsx with all imports updated

### Technical
- Updated Navigation component interface from 'ideas' to 'dishes'
- Updated all test files to reference new page structure
- Updated service worker cache paths from /ideas to /dishes
- Updated DynamicPageLoader component for new routing
- All file references and imports updated consistently

## [0.3.4] - 2025-09-18

### Changed
- **BREAKING**: Redesigned Ideas/Dishes page interface with expandable rows for cleaner UI
- **Simplified Table Layout**: Removed Count and Actions columns, added single Info column
- **Compact Date Format**: Changed "Sep 18" format to "18/9" for space efficiency
- **Expandable Details**: Click info icon (ℹ️) to reveal count, tag management, and visibility options
- **Show All Tags**: Removed 2-tag limit with "+X more", now displays all tags in main view
- **Improved Tag Management**: Tag addition now appears in expanded section with better organization

### Added
- **Expandable Row System**: Similar to Tags page, click info icon to expand dish details
- **Organized Detail Sections**: Count, tag management, and visibility controls grouped logically
- **Enhanced Visual Design**: Expanded rows with blue left border and structured layout

### Technical
- New CSS classes for expanded row styling (.expanded-row, .expanded-content, etc.)
- Updated test expectations to match new table structure
- Improved component organization with section-based layout

## [0.3.2] - 2025-09-17

### Added
- **Dynamic Tagline System**: Home screen now cycles through 7 fun taglines with randomized timing
- **Smart Rotation Logic**: Each tagline displays for 1-7 days with random sequencing to avoid predictability
- **Smooth Animations**: Gentle fade-in effects and hover animations for tagline transitions
- **Persistent State**: Tagline rotation state saved in localStorage for consistent experience

### Changed
- **Enhanced Home Screen**: Replaced static subtitle with dynamic rotating taglines including:
  - "What's cooking, good looking?🍳"
  - "Track it, taste it, treasure it 🍛"
  - "What's for dinner, winner? 🏆🍴"
  - "Feast your eyes, chef surprise 👀👨‍🍳"
  - "Spice it up, buttercup 🌶️😉"
  - "You're the snack, what's the meal? 😋🍴"
  - "Hot dish alert: it's you 🫦🍳"

### Technical
- Added TaglineManager class with randomized timing (1-7 days per tagline)
- Implemented cycle completion tracking to ensure all taglines are shown before repeating
- Added hourly tagline update checks with smooth state transitions
- CSS animations for tagline appearance and hover effects

## [0.3.1] - 2025-09-17

### Changed
- **Inline Tag Editing**: Tag details now appear directly under clicked tag instead of bottom modal
- **Compact Interface**: Significantly reduced vertical space with streamlined form layout
- **Immediate Edit Access**: All editing options (name, category, color, delete) available instantly without extra clicks
- **Enhanced UX Flow**: Click to expand editing, click again to collapse - no modal overlays

### Technical
- Replaced modal-based tag editing with inline expandable panels
- Added compact CSS styling for space-efficient design
- Implemented two-column form layout (name/category) for better space usage
- Enhanced mobile responsiveness with optimized button sizes and layouts
- Dish count and last used date now display on single line with bullet separator

## [0.3.0] - 2025-09-17

### Added
- **Complete Tag Management System**: Comprehensive tag organization with alphabetical sorting and usage statistics
- **8-Color Pastel Palette**: Professional color system (yellow, peach, pink, lavender, blue, mint, beige, gray)
- **Category-Based Color Inheritance**: Create categories that automatically color all assigned tags
- **Individual Tag Color Overrides**: Custom colors that override category defaults for specific tags
- **Tag Details Modal**: Full editing interface for tag names, categories, and colors
- **Category Management Modal**: CRUD operations for creating and managing tag categories
- **Visual Tag Integration**: Existing tag chips now display assigned colors throughout the app

### Changed
- **Tags Page Transformation**: Converted from placeholder to fully functional tag management interface
- **Enhanced Tag Display**: Tag chips in Ideas table now show category/custom colors
- **Professional Grid Layout**: Responsive tag cards showing usage counts and category assignments

### Technical
- Added TagManager class with localStorage persistence for tag management data
- Created TagDetailsModal and CategoryManagementModal components with full TypeScript typing
- Implemented 360+ lines of responsive CSS for tag management interface
- Added color inheritance system (category → tag → custom override)
- Enhanced IdeasTableRow with color integration for existing tag chips

## [0.2.9] - 2025-09-17

### Added
- **History Accordion on Add Page**: History now appears as collapsible accordion below meal entry form
- **Auto-Opening Visual Confirmation**: History accordion automatically opens when new meal is added for instant visual feedback
- **Tags Navigation Item**: Added placeholder Tags page to navigation menu

### Changed
- **BREAKING**: Removed standalone History page - all history functionality moved to main Add Meal page
- **Navigation Simplified**: Reduced from 4 to 3 main navigation items (+ Add, Ideas, Tags, Data)
- **Streamlined UX Flow**: Users can now add meals and immediately see them appear in history below without page navigation

### Technical
- Created HistoryAccordion component with complete edit/delete functionality
- Added accordion CSS styling with hover states and animations
- Updated Navigation component type definitions
- Removed history.tsx page and updated all references
- Fixed test files to remove History page dependencies

### Infrastructure
- Updated DynamicPageLoader to support new page structure
- Cleaned up test files with skipped/obsolete history tests
- All existing functionality preserved in new accordion format

## [0.2.8] - 2025-09-16

### Fixed
- **Tagging UI Layout Issues**: Fixed table layout breaking beyond navigation width when adding tags
- **Mobile Tag Interface**: Replaced problematic inline input with clean modal approach for better mobile UX
- **Inconsistent Tag Styling**: Added proper tag chip styling matching app design language with consistent colors and borders

### Changed
- **Tag Display Optimization**: Limited tag display to maximum 2 tags with "+X more" overflow indicator to prevent layout breaking
- **Column Space Management**: Made count column narrower (60px desktop, 50px mobile) to save space for tags
- **Modal-Based Tag Management**: Complete tag management now handled through responsive modal with proper add/remove functionality

### Added
- **TagManagementModal Component**: New modal component with full styling and responsive design
- **Compact Tag Styling**: Added CSS classes for tag-chip-small, more-tags, no-tags with proper responsive scaling
- **Mobile-Responsive Tags**: Enhanced mobile experience with smaller tag chips and optimized column widths

### Technical
- Added 50+ lines of responsive CSS for tag management system
- Implemented modal-based approach preventing table layout overflow
- Enhanced mobile responsiveness for tag interface across all screen sizes

## [0.2.7] - 2025-09-16

### Changed
- **Performance Optimization: Eliminated Full Reloads**: useMeals hook now uses optimistic updates instead of full data reloads for update/delete/hide operations
- **Performance Optimization: IndexedDB Efficiency**: hideMealsByName now uses indexed lookups and batch operations instead of scanning all meals
- **Performance Optimization: Firebase Batch Writes**: Cloud backup now uses Firestore batch writes (500 operations per batch) instead of individual setDoc calls
- **Performance Optimization: Atomic Transactions**: saveMeal operations now use atomic IndexedDB transactions for better consistency and performance

### Technical
- Optimized React state updates with local mutations instead of database reloads
- Added IndexedDB transaction batching for multi-meal operations
- Implemented Firebase writeBatch for improved cloud backup performance
- Added memoization for Ideas page hidden count calculation
- Reduced unnecessary component re-renders through optimistic updates

## [0.2.6] - 2025-09-16

### Fixed
- **CRITICAL: Cloud Backup Data Loss Bug**: Fixed cloud backup failing to backup meals by updating firestore-backup.ts to use enhanced storage system instead of legacy database
- **Database Consistency**: Unified all imports to use enhanced offline-storage.ts instead of legacy mealsStore.ts across codebase
- **Backup Reliability**: Cloud backup now correctly includes all locally stored meals including hidden meals

### Technical
- Updated firestore-backup.ts to import from @/lib/offline-storage instead of @/lib/mealsStore
- Updated test files (history.test.tsx, ideas.test.tsx) to mock enhanced storage system
- Consolidated index.tsx imports to use single storage system for consistency
- This fixes the critical issue where meals were saved to enhanced database but cloud backup read from legacy database

## [0.2.5] - 2025-09-16

### Changed
- **Import Message Position**: Success/error messages now appear in Import Data tab instead of top of page
- **Contextual Feedback**: Import messages display directly under file drop zone where user is working

### Technical
- Added dedicated import message state separate from global messages
- Enhanced UX by providing feedback closer to user interaction area

## [0.2.4] - 2025-09-16

### Fixed
- **Import User Experience**: Removed confusing automatic backup creation during import process
- **Import Success Messages**: Enhanced with clear statistics showing exactly what was imported

### Changed
- **Import Backup**: Disabled automatic backup creation to prevent confusing "Save As" dialog during import
- **Success Feedback**: Import now shows detailed results like "✅ Import successful! 6 new recipes imported"

### Technical
- Improved import workflow to focus on import action without backup side effects
- Enhanced success message formatting with emoji indicators and detailed statistics

## [0.2.3] - 2025-09-16

### Fixed
- **Import Data Functionality**: Fixed critical bug where import failed with "no file found" error
- **File Content Management**: Import now stores file content during preview instead of re-reading cleared file input
- **Backup Export Version**: Fixed hardcoded version number in backup exports to use current app version

### Technical
- Enhanced import workflow to properly handle file content between preview and import stages
- Added comprehensive debugging logs for import troubleshooting
- Improved state management for import preview and file content

## [0.2.2] - 2025-09-16

### Fixed
- **Import Validation Enhancement**: Improved legacy format detection and validation logic for better compatibility
- **Status Text Display**: Fixed "Up to Date" text wrapping to ensure single-line display next to Cloud Backup

### Technical
- Enhanced import manager validation logic for more robust file format detection
- Improved CSS layout for status indicators with white-space controls

## [0.2.1] - 2025-09-15

### Added
- **Progressive Web App (PWA) Implementation**: Complete conversion to PWA with full feature set
- **Web App Manifest**: App installation support across desktop and mobile platforms
- **Service Worker**: Comprehensive offline functionality with intelligent caching strategies
- **Native File Picker**: File System Access API for saving directly to Google Drive, OneDrive, and custom locations
- **Install Prompt Component**: Smart installation prompts with beforeinstallprompt handling
- **PWA Status Dashboard**: Real-time display of PWA capabilities and installation status
- **Database Migration System**: Automatic migration from legacy to enhanced IndexedDB schema
- **Comprehensive Testing Guide**: Complete PWA testing documentation with cross-platform instructions

### Changed
- **App Installation**: Users can now install as native-like app on desktop and mobile
- **Export Experience**: Native "Save As" dialogs replace traditional downloads in supported browsers
- **Offline Functionality**: Complete app functionality available without internet connection
- **Simplified Export Interface**: Single "Export All Data (JSON)" button with enhanced save options
- **Unified Database Layer**: All components consistently use enhanced IndexedDB schema

### Fixed
- **Critical Export/Import Compatibility**: Fixed "unrecognized JSON format" error when importing exported data
- **Mobile UI Status Positioning**: Fixed Cloud Backup status text positioning on mobile devices
- **Critical Cloud Backup Issue**: Fixed "0 meals backed up" error by consolidating database sources
- **Data Synchronization**: Resolved inconsistency between UI data display and cloud backup sources
- **Cross-Platform Compatibility**: PWA features gracefully degrade on unsupported browsers

### Technical
- Added comprehensive PWA infrastructure (manifest.json, sw.js, PWA utilities)
- Implemented File System Access API with fallback strategies
- Service worker with app shell, network-first, and cache-first strategies
- TypeScript interfaces for PWA features and file operations
- Enhanced Firestore security rules for proper data isolation
- Database migration utilities with automated legacy data transfer

## [0.2.0] - 2025-01-15

### Added
- **BREAKING**: Implemented true cloud backup functionality to Firestore
- Anonymous authentication with automatic sign-in for cloud services
- Real-time cloud backup status display showing authentication and sync state
- Comprehensive firestore-backup.ts module with full CRUD operations
- Cloud backup metadata tracking with timestamps and meal counts

### Changed
- **BREAKING**: "Backup Now" button now creates actual Firestore backup instead of local file download
- Replaced misleading local backup status with accurate cloud backup indicators
- Renamed "Enhanced Data Management" to "Local Data Management" for clarity
- Updated UI to clearly distinguish between cloud backup and local file operations
- Cloud backup shows real meal count, last backup time, and connection status

### Fixed
- Resolved user confusion about backup destination (cloud vs local)
- Fixed inaccurate backup status that showed "warning" after successful backups
- Improved user feedback with clear success/error messages for cloud operations

### Technical
- Added comprehensive test coverage for cloud backup functionality
- Proper error handling and retry logic for Firestore operations
- TypeScript interfaces for cloud backup status and results

## [0.1.0] - 2025-01-15

### Major Updates
- **BREAKING**: Updated Next.js from 14.2.32 to 15.5.3
- **BREAKING**: Updated React from 18.2.0 to 19.1.1
- **BREAKING**: Updated React DOM from 18.2.0 to 19.1.1

### Changed
- Updated GitHub Actions workflows to use actions/checkout@v5 and actions/setup-node@v5
- Updated build tool dependencies (browserslist, electron-to-chromium)
- Updated @types/react to 19.1.13 for React 19 compatibility
- Fixed ESLint lexical declaration error in import-manager.ts

### Infrastructure
- All dependency security patches applied
- Performance improvements from framework updates
- Enhanced future compatibility

## [0.0.7] - 2024-12-XX

### Added
- Complete UI transformation from Account to Data Management interface
- Anonymous-only authentication with comprehensive backup system
- Multi-format export/import (JSON, CSV, Backup)
- Data integrity dashboard with 0-100 scoring
- Cloud backup status indicators
- Enhanced IndexedDB schema with metadata tracking
- Migration system for database upgrades
- Comprehensive backup system test suite (23 tests)

### Changed
- Navigation updated: "Account" → "Data"
- Professional styling with 550+ lines of responsive CSS
- Enhanced offline-first architecture

### Security
- Removed email/password authentication
- Implemented secure anonymous-only system
- Added data validation and integrity checks

## Previous Versions

### [0.0.6] - Performance optimizations and testing improvements
### [0.0.5] - Code quality refactoring improvements
### [0.0.4] - UI/UX modernization and consistency improvements
### [0.0.3] - Advanced meal management: edit, delete, and hide functionality
### [0.0.2] - Mobile-friendly autocomplete for meal names
### [0.0.1] - Initial release
