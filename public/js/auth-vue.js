const { createApp, ref, computed, onMounted } = Vue;

const pv = window.PrimeVue || window.primevue || {};
const pvPlugin = (pv.config && pv.config.default) || pv.default || pv.config || null;

const app = createApp({
  setup() {
    const mode = ref('login');
    const modeOptions = [
      { label: 'Login', value: 'login' },
      { label: 'Register', value: 'register' },
    ];
    const email = ref('');
    const password = ref('');
    const loading = ref(false);
    const error = ref('');

    const submitLabel = computed(() => (mode.value === 'login' ? 'Login' : 'Create Account'));

    const redirectIfAuthed = async () => {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        window.location.href = '/dashboard.html';
      }
    };

    const submit = async () => {
      error.value = '';
      loading.value = true;
      const endpoint = mode.value === 'login' ? '/api/auth/login' : '/api/auth/register';

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.value, password: password.value }),
        });

        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          error.value = body.error || 'Unable to continue';
          return;
        }

        window.location.href = '/dashboard.html';
      } catch (_err) {
        error.value = 'Network error';
      } finally {
        loading.value = false;
      }
    };

    onMounted(redirectIfAuthed);

    return {
      mode,
      modeOptions,
      email,
      password,
      loading,
      error,
      submitLabel,
      submit,
    };
  },
  template: `
    <section class="card auth-card prime-shell">
      <p-card>
        <template #title>
          <div class="row between">
            <span>Site Builder</span>
            <i class="pi pi-sparkles" aria-hidden="true"></i>
          </div>
        </template>
        <template #subtitle>Use your account to create and edit websites.</template>
        <template #content>
          <div class="stack p-fluid">
            <p-selectbutton
              v-model="mode"
              :options="modeOptions"
              optionLabel="label"
              optionValue="value"
              class="full"
            ></p-selectbutton>
            <p class="muted">
              {{ mode === 'login' ? 'Sign in to continue editing your projects.' : 'Create an account to start building websites.' }}
            </p>
            <div class="stack">
              <label class="field-label" for="emailInput">Email</label>
              <p-inputtext id="emailInput" v-model="email" type="email" autocomplete="email" placeholder="you@example.com"></p-inputtext>
            </div>
            <div class="stack">
              <label class="field-label" for="passwordInput">Password</label>
              <p-password
                id="passwordInput"
                v-model="password"
                :feedback="false"
                toggleMask
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
              ></p-password>
            </div>
            <p-message v-if="error" severity="error" :closable="false">{{ error }}</p-message>
            <p-button
              :label="submitLabel"
              :icon="mode === 'login' ? 'pi pi-sign-in' : 'pi pi-user-plus'"
              :loading="loading"
              class="full"
              @click="submit"
            ></p-button>
          </div>
        </template>
      </p-card>
    </section>
  `,
});

if (pvPlugin) app.use(pvPlugin);
app
  .component('p-button', pv.Button || pv.button)
  .component('p-card', pv.Card || pv.card)
  .component('p-inputtext', pv.InputText || pv.inputtext)
  .component('p-password', pv.Password || pv.password)
  .component('p-message', pv.Message || pv.message)
  .component('p-selectbutton', pv.SelectButton || pv.selectbutton)
  .mount('#app');
