---
inclusion: always
---
# 🧪 Frontend Unit Testing Protocol

> ⚠️ The AI agent MUST adhere to these standards when creating or modifying frontend unit tests in `efarmasi-frontend`.

---

## 🚦 0. Pre-Execution Gate (MANDATORY)

> Skipping this step is a protocol violation.

**Step 0.1 — Scan** the target component for `data-testid` on:

- All `<button>` / `<a>` / clickable elements
- All `<input>` / `<select>` / `<textarea>` elements
- All elements rendered conditionally (`v-if` / `v-show`)

**Step 0.2 — STOP and alert** if any are missing:

> **🚨 Pre-Test Alert: Missing `data-testid` in `[ComponentName].vue`**
>
> | Element                   | Location  | Suggested `data-testid` |
> | ------------------------- | --------- | ----------------------- |
> | `<button>Submit</button>` | `line 42` | `profile-button-submit` |
> | `<div v-if="isError">`    | `line 78` | `profile-dialog-error`  |
>
> Add the missing attributes first, then re-request test generation.
> Override with `"generate anyway"` to proceed with `getByRole`/`getByText` fallback + `// TODO: add data-testid` comment.

**Step 0.3 — Green Light**: Document the `data-testid` map in a comment block at the top of the test file:

```typescript
/**
 * data-testid map for MyComponent.vue
 * - my-component-button-submit → submit button
 * - my-component-dialog-error  → error alert dialog (v-if)
 */
```

---

## ⚡ Quick Reference — Do & Don't

| Category                   | ✅ DO                                             | ❌ DON'T                                            |
| -------------------------- | ------------------------------------------------- | --------------------------------------------------- |
| **Render**                 | `render()` from `@testing-library/vue`            | `shallowMount()` / `mount()` from `@vue/test-utils` |
| **Render Helper**          | `renderComponent()` inside `describe` block       | Inline `render()` repeated per test                 |
| **Child Isolation**        | Stub all children via `global.stubs`              | Render real child component tree                    |
| **PrimeVue**               | Inline stub objects with `data-testid`            | Import PrimeVue components directly                 |
| **API Mocking**            | `vi.mock('@/api/...')` at file top level          | Call real API endpoints                             |
| **Mock Values**            | Set in `beforeEach` or per-test                   | Reuse same mock state across tests                  |
| **Pinia**                  | Fresh `createPinia()` per `beforeEach`            | Reuse a shared Pinia instance                       |
| **Selector (interactive)** | `screen.getByTestId('...')`                       | `getByText()` / `querySelector()`                   |
| **Selector (conditional)** | `screen.queryByTestId('...')`                     | `getByTestId()` when element may not exist          |
| **Event**                  | `fireEvent.click(screen.getByTestId('...'))`      | `wrapper.trigger('click')`                          |
| **Async**                  | `waitFor(() => expect(...))`                      | `flushPromises()` from `@vue/test-utils`            |
| **Cleanup**                | `cleanup()` + `vi.clearAllMocks()` in `afterEach` | Omitting cleanup between tests                      |
| **Props assertion**        | Assert via DOM state `screen.getBy*`              | `wrapper.findComponent().props()`                   |

---

## 📦 1. Imports

```typescript
// ✅ Required
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
} from "@testing-library/vue";

// ❌ Prohibited
import { shallowMount, flushPromises } from "@vue/test-utils"; // never use
```

---

## 🎭 2. Mocking Strategy

### 2a. Child Components

All children outside the unit under test **MUST** be stubbed via `global.stubs`. Stub template MUST include `data-testid` when interaction is needed.

**Stub reference:**

```typescript
// PrimeVue Button
Button: {
  template: '<button data-testid="stub-button" @click="$emit(\'click\', $event)"><slot /></button>',
}

// PrimeVue Form
Form: {
  props: ['initialValues', 'validationSchema', 'resolver'],
  template: '<form data-testid="stub-form" @submit.prevent="$emit(\'submit\', { valid: true, values: initialValues })"><slot /></form>',
}

// PrimeVue Card
Card: {
  template: '<div data-testid="stub-card"><slot name="title" /><slot name="content" /></div>',
}

// App FormController
FormController: {
  inheritAttrs: false,
  props: ['type', 'label', 'name'],
  template: '<input :data-testid="`stub-form-${name}`" v-bind="$attrs" />',
}

// App AlertDialog
AlertDialog: {
  props: ['visible', 'title', 'message'],
  template: '<div v-if="visible" data-testid="stub-alert-dialog"><slot name="footer" /></div>',
}
```

### 2b. API / External Modules

```typescript
vi.mock("@/api/auth", () => ({
  getUser: vi.fn(),
  changeProfile: vi.fn(),
}));

// Set values in beforeEach or per-test:
vi.mocked(authApi.changeProfile).mockResolvedValue(mockUser);
vi.mocked(authApi.changeProfile).mockRejectedValueOnce(new Error("fail"));
```

### 2c. Pinia Stores

Two approaches — **Approach 1 is the default.**

#### ✅ Approach 1 — Real Pinia + Controlled State (Default)

```typescript
import { setActivePinia, createPinia } from "pinia";
import { useAuthStore } from "@/stores/auth";

beforeEach(() => {
  pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = mockUser; // set state directly
});

// Spy on actions without replacing them:
const updateSpy = vi.spyOn(useAuthStore(), "updateStoredUser");
expect(updateSpy).toHaveBeenCalledWith({ fullName: "New Name" });
```

#### ⚠️ Approach 2 — Full `vi.mock` (Edge Case Only)

Use only when the store has heavy side-effects on init (auto-fetch, SSE, plugin I/O).

```typescript
vi.mock("@/stores/auth", () => ({
  useAuthStore: vi.fn(() => ({
    user: mockUser,
    updateStoredUser: vi.fn(),
  })),
}));
```

|                           | Approach 1 (Real Pinia) | Approach 2 (`vi.mock`) |
| ------------------------- | ----------------------- | ---------------------- |
| Getters / computed active | ✅                      | ❌                     |
| Spy on actions            | ✅ via `vi.spyOn`       | ✅ via `vi.fn()`       |
| Full isolation            | ❌                      | ✅                     |
| Recommended               | **✅ Default**          | ⚠️ Edge case only      |

### 2d. Provided Services (e.g., PrimeVue Toast)

PrimeVue Toast is **not imported directly** — it is injected via `inject(PrimeVueToastSymbol)`. There is no PrimeVue app instance in tests, so `inject` returns `undefined` and the component throws. Use `global.provide` to supply the mock directly.

> ❌ Do NOT use `vi.mock('primevue/usetoast')` — it bypasses Vue's inject resolution and makes the test blind to how the component actually consumes the service.

```typescript
import { PrimeVueToastSymbol } from "primevue/usetoast";

let mockToast: {
  add: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  removeGroup: ReturnType<typeof vi.fn>;
  removeAllGroups: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  mockToast = {
    add: vi.fn(),
    remove: vi.fn(),
    removeGroup: vi.fn(),
    removeAllGroups: vi.fn(),
  };
});

// In render:
render(MyComponent, {
  global: { provide: { [PrimeVueToastSymbol]: mockToast } },
});

// Assert:
expect(mockToast.add).toHaveBeenCalledWith(
  expect.objectContaining({ severity: "success" }),
);
```

---

## 🔍 3. Selector Standard

`data-testid` naming: `{page/feature}-{element-type}-{identifier}`

| Use Case                   | Selector                      |
| -------------------------- | ----------------------------- |
| Interactive element        | `screen.getByTestId('...')`   |
| Conditional rendering      | `screen.queryByTestId('...')` |
| Static text (non-critical) | `screen.getByText('...')`     |

---

## ⚡ 4. Events, Async & Cleanup

```typescript
// Events — fireEvent only
await fireEvent.click(screen.getByTestId("profile-button-submit"));
await fireEvent.update(screen.getByTestId("form-input-name"), "Value");
await fireEvent.submit(screen.getByTestId("profile-form"));

// Async — waitFor only (never flushPromises)
await waitFor(() => expect(screen.getByTestId("dialog-error")).toBeTruthy());

// Cleanup — always in afterEach
afterEach(() => {
  vi.clearAllMocks();
  cleanup();
});
```

---

## ✅ 5. Canonical Example

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
} from "@testing-library/vue";
import { setActivePinia, createPinia } from "pinia";
import MyFeatureComponent from "@/components/features/my-feature/MyFeatureComponent.vue";
import * as myApi from "@/api/my-feature";

vi.mock("@/api/my-feature", () => ({ saveData: vi.fn() }));

const defaultProps = { id: "1" };

afterEach(() => {
  vi.clearAllMocks();
  cleanup();
});

describe("MyFeatureComponent", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(myApi.saveData).mockResolvedValue({ id: "1", name: "Saved" });
  });

  function renderComponent(props = {}) {
    return render(MyFeatureComponent, {
      props: { ...defaultProps, ...props },
      global: {
        stubs: {
          Button: {
            template:
              '<button data-testid="stub-button" @click="$emit(\'click\', $event)"><slot /></button>',
          },
          FormController: {
            inheritAttrs: false,
            props: ["type", "label", "name"],
            template:
              '<input :data-testid="`stub-form-${name}`" v-bind="$attrs" />',
          },
        },
      },
    });
  }

  it("renders the submit button", () => {
    renderComponent();
    expect(screen.getByTestId("stub-button")).toBeTruthy();
  });

  it("calls saveData on submit", async () => {
    renderComponent();
    await fireEvent.update(screen.getByTestId("stub-form-name"), "Test Name");
    await fireEvent.click(screen.getByTestId("stub-button"));
    await waitFor(() => expect(myApi.saveData).toHaveBeenCalledTimes(1));
  });
});
```
