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
    const openSidebarSection = ref('');
    const themeSettings = ref({
      primaryColor: '#0f766e',
      accentColor: '#22c55e',
      backgroundColor: '#f8fafc',
      textColor: '#0f172a',
      fontFamily: 'Inter, "Segoe UI", "Helvetica Neue", Arial, sans-serif',
      borderRadius: 10,
    });
    const siteSettings = ref({
      siteName: '',
      faviconUrl: '',
      titleSuffix: '',
      defaultMetaDescription: '',
      analyticsId: '',
      siteLanguage: 'en',
    });
    const globalLayout = ref({
      headerEnabled: true,
      footerEnabled: true,
      headerVariant: 'store',
      footerVariant: 'columns',
      applyOnPublish: true,
    });
    const blogSettings = ref({
      postLayoutStyle: 'grid',
      showAuthor: true,
      showReadTime: true,
      showCategoryTags: true,
    });
    const shopSettings = ref({
      currency: 'USD',
      checkoutMode: 'auto',
      cartBehavior: 'persistent',
      taxNote: '',
      shippingNote: '',
    });
    const formInbox = ref([]);
    const formInboxLoading = ref(false);
    const formInboxError = ref('');
    const defaultThemeSettings = {
      primaryColor: '#0f766e',
      accentColor: '#22c55e',
      backgroundColor: '#f8fafc',
      textColor: '#0f172a',
      fontFamily: 'Inter, "Segoe UI", "Helvetica Neue", Arial, sans-serif',
      borderRadius: 10,
    };
    const defaultSiteSettings = {
      siteName: '',
      faviconUrl: '',
      titleSuffix: '',
      defaultMetaDescription: '',
      analyticsId: '',
      siteLanguage: 'en',
    };
    const defaultGlobalLayout = {
      headerEnabled: true,
      footerEnabled: true,
      headerVariant: 'store',
      footerVariant: 'columns',
      applyOnPublish: true,
    };
    const defaultBlogSettings = {
      postLayoutStyle: 'grid',
      showAuthor: true,
      showReadTime: true,
      showCategoryTags: true,
    };
    const defaultShopSettings = {
      currency: 'USD',
      checkoutMode: 'auto',
      cartBehavior: 'persistent',
      taxNote: '',
      shippingNote: '',
    };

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

    const safeAttr = (value) => String(value || '').replace(/"/g, '&quot;');

    const getThemeCss = () => {
      const t = themeSettings.value;
      const radius = Math.max(0, Number(t.borderRadius || 10));
      return `
body {
  background: ${t.backgroundColor};
  color: ${t.textColor};
  font-family: ${t.fontFamily};
}
a { color: ${t.primaryColor}; }
button, .btn, .button {
  border-radius: ${radius}px;
}
.theme-accent {
  color: ${t.accentColor};
}
      `.trim();
    };

    const getBlogShopCss = () => {
      const blog = blogSettings.value;
      const shop = shopSettings.value;
      const blogListCss =
        blog.postLayoutStyle === 'list'
          ? `.blog-post-grid article{display:flex;align-items:flex-start;gap:12px}.blog-post-grid article img{max-width:190px;flex-shrink:0}`
          : blog.postLayoutStyle === 'magazine'
            ? `.blog-post-grid{grid-template-columns:1.3fr 1fr 1fr !important}.blog-post-grid article:first-child{grid-row:span 2}`
            : '';
      const blogMetaCss = `
.blog-meta-author{display:${blog.showAuthor ? 'inline' : 'none'} !important}
.blog-meta-readtime{display:${blog.showReadTime ? 'inline' : 'none'} !important}
.blog-meta-tags{display:${blog.showCategoryTags ? 'inline-flex' : 'none'} !important}
      `.trim();
      const shopNoteCss = `
.shop-tax-note::after{content:"${safeAttr(shop.taxNote || '')}"}
.shop-shipping-note::after{content:"${safeAttr(shop.shippingNote || '')}"}
      `.trim();
      return `${blogListCss}\n${blogMetaCss}\n${shopNoteCss}`.trim();
    };

    const injectThemeStyleInCanvas = () => {
      if (!editor.value) return;
      const doc = editor.value.Canvas.getDocument();
      if (!doc || !doc.head) return;
      let styleEl = doc.getElementById('builder-theme-style');
      if (!styleEl) {
        styleEl = doc.createElement('style');
        styleEl.id = 'builder-theme-style';
        doc.head.appendChild(styleEl);
      }
      styleEl.textContent = `${getThemeCss()}\n${getBlogShopCss()}`;

      const docBody = doc.body;
      if (docBody) {
        docBody.setAttribute('data-currency', shopSettings.value.currency || 'USD');
        docBody.setAttribute('data-checkout-mode', shopSettings.value.checkoutMode || 'auto');
        docBody.setAttribute('data-cart-behavior', shopSettings.value.cartBehavior || 'persistent');
      }
    };

    const getGlobalHeaderMarkup = () => {
      const siteName = safeAttr(siteSettings.value.siteName || project.value?.name || 'Your Site');
      if (globalLayout.value.headerVariant === 'minimal') {
        return `<header data-global-role="header" style="padding:14px 20px;border-bottom:1px solid #e5e7eb;background:#ffffff;"><strong>${siteName}</strong></header>`;
      }
      return `<header data-global-role="header" style="padding:14px 20px;border-bottom:1px solid #e5e7eb;background:#ffffff;"><div style="max-width:1080px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;gap:12px;"><strong>${siteName}</strong><nav><a href="index.html" style="margin-right:10px;text-decoration:none;color:#0f766e;">Home</a><a href="#" style="margin-right:10px;text-decoration:none;color:#0f766e;">Blog</a><a href="#" style="text-decoration:none;color:#0f766e;">Shop</a></nav></div></header>`;
    };

    const getGlobalFooterMarkup = () => {
      const siteName = safeAttr(siteSettings.value.siteName || project.value?.name || 'Your Site');
      if (globalLayout.value.footerVariant === 'simple') {
        return `<footer data-global-role="footer" style="padding:24px 20px;background:#0f172a;color:#e2e8f0;text-align:center;">${siteName}</footer>`;
      }
      return `<footer data-global-role="footer" style="padding:32px 20px;background:#0f172a;color:#e2e8f0;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:2fr 1fr 1fr;gap:14px;"><div><strong>${siteName}</strong><p style="margin:8px 0 0;color:#93a4bf;">Build, publish, grow.</p></div><div><p style="margin:0 0 6px;">Explore</p><p style="margin:0;color:#93a4bf;">Blog</p><p style="margin:0;color:#93a4bf;">Shop</p></div><div><p style="margin:0 0 6px;">Support</p><p style="margin:0;color:#93a4bf;">Contact</p><p style="margin:0;color:#93a4bf;">Help</p></div></div></footer>`;
    };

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

    const applyThemeSettings = () => {
      injectThemeStyleInCanvas();
      setStatus('Theme updated');
    };

    const applyGlobalLayoutToAllPages = () => {
      if (!editor.value) return;
      const allPages = pageCollection();
      allPages.forEach((page) => {
        const main = page.getMainComponent();
        if (!main) return;
        const children = main.components();
        const removable = [];
        children.forEach((child) => {
          const attrs = child.getAttributes ? child.getAttributes() : {};
          if (attrs && (attrs['data-global-role'] === 'header' || attrs['data-global-role'] === 'footer')) {
            removable.push(child);
          }
        });
        removable.forEach((child) => child.remove());
        if (globalLayout.value.headerEnabled) {
          children.add(getGlobalHeaderMarkup(), { at: 0 });
        }
        if (globalLayout.value.footerEnabled) {
          children.add(getGlobalFooterMarkup());
        }
      });
      setStatus('Global header/footer applied to all pages');
    };

    const resetThemeSettings = () => {
      themeSettings.value = { ...defaultThemeSettings };
      injectThemeStyleInCanvas();
      setStatus('Theme reset to defaults');
    };

    const resetSiteSettings = () => {
      siteSettings.value = {
        ...defaultSiteSettings,
        siteName: project.value?.name || '',
      };
      setStatus('Site settings reset to defaults');
    };

    const resetGlobalLayout = () => {
      globalLayout.value = { ...defaultGlobalLayout };
      setStatus('Header/footer settings reset to defaults');
    };

    const applyBlogSettings = () => {
      injectThemeStyleInCanvas();
      setStatus('Blog settings applied');
    };

    const applyShopSettings = () => {
      injectThemeStyleInCanvas();
      setStatus('Shop settings applied');
    };

    const resetBlogSettings = () => {
      blogSettings.value = { ...defaultBlogSettings };
      injectThemeStyleInCanvas();
      setStatus('Blog settings reset');
    };

    const resetShopSettings = () => {
      shopSettings.value = { ...defaultShopSettings };
      injectThemeStyleInCanvas();
      setStatus('Shop settings reset');
    };

    const loadFormInbox = async () => {
      formInboxLoading.value = true;
      formInboxError.value = '';
      try {
        const res = await fetch('/api/admin/forms?limit=12');
        if (!res.ok) {
          formInboxError.value = 'Could not load form submissions';
          return;
        }
        const body = await res.json().catch(() => ({ forms: [] }));
        formInbox.value = (body.forms || []).map((entry) => ({
          id: entry.id,
          createdAt: entry.createdAt,
          name: entry.payload?.name || '',
          email: entry.payload?.email || '',
          subject: entry.payload?.subject || '',
          message: entry.payload?.message || '',
        }));
      } catch (_err) {
        formInboxError.value = 'Network error while loading inbox';
      } finally {
        formInboxLoading.value = false;
      }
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

      const data = editor.value.getProjectData();
      data.__builderMeta = {
        theme: themeSettings.value,
        site: siteSettings.value,
        globalLayout: globalLayout.value,
        blog: blogSettings.value,
        shop: shopSettings.value,
      };

      const payload = {
        name: siteSettings.value.siteName?.trim() || project.value.name,
        data,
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
        const suffix = String(siteSettings.value.titleSuffix || '').trim();
        const rawMetaTitle = String(page.get('metaTitle') || name).trim();
        const metaTitle = suffix ? `${rawMetaTitle}${suffix}` : rawMetaTitle;
        const defaultMeta = String(siteSettings.value.defaultMetaDescription || '').trim();
        const metaDescription = String(page.get('metaDescription') || '').trim() || defaultMeta;
        const themeCss = `${getThemeCss()}\n${getBlogShopCss()}`;
        let html = editor.value.getHtml({ component });
        if (globalLayout.value.applyOnPublish) {
          if (globalLayout.value.headerEnabled && !html.includes('data-global-role="header"')) {
            html = `${getGlobalHeaderMarkup()}${html}`;
          }
          if (globalLayout.value.footerEnabled && !html.includes('data-global-role="footer"')) {
            html = `${html}${getGlobalFooterMarkup()}`;
          }
        }

        return {
          id,
          name,
          slug: page.get('slug') || id,
          metaTitle,
          metaDescription,
          navLabel: page.get('navLabel') || name,
          navHidden: page.get('navHidden') === true,
          html,
          css: `${themeCss}\n${editor.value.getCss({ component })}`,
        };
      });
    };

    const publishProject = async () => {
      setStatus('Publishing...');
      const pagesPayload = collectPublishPages();
      const res = await fetch(`/api/projects/${projectId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pages: pagesPayload,
          settings: {
            site: siteSettings.value,
            blog: blogSettings.value,
            shop: shopSettings.value,
          },
        }),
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

    const openMoreActions = () => {
      const choice = window.prompt(
        'More actions:\n1. Templates\n2. Blog + Shop Starter\n3. Upload Asset\n4. Back to projects\n\nEnter number'
      );
      const picked = String(choice || '').trim();
      if (picked === '1') {
        chooseTemplate();
      } else if (picked === '2') {
        createBlogShopStarter();
      } else if (picked === '3') {
        triggerUpload();
      } else if (picked === '4') {
        window.location.href = '/dashboard.html';
      }
    };

    const toggleSidebarSection = (section) => {
      openSidebarSection.value = openSidebarSection.value === section ? '' : section;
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

      blockManager.add('blog-post-grid', {
        label: 'Blog Post Grid',
        category: 'Blog',
        content:
          '<section style="padding:56px 32px;background:#fff;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 20px;font-size:32px;">Latest Articles</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px;"><article style="border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;"><img src="https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80" alt="Post cover" style="width:100%;height:150px;object-fit:cover;" /><div style="padding:16px;"><h3 style="margin:0 0 8px;">How to Start an Online Brand</h3><p style="margin:0;color:#6b7280;">Practical steps for your first 90 days.</p></div></article><article style="border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;"><img src="https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80" alt="Post cover" style="width:100%;height:150px;object-fit:cover;" /><div style="padding:16px;"><h3 style="margin:0 0 8px;">SEO for Bloggers</h3><p style="margin:0;color:#6b7280;">Improve rankings without a big budget.</p></div></article><article style="border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;"><img src="https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=900&q=80" alt="Post cover" style="width:100%;height:150px;object-fit:cover;" /><div style="padding:16px;"><h3 style="margin:0 0 8px;">Content Calendar Template</h3><p style="margin:0;color:#6b7280;">Plan posts that convert consistently.</p></div></article></div></div></section>',
      });

      blockManager.add('blog-featured-post', {
        label: 'Featured Post',
        category: 'Blog',
        content:
          '<section style="padding:56px 32px;background:#f8fafc;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:1.2fr 1fr;gap:24px;align-items:center;"><img src="https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1200&q=80" alt="Featured article" style="width:100%;border-radius:14px;min-height:280px;object-fit:cover;" /><article><p style="letter-spacing:.08em;text-transform:uppercase;color:#4f46e5;margin:0 0 8px;">Editor Pick</p><h2 style="margin:0 0 12px;font-size:34px;">The 2026 Playbook for Creator Commerce</h2><p style="color:#4b5563;margin:0 0 16px;">A complete guide to building trust, traffic, and repeat purchases.</p><a href="#" style="display:inline-block;background:#111827;color:#fff;padding:10px 18px;border-radius:9px;text-decoration:none;">Read article</a></article></div></section>',
      });

      blockManager.add('shop-product-grid', {
        label: 'Product Grid',
        category: 'Shop',
        content:
          '<section style="padding:56px 32px;background:#fff;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 18px;font-size:32px;">Shop Best Sellers</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:18px;"><article style="border:1px solid #e5e7eb;border-radius:12px;padding:12px;"><img src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80" alt="Running shoes" style="width:100%;height:160px;object-fit:cover;border-radius:10px;" /><h3 style="margin:10px 0 6px;">Velocity Runner</h3><p style="margin:0 0 10px;color:#6b7280;">$89.00</p><button style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:12px;"><img src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80" alt="T-shirt" style="width:100%;height:160px;object-fit:cover;border-radius:10px;" /><h3 style="margin:10px 0 6px;">Core Tee</h3><p style="margin:0 0 10px;color:#6b7280;">$29.00</p><button style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:12px;"><img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80" alt="Bag" style="width:100%;height:160px;object-fit:cover;border-radius:10px;" /><h3 style="margin:10px 0 6px;">Daypack Pro</h3><p style="margin:0 0 10px;color:#6b7280;">$64.00</p><button style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:12px;"><img src="https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=900&q=80" alt="Headphones" style="width:100%;height:160px;object-fit:cover;border-radius:10px;" /><h3 style="margin:10px 0 6px;">Studio Headset</h3><p style="margin:0 0 10px;color:#6b7280;">$119.00</p><button style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article></div></div></section>',
      });

      blockManager.add('shop-featured-product', {
        label: 'Featured Product',
        category: 'Shop',
        content:
          '<section style="padding:56px 32px;background:#f9fafb;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:center;"><img src="https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=1200&q=80" alt="Featured product" style="width:100%;border-radius:14px;min-height:280px;object-fit:cover;" /><article><p style="letter-spacing:.08em;text-transform:uppercase;color:#0f766e;margin:0 0 8px;">New Arrival</p><h2 style="margin:0 0 10px;font-size:34px;">Summit Trail Jacket</h2><p style="color:#4b5563;margin:0 0 14px;">Weather-resistant shell built for daily wear and weekend climbs.</p><p style="font-size:24px;font-weight:700;margin:0 0 14px;">$149.00</p><button style="background:#0f172a;color:#fff;border:0;padding:10px 18px;border-radius:8px;">Buy now</button></article></div></section>',
      });

      blockManager.add('cart-summary', {
        label: 'Cart Summary',
        category: 'Shop',
        content:
          '<section style="padding:56px 32px;background:#fff;"><div style="max-width:760px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;padding:20px;"><h2 style="margin:0 0 14px;">Your Cart</h2><div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e5e7eb;"><span>Core Tee x1</span><strong>$29.00</strong></div><div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e5e7eb;"><span>Daypack Pro x1</span><strong>$64.00</strong></div><div style="display:flex;justify-content:space-between;padding:14px 0 10px;font-size:20px;"><strong>Total</strong><strong>$93.00</strong></div><button style="width:100%;background:#111827;color:#fff;border:0;padding:12px 16px;border-radius:8px;">Checkout</button></div></section>',
      });

      blockManager.add('newsletter-signup', {
        label: 'Newsletter Signup',
        category: 'Marketing',
        content:
          '<section style="padding:56px 32px;background:#111827;color:#fff;"><div style="max-width:900px;margin:0 auto;text-align:center;"><h2 style="margin:0 0 10px;font-size:34px;">Get new posts and offers weekly</h2><p style="margin:0 0 16px;color:#d1d5db;">One newsletter for blog insights and shop launches.</p><form style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;"><input type="email" placeholder="Enter your email" style="padding:12px 14px;border-radius:8px;border:1px solid #374151;min-width:260px;" /><button type="button" style="padding:12px 18px;border:0;border-radius:8px;background:#22c55e;color:#052e16;font-weight:600;">Subscribe</button></form></div></section>',
      });

      blockManager.add('testimonials', {
        label: 'Testimonials',
        category: 'Marketing',
        content:
          '<section style="padding:56px 32px;background:#f8fafc;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 20px;font-size:32px;">What customers say</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;"><blockquote style="margin:0;border:1px solid #e5e7eb;background:#fff;padding:16px;border-radius:12px;"><p style="margin:0 0 8px;">The articles are practical and the products are top quality.</p><cite style="color:#6b7280;">Alyssa P.</cite></blockquote><blockquote style="margin:0;border:1px solid #e5e7eb;background:#fff;padding:16px;border-radius:12px;"><p style="margin:0 0 8px;">Finally a blog+shop combo that feels coherent.</p><cite style="color:#6b7280;">Marco R.</cite></blockquote><blockquote style="margin:0;border:1px solid #e5e7eb;background:#fff;padding:16px;border-radius:12px;"><p style="margin:0 0 8px;">I used these sections to launch in one weekend.</p><cite style="color:#6b7280;">Dana W.</cite></blockquote></div></div></section>',
      });

      blockManager.add('announcement-bar', {
        label: 'Announcement Bar',
        category: 'Marketing',
        content:
          '<section style="padding:10px 16px;background:#111827;color:#fff;text-align:center;"><p style="margin:0;font-size:14px;">Free shipping over $75. New spring collection just dropped.</p></section>',
      });

      blockManager.add('feature-columns', {
        label: 'Feature Columns',
        category: 'Marketing',
        content:
          '<section style="padding:56px 32px;background:#fff;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 16px;font-size:32px;">Why choose us</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;"><article style="border:1px solid #e5e7eb;border-radius:12px;padding:16px;"><h3 style="margin:0 0 8px;">Fast setup</h3><p style="margin:0;color:#6b7280;">Launch pages in hours, not weeks.</p></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:16px;"><h3 style="margin:0 0 8px;">SEO ready</h3><p style="margin:0;color:#6b7280;">Per-page title and meta support built in.</p></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:16px;"><h3 style="margin:0 0 8px;">Publish instantly</h3><p style="margin:0;color:#6b7280;">One-click static publish for all pages.</p></article></div></div></section>',
      });

      blockManager.add('stats-strip', {
        label: 'Stats Strip',
        category: 'Marketing',
        content:
          '<section style="padding:42px 24px;background:#0f172a;color:#fff;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;"><div style="text-align:center;"><p style="margin:0;font-size:34px;font-weight:700;">35k</p><p style="margin:4px 0 0;color:#cbd5e1;">Monthly readers</p></div><div style="text-align:center;"><p style="margin:0;font-size:34px;font-weight:700;">4.9/5</p><p style="margin:4px 0 0;color:#cbd5e1;">Average rating</p></div><div style="text-align:center;"><p style="margin:0;font-size:34px;font-weight:700;">1,200+</p><p style="margin:4px 0 0;color:#cbd5e1;">Orders shipped</p></div><div style="text-align:center;"><p style="margin:0;font-size:34px;font-weight:700;">62%</p><p style="margin:4px 0 0;color:#cbd5e1;">Repeat customers</p></div></div></section>',
      });

      blockManager.add('faq-section', {
        label: 'FAQ',
        category: 'Marketing',
        content:
          '<section style="padding:56px 32px;background:#f8fafc;"><div style="max-width:900px;margin:0 auto;"><h2 style="margin:0 0 16px;font-size:32px;">Frequently asked questions</h2><details style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;margin-bottom:10px;"><summary style="cursor:pointer;font-weight:600;">How long does shipping take?</summary><p style="margin:10px 0 0;color:#4b5563;">Standard shipping usually takes 3-6 business days.</p></details><details style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;margin-bottom:10px;"><summary style="cursor:pointer;font-weight:600;">Can I return products?</summary><p style="margin:10px 0 0;color:#4b5563;">Yes, returns are accepted within 30 days in original condition.</p></details><details style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;"><summary style="cursor:pointer;font-weight:600;">Do you offer wholesale pricing?</summary><p style="margin:10px 0 0;color:#4b5563;">Contact us on the contact page for partnership and wholesale options.</p></details></div></section>',
      });

      blockManager.add('team-grid', {
        label: 'Team Grid',
        category: 'Content',
        content:
          '<section style="padding:56px 32px;background:#fff;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 16px;font-size:32px;">Meet the team</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;"><article style="border:1px solid #e5e7eb;border-radius:12px;padding:14px;"><img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=80" alt="Team member" style="width:100%;height:170px;object-fit:cover;border-radius:10px;" /><h3 style="margin:10px 0 4px;">Nina Lee</h3><p style="margin:0;color:#6b7280;">Editor-in-Chief</p></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:14px;"><img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80" alt="Team member" style="width:100%;height:170px;object-fit:cover;border-radius:10px;" /><h3 style="margin:10px 0 4px;">Jules Carter</h3><p style="margin:0;color:#6b7280;">Product Lead</p></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:14px;"><img src="https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=600&q=80" alt="Team member" style="width:100%;height:170px;object-fit:cover;border-radius:10px;" /><h3 style="margin:10px 0 4px;">Mara Diaz</h3><p style="margin:0;color:#6b7280;">Community Manager</p></article></div></div></section>',
      });

      blockManager.add('logo-cloud', {
        label: 'Logo Cloud',
        category: 'Marketing',
        content:
          '<section style="padding:38px 24px;background:#fff;"><div style="max-width:980px;margin:0 auto;text-align:center;"><p style="margin:0 0 14px;color:#6b7280;">Trusted by creators and brands</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;"><div style="border:1px dashed #cbd5e1;border-radius:8px;padding:10px;">Brand One</div><div style="border:1px dashed #cbd5e1;border-radius:8px;padding:10px;">Brand Two</div><div style="border:1px dashed #cbd5e1;border-radius:8px;padding:10px;">Brand Three</div><div style="border:1px dashed #cbd5e1;border-radius:8px;padding:10px;">Brand Four</div><div style="border:1px dashed #cbd5e1;border-radius:8px;padding:10px;">Brand Five</div></div></div></section>',
      });

      blockManager.add('image-gallery', {
        label: 'Image Gallery',
        category: 'Content',
        content:
          '<section style="padding:56px 32px;background:#f8fafc;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 16px;font-size:32px;">Gallery</h2><div style="display:grid;grid-template-columns:repeat(12,1fr);gap:12px;"><img src="https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=700&q=80" alt="Gallery image" style="grid-column:span 6;width:100%;height:180px;object-fit:cover;border-radius:10px;" /><img src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=700&q=80" alt="Gallery image" style="grid-column:span 6;width:100%;height:180px;object-fit:cover;border-radius:10px;" /><img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=80" alt="Gallery image" style="grid-column:span 4;width:100%;height:150px;object-fit:cover;border-radius:10px;" /><img src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=700&q=80" alt="Gallery image" style="grid-column:span 4;width:100%;height:150px;object-fit:cover;border-radius:10px;" /><img src="https://images.unsplash.com/photo-1511556532299-8f662fc26c06?auto=format&fit=crop&w=700&q=80" alt="Gallery image" style="grid-column:span 4;width:100%;height:150px;object-fit:cover;border-radius:10px;" /></div></div></section>',
      });

      blockManager.add('blog-sidebar-layout', {
        label: 'Blog + Sidebar',
        category: 'Blog',
        content:
          '<section style="padding:56px 32px;background:#fff;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:2fr 1fr;gap:18px;"><article style="border:1px solid #e5e7eb;border-radius:12px;padding:16px;"><h2 style="margin:0 0 10px;font-size:32px;">Article Title</h2><p style="margin:0 0 10px;color:#6b7280;">March 2026 • 8 min read</p><p style="margin:0;color:#4b5563;">Start writing your long-form content here. This area works for tutorials, case studies, and guides.</p></article><aside style="border:1px solid #e5e7eb;border-radius:12px;padding:16px;background:#f8fafc;"><h3 style="margin:0 0 8px;">Sidebar</h3><ul style="margin:0;padding-left:18px;color:#4b5563;"><li>Popular posts</li><li>Categories</li><li>Newsletter CTA</li></ul></aside></div></section>',
      });

      blockManager.add('shop-categories', {
        label: 'Shop Categories',
        category: 'Shop',
        content:
          '<section style="padding:56px 32px;background:#fff;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 16px;font-size:32px;">Shop by category</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;"><a href="#" style="display:block;padding:20px;border:1px solid #e5e7eb;border-radius:10px;text-decoration:none;color:#0f172a;background:#f8fafc;">Apparel</a><a href="#" style="display:block;padding:20px;border:1px solid #e5e7eb;border-radius:10px;text-decoration:none;color:#0f172a;background:#f8fafc;">Accessories</a><a href="#" style="display:block;padding:20px;border:1px solid #e5e7eb;border-radius:10px;text-decoration:none;color:#0f172a;background:#f8fafc;">Tech</a><a href="#" style="display:block;padding:20px;border:1px solid #e5e7eb;border-radius:10px;text-decoration:none;color:#0f172a;background:#f8fafc;">Bundles</a><a href="#" style="display:block;padding:20px;border:1px solid #e5e7eb;border-radius:10px;text-decoration:none;color:#0f172a;background:#f8fafc;">Gift Cards</a></div></div></section>',
      });

      blockManager.add('footer-links', {
        label: 'Footer',
        category: 'Layout',
        content:
          '<footer style="padding:36px 24px;background:#0f172a;color:#fff;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:2fr 1fr 1fr;gap:20px;"><div><h3 style="margin:0 0 8px;">Your Brand</h3><p style="margin:0;color:#cbd5e1;">Stories and products for modern creators.</p></div><div><p style="margin:0 0 8px;font-weight:700;">Explore</p><ul style="margin:0;padding-left:18px;color:#cbd5e1;"><li><a href="#" style="color:#cbd5e1;text-decoration:none;">Blog</a></li><li><a href="#" style="color:#cbd5e1;text-decoration:none;">Shop</a></li><li><a href="#" style="color:#cbd5e1;text-decoration:none;">About</a></li></ul></div><div><p style="margin:0 0 8px;font-weight:700;">Support</p><ul style="margin:0;padding-left:18px;color:#cbd5e1;"><li><a href="#" style="color:#cbd5e1;text-decoration:none;">Contact</a></li><li><a href="#" style="color:#cbd5e1;text-decoration:none;">Shipping</a></li><li><a href="#" style="color:#cbd5e1;text-decoration:none;">Returns</a></li></ul></div></div></footer>',
      });

      blockManager.add('header-nav', {
        label: 'Header Nav',
        category: 'Layout',
        content:
          '<header style="padding:14px 24px;background:#ffffff;border-bottom:1px solid #e5e7eb;position:sticky;top:0;z-index:10;"><div style="max-width:1080px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:16px;"><strong style="font-size:20px;">Your Brand</strong><nav><ul style="list-style:none;display:flex;gap:14px;margin:0;padding:0;"><li><a href="#" style="text-decoration:none;color:#0f172a;">Home</a></li><li><a href="#" style="text-decoration:none;color:#0f172a;">Blog</a></li><li><a href="#" style="text-decoration:none;color:#0f172a;">Shop</a></li><li><a href="#" style="text-decoration:none;color:#0f172a;">Contact</a></li></ul></nav><a href="#" style="text-decoration:none;background:#111827;color:#fff;padding:8px 14px;border-radius:8px;">Get started</a></div></header>',
      });

      blockManager.add('split-hero', {
        label: 'Split Hero',
        category: 'Marketing',
        content:
          '<section style="padding:64px 28px;background:#f8fafc;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:center;"><article><p style="margin:0 0 8px;color:#4f46e5;letter-spacing:.08em;text-transform:uppercase;">New Collection</p><h1 style="margin:0 0 12px;font-size:46px;">Build your brand with content and commerce.</h1><p style="margin:0 0 16px;color:#4b5563;">A flexible layout for your main headline and primary action.</p><div style="display:flex;gap:10px;flex-wrap:wrap;"><a href="#" style="text-decoration:none;background:#111827;color:#fff;padding:10px 16px;border-radius:8px;">Shop now</a><a href="#" style="text-decoration:none;border:1px solid #cbd5e1;color:#0f172a;padding:10px 16px;border-radius:8px;">Read blog</a></div></article><img src="https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1200&q=80" alt="Hero visual" style="width:100%;border-radius:14px;min-height:280px;object-fit:cover;" /></div></section>',
      });

      blockManager.add('cta-banner', {
        label: 'CTA Banner',
        category: 'Conversion',
        content:
          '<section style="padding:28px;background:linear-gradient(135deg,#0f172a,#1d4ed8);color:#fff;"><div style="max-width:1080px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;"><div><h2 style="margin:0 0 4px;">Ready to launch?</h2><p style="margin:0;color:#cbd5e1;">Publish your site and start selling today.</p></div><a href="#" style="text-decoration:none;background:#22c55e;color:#052e16;padding:10px 16px;border-radius:8px;font-weight:700;">Start now</a></div></section>',
      });

      blockManager.add('contact-form', {
        label: 'Contact Form',
        category: 'Forms',
        content:
          '<section style="padding:56px 32px;background:#fff;"><div style="max-width:760px;margin:0 auto;"><h2 style="margin:0 0 14px;font-size:34px;">Contact us</h2><form><div style="display:grid;gap:10px;"><input type="text" placeholder="Full name" style="padding:12px;border:1px solid #d1d5db;border-radius:8px;" /><input type="email" placeholder="Email address" style="padding:12px;border:1px solid #d1d5db;border-radius:8px;" /><input type="text" placeholder="Subject" style="padding:12px;border:1px solid #d1d5db;border-radius:8px;" /><textarea rows="5" placeholder="Message" style="padding:12px;border:1px solid #d1d5db;border-radius:8px;"></textarea><button type="button" style="background:#111827;color:#fff;border:0;padding:12px 16px;border-radius:8px;">Send message</button></div></form></div></section>',
      });

      blockManager.add('lead-form-inline', {
        label: 'Lead Form Inline',
        category: 'Forms',
        content:
          '<section style="padding:48px 24px;background:#f8fafc;"><div style="max-width:980px;margin:0 auto;"><h2 style="margin:0 0 10px;text-align:center;">Get a free guide</h2><p style="margin:0 0 14px;text-align:center;color:#6b7280;">Collect emails for newsletter, launch alerts, and offers.</p><form style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;"><input type="text" placeholder="First name" style="padding:11px 12px;border:1px solid #d1d5db;border-radius:8px;min-width:180px;" /><input type="email" placeholder="Email" style="padding:11px 12px;border:1px solid #d1d5db;border-radius:8px;min-width:220px;" /><button type="button" style="border:0;background:#111827;color:#fff;border-radius:8px;padding:11px 16px;">Get access</button></form></div></section>',
      });

      blockManager.add('booking-form', {
        label: 'Booking Form',
        category: 'Forms',
        content:
          '<section style="padding:56px 24px;background:#fff;"><div style="max-width:760px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;padding:18px;"><h2 style="margin:0 0 10px;">Book a consultation</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;"><input type="text" placeholder="Name" style="padding:11px;border:1px solid #d1d5db;border-radius:8px;" /><input type="email" placeholder="Email" style="padding:11px;border:1px solid #d1d5db;border-radius:8px;" /><input type="date" style="padding:11px;border:1px solid #d1d5db;border-radius:8px;" /><select style="padding:11px;border:1px solid #d1d5db;border-radius:8px;"><option>30 min</option><option>45 min</option><option>60 min</option></select></div><textarea rows="4" placeholder="What should we cover?" style="margin-top:10px;width:100%;padding:11px;border:1px solid #d1d5db;border-radius:8px;"></textarea><button type="button" style="margin-top:10px;border:0;background:#0f172a;color:#fff;padding:11px 15px;border-radius:8px;">Request booking</button></div></section>',
      });

      blockManager.add('map-contact', {
        label: 'Map + Contact',
        category: 'Contact',
        content:
          '<section style="padding:56px 24px;background:#f8fafc;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:1.1fr 1fr;gap:18px;"><iframe title="Map" src="https://maps.google.com/maps?q=Auckland&t=&z=12&ie=UTF8&iwloc=&output=embed" style="width:100%;min-height:300px;border:0;border-radius:12px;"></iframe><article style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px;"><h3 style="margin:0 0 10px;">Visit or call</h3><p style="margin:0 0 6px;color:#4b5563;">123 Market Street</p><p style="margin:0 0 6px;color:#4b5563;">Mon-Fri, 9am-5pm</p><p style="margin:0;color:#4b5563;">hello@yourbrand.com</p></article></div></section>',
      });

      blockManager.add('video-section', {
        label: 'Video Section',
        category: 'Media',
        content:
          '<section style="padding:56px 24px;background:#fff;"><div style="max-width:980px;margin:0 auto;"><h2 style="margin:0 0 14px;text-align:center;">Watch our story</h2><div style="position:relative;padding-top:56.25%;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;"><iframe title="Video" src="https://www.youtube.com/embed/dQw4w9WgXcQ" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen></iframe></div></div></section>',
      });

      blockManager.add('social-strip', {
        label: 'Social Links',
        category: 'Media',
        content:
          '<section style="padding:20px;background:#111827;color:#fff;"><div style="max-width:980px;margin:0 auto;display:flex;justify-content:center;gap:10px;flex-wrap:wrap;"><a href="#" style="text-decoration:none;color:#fff;border:1px solid #374151;padding:8px 12px;border-radius:999px;">Instagram</a><a href="#" style="text-decoration:none;color:#fff;border:1px solid #374151;padding:8px 12px;border-radius:999px;">YouTube</a><a href="#" style="text-decoration:none;color:#fff;border:1px solid #374151;padding:8px 12px;border-radius:999px;">TikTok</a><a href="#" style="text-decoration:none;color:#fff;border:1px solid #374151;padding:8px 12px;border-radius:999px;">Pinterest</a></div></section>',
      });

      blockManager.add('pricing-table-3', {
        label: 'Pricing Table',
        category: 'Conversion',
        content:
          '<section style="padding:56px 24px;background:#f8fafc;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 16px;text-align:center;font-size:32px;">Plans</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;"><article style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px;"><h3 style="margin:0 0 8px;">Starter</h3><p style="margin:0 0 8px;font-size:30px;font-weight:700;">$19</p><p style="margin:0 0 10px;color:#6b7280;">For new creators.</p><button style="border:0;background:#111827;color:#fff;padding:10px 14px;border-radius:8px;">Choose</button></article><article style="background:#fff;border:2px solid #2563eb;border-radius:12px;padding:16px;"><h3 style="margin:0 0 8px;">Growth</h3><p style="margin:0 0 8px;font-size:30px;font-weight:700;">$49</p><p style="margin:0 0 10px;color:#6b7280;">Most popular.</p><button style="border:0;background:#2563eb;color:#fff;padding:10px 14px;border-radius:8px;">Choose</button></article><article style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:16px;"><h3 style="margin:0 0 8px;">Pro</h3><p style="margin:0 0 8px;font-size:30px;font-weight:700;">$99</p><p style="margin:0 0 10px;color:#6b7280;">For scaling teams.</p><button style="border:0;background:#111827;color:#fff;padding:10px 14px;border-radius:8px;">Choose</button></article></div></div></section>',
      });

      blockManager.add('countdown-promo', {
        label: 'Countdown Promo',
        category: 'Conversion',
        content:
          '<section style="padding:36px 24px;background:#7f1d1d;color:#fff;text-align:center;"><h2 style="margin:0 0 8px;">Flash Sale Ends Soon</h2><p style="margin:0 0 10px;color:#fecaca;">Use this as a promo strip. Replace with real countdown script if needed.</p><p style="margin:0;font-size:28px;font-weight:700;letter-spacing:.08em;">12 : 34 : 56</p></section>',
      });

      blockManager.add('product-detail', {
        label: 'Product Detail',
        category: 'Shop',
        content:
          '<section style="padding:56px 24px;background:#fff;"><div style="max-width:1080px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:18px;"><img src="https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=1200&q=80" alt="Product detail" style="width:100%;min-height:320px;object-fit:cover;border-radius:12px;" /><article><h2 style="margin:0 0 8px;">Signature Hoodie</h2><p style="margin:0 0 8px;color:#6b7280;">Premium fleece, relaxed fit.</p><p style="margin:0 0 12px;font-size:28px;font-weight:700;">$79.00</p><label style="display:block;margin:0 0 10px;">Size<select style="display:block;margin-top:4px;padding:10px;border:1px solid #d1d5db;border-radius:8px;"><option>Small</option><option>Medium</option><option>Large</option></select></label><button style="border:0;background:#111827;color:#fff;padding:11px 16px;border-radius:8px;">Add to cart</button></article></div></section>',
      });

      blockManager.add('reviews-list', {
        label: 'Reviews',
        category: 'Shop',
        content:
          '<section style="padding:56px 24px;background:#f8fafc;"><div style="max-width:980px;margin:0 auto;"><h2 style="margin:0 0 12px;">Customer reviews</h2><article style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px;margin-bottom:10px;"><p style="margin:0 0 6px;">★★★★★</p><p style="margin:0 0 4px;color:#4b5563;">Great quality and fast delivery.</p><small style="color:#6b7280;">Sam T.</small></article><article style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px;margin-bottom:10px;"><p style="margin:0 0 6px;">★★★★★</p><p style="margin:0 0 4px;color:#4b5563;">Exactly as described, fits perfectly.</p><small style="color:#6b7280;">Jordan M.</small></article><article style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px;"><p style="margin:0 0 6px;">★★★★☆</p><p style="margin:0 0 4px;color:#4b5563;">Looks great, would buy again.</p><small style="color:#6b7280;">Alex R.</small></article></div></section>',
      });

      blockManager.add('tabs-content', {
        label: 'Tabbed Content',
        category: 'Content',
        content:
          '<section style="padding:56px 24px;background:#fff;"><div style="max-width:980px;margin:0 auto;"><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;"><button type="button" style="border:1px solid #2563eb;background:#dbeafe;color:#1e3a8a;padding:8px 12px;border-radius:8px;">Overview</button><button type="button" style="border:1px solid #d1d5db;background:#fff;color:#111827;padding:8px 12px;border-radius:8px;">Specs</button><button type="button" style="border:1px solid #d1d5db;background:#fff;color:#111827;padding:8px 12px;border-radius:8px;">Shipping</button></div><div style="border:1px solid #e5e7eb;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;">Overview</h3><p style="margin:0;color:#4b5563;">This block gives a Wix-like tabbed section look. Replace with JS for interactive tabs if needed.</p></div></div></section>',
      });

      blockManager.add('dynamic-tabs', {
        label: 'Dynamic Tabs',
        category: 'Dynamic',
        content:
          '<section style="padding:56px 24px;background:#fff;"><div style="max-width:980px;margin:0 auto;" data-tabs><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;"><button type="button" data-tab-target="overview" style="border:1px solid #d1d5db;background:#fff;color:#111827;padding:8px 12px;border-radius:8px;">Overview</button><button type="button" data-tab-target="specs" style="border:1px solid #d1d5db;background:#fff;color:#111827;padding:8px 12px;border-radius:8px;">Specs</button><button type="button" data-tab-target="shipping" style="border:1px solid #d1d5db;background:#fff;color:#111827;padding:8px 12px;border-radius:8px;">Shipping</button></div><div data-tab-panel="overview" style="border:1px solid #e5e7eb;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;">Overview</h3><p style="margin:0;color:#4b5563;">This panel is interactive and switches on click.</p></div><div data-tab-panel="specs" style="display:none;border:1px solid #e5e7eb;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;">Specs</h3><p style="margin:0;color:#4b5563;">Add product details, dimensions, and materials.</p></div><div data-tab-panel="shipping" style="display:none;border:1px solid #e5e7eb;border-radius:10px;padding:14px;"><h3 style="margin:0 0 8px;">Shipping</h3><p style="margin:0;color:#4b5563;">Share estimated delivery and returns info.</p></div></div></section>',
      });

      blockManager.add('dynamic-contact-form', {
        label: 'Dynamic Contact Form',
        category: 'Dynamic',
        content:
          '<section style="padding:56px 24px;background:#f8fafc;"><div style="max-width:760px;margin:0 auto;"><h2 style="margin:0 0 14px;">Contact us</h2><form class="js-contact-form"><div style="display:grid;gap:10px;"><input name="name" type="text" placeholder="Full name" required style="padding:12px;border:1px solid #d1d5db;border-radius:8px;" /><input name="email" type="email" placeholder="Email address" required style="padding:12px;border:1px solid #d1d5db;border-radius:8px;" /><input name="subject" type="text" placeholder="Subject" style="padding:12px;border:1px solid #d1d5db;border-radius:8px;" /><textarea name="message" rows="5" placeholder="Message" required style="padding:12px;border:1px solid #d1d5db;border-radius:8px;"></textarea><button type="submit" style="background:#111827;color:#fff;border:0;padding:12px 16px;border-radius:8px;">Send message</button><p class="js-form-status" style="margin:0;font-size:14px;color:#475569;"></p></div></form></div></section>',
      });

      blockManager.add('dynamic-shop-grid', {
        label: 'Dynamic Product Grid',
        category: 'Dynamic',
        content:
          '<section style="padding:56px 24px;background:#fff;"><div style="max-width:1080px;margin:0 auto;"><h2 style="margin:0 0 16px;">Shop Products <span style="font-size:14px;color:#6b7280;">Cart: <strong class="js-cart-count">0</strong></span></h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;"><article style="border:1px solid #e5e7eb;border-radius:12px;padding:12px;"><img src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80" alt="Runner" style="width:100%;height:150px;object-fit:cover;border-radius:8px;" /><h3 style="margin:10px 0 6px;">Velocity Runner</h3><p style="margin:0 0 10px;color:#6b7280;">$89.00</p><button type="button" data-add-to-cart data-product-id="velocity-runner" data-product-name="Velocity Runner" data-product-price="89" style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:12px;"><img src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80" alt="Core Tee" style="width:100%;height:150px;object-fit:cover;border-radius:8px;" /><h3 style="margin:10px 0 6px;">Core Tee</h3><p style="margin:0 0 10px;color:#6b7280;">$29.00</p><button type="button" data-add-to-cart data-product-id="core-tee" data-product-name="Core Tee" data-product-price="29" style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article><article style="border:1px solid #e5e7eb;border-radius:12px;padding:12px;"><img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80" alt="Daypack Pro" style="width:100%;height:150px;object-fit:cover;border-radius:8px;" /><h3 style="margin:10px 0 6px;">Daypack Pro</h3><p style="margin:0 0 10px;color:#6b7280;">$64.00</p><button type="button" data-add-to-cart data-product-id="daypack-pro" data-product-name="Daypack Pro" data-product-price="64" style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article></div></div></section>',
      });

      blockManager.add('dynamic-cart-checkout', {
        label: 'Dynamic Cart + Checkout',
        category: 'Dynamic',
        content:
          '<section style="padding:56px 24px;background:#f8fafc;"><div style="max-width:980px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:16px;"><div class="js-cart" style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px;"><h3 style="margin:0 0 10px;">Your Cart</h3><div class="js-cart-items"></div><p style="margin:10px 0 4px;">Subtotal: <strong class="js-cart-subtotal">$0.00</strong></p><p style="margin:0;">Total: <strong class="js-cart-total">$0.00</strong></p></div><div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px;"><h3 style="margin:0 0 10px;">Checkout</h3><form class="js-checkout-form" data-payment-mode="stripe"><div style="display:grid;gap:10px;"><input name="customerName" type="text" required placeholder="Full name" style="padding:11px;border:1px solid #d1d5db;border-radius:8px;" /><input name="customerEmail" type="email" required placeholder="Email" style="padding:11px;border:1px solid #d1d5db;border-radius:8px;" /><textarea name="notes" rows="3" placeholder="Order notes" style="padding:11px;border:1px solid #d1d5db;border-radius:8px;"></textarea><div style="display:grid;gap:8px;"><button type="submit" data-checkout-mode="stripe" style="background:#111827;color:#fff;border:0;padding:11px 14px;border-radius:8px;">Pay with card</button><button type="submit" data-checkout-mode="capture" style="background:#fff;color:#0f172a;border:1px solid #d1d5db;padding:11px 14px;border-radius:8px;">Place order (manual)</button></div><p class="js-form-status" style="margin:0;font-size:14px;color:#475569;"></p></div></form></div></div></section>',
      });
    };

    const createBlogShopStarter = () => {
      if (!editor.value) return;

      const shouldReset = window.confirm(
        'Create a full Blog + Shop starter site? This will replace current page content.'
      );
      if (!shouldReset) return;

      const starterPages = [
        {
          id: 'home',
          name: 'Home',
          slug: 'home',
          metaTitle: 'Home',
          metaDescription: 'Welcome to our blog and online shop.',
          navLabel: 'Home',
          navHidden: false,
          component:
            '<main><section style="padding:72px 28px;background:#0f172a;color:#fff;"><div style="max-width:1040px;margin:0 auto;"><p style="letter-spacing:.08em;text-transform:uppercase;color:#7dd3fc;">Blog + Shop</p><h1 style="margin:0 0 14px;font-size:52px;">Stories, guides, and products in one website.</h1><p style="font-size:18px;max-width:700px;margin:0 0 18px;color:#cbd5e1;">Use this starter to launch your content and commerce pages quickly. Everything below is editable in the builder.</p><a href=\"#\" style=\"display:inline-block;background:#22c55e;color:#052e16;padding:12px 20px;border-radius:9px;text-decoration:none;font-weight:700;\">Shop now</a></div></section><section style=\"padding:56px 28px;\"><div style=\"max-width:1040px;margin:0 auto;\"><h2 style=\"margin:0 0 18px;font-size:32px;\">Featured Articles</h2><div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;\"><article style=\"border:1px solid #e5e7eb;border-radius:12px;padding:14px;\"><h3 style=\"margin:0 0 8px;\">The Beginner Roadmap</h3><p style=\"margin:0;color:#6b7280;\">A practical getting-started article.</p></article><article style=\"border:1px solid #e5e7eb;border-radius:12px;padding:14px;\"><h3 style=\"margin:0 0 8px;\">How We Pick Products</h3><p style=\"margin:0;color:#6b7280;\">Transparent sourcing and reviews.</p></article><article style=\"border:1px solid #e5e7eb;border-radius:12px;padding:14px;\"><h3 style=\"margin:0 0 8px;\">Seasonal Trends</h3><p style=\"margin:0;color:#6b7280;\">What to stock and what to skip.</p></article></div></div></section></main>',
        },
        {
          id: 'blog',
          name: 'Blog',
          slug: 'blog',
          metaTitle: 'Blog',
          metaDescription: 'Read our latest blog articles and tutorials.',
          navLabel: 'Blog',
          navHidden: false,
          component:
            '<main><section style="padding:56px 28px;background:#fff;"><div style="max-width:1040px;margin:0 auto;"><h1 style="margin:0 0 10px;font-size:44px;">Blog</h1><p style="margin:0 0 20px;color:#6b7280;">Publish regular articles, case studies, and guides.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;"><article style="border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;"><img src="https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80" alt="Post" style="width:100%;height:150px;object-fit:cover;" /><div style="padding:14px;"><h3 style="margin:0 0 8px;">How to Build a Content Engine</h3><p style="margin:0;color:#6b7280;">A repeatable publishing workflow.</p></div></article><article style="border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;"><img src="https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80" alt="Post" style="width:100%;height:150px;object-fit:cover;" /><div style="padding:14px;"><h3 style="margin:0 0 8px;">Keyword Research for 2026</h3><p style="margin:0;color:#6b7280;">Rank with fewer but better articles.</p></div></article><article style="border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;"><img src="https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=900&q=80" alt="Post" style="width:100%;height:150px;object-fit:cover;" /><div style="padding:14px;"><h3 style="margin:0 0 8px;">Email List Growth Tactics</h3><p style="margin:0;color:#6b7280;">Turn readers into subscribers.</p></div></article></div></div></section></main>',
        },
        {
          id: 'shop',
          name: 'Shop',
          slug: 'shop',
          metaTitle: 'Shop',
          metaDescription: 'Browse and buy products from our store.',
          navLabel: 'Shop',
          navHidden: false,
          component:
            '<main><section style="padding:56px 28px;background:#f8fafc;"><div style="max-width:1040px;margin:0 auto;"><h1 style="margin:0 0 10px;font-size:44px;">Shop</h1><p style="margin:0 0 20px;color:#6b7280;">Curated products that match our blog content.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;"><article style="border:1px solid #e5e7eb;border-radius:12px;background:#fff;padding:12px;"><img src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80" alt="Product" style="width:100%;height:150px;object-fit:cover;border-radius:8px;" /><h3 style="margin:10px 0 6px;">Velocity Runner</h3><p style="margin:0 0 10px;color:#6b7280;">$89.00</p><button style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article><article style="border:1px solid #e5e7eb;border-radius:12px;background:#fff;padding:12px;"><img src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80" alt="Product" style="width:100%;height:150px;object-fit:cover;border-radius:8px;" /><h3 style="margin:10px 0 6px;">Core Tee</h3><p style="margin:0 0 10px;color:#6b7280;">$29.00</p><button style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article><article style="border:1px solid #e5e7eb;border-radius:12px;background:#fff;padding:12px;"><img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80" alt="Product" style="width:100%;height:150px;object-fit:cover;border-radius:8px;" /><h3 style="margin:10px 0 6px;">Daypack Pro</h3><p style="margin:0 0 10px;color:#6b7280;">$64.00</p><button style="background:#111827;color:#fff;border:0;padding:9px 14px;border-radius:8px;">Add to cart</button></article></div></div></section></main>',
        },
        {
          id: 'about',
          name: 'About',
          slug: 'about',
          metaTitle: 'About',
          metaDescription: 'Learn about our mission and team.',
          navLabel: 'About',
          navHidden: false,
          component:
            '<main><section style="padding:56px 28px;background:#fff;"><div style="max-width:860px;margin:0 auto;"><h1 style="margin:0 0 12px;font-size:44px;">About Us</h1><p style="margin:0 0 12px;color:#4b5563;">We combine practical writing with products we use every day.</p><p style="margin:0;color:#4b5563;">Edit this page to tell your story, values, and sourcing process.</p></div></section></main>',
        },
        {
          id: 'contact',
          name: 'Contact',
          slug: 'contact',
          metaTitle: 'Contact',
          metaDescription: 'Get in touch with us.',
          navLabel: 'Contact',
          navHidden: false,
          component:
            '<main><section style="padding:56px 28px;background:#f8fafc;"><div style="max-width:760px;margin:0 auto;"><h1 style="margin:0 0 12px;font-size:44px;">Contact</h1><p style="margin:0 0 16px;color:#6b7280;">Questions, partnerships, or support requests.</p><form><div style="display:grid;gap:10px;"><input type="text" placeholder="Your name" style="padding:12px 14px;border:1px solid #d1d5db;border-radius:8px;" /><input type="email" placeholder="Email" style="padding:12px 14px;border:1px solid #d1d5db;border-radius:8px;" /><textarea rows="5" placeholder="Message" style="padding:12px 14px;border:1px solid #d1d5db;border-radius:8px;"></textarea><button type="button" style="background:#111827;color:#fff;border:0;padding:12px 16px;border-radius:8px;">Send message</button></div></form></div></section></main>',
        },
      ];

      editor.value.Pages.getAll().reset(starterPages);
      editor.value.Pages.select('home');
      refreshPages();
      setStatus('Blog + Shop starter site created');
    };

    const openAddElementsPanel = () => {
      if (!editor.value) return;

      if (editor.value.Commands.has('open-blocks')) {
        editor.value.runCommand('open-blocks');
        setStatus('Blocks panel opened. Drag elements into the page.');
        return;
      }

      setStatus('Blocks panel command is not available in this editor', true);
    };

    const collapseGrapesAccordions = () => {
      if (!editor.value) return;

      const styleManager = editor.value.StyleManager;
      const blockManager = editor.value.BlockManager;
      const traitManager = editor.value.TraitManager;

      const sectors = styleManager?.getSectors?.();
      if (sectors?.forEach) {
        sectors.forEach((sector) => sector.set('open', false));
      } else if (sectors?.each) {
        sectors.each((sector) => sector.set('open', false));
      }

      const categories = blockManager?.getCategories?.();
      if (categories?.forEach) {
        categories.forEach((cat) => cat.set('open', false));
      } else if (categories?.each) {
        categories.each((cat) => cat.set('open', false));
      }

      const traitCategories = traitManager?.getCategories?.();
      if (traitCategories?.forEach) {
        traitCategories.forEach((cat) => cat.set('open', false));
      } else if (traitCategories?.each) {
        traitCategories.each((cat) => cat.set('open', false));
      }
    };

    const initEditor = (loadedProject) => {
      let initialData = {};
      try {
        initialData = loadedProject.dataJson ? JSON.parse(loadedProject.dataJson) : {};
      } catch (_err) {
        initialData = {};
      }
      const meta = initialData.__builderMeta || {};
      if (meta.theme) {
        themeSettings.value = { ...themeSettings.value, ...meta.theme };
      }
      if (meta.site) {
        siteSettings.value = { ...siteSettings.value, ...meta.site };
      }
      if (meta.globalLayout) {
        globalLayout.value = { ...globalLayout.value, ...meta.globalLayout };
      }
      if (meta.blog) {
        blogSettings.value = { ...blogSettings.value, ...meta.blog };
      }
      if (meta.shop) {
        shopSettings.value = { ...shopSettings.value, ...meta.shop };
      }
      if (!siteSettings.value.siteName) {
        siteSettings.value.siteName = loadedProject.name || '';
      }

      const plugin = window.grapesjsPresetWebpage;
      editor.value = grapesjs.init({
        container: '#gjs',
        height: 'calc(100vh - 92px)',
        fromElement: false,
        allowScripts: 1,
        storageManager: false,
        projectData: initialData,
        plugins: plugin ? [plugin] : [],
        canvas: {
          scripts: ['/js/site-runtime.js'],
        },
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
      openAddElementsPanel();
      setTimeout(() => injectThemeStyleInCanvas(), 0);
      setTimeout(() => collapseGrapesAccordions(), 0);

      editor.value.on('page', () => refreshPages());
      editor.value.on('load', () => injectThemeStyleInCanvas());
      editor.value.on('load', () => collapseGrapesAccordions());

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
      await loadFormInbox();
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
      themeSettings,
      siteSettings,
      globalLayout,
      blogSettings,
      shopSettings,
      formInbox,
      formInboxLoading,
      formInboxError,
      statusText,
      statusSeverity,
      fileInput,
      openSidebarSection,
      selectPage,
      addPage,
      renamePage,
      deletePage,
      moveSelectedPage,
      saveSeo,
      saveNav,
      applyThemeSettings,
      applyGlobalLayoutToAllPages,
      resetThemeSettings,
      resetSiteSettings,
      resetGlobalLayout,
      applyBlogSettings,
      applyShopSettings,
      resetBlogSettings,
      resetShopSettings,
      loadFormInbox,
      openMoreActions,
      saveProject,
      publishProject,
      chooseTemplate,
      createBlogShopStarter,
      openAddElementsPanel,
      toggleSidebarSection,
      triggerUpload,
      uploadAsset,
    };
  },
  template: `
    <div class="editor-root">
      <header class="editor-topbar prime-bar">
        <div class="editor-branding">
          <div class="row">
            <strong>{{ project ? project.name : 'Loading...' }}</strong>
            <p-tag value="CMS Editor" severity="success"></p-tag>
          </div>
        </div>
        <div class="row wrap-row">
          <p-button label="Add" icon="pi pi-plus-circle" severity="success" @click="openAddElementsPanel"></p-button>
          <p-button label="Save" icon="pi pi-save" severity="secondary" @click="saveProject(false)"></p-button>
          <p-button label="Publish" icon="pi pi-send" severity="success" @click="publishProject"></p-button>
          <p-button label="More" icon="pi pi-ellipsis-h" severity="secondary" outlined @click="openMoreActions"></p-button>
          <input ref="fileInput" type="file" accept="image/*" style="display:none" @change="uploadAsset" />
        </div>
      </header>

      <div class="status-wrap" v-if="statusText">
        <p-message :severity="statusSeverity" :closable="false">{{ statusText }}</p-message>
      </div>

      <div class="editor-layout">
        <aside class="pages-sidebar">
          <section class="sidebar-group" :class="{ open: openSidebarSection === 'pages' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('pages')">
              <span>Pages</span>
              <small>Choose and manage pages</small>
              <i class="pi" :class="openSidebarSection === 'pages' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'pages'">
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
            </div>
          </section>

          <section class="sidebar-group" :class="{ open: openSidebarSection === 'seo' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('seo')">
              <span>Page SEO</span>
              <small>Search title, slug, and description</small>
              <i class="pi" :class="openSidebarSection === 'seo' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'seo'">
              <p class="sidebar-hint" v-if="selectedPageData">
                Editing: <strong>{{ selectedPageData.name }}</strong>
              </p>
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
            </div>
          </section>

          <section class="sidebar-group" :class="{ open: openSidebarSection === 'nav' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('nav')">
              <span>Navigation</span>
              <small>Menu labels and visibility</small>
              <i class="pi" :class="openSidebarSection === 'nav' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'nav'">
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
            </div>
          </section>

          <section class="sidebar-group" :class="{ open: openSidebarSection === 'theme' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('theme')">
              <span>Theme</span>
              <small>Global colors, font, and radius</small>
              <i class="pi" :class="openSidebarSection === 'theme' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'theme'">
              <div class="settings-grid">
                <label>Primary Color <input type="color" v-model="themeSettings.primaryColor" /></label>
                <label>Accent Color <input type="color" v-model="themeSettings.accentColor" /></label>
                <label>Background <input type="color" v-model="themeSettings.backgroundColor" /></label>
                <label>Text Color <input type="color" v-model="themeSettings.textColor" /></label>
                <label>Font Family
                  <p-inputtext v-model="themeSettings.fontFamily" placeholder="Segoe UI, Inter, sans-serif"></p-inputtext>
                </label>
                <label>Radius {{ themeSettings.borderRadius }}px
                  <input type="range" min="0" max="24" v-model.number="themeSettings.borderRadius" />
                </label>
                <div class="settings-actions">
                  <p-button label="Apply Theme" @click="applyThemeSettings"></p-button>
                  <p-button label="Reset" severity="secondary" outlined @click="resetThemeSettings"></p-button>
                </div>
              </div>
            </div>
          </section>

          <section class="sidebar-group" :class="{ open: openSidebarSection === 'settings' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('settings')">
              <span>Site Settings</span>
              <small>Name, favicon, SEO defaults, analytics</small>
              <i class="pi" :class="openSidebarSection === 'settings' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'settings'">
              <div class="settings-grid">
                <label>Site Name
                  <p-inputtext v-model="siteSettings.siteName" placeholder="My Site"></p-inputtext>
                </label>
                <label>Favicon URL
                  <p-inputtext v-model="siteSettings.faviconUrl" placeholder="https://.../favicon.ico"></p-inputtext>
                </label>
                <label>Title Suffix
                  <p-inputtext v-model="siteSettings.titleSuffix" placeholder=" | My Brand"></p-inputtext>
                </label>
                <label>Default Meta Description
                  <textarea v-model="siteSettings.defaultMetaDescription" rows="3" placeholder="Default SEO description"></textarea>
                </label>
                <label>Google Analytics ID
                  <p-inputtext v-model="siteSettings.analyticsId" placeholder="G-XXXXXXXXXX"></p-inputtext>
                </label>
                <label>Language
                  <select v-model="siteSettings.siteLanguage">
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                  </select>
                </label>
                <div class="settings-actions">
                  <p-button label="Reset" severity="secondary" outlined @click="resetSiteSettings"></p-button>
                </div>
              </div>
            </div>
          </section>

          <section class="sidebar-group" :class="{ open: openSidebarSection === 'global' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('global')">
              <span>Header/Footer</span>
              <small>Global layout applied across pages</small>
              <i class="pi" :class="openSidebarSection === 'global' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'global'">
              <div class="settings-grid">
                <label class="toggle-row"><input type="checkbox" v-model="globalLayout.headerEnabled" /> Enable Global Header</label>
                <label class="toggle-row"><input type="checkbox" v-model="globalLayout.footerEnabled" /> Enable Global Footer</label>
                <label>Header Variant
                  <select v-model="globalLayout.headerVariant">
                    <option value="store">Store</option>
                    <option value="minimal">Minimal</option>
                  </select>
                </label>
                <label>Footer Variant
                  <select v-model="globalLayout.footerVariant">
                    <option value="columns">Columns</option>
                    <option value="simple">Simple</option>
                  </select>
                </label>
                <label class="toggle-row"><input type="checkbox" v-model="globalLayout.applyOnPublish" /> Auto add on publish</label>
                <div class="settings-actions">
                  <p-button label="Apply To All Pages" @click="applyGlobalLayoutToAllPages"></p-button>
                  <p-button label="Reset" severity="secondary" outlined @click="resetGlobalLayout"></p-button>
                </div>
              </div>
            </div>
          </section>

          <section class="sidebar-group" :class="{ open: openSidebarSection === 'blog' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('blog')">
              <span>Blog Settings</span>
              <small>Layout and post metadata visibility</small>
              <i class="pi" :class="openSidebarSection === 'blog' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'blog'">
              <div class="settings-grid">
                <label>Post Layout Style
                  <select v-model="blogSettings.postLayoutStyle">
                    <option value="grid">Grid</option>
                    <option value="list">List</option>
                    <option value="magazine">Magazine</option>
                  </select>
                </label>
                <label class="toggle-row"><input type="checkbox" v-model="blogSettings.showAuthor" /> Show author</label>
                <label class="toggle-row"><input type="checkbox" v-model="blogSettings.showReadTime" /> Show read time</label>
                <label class="toggle-row"><input type="checkbox" v-model="blogSettings.showCategoryTags" /> Show category/tags</label>
                <div class="settings-actions">
                  <p-button label="Apply Blog Settings" @click="applyBlogSettings"></p-button>
                  <p-button label="Reset" severity="secondary" outlined @click="resetBlogSettings"></p-button>
                </div>
              </div>
            </div>
          </section>

          <section class="sidebar-group" :class="{ open: openSidebarSection === 'shop' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('shop')">
              <span>Shop Settings</span>
              <small>Currency, checkout mode, cart behavior</small>
              <i class="pi" :class="openSidebarSection === 'shop' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'shop'">
              <div class="settings-grid">
                <label>Currency
                  <select v-model="shopSettings.currency">
                    <option value="USD">USD</option>
                    <option value="NZD">NZD</option>
                    <option value="AUD">AUD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </label>
                <label>Checkout Mode
                  <select v-model="shopSettings.checkoutMode">
                    <option value="auto">Auto (buttons decide)</option>
                    <option value="stripe">Stripe only</option>
                    <option value="manual">Manual only</option>
                  </select>
                </label>
                <label>Cart Behavior
                  <select v-model="shopSettings.cartBehavior">
                    <option value="persistent">Persistent (localStorage)</option>
                    <option value="session">Session only</option>
                  </select>
                </label>
                <label>Tax Note
                  <textarea v-model="shopSettings.taxNote" rows="2" placeholder="Tax details shown in store"></textarea>
                </label>
                <label>Shipping Note
                  <textarea v-model="shopSettings.shippingNote" rows="2" placeholder="Shipping policy note"></textarea>
                </label>
                <div class="settings-actions">
                  <p-button label="Apply Shop Settings" @click="applyShopSettings"></p-button>
                  <p-button label="Reset" severity="secondary" outlined @click="resetShopSettings"></p-button>
                </div>
              </div>
            </div>
          </section>

          <section class="sidebar-group" :class="{ open: openSidebarSection === 'inbox' }">
            <p-button type="button" severity="success" class="sidebar-accordion-btn" @click="toggleSidebarSection('inbox')">
              <span>Form Inbox</span>
              <small>Recent form submissions</small>
              <i class="pi" :class="openSidebarSection === 'inbox' ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
            </p-button>
            <div class="sidebar-group-content" v-if="openSidebarSection === 'inbox'">
              <div class="settings-actions">
                <p-button label="Refresh Inbox" icon="pi pi-refresh" severity="secondary" @click="loadFormInbox"></p-button>
              </div>
              <p class="muted-note" v-if="formInboxLoading">Loading submissions...</p>
              <p class="error-note" v-if="formInboxError">{{ formInboxError }}</p>
              <ul class="inbox-list" v-if="!formInboxLoading && formInbox.length">
                <li v-for="item in formInbox" :key="item.id" class="inbox-item">
                  <strong>#{{ item.id }} {{ item.name || 'Unknown' }}</strong>
                  <small>{{ item.email }}</small>
                  <p>{{ item.subject || item.message || 'No message content' }}</p>
                  <small>{{ new Date(item.createdAt).toLocaleString() }}</small>
                </li>
              </ul>
              <p class="muted-note" v-if="!formInboxLoading && !formInbox.length">No submissions yet.</p>
            </div>
          </section>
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
  .component('p-tag', pv.Tag || pv.tag)
  .mount('#app');
