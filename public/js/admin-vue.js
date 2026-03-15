const { createApp, ref, onMounted } = Vue;

const pv = window.PrimeVue || window.primevue || {};
const pvPlugin = pv.Config || (pv.config && pv.config.default) || pv.default || pv.config || null;
const pvThemePreset = window.PrimeUIX?.Themes?.Lara || null;

const app = createApp({
  setup() {
    const userEmail = ref('');
    const forms = ref([]);
    const orders = ref([]);
    const loading = ref(false);
    const error = ref('');
    const success = ref('');

    const formatMoney = (cents, currency = 'USD') =>
      new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(cents || 0) / 100);

    const formatDate = (value) => {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
    };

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

    const loadData = async () => {
      loading.value = true;
      error.value = '';
      success.value = '';
      try {
        const [ordersRes, formsRes] = await Promise.all([
          fetch('/api/admin/orders?limit=100'),
          fetch('/api/admin/forms?limit=100'),
        ]);

        if (!ordersRes.ok || !formsRes.ok) {
          throw new Error('Could not load admin data');
        }

        const [ordersBody, formsBody] = await Promise.all([ordersRes.json(), formsRes.json()]);
        orders.value = ordersBody.orders || [];
        forms.value = formsBody.forms || [];
      } catch (err) {
        error.value = err.message || 'Network error';
      } finally {
        loading.value = false;
      }
    };

    const updateOrderStatus = async (orderId, status) => {
      success.value = '';
      error.value = '';
      try {
        const res = await fetch(`/api/admin/orders/${orderId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body.error || 'Could not update order');
        }

        const target = orders.value.find((order) => order.id === orderId);
        if (target) target.status = status;
        success.value = `Order #${orderId} updated to ${status}`;
      } catch (err) {
        error.value = err.message || 'Network error';
      }
    };

    const logout = async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/';
    };

    onMounted(async () => {
      const ok = await requireAuth();
      if (ok) await loadData();
    });

    return {
      userEmail,
      forms,
      orders,
      loading,
      error,
      success,
      formatMoney,
      formatDate,
      updateOrderStatus,
      loadData,
      logout,
    };
  },
  template: `
    <section class="card prime-shell">
      <p-card>
        <template #title>Admin</template>
        <template #subtitle>Signed in as {{ userEmail }}</template>
        <template #content>
          <div class="stack">
            <div class="row between mobile-stack">
              <div class="row mobile-stack">
                <a href="/dashboard.html" class="ghost-link">Back to projects</a>
                <p-button label="Refresh" icon="pi pi-refresh" severity="secondary" @click="loadData"></p-button>
              </div>
              <p-button label="Log out" severity="secondary" outlined @click="logout"></p-button>
            </div>

            <p-message v-if="error" severity="error" :closable="false">{{ error }}</p-message>
            <p-message v-if="success" severity="success" :closable="false">{{ success }}</p-message>
            <p v-if="loading" class="muted">Loading data...</p>

            <div class="stack">
              <h2>Orders</h2>
              <p v-if="!orders.length" class="muted">No orders yet.</p>
              <div v-for="order in orders" :key="order.id" class="project-item">
                <div class="row between mobile-stack">
                  <strong>Order #{{ order.id }} • {{ order.status }}</strong>
                  <small class="muted">{{ formatDate(order.createdAt) }}</small>
                </div>
                <p class="muted">{{ order.customerName }} • {{ order.customerEmail }}</p>
                <p class="muted">Total: {{ formatMoney(order.totalCents, order.currency) }}</p>
                <ul class="project-list" style="margin:0;">
                  <li v-for="(item, idx) in order.items" :key="order.id + '-' + idx" class="muted">
                    {{ item.name }} x {{ item.qty }} @ {{ formatMoney(item.priceCents, order.currency) }}
                  </li>
                </ul>
                <div class="row mobile-stack">
                  <p-button label="Pending" size="small" severity="secondary" @click="updateOrderStatus(order.id, 'pending')"></p-button>
                  <p-button label="Paid" size="small" severity="success" @click="updateOrderStatus(order.id, 'paid')"></p-button>
                  <p-button label="Fulfilled" size="small" @click="updateOrderStatus(order.id, 'fulfilled')"></p-button>
                  <p-button label="Cancelled" size="small" severity="danger" @click="updateOrderStatus(order.id, 'cancelled')"></p-button>
                </div>
              </div>
            </div>

            <div class="stack">
              <h2>Form Submissions</h2>
              <p v-if="!forms.length" class="muted">No submissions yet.</p>
              <div v-for="entry in forms" :key="entry.id" class="project-item">
                <div class="row between mobile-stack">
                  <strong>#{{ entry.id }} • {{ entry.type }}</strong>
                  <small class="muted">{{ formatDate(entry.createdAt) }}</small>
                </div>
                <p class="muted"><strong>Name:</strong> {{ entry.payload.name || '-' }}</p>
                <p class="muted"><strong>Email:</strong> {{ entry.payload.email || '-' }}</p>
                <p class="muted"><strong>Subject:</strong> {{ entry.payload.subject || '-' }}</p>
                <p class="muted"><strong>Message:</strong> {{ entry.payload.message || '-' }}</p>
              </div>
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
  .component('p-message', pv.Message || pv.message)
  .mount('#app');
