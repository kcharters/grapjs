const { createApp, ref, computed, onMounted } = Vue;
const pv = window.PrimeVue || window.primevue || {};
const pvPlugin = pv.Config || (pv.config && pv.config.default) || pv.default || pv.config || null;
const pvThemePreset = window.PrimeUIX?.Themes?.Lara || null;

const app = createApp({
  setup() {
    const projectId = window.location.pathname.split('/').pop();
    const project = ref(null);
    const editor = ref(null);
    const templates = ref([]);
    const pages = ref([]);
    const selectedPageId = ref('');

    const statusText = ref('');
    const statusSeverity = ref('success');

    const pageSlugInput = ref('');
    const pageTitleInput = ref('');
    const pageMetaInput = ref('');

    const fileInput = ref(null);

    const setStatus = (text, isError = false) => {
      statusText.value = text;
      statusSeverity.value = isError ? 'error' : 'success';
    };

    const toSlug = (value) =>
      String(value || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'page';

    const pageCollection = () => editor.value.Pages.getAll();
    const selectedPage = () => editor.value.Pages.getSelected();

    const ensureUniquePageId = (base) => {
      const models = pageCollection();
      let id = base;
      let i = 1;
      while (models.find((p) => p.getId() === id)) {
        i += 1;
        id = `${base}-${i}`;
      }
      return id;
    };

    const ensureUniquePageSlug = (baseSlug, excludePageId = null) => {
      const models = pageCollection();
      const normalized = toSlug(baseSlug);
      let slug = normalized;
      let i = 1;
      const isTaken = (candidate) =>
        models.some((p) => {
          if (excludePageId && p.getId() === excludePageId) {
            return false;
          }
          return toSlug(p.get('slug') || p.getId()) === candidate;
        });

      while (isTaken(slug)) {
        i += 1;
        slug = `${normalized}-${i}`;
      }

      return slug;
    };

    const applyPageDefaults = (page) => {
      const id = page.getId();
      if (!page.get('slug')) {
        page.set('slug', toSlug(id));
      }
      if (!page.get('metaTitle')) {
        page.set('metaTitle', page.get('name') || id);
      }
      if (typeof page.get('metaDescription') !== 'string') {
        page.set('metaDescription', '');
      }
      if (!page.get('navLabel')) {
        page.set('navLabel', page.get('name') || id);
      }
      if (typeof page.get('navHidden') !== 'boolean') {
        page.set('navHidden', false);
      }
    };

    const refreshPages = () => {
      if (!editor.value) {
        return;
      }

      const models = pageCollection();
      const current = selectedPage();
      selectedPageId.value = current ? current.getId() : '';

      pages.value = models.map((p, index) => {
        applyPageDefaults(p);
        const id = p.getId();
        const name = p.get('name') || id;
        return {
          id,
          index,
          name,
          slug: p.get('slug') || id,
          metaTitle: p.get('metaTitle') || name,
          metaDescription: p.get('metaDescription') || '',
          navLabel: p.get('navLabel') || name,
          navHidden: p.get('navHidden') === true,
        };
      });

      const selected = pages.value.find((p) => p.id === selectedPageId.value) || pages.value[0];
      if (selected) {
        pageSlugInput.value = selected.slug;
        pageTitleInput.value = selected.metaTitle;
        pageMetaInput.value = selected.metaDescription;
      }
    };

    const selectPage = (id) => {
      editor.value.Pages.select(id);
      refreshPages();
    };

    const addPage = () => {
      const name = window.prompt('New page name', 'New Page');
      if (!name) return;

      const id = ensureUniquePageId(toSlug(name));
      const slug = ensureUniquePageSlug(toSlug(name));
      editor.value.Pages.add({
        id,
        name,
        slug,
        metaTitle: name,
        metaDescription: '',
        navLabel: name,
        navHidden: false,
        component: `<main><section style="padding:40px"><h1>${name}</h1><p>Start editing this page.</p></section></main>`,
      });
      editor.value.Pages.select(id);
      refreshPages();
      setStatus(`Page created: ${name}`);
    };

    const renamePage = () => {
      const page = selectedPage();
      if (!page) return;

      const currentName = page.get('name') || page.getId();
      const nextName = window.prompt('Rename page', currentName);
      if (!nextName || nextName === currentName) return;

      page.set('name', nextName);
      if (!page.get('metaTitle') || page.get('metaTitle') === currentName) {
        page.set('metaTitle', nextName);
      }
      if (!page.get('navLabel') || page.get('navLabel') === currentName) {
        page.set('navLabel', nextName);
      }

      refreshPages();
      setStatus(`Page renamed: ${nextName}`);
    };

    const deletePage = () => {
      const models = pageCollection();
      if (models.length <= 1) {
        setStatus('A site must have at least one page', true);
        return;
      }

      const page = selectedPage();
      if (!page) return;
      const label = page.get('name') || page.getId();
      if (!window.confirm(`Delete page "${label}"?`)) return;

      editor.value.Pages.remove(page);
      editor.value.Pages.select(pageCollection().at(0));
      refreshPages();
      setStatus(`Page deleted: ${label}`);
    };

    const moveSelectedPage = (direction) => {
      const models = pageCollection();
      const page = selectedPage();
      if (!page) return;

      const index = models.indexOf(page);
      const nextIndex = direction === 'up' ? index - 1 : index + 1;
      if (nextIndex < 0 || nextIndex >= models.length) return;

      models.remove(page, { silent: true });
      models.add(page, { at: nextIndex, silent: true });
      editor.value.Pages.select(page);
      refreshPages();
      setStatus('Page order updated');
    };

    const saveSeo = () => {
      const page = selectedPage();
      if (!page) return;

      const slug = ensureUniquePageSlug(pageSlugInput.value || page.get('name') || page.getId(), page.getId());
      page.set('slug', slug);
      page.set('metaTitle', String(pageTitleInput.value || page.get('name') || page.getId()).trim());
      page.set('metaDescription', String(pageMetaInput.value || '').trim());

      refreshPages();
      setStatus('Page SEO updated');
    };

    const saveNav = () => {
      pages.value.forEach((item) => {
        const model = pageCollection().find((p) => p.getId() === item.id);
        if (!model) return;
        const fallback = model.get('name') || model.getId();
        model.set('navLabel', String(item.navLabel || fallback).trim() || fallback);
        model.set('navHidden', item.navHidden === true);
      });

      refreshPages();
      setStatus('Navigation updated');
    };

    const fetchProject = async () => {
      const meRes = await fetch('/api/auth/me');
      if (!meRes.ok) {
        window.location.href = '/';
        return null;
      }

      const res = await fetch(`/api/projects/${projectId}`);
      if (!res.ok) {
        window.location.href = '/dashboard.html';
        return null;
      }

      const body = await res.json();
      return body.project;
    };

    const saveProject = async (silent = false) => {
      if (!editor.value || !project.value) return false;
      if (!silent) setStatus('Saving...');

      const payload = {
        name: project.value.name,
        data: editor.value.getProjectData(),
        html: editor.value.getHtml(),
        css: editor.value.getCss(),
      };

      const res = await fetch(`/api/projects/${projectId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus(body.error || 'Save failed', true);
        return false;
      }

      setStatus(`Saved ${new Date().toLocaleTimeString()}`);
      return true;
    };

    const collectPublishPages = () => {
      return pageCollection().map((page) => {
        applyPageDefaults(page);
        const component = page.getMainComponent();
        const id = page.getId();
        const name = page.get('name') || id;

        return {
          id,
          name,
          slug: page.get('slug') || id,
          metaTitle: page.get('metaTitle') || name,
          metaDescription: page.get('metaDescription') || '',
          navLabel: page.get('navLabel') || name,
          navHidden: page.get('navHidden') === true,
          html: editor.value.getHtml({ component }),
          css: editor.value.getCss({ component }),
        };
      });
    };

    const publishProject = async () => {
      setStatus('Publishing...');
      const pagesPayload = collectPublishPages();
      const res = await fetch(`/api/projects/${projectId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pages: pagesPayload }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus(body.error || 'Publish failed', true);
        return;
      }

      setStatus(`Published ${pagesPayload.length} page(s). Sitemap: ${body.sitemapUrl}`);
      window.open(body.indexUrl, '_blank');
    };

    const loadTemplates = async () => {
      const res = await fetch('/api/templates');
      const body = await res.json().catch(() => ({ templates: [] }));
      templates.value = body.templates || [];
    };

    const chooseTemplate = () => {
      if (!templates.value.length || !editor.value) return;

      const list = templates.value.map((t, i) => `${i + 1}. ${t.name}`).join('\n');
      const choice = window.prompt(`Select template number:\n${list}`);
      const idx = Number(choice) - 1;
      const template = templates.value[idx];
      if (!template) return;

      editor.value.setComponents(template.html);
      editor.value.setStyle(template.css);
      setStatus(`Applied template: ${template.name}`);
    };

    const triggerUpload = () => {
      fileInput.value?.click();
    };

    const uploadAsset = async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const formData = new FormData();
      formData.append('file', file);
      setStatus('Uploading asset...');

      const res = await fetch(`/api/projects/${projectId}/assets`, {
        method: 'POST',
        body: formData,
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus(body.error || 'Upload failed', true);
        return;
      }

      editor.value.AssetManager.add(body.asset);
      setStatus('Asset uploaded');
      event.target.value = '';
    };

    const addCustomBlocks = (blockManager) => {
      blockManager.add('hero-banner', {
        label: 'Hero Banner',
        category: 'Marketing',
        content:
          '<section style="padding:80px;background:#0f172a;color:#fff;"><h1 style="font-size:52px;margin:0 0 16px;">Build Faster</h1><p style="font-size:18px;max-width:640px;">Launch polished pages with drag-and-drop sections.</p><a href="#" style="display:inline-block;margin-top:18px;background:#38bdf8;color:#06263b;padding:12px 20px;border-radius:8px;text-decoration:none;">Start now</a></section>',
      });

      blockManager.add('pricing-cards', {
        label: 'Pricing',
        category: 'Marketing',
        content:
          '<section style="padding:48px;"><h2>Pricing</h2><div style="display:flex;gap:16px;flex-wrap:wrap;"><article style="padding:16px;border:1px solid #d1d5db;border-radius:10px;min-width:220px;"><h3>Starter</h3><p>$19/month</p></article><article style="padding:16px;border:1px solid #d1d5db;border-radius:10px;min-width:220px;"><h3>Growth</h3><p>$49/month</p></article></div></section>',
      });
    };

    const initEditor = (loadedProject) => {
      let initialData = {};
      try {
        initialData = loadedProject.dataJson ? JSON.parse(loadedProject.dataJson) : {};
      } catch (_err) {
        initialData = {};
      }

      const plugin = window.grapesjsPresetWebpage;
      editor.value = grapesjs.init({
        container: '#gjs',
        height: 'calc(100vh - 92px)',
        fromElement: false,
        storageManager: false,
        projectData: initialData,
        plugins: plugin ? [plugin] : [],
        assetManager: {
          upload: false,
          assets: [],
        },
        deviceManager: {
          devices: [
            { name: 'Desktop', width: '' },
            { name: 'Tablet', width: '768px', widthMedia: '992px' },
            { name: 'Mobile', width: '375px', widthMedia: '576px' },
          ],
        },
      });

      addCustomBlocks(editor.value.BlockManager);

      if (!Object.keys(initialData).length) {
        editor.value.setComponents('<section><h1>Welcome</h1><p>Start building your site here.</p></section>');
      }

      if (!pageCollection().length) {
        editor.value.Pages.add({
          id: 'home',
          name: 'Home',
          slug: 'home',
          metaTitle: 'Home',
          metaDescription: '',
          navLabel: 'Home',
          navHidden: false,
          component: '<main><section style="padding:40px"><h1>Home</h1><p>Start building.</p></section></main>',
        });
        editor.value.Pages.select('home');
      }

      pageCollection().forEach((page) => applyPageDefaults(page));
      refreshPages();

      editor.value.on('page', () => refreshPages());

      setInterval(async () => {
        if (editor.value.getDirtyCount() > 0) {
          const ok = await saveProject(true);
          if (ok) {
            editor.value.clearDirtyCount();
          }
        }
      }, 10000);
    };

    const selectedPageData = computed(() => pages.value.find((p) => p.id === selectedPageId.value));

    onMounted(async () => {
      project.value = await fetchProject();
      if (!project.value) return;
      await loadTemplates();
      initEditor(project.value);
      setStatus('Editor ready');
    });

    return {
      project,
      pages,
      selectedPageId,
      selectedPageData,
      pageSlugInput,
      pageTitleInput,
      pageMetaInput,
      statusText,
      statusSeverity,
      fileInput,
      selectPage,
      addPage,
      renamePage,
      deletePage,
      moveSelectedPage,
      saveSeo,
      saveNav,
      saveProject,
      publishProject,
      chooseTemplate,
      triggerUpload,
      uploadAsset,
    };
  },
  template: `
    <div class="editor-root">
      <header class="editor-topbar prime-bar">
        <div>
          <strong>{{ project ? project.name : 'Loading...' }}</strong>
        </div>
        <div class="row wrap-row">
          <p-button label="Templates" icon="pi pi-th-large" @click="chooseTemplate"></p-button>
          <input ref="fileInput" type="file" accept="image/*" style="display:none" @change="uploadAsset" />
          <p-button label="Upload Asset" icon="pi pi-upload" severity="secondary" @click="triggerUpload"></p-button>
          <p-button label="Save" icon="pi pi-save" @click="saveProject(false)"></p-button>
          <p-button label="Publish" icon="pi pi-send" severity="success" @click="publishProject"></p-button>
          <a href="/dashboard.html" class="ghost-link">Back to projects</a>
        </div>
      </header>

      <div class="status-wrap" v-if="statusText">
        <p-message :severity="statusSeverity" :closable="false">{{ statusText }}</p-message>
      </div>

      <div class="editor-layout">
        <aside class="pages-sidebar">
          <p-card>
            <template #title>Pages</template>
            <template #content>
              <ul class="page-list">
                <li v-for="(page, idx) in pages" :key="page.id" class="page-item" :class="{ active: page.id === selectedPageId }">
                  <button type="button" @click="selectPage(page.id)">
                    {{ idx + 1 }}. {{ page.name }}
                    <small>/{{ page.slug }}</small>
                  </button>
                </li>
              </ul>
              <div class="page-actions">
                <p-button label="Add" size="small" @click="addPage"></p-button>
                <p-button label="Rename" size="small" severity="secondary" @click="renamePage"></p-button>
                <p-button label="Delete" size="small" severity="danger" @click="deletePage"></p-button>
                <p-button label="Up" size="small" severity="secondary" @click="moveSelectedPage('up')"></p-button>
                <p-button label="Down" size="small" severity="secondary" @click="moveSelectedPage('down')"></p-button>
              </div>
            </template>
          </p-card>

          <p-card class="sidebar-card">
            <template #title>Page SEO</template>
            <template #content>
              <div class="seo-panel">
                <label>
                  Slug
                  <p-inputtext v-model="pageSlugInput" placeholder="about-us"></p-inputtext>
                </label>
                <label>
                  Title
                  <p-inputtext v-model="pageTitleInput" placeholder="About Us"></p-inputtext>
                </label>
                <label>
                  Meta Description
                  <textarea v-model="pageMetaInput" rows="4" placeholder="Short search preview text"></textarea>
                </label>
                <p-button label="Save SEO" @click="saveSeo"></p-button>
              </div>
            </template>
          </p-card>

          <p-card class="sidebar-card">
            <template #title>Navigation</template>
            <template #content>
              <ul class="nav-list">
                <li v-for="(item, idx) in pages" :key="item.id" class="nav-row">
                  <strong>{{ idx + 1 }}. {{ item.name }}</strong>
                  <p-inputtext v-model="item.navLabel" placeholder="Nav label"></p-inputtext>
                  <label class="nav-check">
                    <p-checkbox v-model="item.navHidden" :binary="true" :inputId="'nav-hidden-' + item.id"></p-checkbox>
                    Hide from navigation
                  </label>
                </li>
              </ul>
              <p-button label="Save Navigation" @click="saveNav"></p-button>
            </template>
          </p-card>
        </aside>

        <div id="gjs"></div>
      </div>
    </div>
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
  .component('p-checkbox', pv.Checkbox || pv.checkbox)
  .mount('#app');
