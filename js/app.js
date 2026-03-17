/* ══════════════════════════════════════════════════════
   APP.JS — Obex Packaging Product Management Dashboard
   ══════════════════════════════════════════════════════ */

'use strict';

// ── State ──
let currentSection   = 'dashboard';
let editingProductId = null;
let viewingProductId = null;
let deleteCallback   = null;
let selectedCategoryColor = '#276F9F';

const PALETTE = [
  '#276F9F','#333366','#FFCC66','#A0DDFF',
  '#38a169','#d69e2e','#e53e3e','#9b59b6',
  '#e67e22','#2ecc71',
];

/* ════════════════════════════════
   NAVIGATION
   ════════════════════════════════ */
function navigate(section) {
  // Hide detail panel when leaving main-products
  if (currentSection === 'main-products' && section !== 'main-products') {
    closeProductDetail();
  }

  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const sectionEl = document.getElementById('section-' + section);
  if (sectionEl) sectionEl.classList.add('active');

  const navEl = document.querySelector(`.nav-item[data-section="${section}"]`);
  if (navEl) navEl.classList.add('active');

  currentSection = section;

  // Reset form if navigating away
  if (section !== 'create-product') {
    editingProductId = null;
    resetProductForm();
  }

  // Refresh data
  switch (section) {
    case 'dashboard':       renderDashboard();       break;
    case 'main-products':   renderMainProducts();    break;
    case 'client-products': renderClientProducts(); break;
    case 'create-product':  prepareProductForm();   break;
    case 'categories':      renderCategories();      break;
    case 'features':        renderFeatures();        break;
  }

  updateNavCounts();
}

/* ════════════════════════════════
   COUNTS & KPIs
   ════════════════════════════════ */
function updateNavCounts() {
  const totalProducts = DB.products.length;
  const totalClients  = new Set(DB.clientProducts.map(cp => cp.client)).size;
  const totalVariants = DB.clientProducts.length;

  document.getElementById('countMainProducts').textContent   = DB.products.length;
  document.getElementById('countClientProducts').textContent = DB.clientProducts.length;
  document.getElementById('countCategories').textContent     = DB.categories.length;
  document.getElementById('countFeatures').textContent       = DB.features.length;

  document.getElementById('sidebarTotalProducts').textContent = totalProducts;
  document.getElementById('sidebarTotalVariants').textContent  = totalVariants;
  document.getElementById('sidebarTotalClients').textContent   = totalClients;

  document.getElementById('kpiMainProducts').textContent   = DB.products.length;
  document.getElementById('kpiVariants').textContent       = DB.clientProducts.length;
  document.getElementById('kpiClientProducts').textContent = DB.clientProducts.length;
  document.getElementById('kpiCategories').textContent     = DB.categories.length;
}

/* ════════════════════════════════
   DASHBOARD
   ════════════════════════════════ */
function renderDashboard() {
  const recent = [...DB.products].slice(-5).reverse();
  renderProductRows('recentProductsBody', recent, true);
}

/* ════════════════════════════════
   MAIN PRODUCTS
   ════════════════════════════════ */
function renderMainProducts(filtered) {
  const list = filtered ?? DB.products;

  // Populate category filter
  const catFilter = document.getElementById('filterCategory');
  const current   = catFilter.value;
  catFilter.innerHTML = '<option value="">All Categories</option>';
  DB.categories.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    if (String(c.id) === current) opt.selected = true;
    catFilter.appendChild(opt);
  });

  renderProductRows('mainProductsBody', list);
}

function renderProductRows(tbodyId, products, compact = false) {
  const tbody = document.getElementById(tbodyId);
  if (!products.length) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><i class="fa-solid fa-box-open"></i><p>No products found.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = products.map(p => {
    const cat  = DB.categories.find(c => c.id === p.categoryId);
    const feats = p.featureIds.map(id => DB.features.find(f => f.id === id)).filter(Boolean);
    const cpCount = DB.clientProducts.filter(cp => cp.productId === p.id).length;
    return `
      <tr class="${viewingProductId === p.id ? 'row-selected' : ''}">
        <td><span class="sku-badge">${esc(p.sku)}</span></td>
        <td><strong>${esc(p.name)}</strong></td>
        <td>
          ${cat ? `<span style="display:inline-flex;align-items:center;gap:5px;">
            <span style="width:8px;height:8px;border-radius:50%;background:${cat.color};flex-shrink:0;"></span>
            ${esc(cat.name)}
          </span>` : '—'}
        </td>
        ${compact ? '' : `<td>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${feats.slice(0,3).map(f => `<span class="feature-tag"><i class="${f.icon}" style="font-size:10px;"></i>${esc(f.name)}</span>`).join('')}
            ${feats.length > 3 ? `<span class="feature-tag">+${feats.length-3}</span>` : ''}
            ${feats.length === 0 ? '<span style="color:var(--gray-300)">—</span>' : ''}
          </div>
        </td>`}
        <td>
          <span style="font-weight:600;color:var(--blue-mid);">${cpCount}</span>
          <span style="color:var(--gray-400);font-size:12px;"> clients</span>
        </td>
        <td><span class="status-badge ${statusClass(p.status)}">${p.status}</span></td>
        <td>
          <div class="table-actions">
            ${!compact ? `<button class="action-btn primary" title="View Detail" onclick="openProductDetail(${p.id})">
              <i class="fa-solid fa-eye"></i>
            </button>` : ''}
            <button class="action-btn" title="Edit" onclick="openEditProduct(${p.id})">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button class="action-btn danger" title="Delete" onclick="confirmDeleteProduct(${p.id})">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function filterMainProducts() {
  const query  = document.getElementById('searchMainProducts').value.toLowerCase();
  const catId  = document.getElementById('filterCategory').value;
  const status = document.getElementById('filterStatus').value;

  const filtered = DB.products.filter(p => {
    const matchQ = !query || p.sku.toLowerCase().includes(query) || p.name.toLowerCase().includes(query);
    const matchC = !catId || String(p.categoryId) === catId;
    const matchS = !status || p.status === status;
    return matchQ && matchC && matchS;
  });

  renderMainProducts(filtered);
}

function clearMainFilters() {
  document.getElementById('searchMainProducts').value = '';
  document.getElementById('filterCategory').value     = '';
  document.getElementById('filterStatus').value       = '';
  renderMainProducts();
}

/* ── Product Detail ── */
function openProductDetail(id) {
  const p = DB.products.find(x => x.id === id);
  if (!p) return;

  viewingProductId = id;
  const cat   = DB.categories.find(c => c.id === p.categoryId);
  const feats = p.featureIds.map(fid => DB.features.find(f => f.id === fid)).filter(Boolean);

  document.getElementById('detailProductName').textContent = p.name;
  document.getElementById('detailProductSku').textContent  = p.sku;

  const statusEl = document.getElementById('detailStatus');
  statusEl.textContent = p.status;
  statusEl.className   = 'status-badge ' + statusClass(p.status);

  // Info grid
  document.getElementById('detailInfoGrid').innerHTML = [
    { label: 'Category',    value: cat?.name || '—' },
    { label: 'Unit',        value: p.unit || '—' },
    { label: 'Material',    value: p.material || '—' },
    { label: 'Weight',      value: p.weight ? p.weight + ' g' : '—' },
    { label: 'Dimensions',  value: [p.width, p.height, p.depth].filter(Boolean).join(' × ') + (p.width ? ' mm' : '—') },
    { label: 'Cost Price',  value: p.costPrice ? '$' + p.costPrice.toFixed(2) : '—' },
    { label: 'Sale Price',  value: p.salePrice ? '$' + p.salePrice.toFixed(2) : '—' },
    { label: 'Description', value: p.description || '—' },
  ].map(item => `
    <div class="info-item">
      <div class="info-item-label">${item.label}</div>
      <div class="info-item-value">${esc(String(item.value))}</div>
    </div>
  `).join('');

  // Features
  document.getElementById('detailFeaturesList').innerHTML = feats.length
    ? feats.map(f => `<span class="feature-tag"><i class="${f.icon}"></i>${esc(f.name)}</span>`).join('')
    : `<span style="color:var(--gray-300);font-size:13px;">No features assigned.</span>`;

  // Quantities sub-table
  renderQuantitiesTable(p);

  // Linked client products
  renderLinkedClientProducts(p.id);

  document.getElementById('productDetailPanel').classList.remove('hidden');

  // Highlight row
  renderMainProducts();
}

function renderQuantitiesTable(p) {
  const tbody = document.getElementById('quantitiesBody');
  if (!p.quantities.length) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><i class="fa-solid fa-warehouse"></i><p>No quantities recorded.</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = p.quantities.map(q => `
    <tr>
      <td><strong>${esc(q.warehouse)}</strong></td>
      <td>${esc(q.location || '—')}</td>
      <td><span style="font-weight:700;color:var(--success);">${q.available.toLocaleString()}</span></td>
      <td><span style="color:var(--warning);">${q.reserved.toLocaleString()}</span></td>
      <td><span style="color:var(--blue-mid);">${q.onOrder.toLocaleString()}</span></td>
      <td>${esc(q.unit)}</td>
      <td>
        <div class="table-actions">
          <button class="action-btn danger" title="Remove" onclick="removeQuantity(${p.id}, ${q.id})">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderLinkedClientProducts(productId) {
  const linked = DB.clientProducts.filter(cp => cp.productId === productId);
  const tbody  = document.getElementById('linkedClientProductsBody');
  if (!linked.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fa-solid fa-building-user"></i><p>No client products linked.</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = linked.map(cp => `
    <tr>
      <td><strong>${esc(cp.client)}</strong></td>
      <td><span class="sku-badge">${esc(cp.clientSku)}</span></td>
      <td>${esc(cp.name)}</td>
      <td>${cp.qty.toLocaleString()}</td>
      <td><span class="status-badge ${statusClass(cp.status)}">${cp.status}</span></td>
      <td>
        <div class="table-actions">
          <button class="action-btn" title="View Client" onclick="navigate('client-products')">
            <i class="fa-solid fa-arrow-right"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function closeProductDetail() {
  viewingProductId = null;
  document.getElementById('productDetailPanel').classList.add('hidden');
  renderMainProducts();
}

function editCurrentProduct() {
  if (viewingProductId) openEditProduct(viewingProductId);
}

function deleteCurrentProduct() {
  if (viewingProductId) confirmDeleteProduct(viewingProductId);
}

/* ── Quantity Modal ── */
function openQuantityModal() {
  document.getElementById('quantityModal').classList.remove('hidden');
  document.getElementById('quantityForm').reset();
}

function closeQuantityModal() {
  document.getElementById('quantityModal').classList.add('hidden');
}

function submitQuantityForm(e) {
  e.preventDefault();
  if (!viewingProductId) return;

  const p = DB.products.find(x => x.id === viewingProductId);
  if (!p) return;

  const qty = {
    id:        DB.nextId('quantities'),
    warehouse: document.getElementById('qtyWarehouse').value.trim(),
    location:  document.getElementById('qtyLocation').value.trim(),
    available: parseInt(document.getElementById('qtyAvailable').value) || 0,
    reserved:  parseInt(document.getElementById('qtyReserved').value)  || 0,
    onOrder:   parseInt(document.getElementById('qtyOnOrder').value)   || 0,
    unit:      document.getElementById('qtyUnit').value,
  };

  p.quantities.push(qty);
  closeQuantityModal();
  renderQuantitiesTable(p);
  toast('success', 'Quantity added.');
}

function removeQuantity(productId, qtyId) {
  const p = DB.products.find(x => x.id === productId);
  if (!p) return;
  p.quantities = p.quantities.filter(q => q.id !== qtyId);
  renderQuantitiesTable(p);
  toast('info', 'Quantity removed.');
}

/* ════════════════════════════════
   CLIENT PRODUCTS
   ════════════════════════════════ */
function renderClientProducts(filtered) {
  const list = filtered ?? DB.clientProducts;

  // Populate client filter
  const clientFilter = document.getElementById('filterClient');
  const current      = clientFilter.value;
  const clients      = [...new Set(DB.clientProducts.map(cp => cp.client))].sort();
  clientFilter.innerHTML = '<option value="">All Clients</option>';
  clients.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    if (c === current) opt.selected = true;
    clientFilter.appendChild(opt);
  });

  const tbody = document.getElementById('clientProductsBody');
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><i class="fa-solid fa-building-user"></i><p>No client products found.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(cp => {
    const product = DB.products.find(p => p.id === cp.productId);
    return `
      <tr>
        <td><strong>${esc(cp.client)}</strong></td>
        <td><span class="sku-badge">${esc(cp.clientSku)}</span></td>
        <td>${esc(cp.name)}</td>
        <td>
          ${product
            ? `<span style="display:inline-flex;align-items:center;gap:6px;">
                <span class="sku-badge" style="font-size:10px;">${esc(product.sku)}</span>
                ${esc(product.name)}
              </span>`
            : '—'}
        </td>
        <td><strong>${cp.qty.toLocaleString()}</strong></td>
        <td><span class="status-badge ${statusClass(cp.status)}">${cp.status}</span></td>
        <td>
          <div class="table-actions">
            ${product ? `<button class="action-btn primary" title="View Product" onclick="openProductDetailFromClient(${product.id})">
              <i class="fa-solid fa-cube"></i>
            </button>` : ''}
            <button class="action-btn danger" title="Delete" onclick="confirmDeleteClientProduct(${cp.id})">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function openProductDetailFromClient(productId) {
  navigate('main-products');
  setTimeout(() => openProductDetail(productId), 50);
}

function filterClientProducts() {
  const query  = document.getElementById('searchClientProducts').value.toLowerCase();
  const client = document.getElementById('filterClient').value;
  const status = document.getElementById('filterClientStatus').value;

  const filtered = DB.clientProducts.filter(cp => {
    const matchQ = !query  || cp.name.toLowerCase().includes(query) || cp.clientSku.toLowerCase().includes(query) || cp.client.toLowerCase().includes(query);
    const matchC = !client || cp.client === client;
    const matchS = !status || cp.status === status;
    return matchQ && matchC && matchS;
  });

  renderClientProducts(filtered);
}

function clearClientFilters() {
  document.getElementById('searchClientProducts').value = '';
  document.getElementById('filterClient').value         = '';
  document.getElementById('filterClientStatus').value   = '';
  renderClientProducts();
}

function confirmDeleteClientProduct(id) {
  openDeleteModal(
    'Are you sure you want to delete this client product assignment?',
    () => {
      DB.clientProducts = DB.clientProducts.filter(cp => cp.id !== id);
      renderClientProducts();
      updateNavCounts();
      toast('success', 'Client product deleted.');
    }
  );
}

/* ════════════════════════════════
   PRODUCT FORM (Create / Edit)
   ════════════════════════════════ */
function prepareProductForm() {
  // Populate category select
  const catSel = document.getElementById('fieldCategory');
  catSel.innerHTML = '<option value="">Select category…</option>';
  DB.categories.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    catSel.appendChild(opt);
  });

  // Populate features checklist
  const checkList = document.getElementById('featuresCheckList');
  checkList.innerHTML = DB.features.map(f => `
    <label class="check-item">
      <input type="checkbox" name="feature" value="${f.id}" id="feat-${f.id}" />
      <i class="${f.icon}" style="width:16px;color:var(--blue-mid);"></i>
      <span class="check-item-label">${esc(f.name)}</span>
    </label>
  `).join('');

  if (editingProductId) {
    const p = DB.products.find(x => x.id === editingProductId);
    if (p) fillProductForm(p);
    document.getElementById('formProductTitle').textContent = 'Edit Product';
  } else {
    document.getElementById('formProductTitle').textContent = 'New Product';
  }
}

function fillProductForm(p) {
  document.getElementById('fieldSku').value         = p.sku;
  document.getElementById('fieldStatus').value      = p.status;
  document.getElementById('fieldName').value        = p.name;
  document.getElementById('fieldDescription').value = p.description || '';
  document.getElementById('fieldCategory').value    = p.categoryId;
  document.getElementById('fieldUnit').value        = p.unit || 'pcs';
  document.getElementById('fieldWidth').value       = p.width || '';
  document.getElementById('fieldHeight').value      = p.height || '';
  document.getElementById('fieldDepth').value       = p.depth || '';
  document.getElementById('fieldWeight').value      = p.weight || '';
  document.getElementById('fieldMaterial').value    = p.material || '';
  document.getElementById('fieldCostPrice').value   = p.costPrice || '';
  document.getElementById('fieldSalePrice').value   = p.salePrice || '';

  // Check features
  p.featureIds.forEach(id => {
    const cb = document.getElementById('feat-' + id);
    if (cb) cb.checked = true;
  });
}

function resetProductForm() {
  const form = document.getElementById('productForm');
  if (form) form.reset();
}

function submitProductForm(e) {
  e.preventDefault();

  const selectedFeatures = Array.from(
    document.querySelectorAll('input[name="feature"]:checked')
  ).map(cb => parseInt(cb.value));

  const productData = {
    sku:         document.getElementById('fieldSku').value.trim(),
    status:      document.getElementById('fieldStatus').value,
    name:        document.getElementById('fieldName').value.trim(),
    description: document.getElementById('fieldDescription').value.trim(),
    categoryId:  parseInt(document.getElementById('fieldCategory').value),
    unit:        document.getElementById('fieldUnit').value,
    width:       parseFloat(document.getElementById('fieldWidth').value)  || 0,
    height:      parseFloat(document.getElementById('fieldHeight').value) || 0,
    depth:       parseFloat(document.getElementById('fieldDepth').value)  || 0,
    weight:      parseFloat(document.getElementById('fieldWeight').value) || 0,
    material:    document.getElementById('fieldMaterial').value.trim(),
    costPrice:   parseFloat(document.getElementById('fieldCostPrice').value) || 0,
    salePrice:   parseFloat(document.getElementById('fieldSalePrice').value) || 0,
    featureIds:  selectedFeatures,
  };

  if (editingProductId) {
    const idx = DB.products.findIndex(p => p.id === editingProductId);
    if (idx > -1) {
      DB.products[idx] = { ...DB.products[idx], ...productData };
      toast('success', 'Product updated successfully.');
    }
  } else {
    const newProduct = {
      id: DB.nextId('products'),
      quantities: [],
      ...productData,
    };
    DB.products.push(newProduct);
    toast('success', 'Product created successfully.');
  }

  editingProductId = null;
  updateNavCounts();
  navigate('main-products');
}

function openEditProduct(id) {
  editingProductId = id;
  navigate('create-product');
}

function confirmDeleteProduct(id) {
  const p = DB.products.find(x => x.id === id);
  openDeleteModal(
    `Are you sure you want to delete "${p?.name}"? All associated data will be removed.`,
    () => {
      DB.products = DB.products.filter(x => x.id !== id);
      DB.clientProducts = DB.clientProducts.filter(cp => cp.productId !== id);
      closeProductDetail();
      renderMainProducts();
      updateNavCounts();
      toast('success', 'Product deleted.');
    }
  );
}

/* ════════════════════════════════
   CATEGORIES
   ════════════════════════════════ */
function renderCategories(filtered) {
  const list = filtered ?? DB.categories;

  // Count products per category
  DB.categories.forEach(c => {
    c.products = DB.products.filter(p => p.categoryId === c.id).length;
  });

  const tbody = document.getElementById('categoriesBody');
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state"><i class="fa-solid fa-tags"></i><p>No categories found.</p></div></td></tr>`;
  } else {
    tbody.innerHTML = list.map(c => `
      <tr>
        <td>
          <span style="display:inline-flex;align-items:center;gap:8px;">
            <span style="width:12px;height:12px;border-radius:3px;background:${c.color};flex-shrink:0;"></span>
            <strong>${esc(c.name)}</strong>
          </span>
        </td>
        <td style="color:var(--gray-500);">${esc(c.description || '—')}</td>
        <td>
          <span style="font-weight:700;color:var(--navy);">${c.products}</span>
          <span style="color:var(--gray-400);font-size:12px;"> products</span>
        </td>
        <td>
          <div class="table-actions">
            <button class="action-btn" title="Edit" onclick="openCategoryModal(${c.id})">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button class="action-btn danger" title="Delete" onclick="confirmDeleteCategory(${c.id})">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  // Stat bars
  const total = DB.products.length || 1;
  const statsEl = document.getElementById('categoryStats');
  statsEl.innerHTML = DB.categories.map(c => `
    <div class="stat-bar-item">
      <div class="stat-bar-header">
        <span class="stat-bar-name">${esc(c.name)}</span>
        <span class="stat-bar-count">${c.products}</span>
      </div>
      <div class="stat-bar-track">
        <div class="stat-bar-fill" style="width:${(c.products/total*100).toFixed(1)}%;background:${c.color};"></div>
      </div>
    </div>
  `).join('');
}

function filterCategories() {
  const q = document.getElementById('searchCategories').value.toLowerCase();
  renderCategories(DB.categories.filter(c => c.name.toLowerCase().includes(q)));
}

/* ── Category Modal ── */
function openCategoryModal(id) {
  selectedCategoryColor = '#276F9F';
  document.getElementById('categoryModal').classList.remove('hidden');
  document.getElementById('categoryForm').reset();
  document.getElementById('categoryId').value = '';

  // Build colour palette
  const colourEl = document.getElementById('categoryColorOptions');
  colourEl.innerHTML = PALETTE.map(hex => `
    <div class="color-opt ${hex === selectedCategoryColor ? 'selected' : ''}"
         style="background:${hex};"
         data-color="${hex}"
         onclick="selectCategoryColor('${hex}')"></div>
  `).join('');

  if (id) {
    const c = DB.categories.find(x => x.id === id);
    if (c) {
      document.getElementById('categoryModalTitle').textContent = 'Edit Category';
      document.getElementById('categoryId').value              = c.id;
      document.getElementById('categoryName').value            = c.name;
      document.getElementById('categoryDescription').value     = c.description || '';
      selectCategoryColor(c.color);
    }
  } else {
    document.getElementById('categoryModalTitle').textContent = 'New Category';
  }
}

function selectCategoryColor(hex) {
  selectedCategoryColor = hex;
  document.querySelectorAll('.color-opt').forEach(el => {
    el.classList.toggle('selected', el.dataset.color === hex);
  });
}

function closeCategoryModal() {
  document.getElementById('categoryModal').classList.add('hidden');
}

function submitCategoryForm(e) {
  e.preventDefault();
  const id   = document.getElementById('categoryId').value;
  const data = {
    name:        document.getElementById('categoryName').value.trim(),
    description: document.getElementById('categoryDescription').value.trim(),
    color:       selectedCategoryColor,
    products:    0,
  };

  if (id) {
    const idx = DB.categories.findIndex(c => c.id === parseInt(id));
    if (idx > -1) {
      DB.categories[idx] = { ...DB.categories[idx], ...data };
      toast('success', 'Category updated.');
    }
  } else {
    DB.categories.push({ id: DB.nextId('categories'), ...data });
    toast('success', 'Category created.');
  }

  closeCategoryModal();
  renderCategories();
  updateNavCounts();
}

function confirmDeleteCategory(id) {
  const c = DB.categories.find(x => x.id === id);
  const inUse = DB.products.filter(p => p.categoryId === id).length;
  if (inUse) {
    toast('error', `Cannot delete: ${inUse} product(s) use this category.`);
    return;
  }
  openDeleteModal(
    `Delete category "${c?.name}"?`,
    () => {
      DB.categories = DB.categories.filter(x => x.id !== id);
      renderCategories();
      updateNavCounts();
      toast('success', 'Category deleted.');
    }
  );
}

/* ════════════════════════════════
   FEATURES
   ════════════════════════════════ */
function renderFeatures(filtered) {
  const list = filtered ?? DB.features;

  // Count products per feature
  DB.features.forEach(f => {
    f.products = DB.products.filter(p => p.featureIds.includes(f.id)).length;
  });

  const tbody = document.getElementById('featuresBody');
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><i class="fa-solid fa-star"></i><p>No features found.</p></div></td></tr>`;
  } else {
    tbody.innerHTML = list.map(f => `
      <tr>
        <td>
          <span style="display:inline-flex;align-items:center;gap:8px;">
            <i class="${f.icon}" style="color:var(--blue-mid);width:16px;text-align:center;"></i>
            <strong>${esc(f.name)}</strong>
          </span>
        </td>
        <td style="color:var(--gray-500);">${esc(f.description || '—')}</td>
        <td>
          <span style="background:var(--gray-100);padding:3px 10px;border-radius:99px;font-size:11px;font-weight:600;color:var(--gray-500);">
            ${esc(f.type)}
          </span>
        </td>
        <td>
          <span style="font-weight:700;color:var(--navy);">${f.products}</span>
          <span style="color:var(--gray-400);font-size:12px;"> products</span>
        </td>
        <td>
          <div class="table-actions">
            <button class="action-btn" title="Edit" onclick="openFeatureModal(${f.id})">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button class="action-btn danger" title="Delete" onclick="confirmDeleteFeature(${f.id})">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  // Tag cloud
  document.getElementById('featureCloud').innerHTML = DB.features.map(f => `
    <span class="tag-cloud-item">
      <i class="${f.icon}" style="font-size:11px;"></i>
      ${esc(f.name)}
      <span style="opacity:.6;font-size:10px;margin-left:2px;">(${f.products})</span>
    </span>
  `).join('');
}

function filterFeatures() {
  const q = document.getElementById('searchFeatures').value.toLowerCase();
  renderFeatures(DB.features.filter(f => f.name.toLowerCase().includes(q) || f.type.toLowerCase().includes(q)));
}

/* ── Feature Modal ── */
function openFeatureModal(id) {
  document.getElementById('featureModal').classList.remove('hidden');
  document.getElementById('featureForm').reset();
  document.getElementById('featureId').value = '';

  if (id) {
    const f = DB.features.find(x => x.id === id);
    if (f) {
      document.getElementById('featureModalTitle').textContent = 'Edit Feature';
      document.getElementById('featureId').value              = f.id;
      document.getElementById('featureName').value            = f.name;
      document.getElementById('featureType').value            = f.type;
      document.getElementById('featureIcon').value            = f.icon;
      document.getElementById('featureDescription').value     = f.description || '';
    }
  } else {
    document.getElementById('featureModalTitle').textContent = 'New Feature';
  }
}

function closeFeatureModal() {
  document.getElementById('featureModal').classList.add('hidden');
}

function submitFeatureForm(e) {
  e.preventDefault();
  const id   = document.getElementById('featureId').value;
  const data = {
    name:        document.getElementById('featureName').value.trim(),
    type:        document.getElementById('featureType').value,
    icon:        document.getElementById('featureIcon').value.trim() || 'fa-solid fa-star',
    description: document.getElementById('featureDescription').value.trim(),
    products:    0,
  };

  if (id) {
    const idx = DB.features.findIndex(f => f.id === parseInt(id));
    if (idx > -1) {
      DB.features[idx] = { ...DB.features[idx], ...data };
      toast('success', 'Feature updated.');
    }
  } else {
    DB.features.push({ id: DB.nextId('features'), ...data });
    toast('success', 'Feature created.');
  }

  closeFeatureModal();
  renderFeatures();
  updateNavCounts();
}

function confirmDeleteFeature(id) {
  const f = DB.features.find(x => x.id === id);
  const inUse = DB.products.filter(p => p.featureIds.includes(id)).length;
  if (inUse) {
    toast('error', `Cannot delete: ${inUse} product(s) use this feature.`);
    return;
  }
  openDeleteModal(
    `Delete feature "${f?.name}"?`,
    () => {
      DB.features = DB.features.filter(x => x.id !== id);
      renderFeatures();
      updateNavCounts();
      toast('success', 'Feature deleted.');
    }
  );
}

/* ════════════════════════════════
   DELETE MODAL
   ════════════════════════════════ */
function openDeleteModal(message, callback) {
  deleteCallback = callback;
  document.getElementById('deleteMessage').textContent = message;
  document.getElementById('deleteModal').classList.remove('hidden');
  document.getElementById('deleteConfirmBtn').onclick = () => {
    closeDeleteModal();
    callback();
  };
}

function closeDeleteModal() {
  document.getElementById('deleteModal').classList.add('hidden');
  deleteCallback = null;
}

/* ════════════════════════════════
   UTILITIES
   ════════════════════════════════ */
function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function statusClass(status) {
  switch (status) {
    case 'Active':   return 'status-active';
    case 'Inactive': return 'status-inactive';
    case 'Draft':    return 'status-draft';
    default:         return 'status-inactive';
  }
}

function toast(type, message) {
  const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info' };
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i><span>${esc(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

/* ════════════════════════════════
   CLOSE MODALS ON BACKDROP CLICK
   ════════════════════════════════ */
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    closeCategoryModal();
    closeFeatureModal();
    closeQuantityModal();
    closeDeleteModal();
  }
});

/* ════════════════════════════════
   SIDEBAR NAV CLICK
   ════════════════════════════════ */
document.querySelectorAll('.nav-item[data-section]').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    navigate(item.dataset.section);
  });
});

/* ════════════════════════════════
   INIT
   ════════════════════════════════ */
(function init() {
  updateNavCounts();
  renderDashboard();
})();
