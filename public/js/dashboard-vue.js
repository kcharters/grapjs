const { createApp, ref, onMounted } = Vue;

const pv = window.PrimeVue || window.primevue || {};
const pvPlugin = pv.Config || (pv.config && pv.config.default) || pv.default || pv.config || null;
const pvThemePreset = window.PrimeUIX?.Themes?.Lara || null;

const app = createApp({
  setup() {
    const userEmail = ref('');
    const newProjectName = ref('');
    const projects = ref([]);
    const loading = ref(false);
    const error = ref('');

    const requireAuth = async () => {
      const meRes = await fetch('/api/auth/me');
      if (!meRes.ok) {
        window.location.href = '/';
        return false;
      }

      const body = await meRes.json();
      userEmail.value = body.user.email;
      return true;
    };

    const loadProjects = async () => {
      loading.value = true;
      error.value = '';

      try {
        const res = await fetch('/api/projects');
        if (!res.ok) {
          error.value = 'Could not load projects';
          return;
        }

        const body = await res.json();
        projects.value = body.projects || [];
      } catch (_err) {
        error.value = 'Network error';
      } finally {
        loading.value = false;
      }
    };

    const createProject = async () => {
      error.value = '';
      const name = newProjectName.value.trim() || 'Untitled Site';

      try {
        const res = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        });

        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          error.value = body.error || 'Could not create project';
          return;
        }

        window.location.href = `/editor/${body.project.id}`;
      } catch (_err) {
        error.value = 'Network error';
      }
    };

    const logout = async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/';
    };

    const openProject = (id) => {
      window.location.href = `/editor/${id}`;
    };

    onMounted(async () => {
      const ok = await requireAuth();
      if (ok) {
        await loadProjects();
      }
    });

    return {
      userEmail,
      newProjectName,
      projects,
      loading,
      error,
      createProject,
      logout,
      openProject,
    };
  },
  template: `
    <section class="card prime-shell">
      <p-card>
        <template #title>Your Websites</template>
        <template #subtitle>Signed in as {{ userEmail }}</template>
        <template #content>
          <div class="stack">
            <div class="row between mobile-stack">
              <div class="row mobile-stack full">
                <p-inputtext v-model="newProjectName" placeholder="New site name" class="full"></p-inputtext>
                <p-button label="Create site" icon="pi pi-plus" @click="createProject"></p-button>
              </div>
              <p-button label="Log out" severity="secondary" outlined @click="logout"></p-button>
            </div>

            <p-message v-if="error" severity="error" :closable="false">{{ error }}</p-message>

            <div class="stack">
              <h2>Projects</h2>
              <div v-if="loading" class="muted">Loading projects...</div>
              <ul v-else-if="projects.length" class="project-list">
                <li v-for="project in projects" :key="project.id" class="project-item">
                  <button class="project-open" @click="openProject(project.id)">{{ project.name }}</button>
                  <small class="muted">Updated {{ new Date(project.updatedAt).toLocaleString() }}</small>
                </li>
              </ul>
              <p v-else class="muted">No projects yet. Create one above.</p>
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
  .component('p-message', pv.Message || pv.message)
  .mount('#app');
