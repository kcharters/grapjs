const { createApp, ref, computed, onMounted } = Vue;

const pv = window.PrimeVue || window.primevue || {};
const pvPlugin = pv.Config || (pv.config && pv.config.default) || pv.default || pv.config || null;
const pvThemePreset = window.PrimeUIX?.Themes?.Lara || null;

const app = createApp({
  setup() {
    const mode = ref('login');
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
      email,
      password,
      loading,
      error,
      submitLabel,
      submit,
    };
  },
  template: `
    <section class="card auth-card prime-shell cms-auth-card">
      <p-card>
        <template #title>
          <div class="row between cms-brand-row">
            <div class="row">
              <span>Site Builder</span>
              <p-tag value="CMS Studio" severity="success"></p-tag>
            </div>
            <i class="pi pi-sparkles" aria-hidden="true"></i>
          </div>
        </template>
        <template #subtitle>
          <div class="cms-subtitle-wrap">
            <span>Use your account to create and edit websites.</span>
            <small class="muted">PrimeVue powered visual CMS for content + commerce.</small>
          </div>
        </template>
        <template #content>
          <div class="stack p-fluid">
            <div class="row full mobile-stack">
              <p-button
                label="Login"
                :severity="mode === 'login' ? null : 'secondary'"
                :outlined="mode !== 'login'"
                class="full"
                @click="mode = 'login'"
              ></p-button>
              <p-button
                label="Register"
                :severity="mode === 'register' ? null : 'secondary'"
                :outlined="mode !== 'register'"
                class="full"
                @click="mode = 'register'"
              ></p-button>
            </div>
            <p class="muted">
              {{ mode === 'login' ? 'Sign in to continue editing your projects.' : 'Create an account to start building websites.' }}
            </p>
            <div class="stack">
              <label class="field-label" for="emailInput">Email</label>
              <p-inputtext id="emailInput" v-model="email" type="email" autocomplete="email" placeholder="you@example.com" @keyup.enter="submit"></p-inputtext>
            </div>
            <div class="stack">
              <label class="field-label" for="passwordInput">Password</label>
              <p-password
                id="passwordInput"
                v-model="password"
                :feedback="false"
                toggleMask
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                @keyup.enter="submit"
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
            <div class="auth-meta muted">
              <span><i class="pi pi-check-circle"></i> Autosave editing</span>
              <span><i class="pi pi-check-circle"></i> Multi-page publish</span>
              <span><i class="pi pi-check-circle"></i> Blog + shop ready</span>
            </div>
          </div>
        </template>
      </p-card>
    </section>
  `,
});

if (pvPlugin) {
  const config = pvThemePreset ? { theme: { preset: pvThemePreset } } : undefined;
  app.use(pvPlugin, config);
}
app
  .component('p-button', pv.Button || pv.button)
  .component('p-card', pv.Card || pv.card)
  .component('p-inputtext', pv.InputText || pv.inputtext)
  .component('p-password', pv.Password || pv.password)
  .component('p-message', pv.Message || pv.message)
  .component('p-tag', pv.Tag || pv.tag)
  .mount('#app');
