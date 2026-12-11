---
inclusion: always
---
# 🧩 Code-Splitting, SOLID Principles & Modular Architecture Rules

> ⚠️ The AI agent MUST strictly adhere to these modularity, code-splitting, and architectural standards when creating, editing, or refactoring files in `efarmasi-frontend` and `efarmasi-backend`.

---

## 🏛 0. Core Tenets & Zero-Tolerance Policies

1. **Hard 300-Line Limit**: No single file may exceed **300 lines of code**. If a file reaches 250 lines, splitting MUST be planned; at > 300 lines, splitting is **MANDATORY**.
2. **Function Line Limit (15–20 Lines)**: No function, method, or computed handler may exceed **15–20 lines of code**. If a function reaches this limit, it MUST be split into separate, single-purpose helper functions.
3. **Prop Drilling Ban (> 2 Child Hops)**: Passing props or emitting events across more than 2 component hierarchy levels (e.g. Grandparent → Parent → Child → Grandchild) is **STRICTLY PROHIBITED**. Use Pinia store (or a scoped composable) instead.
4. **Dialogs Strictly at Template Bottom**: All modal overlays, `<Dialog>`, `<AlertDialog>`, `<ConfirmDialog>`, and `<Drawer>` components MUST be positioned at the **very bottom of the `<template>` block**.
5. **Predictable File Hierarchy**: All new files MUST follow domain-driven directory conventions. Arbitrary nesting, orphan folders, and component scattering are strictly forbidden.
6. **Strict SOLID Adherence**: Separation of concerns between View (Template), Logic (Composables), State (Stores), and Data (API).

---

## 📏 1. The 300-Line Strict Limit & Code-Splitting Protocol

### 1.1 Line Thresholds

| Line Count | Status | Required Action |
|---|---|---|
| **< 200 lines** | 🟢 Healthy | Standard concise component / module. |
| **200 – 250 lines** | 🟡 Warning | Evaluate opportunities for logic or child extraction. |
| **251 – 300 lines** | 🟠 Danger Zone | Prepare decomposition; no new features without extraction. |
| **> 300 lines** | 🔴 VIOLATION | **MUST SPLIT IMMEDIATELY**. Cannot merge or commit. |

### 1.2 Splitting Playbook

When a component approaches or exceeds the limit, decompose it using this order of operations:

1. **Extract Business & Form Logic → Composable**:
   - Move reactive state, methods, computed properties, and validation handlers into `composables/[feature]/use[Feature].ts`.
   - The `.vue` component script should only retain UI-binding wires.
2. **Extract Complex Sub-views → Feature Components**:
   - Extract filter bars, data cards, stats summary headers, or multi-step tabs into dedicated files in `components/features/[feature]/`.
3. **Extract Modals & Dialogs → Dedicated Dialog Components**:
   - Extract self-contained form dialogs or detail drawers into `components/features/[feature]/[Feature]FormDialog.vue`.
4. **Extract Schemas, Tables & Constants → Helpers**:
   - Zod schemas → `[feature].schema.ts` or `constants/`
   - CustomDataTable column configurations → `helpers/[feature]-table.ts`
   - Static dropdown options / status maps → `constants/[feature].ts`

### 1.3 Function Length & Decomposition Protocol

Every individual function, method, computed handler, or hook MUST adhere to a strict length boundary of **15–20 lines**:

| Function Lines | Status | Required Action |
|---|---|---|
| **< 15 lines** | 🟢 Optimal | Preferred length; clean, single-purpose logic. |
| **15 – 20 lines** | 🟡 Maximum Allowed | Acceptable only for high-level coordinators or orchestrators. |
| **> 20 lines** | 🔴 VIOLATION | **MUST SPLIT IMMEDIATELY** into separate helper functions. |

#### Decomposition Techniques:
1. **Orchestrator Pattern**: Keep the parent function concise by delegating sub-tasks to named helper functions.
2. **Extract Transformers / Mappers**: Move inline data mapping, calculations, and conversions into standalone pure functions.
3. **Extract Predicates & Validation**: Move complex compound `if` checks into descriptive predicate functions (e.g., `isValidOrderStatus(status)`).
4. **Extract Side-Effect Routines**: Separate API submission, analytics logging, or notification dispatching into dedicated routines.

```typescript
// ❌ PROHIBITED (> 20 lines bloated function)
async function handleCheckout(payload: CheckoutPayload) {
  if (!payload.items.length || !payload.userId) {
    throw new Error('Invalid cart');
  }
  let total = 0;
  for (const item of payload.items) {
    const price = item.discount ? item.price * (1 - item.discount) : item.price;
    total += price * item.quantity;
  }
  const tax = total * 0.11;
  const grandTotal = total + tax;
  const orderBody = {
    userId: payload.userId,
    items: payload.items.map((i) => ({ id: i.id, qty: i.quantity, price: i.price })),
    subtotal: total,
    tax,
    grandTotal,
    createdAt: new Date().toISOString(),
  };
  const res = await api.createOrder(orderBody);
  toast.success('Order placed');
  router.push(`/orders/${res.id}`);
}

// ✅ PERMITTED (Split into focused functions <= 15-20 lines)
function calculateOrderTotals(items: CartItem[]) {
  const subtotal = items.reduce((sum, item) => {
    const unitPrice = item.discount ? item.price * (1 - item.discount) : item.price;
    return sum + unitPrice * item.quantity;
  }, 0);
  const tax = subtotal * 0.11;
  return { subtotal, tax, grandTotal: subtotal + tax };
}

function buildOrderPayload(payload: CheckoutPayload, totals: OrderTotals) {
  return {
    userId: payload.userId,
    items: payload.items.map((i) => ({ id: i.id, qty: i.quantity, price: i.price })),
    ...totals,
    createdAt: new Date().toISOString(),
  };
}

async function handleCheckout(payload: CheckoutPayload) {
  if (!payload.items.length || !payload.userId) throw new Error('Invalid cart');
  const totals = calculateOrderTotals(payload.items);
  const orderData = buildOrderPayload(payload, totals);
  const response = await api.createOrder(orderData);
  toast.success('Order placed');
  router.push(`/orders/${response.id}`);
}
```

---

## 🏛 2. SOLID Principles in Modular Architecture

### 2.1 S — Single Responsibility Principle (SRP)
Each module, component, or composable MUST have only **one reason to change**:
- **View / Component (`.vue`)**: Renders layout, binds inputs, and renders child components. NEVER conducts direct HTTP requests or complex calculations inline.
- **Composable (`use*.ts`)**: Encapsulates specific feature logic, form handling, or local UI state machines.
- **Store (`stores/*.ts`)**: Holds cross-component domain state, cached entities, and cross-cutting actions.
- **API Module (`api/*.ts`)**: Strictly executes network transport and endpoint serialization.

### 2.2 O — Open / Closed Principle (OCP)
- Build reusable UI components open for extension via Vue `<slot />` templates and configurable props, but closed for modification.
- Avoid branching massive `v-if/else` ladders inside shared foundation components. Instead, provide slot outlets (e.g. `#actions`, `#header`, `#footer`).

### 2.3 L — Liskov Substitution Principle (LSP)
- Sub-components, form controllers, and table renderers must conform to standard component interfaces (e.g., standard `v-model`, `modelValue`, `update:modelValue`).
- Any custom input component must be seamlessly swappable with `<FormController>` without breaking form lifecycle.

### 2.4 I — Interface Segregation Principle (ISP)
- **No Monolithic Prop Objects**: Components should not receive giant nested data structures if they only consume 1 or 2 fields.
- **Prop Limit**: If a component accepts more than **6 individual props**, it is an anti-pattern. Refactor by grouping into a cohesive domain type or consuming a store.

### 2.5 D — Dependency Inversion Principle (DIP)
- Views must depend on abstractions (composables, stores, service ports), not concrete low-level implementations.
- Never write direct `fetch()` or `axios` calls directly inside a `.vue` component template or `<script setup>`. Consume dedicated `@/api/*` modules via composables.

---

## 🗂 3. Predictable File Hierarchy & Directory Architecture

When creating new files, the hierarchy MUST be clear, logical, and domain-driven.

### 3.1 Standard Directory Map

```text
efarmasi-frontend/src/
├── api/
│   └── [domain].ts                      # Dedicated HTTP client calls per domain
├── components/
│   ├── atom/                            # Low-level primitives (badges, icons, chips)
│   ├── common/                          # Global cross-feature widgets (AlertDialog, loaders)
│   ├── layout/                          # App shell, Navbar, Sidebar, Breadcrumbs
│   ├── ui/                              # Foundation design system (form/, table/)
│   └── features/
│       └── [domain]/                    # Domain feature components (max 2 levels deep)
│           ├── [sub-feature]/
│           │   ├── [Feature]Card.vue
│           │   ├── [Feature]FilterBar.vue
│           │   └── [Feature]FormDialog.vue
├── composables/
│   └── [domain]/
│       └── use[Feature].ts              # Reusable feature logic & state machines
├── constants/
│   └── [domain].ts                      # Static enums, option lists, status colors
├── stores/
│   └── [domain].ts                      # Pinia domain state stores
├── types/
│   └── [domain].ts                      # TypeScript interfaces & DTO types
└── views/
    └── [domain]/
        └── [sub-feature]/
            ├── [Feature]ListView.vue    # Top-level routed page container
            └── [Feature]DetailView.vue
```

### 3.2 Anti-Patterns: What NOT to Do

❌ **Prohibited Directory Patterns:**
- **No Ad-Hoc Nesting in `views/`**: Do not create sub-component folders directly inside `views/` (e.g. `views/orders/components/OrderItem.vue` is forbidden; place it in `components/features/orders/OrderItem.vue`).
- **No Deep Nesting Mazes**: Never nest directories deeper than 3 levels under `components/features/` (e.g. `features/a/b/c/d/e/` is prohibited).
- **No Miscellaneous Dumpster Folders**: Do not create `misc/`, `temp/`, `helpers2/`, or generic `test/` outside standard conventions.
- **No Non-Component Files in Component Folders**: Keep stores, composables, and API clients in their dedicated top-level directories (`stores/`, `composables/`, `api/`).

---

## 🔄 4. Prop Drilling Elimination & State Management

### 4.1 The 2-Child Hop Rule

Passing props or emitting events across more than 2 component hierarchy boundaries is **PROHIBITED**:

```text
❌ PROHIBITED (Prop Drilling > 2 hops):
Page.vue (has state)
  └── ParentComponent.vue (passes prop down, does not use it)
        └── ChildComponent.vue (passes prop down, does not use it)
              └── TargetGrandchild.vue (actually uses prop)

✅ PERMITTED (Direct or 1 hop):
Page.vue (has state)
  └── ChildComponent.vue (uses prop directly)

✅ REQUIRED SOLUTION (> 2 hops or cross-tree):
Pinia Store (stores/[domain].ts) OR Scoped Composable
  ├── Page.vue (reads/triggers actions)
  └── TargetGrandchild.vue (reads/triggers actions directly)
```

### 4.2 State Management Decision Matrix

| Scope / Scenario | Prescribed Solution | Example |
|---|---|---|
| **Cross-view / Global State** | **Pinia Store** | Active user, cart, multi-step order checkout |
| **Shared Feature State (> 2 hops)** | **Pinia Store** | `useOrderStore()`, `useReceiptStore()` |
| **Isolated Local Tree State** | **Feature Composable / Provide-Inject** | Form tab state shared among siblings |
| **Direct Parent-to-Child (1-2 hops)** | **Props & Emits (`v-model`)** | Form field value, card toggle state |

### 4.3 Prop Cleanliness Standard
- Maximum props per component: **6 props**.
- If a component requires > 6 props, encapsulate related fields into a TypeScript interface/object or delegate state to a store.
- Always declare typed props with `defineProps<{ ... }>()` and typed emits with `defineEmits<{ ... }>()`.

---

## 💬 5. Mandatory Dialog & Overlay Positioning

All dialogs, modals, confirmation popups, slide-over panels, and `<AlertDialog>` elements **MUST** be placed at the **very bottom of the `<template>` block**.

### 5.1 Standard Template Structure

Every `.vue` component template MUST follow this top-to-bottom layout sequence:

```html
<template>
  <div class="page-container" data-testid="my-feature-page">
    <!-- ================================================================= -->
    <!-- 1. PAGE HEADER & BREADCRUMBS                                      -->
    <!-- ================================================================= -->
    <header class="flex justify-between items-center mb-6">
      <h1 class="text-xl font-bold text-secondary-900">Feature Title</h1>
      <Button data-testid="feature-btn-create" @click="openCreateDialog">
        Tambah Data
      </Button>
    </header>

    <!-- ================================================================= -->
    <!-- 2. MAIN CONTENT (Filters, CustomDataTable, Cards, Forms)          -->
    <!-- ================================================================= -->
    <section class="space-y-4">
      <FeatureFilterBar v-model="filterState" />
      <CustomDataTable
        data-testid="feature-table"
        :data="items"
        :columns="columns"
        :loading="isLoading"
      />
    </section>

    <!-- ================================================================= -->
    <!-- 3. DIALOGS, MODALS & OVERLAYS (STRICTLY AT THE VERY BOTTOM)       -->
    <!-- ================================================================= -->
    <!-- Feature-specific Form / Action Dialogs -->
    <FeatureFormDialog
      v-model:visible="isFormDialogOpen"
      :selected-id="selectedItemId"
      @success="handleSuccess"
    />

    <!-- Global / Reusable Confirmation & Error Dialogs -->
    <ConfirmDialog />
    <AlertDialog
      :visible="alertState.visible"
      :title="alertState.title"
      :message="alertState.message"
      :type="alertState.type"
      @close="closeAlert"
    />
  </div>
</template>
```

### 5.2 Why This is Enforced
1. **Linear Readability**: Prevents dialog markup from cluttering the primary visual layout flow.
2. **Predictable Code Navigation**: Engineers and AI agents know exactly where to locate overlays without scanning the entire file.
3. **Clean Teleport / Stacking**: Prevents unintended CSS parent-container clipping (`overflow: hidden`) or z-index context trap issues.

---

## 📋 6. Pre-Commit / Review Checklist

Before finishing any file creation or refactoring, verify:

- [ ] **Line Count**: File is strictly <= 300 lines of code.
- [ ] **Function Length**: All functions/methods strictly <= 15–20 lines (split into separate functions if reaching limit).
- [ ] **Modularity (SRP)**: Logic is extracted to composables, state to stores, API to API files.
- [ ] **Folder Hierarchy**: File is placed in the canonical path according to Section 3.1.
- [ ] **No Prop Drilling**: No props/events traversing > 2 component levels.
- [ ] **Dialog Placement**: All `<Dialog>`, `<AlertDialog>`, and overlay elements reside at the bottom of `<template>`.
- [ ] **Type Safety**: Strictly typed props, emits, and composables (no `any`).
- [ ] **Testability**: Interactive elements and dialogs have explicit `data-testid` attributes.
