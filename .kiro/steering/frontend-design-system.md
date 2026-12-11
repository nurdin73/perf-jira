---
inclusion: always
---
# 🎨 Frontend Design System & UI Architecture Rules

> ⚠️ The AI agent MUST strictly adhere to these design system standards when creating or modifying frontend components, pages, forms, tables, and styles in `efarmasi-frontend`.

---

## 🏛 Core Tenets & Zero-Tolerance Policies

1. **Zero Raw Input on Forms**: Direct use of raw input elements (`<InputText>`, `<Select>`, `<DatePicker>`, `<Textarea>`, `<RadioButton>`, `<ToggleSwitch>`) inside form views is **STRICTLY PROHIBITED**. Every form field MUST use `<FormController>` (`@/components/ui/form/FormController.vue`).
2. **Mandatory Zod & Inline Error Message**: Form validation MUST be defined strictly with Zod (`z.object({...})`) and `@primevue/forms/resolvers/zod` (`zodResolver`). Validation errors on input fields MUST be displayed as **inline error messages** directly beneath the input field using PrimeVue `<Message severity="error" size="small" variant="simple" class="text-danger-500">`. Showing client validation errors in modal popups or toasts alone is prohibited.
3. **Mandatory `<AlertDialog>` for Server Error Feedback**: For all error responses returned by the server after submitting a form (API errors, HTTP 4xx, 409 duplicate, 422 limit cap/business rule, or 500 server error), the application **MUST** display the feedback using `<AlertDialog>` (`@/components/common/AlertDialog.vue`).
4. **Zero Raw Table Boilerplate on List Pages**: Direct manual construction of raw PrimeVue `<DataTable>` + `<Column>` boilerplate for standard listing pages is **STRICTLY PROHIBITED**. Every data listing view MUST use `<CustomDataTable>` (`@/components/ui/table/CustomDataTable.vue`).
5. **PrimeVue Ecosystem as Foundation**: Use PrimeVue 4 components (`Button`, `Card`, `Message`, `Dialog`, `Divider`, `Tabs`, `Tag`, `Tooltip`) as the standardized UI building blocks.
6. **Universal `data-testid` Injection**: Every interactive element, form field, action button, table, and conditional modal MUST have an explicit `data-testid` attribute adhering to the project selector standard.

---

## 🎨 1. Color Palette & Design Tokens

Semantics and tokens are defined in `src/main.ts` (Aura theme preset) and `src/assets/main.css` (Tailwind CSS v4 `@theme`).

### 1.1 Semantic Palette

| Token / Role | Hex / Value | Tailwind Class | Usage Guidelines |
|---|---|---|---|
| **Primary Base** | `#6678E6` (`500`) | `bg-primary-500`, `text-primary-500` | Main CTA buttons, active state, primary branding |
| **Primary Light / Tint** | `#EDF0FD` (`50`) – `#819CF0` (`400`) | `bg-primary-50` ... `bg-primary-400` | Hover states, active row highlight, light badges |
| **Primary Dark / Shade** | `#4B5AD6` (`600`) – `#1C1F46` (`950`) | `bg-primary-600` ... `bg-primary-950` | Active button press, high-contrast dark accents |
| **Secondary Base** | `#E8EBED` (`200`) | `bg-secondary-200`, `border-secondary-100` | Borders, neutral surfaces, dividers, card outlines |
| **Secondary Text** | `#60686F` (`700`) / `#42474C` (`900`) | `text-secondary-700`, `text-secondary-900` | Form labels, descriptions, table body content |
| **Success** | `#18AF7C` (`500`) | `bg-success-500`, `text-success-500` | Success toasts, verified badges, positive indicators |
| **CTA Success** | `#28A745` | `bg-cta-success` | Explicit green action buttons (e.g. success dialog button) |
| **Danger / Red** | `#D3555C` (`500`) | `bg-danger-500`, `text-danger-500` | Delete buttons, error alerts, required field asterisks (`*`) |
| **Warning / Orange** | `#FF9600` / `#F59E0B` (`500`) | `bg-warning-500`, `text-warning-500` | Active tab indicator bar, warning badges, attention callouts |

### 1.2 Canvas, Cards & Borders

| Element | Token / Color | Class / Variable |
|---|---|---|
| **Page Canvas Background** | `#F0F0F0` / `#F8F9FB` | `bg-secondary-50` / `var(--color-page-bg)` |
| **Page Muted Canvas** | `#F2F4F7` | `var(--color-page-muted)` |
| **Card / Surface Background**| `#FFFFFF` | `bg-white` |
| **Card Border** | `#E1E3E8` / `#E8EBED` | `border border-secondary-100` (`--color-border-card`) |
| **Card Border Radius** | `8px` | `rounded-lg` / `rounded-[8px]` |
| **Heading Text** | `#343A40` | `text-secondary-900` / `var(--color-text-heading)` |
| **Disabled Control Fill** | `#9CA3AF` | `var(--color-disabled-button)` |

### 1.3 Control Dimensions & Borders
- **Button Radius:** `8px` (`--p-button-border-radius: 8px !important;`)
- **Button Border Width:** `2px` (`--p-button-border-width: 2px !important;`)
- **Button Padding X:** `20px` (`--p-button-padding-x: 20px !important;`)
- **Button Label Font Weight:** `700` (`--p-button-label-font-weight: 700 !important;`)
- **Toggle Switch:** Width `70px`, Height `32px`, Handle `25px`.

---

## 🔤 2. Typography & Spacing

### 2.1 Font Families
- **Primary Sans:** `'Inter', sans-serif` or `'DM Sans', sans-serif`.
- **Serif (Special):** `'Merriweather', serif`.
- **Root Font Size:** `14px` (`html { font-size: 14px; line-height: 1.5; }`).

### 2.2 Scale & Hierarchy

| Tag / Class | Size | Weight | Usage |
|---|---|---|---|
| `h1` | `text-4xl` (2.25rem) | `font-bold` | Top-level hero titles |
| `h2` | `text-3xl` / `text-xl` | `font-bold` | Page titles, major section headers |
| `h3` | `text-2xl` / `text-lg` | `font-bold` | Card section titles, modal headers |
| `h4` | `text-xl` | `font-bold` | Sub-section headers |
| `label` | `text-base` / `text-label` (14px) | `font-medium` | Field input labels (`text-secondary-700`) |
| `body` / `p` | `text-base` (14px) | `font-normal` | Standard content text |
| `caption` | `text-xs` (12px) | `font-normal` | Help text, timestamps, meta information |

---

## 📝 3. Form Architecture Protocol (STRICT)

### 3.1 Mandatory Form Composition
All form implementations **MUST** follow this exact layered pattern:
1. **Schema Definition**: Strict Zod schema (`z.object({...})`) + infer type `FormValues`.
2. **Resolver**: `zodResolver(schema)` imported from `@primevue/forms/resolvers/zod`.
3. **Container**: `<Form :initial-values="initialValues" :resolver="resolver" @submit="onFormSubmit">` from `@primevue/forms`.
4. **Card Wrapper**: `<Card class="form-card">` or `<Card class="user-form-card">`.
5. **Input Fields**: `<FormController>` imported from `@/components/ui/form/FormController.vue`.
6. **Submit Action**: PrimeVue `<Button type="submit">` inside `<template #footer>`.
7. **Server Error Feedback**: `<AlertDialog>` placed outside the form to handle API failure after submit.

### 3.2 Supported `FormController` Types

| `type` | Component Rendered | Extra Props Available |
|---|---|---|
| `'text'` | `FormTextField` (`InputText`) | `placeholder`, `disabled`, `prefix`, `suffix`, `uppercase` |
| `'email'` | `FormTextField` (`InputText`) | `placeholder`, `disabled` |
| `'number'` | `FormNumberField` (`InputNumber`) | `min`, `max`, `mode`, `currency`, `locale` |
| `'integer'` | `FormIntegerField` (`InputText` formatted) | `placeholder`, `disabled`, `prefix`, `suffix` |
| `'date'` | `FormDateField` (`DatePicker`) | `dateFormat`, `mindate`, `showIcon` |
| `'select'` | `FormSelectField` (`Select`) | `options`, `optionLabel`, `optionValue`, `filter`, `showClear`, `placeholder` |
| `'async-select'` | `FormAsyncSelectField` (`Select`) | `fetchFn: (query: string) => Promise<T[]>`, `debounceDelay`, `remoteSearch` |
| `'multi-select'` | `FormMultiSelectField` (`MultiSelect`) | `options`, `optionLabel`, `optionValue`, `filter`, `placeholder` |
| `'async-multi-select'`| `FormAsyncMultiSelectField` | `fetchFn: (query: string) => Promise<T[]>`, `debounceDelay` |
| `'textarea'` | `FormTextareaField` (`Textarea`) | `rows`, `autoResize`, `placeholder` |
| `'password'` | `FormPasswordField` (`Password`) | `toggleMask`, `feedback`, `showChecks` |
| `'input-mask'` | `FormInputMaskField` (`InputMask`) | `mask`, `slotChar` |
| `'autocomplete'` | `FormAutoCompleteField` (`AutoComplete`) | `suggestions`, `complete` |
| `'radio'` | `FormRadioField` (`RadioButton`) | `options: FormRadioOption[]`, `orientation: 'horizontal' \| 'vertical'` |
| `'switch'` | `FormSwitchField` (`ToggleSwitch`) | Standard toggle props |

### 3.3 Client-Side Form Validation (Zod & Inline Error Message)
- **Mandatory Zod Schema**: Every form field must be validated using Zod. Define user-friendly error messages in Indonesian.
  ```typescript
  import { z } from 'zod'
  import { zodResolver } from '@primevue/forms/resolvers/zod'

  const schema = z.object({
    code: z.string().trim().min(1, 'Kode wajib diisi').max(20, 'Kode maksimal 20 karakter'),
    name: z.string().trim().min(1, 'Nama wajib diisi').max(100, 'Nama maksimal 100 karakter'),
    categoryId: z.string().min(1, 'Kategori wajib dipilih'),
    notes: z.string().optional(),
  })

  type FormValues = z.infer<typeof schema>
  const resolver = zodResolver(schema)
  ```
- **Automatic Inline Error Message Rendering**:
  `<FormController>` internally wraps the field in PrimeVue's `<FormField>` and automatically displays validation errors directly under the input using:
  ```html
  <Message
    v-if="$field?.invalid"
    severity="error"
    size="small"
    variant="simple"
    class="mt-1 text-danger-500"
    :data-testid="`ui-form-field-error-${name}`"
  >
    {{ $field.error?.message }}
  </Message>
  ```
- **Prohibition**: Do NOT show modal popups or toasts for client-side form validation (e.g. "Nama wajib diisi"). Errors must appear inline directly beneath the respective field.

### 3.4 Server Error & Feedback After Submit (Mandatory `AlertDialog`)
- For all errors that happen upon submitting the form (API rejects request, HTTP 400 validation error, 409 conflict/duplicate, 422 limit reached, 500 server error):
  - **Wajib menggunakan `<AlertDialog>`** (`@/components/common/AlertDialog.vue`).
  - Standard Implementation Pattern:
    ```typescript
    import AlertDialog from '@/components/common/AlertDialog.vue'
    import { ApiError } from '@/api/client'
    import { GLOBALS } from '@/constants/messages'

    const alertDialogVisible = ref(false)
    const alertDialogTitle = ref('')
    const alertDialogMessage = ref('')

    function showAlertDialog(title: string, message: string): void {
      alertDialogTitle.value = title
      alertDialogMessage.value = message
      alertDialogVisible.value = true
    }

    function handleFormSubmitError(err: unknown): void {
      if (err instanceof ApiError) {
        const meta = (err.data as { meta?: { message?: string } })?.meta
        showAlertDialog('Gagal Menyimpan Data', meta?.message ?? GLOBALS.ERROR_OCCURRED)
        return
      }
      showAlertDialog('Gagal Menyimpan Data', GLOBALS.ERROR_OCCURRED)
    }

    const onFormSubmit = async (e: FormSubmitEvent) => {
      if (!e.valid) return
      loading.value = true
      try {
        await apiService.create(e.values as FormValues)
        toast.add({ severity: 'success', summary: 'Berhasil', detail: 'Data berhasil disimpan', life: 3000 })
        router.push('/target-list')
      } catch (err: unknown) {
        handleFormSubmitError(err)
      } finally {
        loading.value = false
      }
    }
    ```
- Template AlertDialog Markup:
  ```html
  <AlertDialog
    :visible="alertDialogVisible"
    type="error"
    :title="alertDialogTitle"
    :message="alertDialogMessage"
    :dismissable-mask="true"
    :close-on-escape="true"
    test-id="product-create-dialog-error"
    @update:visible="alertDialogVisible = $event"
  >
    <template #footer>
      <div class="flex gap-3 justify-between items-center py-2">
        <Button
          label="Tutup"
          class="w-full"
          severity="danger"
          @click="alertDialogVisible = false"
          data-testid="product-create-dialog-error-close"
        />
      </div>
    </template>
  </AlertDialog>
  ```

---

## 📊 4. Table Architecture Protocol (`CustomDataTable`) (STRICT)

### 4.1 Mandatory Use of `CustomDataTable`
For all tabular data presentations, listings, and master data pages, **ALWAYS** use `<CustomDataTable>` (`@/components/ui/table/CustomDataTable.vue`).

### 4.2 Column Specifications (`CustomDataTableColumn<T>`)
Imported from `@/types/custom-data-table`:

```typescript
import type { CustomDataTableColumn, Action, SortPayload, PagePayload } from '@/types/custom-data-table'

const columns = computed((): CustomDataTableColumn<ProductGroup>[] => [
  // 1. Auto Row Number
  { label: 'No', field: 'no', position: 'center', width: '3rem' },

  // 2. Standard Text Column with Text Filter
  {
    label: 'Kode',
    field: 'code',
    sortable: true,
    filter: { type: 'input' },
    width: '120px',
  },

  // 3. Dropdown Filter Column
  {
    label: 'Status',
    field: 'status',
    filter: {
      type: 'select',
      options: statusOptions,
      selectPlaceholder: 'Semua',
      showClear: true,
    },
    width: '180px',
  },

  // 4. Custom Render Function
  {
    label: 'Nama Kelompok',
    field: 'name',
    sortable: true,
    render: (row) => row.name ? row.name.toUpperCase() : '-',
  },

  // 5. Custom Component Render (e.g. Badges / Tags)
  {
    label: 'Tipe',
    field: 'type',
    position: 'center',
    customComponent: CustomBadge,
    customComponentProps: (row) => ({
      text: row.type,
      severity: row.isActive ? 'success' : 'secondary',
    }),
  },
])
```

### 4.3 Table Actions (`Action<T>`)
Define action arrays with role permissions and distinct severities:

```typescript
const tableActions = computed<Action<MyEntity>[]>(() => [
  {
    label: 'Ubah',
    icon: 'pi pi-pencil',
    command: (row) => router.push(`/my-feature/${row.id}`),
    isVisible: (row) => canUpdate.value && !row.isLocked,
  },
  {
    label: 'Hapus',
    icon: 'pi pi-trash',
    severity: 'danger',
    command: (row) => openDeleteModal(row),
    isVisible: (row) => canDelete.value,
  },
])
```

### 4.4 Template Binding Standard
```html
<CustomDataTable
  :columns="columns"
  :data="store.data"
  :meta="{
    total: store.total,
    limit: params.limit,
    offset: params.offset,
  }"
  :loading="store.loading"
  :error="!!store.error"
  :error-message="store.error"
  :not-found-message="GLOBALS.EMPTY_TABLE"
  :actions="tableActions"
  action-type="dropdown"
  @filter-change="onFilterChange"
  @sort-change="onSortChange"
  @page-change="onPageChange"
/>
```

---

## 🪟 5. UI Components & Shared Dialogs

### 5.1 Buttons
Use PrimeVue `<Button>` with explicit semantic properties:
- **Primary Action**: `<Button label="Simpan" severity="primary" :loading="loading" />`
- **Secondary / Cancel**: `<Button label="Batal" severity="secondary" outlined @click="..." />`
- **Destructive**: `<Button label="Ya, Hapus" severity="danger" raised :loading="deleteLoading" />`
- **Icon Only**: `<Button icon="pi pi-plus" text rounded aria-label="..." />`

### 5.2 Modal & Dialog System
Do NOT create custom ad-hoc modal markup. Use the standardized shared modal components:
1. **`<AlertDialog>`** (`@/components/common/AlertDialog.vue`):
   - Used for technical errors, API post-submit failure, alerts, and warnings.
   - Props: `:visible`, `type="error" | "warning" | "success" | "delete"`, `:title`, `:message`, `:test-id`.
2. **`<ConfirmDialog>`** (`@/components/common/ConfirmDialog.vue`):
   - Used for user confirmation before executing irreversible or critical actions.
3. **Toast Notifications**:
   - Injected via `const toast = useToast()`.
   - Used strictly for non-blocking success feedback or lightweight info: `toast.add({ severity: 'success', summary: 'Berhasil', detail: '...', life: 3000 })`.

---

## 🎯 6. Testability & `data-testid` Standards

Every component rendered must support robust automated testing per [unit-test-frontend.md](file:///home/kes-dev32/Public/efar-revamp/.agents/rules/unit-test-frontend.md).

### 6.1 Naming Pattern: `{feature}-{element-type}-{identifier}`
- **Form**: `data-testid="product-groups-create-form"`
- **Form Controller**: automatically injects `ui-form-controller-{name}`, but parent view can also provide: `data-testid="product-groups-create-name"`
- **Submit Button**: `data-testid="product-groups-create-submit"`
- **Table**: `data-testid="custom-data-table"` (built-in)
- **Dialogs**: `data-testid="product-groups-dialog-delete"`, `test-id="product-groups-create-dialog-error"`
- **Dialog Close Button**: `data-testid="product-groups-create-dialog-error-close"`

---

## 📋 7. Canonical Example: Create / Update Form Page

```vue
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Form, type FormSubmitEvent } from '@primevue/forms'
import { zodResolver } from '@primevue/forms/resolvers/zod'
import { z } from 'zod'
import { Button, Card, Divider, useToast } from 'primevue'
import FormController from '@/components/ui/form/FormController.vue'
import AlertDialog from '@/components/common/AlertDialog.vue'
import { useLayoutStore } from '@/stores/layout'
import { ApiError } from '@/api/client'
import { GLOBALS } from '@/constants/messages'

const layoutStore = useLayoutStore()
const router = useRouter()
const toast = useToast()

const loading = ref(false)
const alertDialogVisible = ref(false)
const alertDialogTitle = ref('')
const alertDialogMessage = ref('')

// 1. Zod Schema Definition
const schema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi').max(100, 'Maksimal 100 karakter'),
  categoryId: z.string().min(1, 'Kategori wajib dipilih'),
  description: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

const initialValues = ref<FormValues>({
  name: '',
  categoryId: '',
  description: '',
})

const resolver = zodResolver(schema)

onMounted(() => {
  layoutStore.setPageHeader('Tambah Data Baru', {
    backTo: '/master-data',
    backToLabel: 'Kembali',
  })
})

function showAlertDialog(title: string, message: string): void {
  alertDialogTitle.value = title
  alertDialogMessage.value = message
  alertDialogVisible.value = true
}

// 2. Server Error Handler via AlertDialog
function handleFormError(err: unknown): void {
  if (err instanceof ApiError) {
    const meta = (err.data as { meta?: { message?: string } })?.meta
    showAlertDialog('Gagal Membuat Data', meta?.message ?? GLOBALS.ERROR_OCCURRED)
    return
  }
  showAlertDialog('Gagal Membuat Data', GLOBALS.ERROR_OCCURRED)
}

// 3. Form Submit Handler
const onFormSubmit = async (e: FormSubmitEvent) => {
  if (!e.valid) return
  loading.value = true
  try {
    const payload = e.values as FormValues
    // Call API / Store Action
    toast.add({ severity: 'success', summary: 'Berhasil', detail: 'Data berhasil dibuat', life: 3000 })
    router.push('/master-data')
  } catch (err: unknown) {
    handleFormError(err)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex w-full justify-center px-2">
    <Form
      :initial-values="initialValues"
      :resolver="resolver"
      @submit="onFormSubmit"
      class="flex w-full max-w-6xl flex-col"
      data-testid="master-data-create-form"
    >
      <Card class="form-card mx-auto w-full md:w-[50vw]">
        <template #content>
          <h2 class="text-xl font-bold text-secondary-900">Informasi Master Data</h2>
          <Divider />
          <div class="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
            <!-- FormController renders label, required asterisks, and inline errors automatically -->
            <FormController
              type="text"
              label="Nama"
              name="name"
              placeholder="Masukkan nama"
              required
              data-testid="master-data-create-name"
            />
            <FormController
              type="select"
              label="Kategori"
              name="categoryId"
              :options="categoryOptions"
              option-label="label"
              option-value="value"
              placeholder="Pilih kategori"
              required
              fluid
              data-testid="master-data-create-category"
            />
            <div class="col-span-1 md:col-span-2">
              <FormController
                type="textarea"
                label="Keterangan"
                name="description"
                placeholder="Masukkan keterangan (opsional)"
                :rows="3"
                data-testid="master-data-create-desc"
              />
            </div>
          </div>
        </template>
        <template #footer>
          <Button
            type="submit"
            label="Simpan Data"
            :loading="loading"
            :disabled="loading"
            data-testid="master-data-create-submit"
          />
        </template>
      </Card>
    </Form>
  </div>

  <!-- Mandatory AlertDialog for server failure feedback -->
  <AlertDialog
    :visible="alertDialogVisible"
    type="error"
    :title="alertDialogTitle"
    :message="alertDialogMessage"
    :dismissable-mask="true"
    :close-on-escape="true"
    test-id="master-data-create-dialog-error"
    @update:visible="alertDialogVisible = $event"
  >
    <template #footer>
      <div class="flex gap-3 justify-between items-center py-2">
        <Button
          label="Tutup"
          class="w-full"
          severity="danger"
          @click="alertDialogVisible = false"
          data-testid="master-data-create-dialog-error-close"
        />
      </div>
    </template>
  </AlertDialog>
</template>
```

---

## ⚡ 8. Quick Reference — Do & Don't

| Category | ✅ DO | ❌ DON'T |
|---|---|---|
| **Form Inputs** | `<FormController type="text" name="name" ... />` | `<InputText v-model="name" />` directly in view |
| **Form Management** | `<Form :resolver="zodResolver(schema)">` from `@primevue/forms` | Manual `<form @submit.prevent>` with custom refs |
| **Client Validation** | Inline `<Message variant="simple">` under field (automatic via `FormController`) | Pop-up dialog or toast for invalid input fields |
| **Server Error Feedback** | `<AlertDialog type="error" :title="..." :message="..." />` | Showing alert `window.alert()` or leaving user with no error dialog |
| **Table Listing** | `<CustomDataTable :columns="columns" :data="data" :meta="meta" />` | Raw `<DataTable><Column ...></DataTable>` boilerplate |
| **Colors** | Tailwind classes `text-primary-500`, `bg-secondary-50`, tokens | Hardcoded hex strings like `style="color: #6678e6"` |
| **Action Buttons** | PrimeVue `<Button severity="..." :loading="..." />` | Raw `<button class="...">` |
| **Test Selectors** | Add `data-testid="{feature}-{element}-{name}"` | Rely on CSS classes, tag names, or translated text |
| **Typing** | Strict TypeScript interfaces + `z.infer<typeof schema>` | Using `any` type in forms, tables, or props |
