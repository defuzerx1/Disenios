
        `;
    }).join('');
}

window.selectClientColor = function(colorId) {
    document.getElementById('clientColorInput').value = colorId;
    renderColorPicker(colorId);
};

window.openClientModal = function(clientId) {
    const client = clientId ? state.clients.find(c => c.id === clientId) : null;
    document.getElementById('clientModalTitle').textContent = client ? 'Editar Cliente' : 'Nuevo Cliente';
    document.getElementById('clientSubmitBtn').textContent = client ? 'Guardar Cambios' : 'Crear Cliente';
    document.getElementById('clientIdInput').value = client ? client.id : '';
    document.getElementById('clientNameInput').value = client ? client.name : '';
    document.getElementById('clientPhoneInput').value = client ? (client.phone || '') : '';
    const initialColor = client ? (client.color || 'cyan') : 'cyan';
    document.getElementById('clientColorInput').value = initialColor;
    renderColorPicker(initialColor);
    document.getElementById('newClientModal').classList.remove('hidden');
};

window.saveClient = function(e) {
    e.preventDefault();
    const id = document.getElementById('clientIdInput').value;
    const name = document.getElementById('clientNameInput').value.trim();
    const phone = document.getElementById('clientPhoneInput').value.trim();
    const color = document.getElementById('clientColorInput').value || 'cyan';
    if (!name) return;

    if (id) {
        const idx = state.clients.findIndex(c => c.id === id);
        if (idx >= 0) state.clients[idx] = { ...state.clients[idx], name, phone, color };
        showToast('Cliente actualizado');
    } else {
        state.clients.push({ id: 'c_' + Date.now(), name, phone, color });
        showToast('Cliente creado');
    }
    saveState();
    closeModal('newClientModal');
    renderAll();
};

window.askDeleteClient = function(clientId) {
    const client = state.clients.find(c => c.id === clientId);
    if (!client) return;
    pendingDelete = { type: 'client', id: clientId };
    const titleEl = document.getElementById('confirmDeleteTitle');
    const msgEl = document.getElementById('confirmDeleteMessage');
    if (titleEl) titleEl.textContent = 'Eliminar cliente';
    if (msgEl) msgEl.textContent = `¿Eliminar a "${client.name}" y todos sus movimientos asociados?`;
    document.getElementById('confirmDeleteModal').classList.remove('hidden');
};

window.askDeleteTransaction = function(txId) {
    const tx = state.transactions.find(t => t.id === txId);
    if (!tx) return;
    pendingDelete = { type: 'transaction', id: txId };
    const label = tx.type === 'debt' ? (tx.title || 'Diseño') : 'Abono';
    const titleEl = document.getElementById('confirmDeleteTitle');
    const msgEl = document.getElementById('confirmDeleteMessage');
    if (titleEl) titleEl.textContent = 'Eliminar movimiento';
    if (msgEl) msgEl.textContent = `¿Seguro que deseas eliminar "${label}" (${formatUSD(tx.amount)})?`;
    document.getElementById('confirmDeleteModal').classList.remove('hidden');
};

window.toggleDesignStatus = function(txId) {
    const idx = state.transactions.findIndex(t => t.id === txId);
    if (idx < 0) return;
    const current = isDesignCompleted(state.transactions[idx]);
    state.transactions[idx] = {
        ...state.transactions[idx],
        status: current ? 'in_progress' : 'completed'
    };
    saveState();
    renderAll();
    if (activeClientDetailId && !document.getElementById('clientDetailModal').classList.contains('hidden')) {
        openClientDetail(activeClientDetailId);
    }
    showToast(current ? 'Marcado como En proceso' : 'Marcado como Finalizado');
};

function confirmDeleteAction() {
    if (!pendingDelete) return;
    const { type, id } = pendingDelete;
    pendingDelete = null;

    if (type === 'client') {
        const client = state.clients.find(c => c.id === id);
        state.clients = state.clients.filter(c => c.id !== id);
        state.transactions = state.transactions.filter(t => t.clientId !== id);
        saveState();
        closeModal('confirmDeleteModal');
        closeModal('clientDetailModal');
        renderAll();
        showToast(`Cliente "${client ? client.name : ''}" eliminado`);
    } else if (type === 'transaction') {
        state.transactions = state.transactions.filter(x => x.id !== id);
        saveState();
        closeModal('confirmDeleteModal');
        renderAll();
        if (activeClientDetailId && !document.getElementById('clientDetailModal').classList.contains('hidden')) {
            openClientDetail(activeClientDetailId);
        }
        showToast('Movimiento eliminado');
    }
}

// Deudas / Diseños
window.openDebtModal = function(preselectedClientId) {
    if (state.clients.length === 0) {
        showToast('Primero crea un cliente');
        openClientModal();
        return;
    }
    if (state.products.length === 0) {
        showToast('Primero agrega un servicio en el catálogo');
        openTab('products');
        return;
    }
    const cSelect = document.getElementById('debtClientSelect');
    cSelect.innerHTML = state.clients.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if (preselectedClientId) cSelect.value = preselectedClientId;

    const pSelect = document.getElementById('debtProductSelect');
    pSelect.innerHTML = state.products.map(p => `<option value="${p.id}" data-price="${p.price}">${escapeHtml(p.name)} (${formatUSD(p.price)})</option>`).join('');

    document.getElementById('debtQty').value = 1;
    const statusEl = document.getElementById('debtStatus');
    if (statusEl) statusEl.value = 'in_progress';
    document.getElementById('debtNote').value = '';
    updateDebtPrice();
    document.getElementById('debtModal').classList.remove('hidden');
};

window.updateDebtPrice = function() {
    const pSelect = document.getElementById('debtProductSelect');
    const selected = pSelect.options[pSelect.selectedIndex];
    const price = selected ? Number(selected.dataset.price || 0) : 0;
    const qty = Math.max(1, Number(document.getElementById('debtQty').value || 1));
    document.getElementById('debtTotal').value = (price * qty).toFixed(2);
};

window.saveDebt = function(e) {
    e.preventDefault();
    const clientId = document.getElementById('debtClientSelect').value;
    const product = state.products.find(p => p.id === document.getElementById('debtProductSelect').value);
    const qty = Math.max(1, Number(document.getElementById('debtQty').value || 1));
    const total = Math.max(0, Number(document.getElementById('debtTotal').value || 0));
    const note = document.getElementById('debtNote').value.trim();

    const statusEl = document.getElementById('debtStatus');
    const status = statusEl ? statusEl.value : 'in_progress';
    state.transactions.push({
        id: 't_' + Date.now(),
        date: new Date().toISOString().split('T')[0],
        clientId,
        type: 'debt',
        status,
        title: product ? product.name : 'Diseño personalizado',
        qty,
        amount: total,
        note
    });
    saveState();
    closeModal('debtModal');
    renderAll();
    showToast('Diseño registrado');
};

// Abonos
window.openPaymentModal = function(preselectedClientId) {
    if (state.clients.length === 0) {
        showToast('Primero crea un cliente');
        openClientModal();
        return;
    }
    const cSelect = document.getElementById('paymentClientSelect');
    cSelect.innerHTML = state.clients.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if (preselectedClientId) cSelect.value = preselectedClientId;

    document.getElementById('paymentAmount').value = '';
    document.getElementById('paymentModal').classList.remove('hidden');
};

window.savePayment = function(e) {
    e.preventDefault();
    const clientId = document.getElementById('paymentClientSelect').value;
    const amount = Math.max(0.01, Number(document.getElementById('paymentAmount').value || 0));

    state.transactions.push({
        id: 't_' + Date.now(),
        date: new Date().toISOString().split('T')[0],
        clientId,
        type: 'payment',
        title: 'Abono',
        qty: 1,
        amount,
        note: 'Pago Móvil'
    });
    saveState();
    closeModal('paymentModal');
    renderAll();
    showToast('Abono registrado');
};

// Productos
window.openProductModal = function(id) {
    const p = id ? state.products.find(x => x.id === id) : null;
    document.getElementById('productModalTitle').textContent = p ? 'Editar Servicio' : 'Nuevo Servicio';
    document.getElementById('productIdInput').value = p ? p.id : '';
    document.getElementById('productNameInput').value = p ? p.name : '';
    document.getElementById('productCategoryInput').value = p ? p.category : '';
    document.getElementById('productPriceInput').value = p ? p.price : '';
    document.getElementById('productModal').classList.remove('hidden');
};

window.saveProduct = function(e) {
    e.preventDefault();
    const id = document.getElementById('productIdInput').value;
    const name = document.getElementById('productNameInput').value.trim();
    const category = document.getElementById('productCategoryInput').value.trim() || 'General';
    const price = Math.max(0, Number(document.getElementById('productPriceInput').value || 0));
    if (!name) return;

    if (id) {
        const idx = state.products.findIndex(x => x.id === id);
        if (idx >= 0) state.products[idx] = { id, name, category, price };
    } else {
        state.products.push({ id: 'p_' + Date.now(), name, category, price });
    }
    saveState();
    closeModal('productModal');
    renderProducts();
    showToast('Servicio guardado');
};

window.deleteProduct = function(id) {
    state.products = state.products.filter(x => x.id !== id);
    saveState();
    renderProducts();
    showToast('Servicio eliminado');
};

window.deleteTransaction = function(id) {
    state.transactions = state.transactions.filter(x => x.id !== id);
    saveState();
    renderAll();
    showToast('Movimiento eliminado');
};

// Exportar CSV
window.exportToCSV = function() {
    const clientMap = Object.fromEntries(state.clients.map(c => [c.id, c.name]));
    let csv = 'Fecha,Cliente,Tipo,Concepto / Diseno,Cantidad,Monto USD,Nota / Metodo\n';
    state.transactions.forEach(t => {
        const row = [
            t.date,
            `"${(clientMap[t.clientId] || '').replace(/"/g, '""')}"`,
            t.type === 'debt' ? 'Deuda / Diseno' : 'Abono',
            `"${(t.title || '').replace(/"/g, '""')}"`,
            t.qty || 1,
            Number(t.amount || 0).toFixed(2),
            `"${(t.note || '').replace(/"/g, '""')}"`
        ];
        csv += row.join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registro_disenos_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('CSV descargado');
};

// Google Sheets Sync
window.saveSheetsUrl = function() {
    state.sheetsUrl = document.getElementById('sheetsUrlInput').value.trim();
    saveState();
    showToast('URL guardada');
};

window.syncWithGoogleSheets = async function() {
    const url = document.getElementById('sheetsUrlInput').value.trim();
    if (!url) {
        showToast('Pega primero la URL de Apps Script');
        return;
    }
    state.sheetsUrl = url;
    saveState();

    const statusEl = document.getElementById('syncStatus');
    const btn = document.getElementById('btnSyncNow');
    statusEl.classList.remove('hidden');
    statusEl.textContent = 'Sincronizando...';
    statusEl.className = 'text-[11px] text-slate-400 text-center';
    btn.disabled = true;

    const clientMap = Object.fromEntries(state.clients.map(c => [c.id, c.name]));
    const payload = {
        transactions: state.transactions.map(t => ({
            date: t.date,
            clientName: clientMap[t.clientId] || 'Desconocido',
            type: t.type,
            title: t.title,
            qty: t.qty || 1,
            amount: t.amount,
            note: t.note || ''
        }))
    };

    try {
        await fetch(url, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        statusEl.textContent = 'Sincronización enviada a Google Sheets ✔';
        statusEl.className = 'text-[11px] text-emerald-400 text-center';
        showToast('Sincronizado con Sheets');
    } catch (err) {
        statusEl.textContent = 'Error al conectar. Revisa la URL o tu conexión.';
        statusEl.className = 'text-[11px] text-rose-400 text-center';
    } finally {
        btn.disabled = false;
    }
};

window.copyAppsScript = function() {
    const textarea = document.getElementById('appsScriptCode');
    textarea.select();
    try {
        document.execCommand('copy');
        showToast('Código copiado');
    } catch (e) {
        showToast('Selecciona y copia el código manualmente');
    }
};

document.addEventListener('DOMContentLoaded', function() {
    const confirmBtn = document.getElementById('confirmDeleteActionBtn');
    if (confirmBtn) confirmBtn.addEventListener('click', confirmDeleteAction);

    loadState();
    renderAll();
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('./sw.js').catch(function() {});
    });
}
