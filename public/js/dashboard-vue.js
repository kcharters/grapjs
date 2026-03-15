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
    <section class="card auth-card dashboard-card prime-shell cms-dashboard-card">
      <p-card>
        <template #title>
          <div class="row between cms-brand-row">
            <div class="row">
              <span>Site Builder</span>
              <p-tag value="Dashboard" severity="success"></p-tag>
            </div>
            <i class="pi pi-sparkles" aria-hidden="true"></i>
          </div>
        </template>
        <template #subtitle>
          <div class="cms-subtitle-wrap">
            <span>Signed in as {{ userEmail }}. Create and manage your websites.</span>
            <small class="muted">Everything you publish from here is ready for your CMS flow.</small>
          </div>
        </template>
        <template #content>
          <div class="stack p-fluid">
            <div class="dashboard-stats">
              <article class="dashboard-stat-card">
                <small>Projects</small>
                <strong>{{ projects.length }}</strong>
              </article>
              <article class="dashboard-stat-card">
                <small>Status</small>
                <strong>{{ loading ? 'Syncing' : 'Ready' }}</strong>
              </article>
              <article class="dashboard-stat-card">
                <small>Workspace</small>
                <strong>PrimeVue CMS</strong>
              </article>
            </div>

            <div class="stack">
              <label class="field-label">New Site</label>
              <div class="row full mobile-stack">
                <p-inputtext v-model="newProjectName" placeholder="e.g. My Blog Shop" class="full"></p-inputtext>
                <p-button label="Create site" icon="pi pi-plus" @click="createProject"></p-button>
              </div>
            </div>

            <div class="row between mobile-stack">
              <p class="muted">Open a project to continue editing in the visual builder.</p>
              <div class="row mobile-stack">
                <a href="/admin.html" class="ghost-link">Admin</a>
                <p-button label="Log out" severity="secondary" outlined @click="logout"></p-button>
              </div>
            </div>

            <p-message v-if="error" severity="error" :closable="false">{{ error }}</p-message>

            <div class="stack">
              <h2>Your Projects</h2>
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
  .component('p-tag', pv.Tag || pv.tag)
  .mount('#app');
