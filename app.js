(() => {
  'use strict';

  /* ============ KONSTANSOK ============ */
  const PIN_CODE = '2218';
  const STORAGE_KEY = 'fokonyv_data_v1';

  /* ============ ADAT ============ */
  let data = loadData();

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    return { people: [], fixedItems: [] };
  }
  function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function formatFt(n) {
    const rounded = Math.round(n);
    return rounded.toLocaleString('hu-HU') + ' Ft';
  }
  function personBalance(person) {
    return person.tx.reduce((sum, t) => sum + (t.type === 'debt' ? t.amount : -t.amount), 0);
  }
  function initials(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  /* ============ PIN ZÁR ============ */
  const lockScreen = document.getElementById('lockScreen');
  const pinDotsEl = document.getElementById('pinDots');
  const dots = [...pinDotsEl.querySelectorAll('.dot')];
  const hiddenInput = document.getElementById('pinHiddenInput');
  const keypad = document.getElementById('keypad');
  const appEl = document.getElementById('app');

  let pinBuffer = '';

  function refreshDots() {
    dots.forEach((d, i) => d.classList.toggle('filled', i < pinBuffer.length));
  }

  function pressDigit(d) {
    if (pinBuffer.length >= 4) return;
    pinBuffer += d;
    refreshDots();
    if (navigator.vibrate) navigator.vibrate(8);
    if (pinBuffer.length === 4) {
      setTimeout(checkPin, 120);
    }
  }
  function pressDel() {
    pinBuffer = pinBuffer.slice(0, -1);
    refreshDots();
  }
  function checkPin() {
    if (pinBuffer === PIN_CODE) {
      unlockApp();
    } else {
      pinDotsEl.classList.add('shake');
      if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
      setTimeout(() => {
        pinDotsEl.classList.remove('shake');
        pinBuffer = '';
        refreshDots();
      }, 380);
    }
  }
  function unlockApp() {
    lockScreen.style.opacity = '0';
    lockScreen.style.transform = 'scale(1.02)';
    lockScreen.style.transition = 'opacity .25s ease, transform .25s ease';
    setTimeout(() => {
      lockScreen.classList.add('hidden');
      appEl.classList.remove('hidden');
      renderHome();
      goToView('view-home');
    }, 220);
  }
  function lockApp() {
    pinBuffer = '';
    refreshDots();
    lockScreen.style.opacity = '';
    lockScreen.style.transform = '';
    lockScreen.style.transition = '';
    lockScreen.classList.remove('hidden');
    appEl.classList.add('hidden');
  }

  keypad.addEventListener('click', (e) => {
    const btn = e.target.closest('.key');
    if (!btn || btn.classList.contains('key-spacer')) return;
    const key = btn.dataset.key;
    if (key === 'del') pressDel();
    else pressDigit(key);
    hiddenInput.focus({ preventScroll: true });
  });

  // fizikai / rendszer billentyűzet: csak számjegy engedélyezett
  hiddenInput.addEventListener('keydown', (e) => {
    if (/^[0-9]$/.test(e.key)) {
      pressDigit(e.key);
    } else if (e.key === 'Backspace') {
      pressDel();
    }
    e.preventDefault();
  });
  hiddenInput.addEventListener('beforeinput', (e) => {
    // biztosítja, hogy mobil rendszerbillentyűzetről is csak szám kerülhessen be
    if (e.data && !/^[0-9]*$/.test(e.data)) e.preventDefault();
  });
  hiddenInput.addEventListener('input', () => { hiddenInput.value = ''; });
  lockScreen.addEventListener('click', () => hiddenInput.focus({ preventScroll: true }));

  /* ============ NÉZETVÁLTÁS ============ */
  const views = [...document.querySelectorAll('.view')];
  function goToView(id) {
    views.forEach(v => v.classList.toggle('active', v.id === id));
    window.scrollTo(0, 0);
  }

  /* ============ FŐ NÉZET: SZEMÉLYEK ============ */
  const peopleListEl = document.getElementById('peopleList');
  const emptyStateEl = document.getElementById('emptyState');
  const totalOwedEl = document.getElementById('totalOwed');
  const peopleCountLabelEl = document.getElementById('peopleCountLabel');

  function renderHome() {
    const total = data.people.reduce((s, p) => s + personBalance(p), 0);
    totalOwedEl.textContent = formatFt(total);
    const owingCount = data.people.filter(p => personBalance(p) > 0).length;
    peopleCountLabelEl.textContent = owingCount === 0
      ? 'Jelenleg senki sem tartozik'
      : owingCount === 1
        ? '1 fő tartozik jelenleg'
        : `${owingCount} fő tartozik jelenleg`;

    peopleListEl.innerHTML = '';
    const sorted = [...data.people].sort((a, b) => personBalance(b) - personBalance(a));

    if (sorted.length === 0) {
      emptyStateEl.classList.remove('hidden');
    } else {
      emptyStateEl.classList.add('hidden');
      sorted.forEach(p => {
        const bal = personBalance(p);
        const row = document.createElement('div');
        row.className = 'person-row';
        row.innerHTML = `
          <div class="person-avatar">${initials(p.name)}</div>
          <div class="person-info">
            <p class="person-name">${escapeHtml(p.name)}</p>
            <p class="person-sub">${p.tx.length} bejegyzés</p>
          </div>
          <div class="person-balance-tag ${bal === 0 ? 'zero' : ''}">${bal === 0 ? 'Rendezve' : formatFt(bal)}</div>
        `;
        row.addEventListener('click', () => openPerson(p.id));
        peopleListEl.appendChild(row);
      });
    }
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  document.getElementById('btnLock').addEventListener('click', lockApp);
  document.getElementById('btnSettings').addEventListener('click', () => { renderSettings(); goToView('view-settings'); });

  /* ============ ÚJ SZEMÉLY MODAL ============ */
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalPerson = document.getElementById('modalPerson');
  const inputPersonName = document.getElementById('inputPersonName');

  function openModal(modalEl) {
    modalBackdrop.classList.remove('hidden');
    modalEl.classList.remove('hidden');
  }
  function closeModals() {
    modalBackdrop.classList.add('hidden');
    [modalPerson, modalTx, modalFixed].forEach(m => m.classList.add('hidden'));
  }
  modalBackdrop.addEventListener('click', closeModals);

  // FAB gomb dinamikusan a home nézetben - egyszerűbb: gomb a summary alatt? Készítsünk lebegő gombot.
  const fab = document.createElement('button');
  fab.className = 'icon-btn';
  fab.id = 'btnAddPerson';
  fab.setAttribute('aria-label', 'Új személy');
  fab.style.cssText = 'position:fixed;right:22px;bottom:26px;width:56px;height:56px;border-radius:50%;background:linear-gradient(160deg,var(--gold-light),var(--gold));color:#18130a;border:none;box-shadow:0 14px 30px -8px rgba(205,162,80,0.55);z-index:40;font-size:26px;display:flex;align-items:center;justify-content:center;';
  fab.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  document.body.appendChild(fab);
  function syncFabVisibility() {
    const homeActive = document.getElementById('view-home').classList.contains('active') && !appEl.classList.contains('hidden');
    fab.style.display = homeActive ? 'flex' : 'none';
  }
  fab.addEventListener('click', () => {
    inputPersonName.value = '';
    openModal(modalPerson);
    setTimeout(() => inputPersonName.focus(), 200);
  });

  document.getElementById('cancelPerson').addEventListener('click', closeModals);
  document.getElementById('savePerson').addEventListener('click', () => {
    const name = inputPersonName.value.trim();
    if (!name) { inputPersonName.focus(); return; }
    const person = { id: uid(), name, tx: [] };
    data.people.push(person);
    saveData();
    closeModals();
    renderHome();
    showToast('Személy hozzáadva');
  });
  inputPersonName.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('savePerson').click(); });

  /* ============ SZEMÉLY RÉSZLETEK ============ */
  let currentPersonId = null;
  const personNameEl = document.getElementById('personName');
  const personBalanceEl = document.getElementById('personBalance');
  const txListEl = document.getElementById('txList');
  const txEmptyEl = document.getElementById('txEmpty');
  const fixedQuickEl = document.getElementById('fixedQuick');

  function openPerson(id) {
    currentPersonId = id;
    renderPerson();
    goToView('view-person');
    syncFabVisibility();
  }

  function renderPerson() {
    const p = data.people.find(x => x.id === currentPersonId);
    if (!p) { goToView('view-home'); return; }
    personNameEl.textContent = p.name;
    const bal = personBalance(p);
    personBalanceEl.textContent = bal === 0 ? 'Rendezve · 0 Ft' : formatFt(bal);
    personBalanceEl.classList.toggle('zero', bal === 0);

    // fix tételek gyorsgombok
    fixedQuickEl.innerHTML = '';
    if (data.fixedItems.length) {
      data.fixedItems.forEach(fi => {
        const chip = document.createElement('button');
        chip.className = 'fixed-chip';
        chip.innerHTML = `${escapeHtml(fi.name)} <span class="amt">${formatFt(fi.amount)}</span>`;
        chip.addEventListener('click', () => {
          p.tx.unshift({ id: uid(), type: 'debt', amount: fi.amount, note: fi.name, date: new Date().toISOString() });
          saveData();
          renderPerson();
          renderHome();
          showToast(`${fi.name} hozzáadva`);
        });
        fixedQuickEl.appendChild(chip);
      });
    }

    // tranzakciók
    txListEl.innerHTML = '';
    if (p.tx.length === 0) {
      txEmptyEl.classList.remove('hidden');
    } else {
      txEmptyEl.classList.add('hidden');
      const sorted = [...p.tx].sort((a, b) => new Date(b.date) - new Date(a.date));
      sorted.forEach(t => {
        const row = document.createElement('div');
        row.className = 'tx-row';
        const sign = t.type === 'debt' ? '+' : '−';
        row.innerHTML = `
          <div class="tx-icon ${t.type}">${t.type === 'debt' ? '+' : '−'}</div>
          <div class="tx-body">
            <p class="tx-note">${escapeHtml(t.note || (t.type === 'debt' ? 'Tartozás' : 'Visszafizetés'))}</p>
            <p class="tx-date">${formatDate(t.date)}</p>
          </div>
          <div class="tx-amount ${t.type}">${sign} ${formatFt(t.amount)}</div>
          <button class="tx-del" aria-label="Törlés">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
        `;
        row.querySelector('.tx-del').addEventListener('click', (ev) => {
          ev.stopPropagation();
          p.tx = p.tx.filter(x => x.id !== t.id);
          saveData();
          renderPerson();
          renderHome();
        });
        txListEl.appendChild(row);
      });
    }
  }

  document.getElementById('btnBackFromPerson').addEventListener('click', () => { renderHome(); goToView('view-home'); syncFabVisibility(); });
  document.getElementById('btnDeletePerson').addEventListener('click', () => {
    const p = data.people.find(x => x.id === currentPersonId);
    if (!p) return;
    if (confirm(`Biztosan törlöd „${p.name}” minden bejegyzésével együtt?`)) {
      data.people = data.people.filter(x => x.id !== currentPersonId);
      saveData();
      renderHome();
      goToView('view-home');
      syncFabVisibility();
    }
  });

  /* ============ TRANZAKCIÓ MODAL (tartozás / fizetés) ============ */
  const modalTx = document.getElementById('modalTx');
  const txModalTitle = document.getElementById('txModalTitle');
  const inputTxAmount = document.getElementById('inputTxAmount');
  const inputTxNote = document.getElementById('inputTxNote');
  let txType = 'debt';

  function sanitizeNumericInput(el) {
    el.addEventListener('input', () => {
      el.value = el.value.replace(/[^0-9]/g, '');
    });
    el.addEventListener('keydown', (e) => {
      const allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'];
      if (allowed.includes(e.key)) return;
      if (!/^[0-9]$/.test(e.key)) e.preventDefault();
    });
  }
  sanitizeNumericInput(inputTxAmount);

  document.getElementById('btnAddDebt').addEventListener('click', () => {
    txType = 'debt';
    txModalTitle.textContent = 'Tartozás hozzáadása';
    inputTxAmount.value = ''; inputTxNote.value = '';
    openModal(modalTx);
    setTimeout(() => inputTxAmount.focus(), 200);
  });
  document.getElementById('btnAddPayment').addEventListener('click', () => {
    txType = 'payment';
    txModalTitle.textContent = 'Részlet / visszafizetés';
    inputTxAmount.value = ''; inputTxNote.value = '';
    openModal(modalTx);
    setTimeout(() => inputTxAmount.focus(), 200);
  });
  document.getElementById('cancelTx').addEventListener('click', closeModals);
  document.getElementById('saveTx').addEventListener('click', () => {
    const amount = parseInt(inputTxAmount.value, 10);
    if (!amount || amount <= 0) { inputTxAmount.focus(); return; }
    const p = data.people.find(x => x.id === currentPersonId);
    if (!p) return;
    p.tx.unshift({ id: uid(), type: txType, amount, note: inputTxNote.value.trim(), date: new Date().toISOString() });
    saveData();
    closeModals();
    renderPerson();
    renderHome();
    showToast(txType === 'debt' ? 'Tartozás hozzáadva' : 'Visszafizetés rögzítve');
  });

  /* ============ BEÁLLÍTÁSOK / FIX TÉTELEK ============ */
  const fixedListEl = document.getElementById('fixedList');
  const modalFixed = document.getElementById('modalFixed');
  const fixedModalTitle = document.getElementById('fixedModalTitle');
  const inputFixedName = document.getElementById('inputFixedName');
  const inputFixedAmount = document.getElementById('inputFixedAmount');
  sanitizeNumericInput(inputFixedAmount);
  let editingFixedId = null;

  function renderSettings() {
    fixedListEl.innerHTML = '';
    if (data.fixedItems.length === 0) {
      fixedListEl.innerHTML = '<p class="empty-text" style="text-align:center;padding:20px 0;">Még nincs fix tétel felvéve.</p>';
      return;
    }
    data.fixedItems.forEach(fi => {
      const row = document.createElement('div');
      row.className = 'fixed-row';
      row.innerHTML = `
        <span class="fixed-row-name">${escapeHtml(fi.name)}</span>
        <span class="fixed-row-amt">${formatFt(fi.amount)}</span>
        <button class="fixed-row-del" aria-label="Szerkesztés/törlés">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
      `;
      row.addEventListener('click', (e) => {
        if (e.target.closest('.fixed-row-del')) {
          if (confirm(`Törlöd a(z) „${fi.name}” fix tételt?`)) {
            data.fixedItems = data.fixedItems.filter(x => x.id !== fi.id);
            saveData();
            renderSettings();
          }
          return;
        }
        editingFixedId = fi.id;
        fixedModalTitle.textContent = 'Fix tétel szerkesztése';
        inputFixedName.value = fi.name;
        inputFixedAmount.value = fi.amount;
        openModal(modalFixed);
      });
      fixedListEl.appendChild(row);
    });
  }

  document.getElementById('btnAddFixed').addEventListener('click', () => {
    editingFixedId = null;
    fixedModalTitle.textContent = 'Új fix tétel';
    inputFixedName.value = '';
    inputFixedAmount.value = '';
    openModal(modalFixed);
    setTimeout(() => inputFixedName.focus(), 200);
  });
  document.getElementById('cancelFixed').addEventListener('click', closeModals);
  document.getElementById('saveFixed').addEventListener('click', () => {
    const name = inputFixedName.value.trim();
    const amount = parseInt(inputFixedAmount.value, 10);
    if (!name || !amount || amount <= 0) return;
    if (editingFixedId) {
      const fi = data.fixedItems.find(x => x.id === editingFixedId);
      fi.name = name; fi.amount = amount;
    } else {
      data.fixedItems.push({ id: uid(), name, amount });
    }
    saveData();
    closeModals();
    renderSettings();
    showToast('Fix tétel mentve');
  });

  document.getElementById('btnBackFromSettings').addEventListener('click', () => { renderHome(); goToView('view-home'); syncFabVisibility(); });

  /* ============ EXPORT / IMPORT / TÖRLÉS ============ */
  document.getElementById('btnExport').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fokonyv-mentes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
  const importFile = document.getElementById('importFile');
  document.getElementById('btnImport').addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', () => {
    const file = importFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed.people || !parsed.fixedItems) throw new Error('bad format');
        data = parsed;
        saveData();
        renderHome();
        renderSettings();
        showToast('Adatok visszaállítva');
      } catch (e) {
        alert('Nem sikerült beolvasni a fájlt.');
      }
    };
    reader.readAsText(file);
    importFile.value = '';
  });
  document.getElementById('btnWipe').addEventListener('click', () => {
    if (confirm('Biztosan törlöd az összes adatot? Ez nem vonható vissza.')) {
      data = { people: [], fixedItems: [] };
      saveData();
      renderHome();
      renderSettings();
      goToView('view-home');
      showToast('Minden adat törölve');
    }
  });

  /* ============ TOAST ============ */
  let toastTimer = null;
  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 1800);
  }

  /* ============ NÉZETVÁLTÁS FIGYELÉSE A FAB-hoz ============ */
  const homeView = document.getElementById('view-home');
  new MutationObserver(syncFabVisibility).observe(homeView, { attributes: true, attributeFilter: ['class'] });

  /* ============ INDÍTÁS ============ */
  // Az app minden megnyitáskor PIN-t kér, nem jegyzi meg a feloldást.
  setTimeout(() => hiddenInput.focus({ preventScroll: true }), 300);
  syncFabVisibility();

  /* ============ SERVICE WORKER ============ */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
