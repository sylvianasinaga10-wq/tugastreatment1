/* =========================================================
   LOKET LAYANAN MAHASISWA — logic
   Menangani: penyimpanan data (localStorage), validasi form,
   render tabel, pencarian, dan hapus data.
   Data dibagikan antar halaman lewat localStorage sehingga
   index.html (form) dan tabel.html (tabel) tetap sinkron.
   ========================================================= */

const STORAGE_KEY = 'llm_tickets';

/* ---------- Utilitas penyimpanan ---------- */

function getTickets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error('Gagal membaca data dari localStorage:', err);
    return [];
  }
}

function saveTickets(tickets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
}

function nextQueueNumber(tickets) {
  const n = tickets.length + 1;
  return 'L-' + String(n).padStart(3, '0');
}

function formatDate(isoString) {
  const d = new Date(isoString);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric'
  }) + ' ' + d.toLocaleTimeString('id-ID', {
    hour: '2-digit', minute: '2-digit'
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ---------- Toast ---------- */

function showToast(message) {
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  if (!toast) return;
  toastText.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2600);
}

/* =========================================================
   HALAMAN FORM (index.html)
   ========================================================= */

function initFormPage() {
  const form = document.getElementById('serviceForm');
  const queueLabel = document.getElementById('nextQueueNumber');
  const resetBtn = document.getElementById('resetBtn');

  function refreshQueueLabel() {
    queueLabel.textContent = nextQueueNumber(getTickets());
  }

  refreshQueueLabel();

  function setFieldError(fieldName, message) {
    const wrapper = form.querySelector(`[data-field="${fieldName}"]`);
    if (!wrapper) return;
    const errorEl = wrapper.querySelector('.field__error');
    if (message) {
      wrapper.classList.add('has-error');
      errorEl.textContent = message;
    } else {
      wrapper.classList.remove('has-error');
      errorEl.textContent = '';
    }
  }

  function validate(data) {
    let valid = true;

    if (!data.nama.trim()) {
      setFieldError('nama', 'Nama wajib diisi.');
      valid = false;
    } else {
      setFieldError('nama', '');
    }

    if (!data.nim.trim()) {
      setFieldError('nim', 'NIM wajib diisi.');
      valid = false;
    } else if (!/^[0-9A-Za-z-]+$/.test(data.nim.trim())) {
      setFieldError('nim', 'NIM hanya boleh berisi angka/huruf.');
      valid = false;
    } else {
      setFieldError('nim', '');
    }

    if (!data.layanan) {
      setFieldError('layanan', 'Pilih salah satu jenis layanan.');
      valid = false;
    } else {
      setFieldError('layanan', '');
    }

    return valid;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    const data = {
      nama: form.nama.value,
      nim: form.nim.value,
      layanan: form.layanan.value,
      keterangan: form.keterangan.value
    };

    if (!validate(data)) {
      showToast('Periksa kembali data yang ditandai.');
      return;
    }

    const tickets = getTickets();
    const ticket = {
      id: Date.now(),
      queue: nextQueueNumber(tickets),
      nama: data.nama.trim(),
      nim: data.nim.trim(),
      layanan: data.layanan,
      keterangan: data.keterangan.trim(),
      createdAt: new Date().toISOString()
    };

    tickets.push(ticket);
    saveTickets(tickets);

    form.reset();
    refreshQueueLabel();
    showToast(`Tiket ${ticket.queue} berhasil dibuat.`);
  });

  resetBtn.addEventListener('click', function () {
    ['nama', 'nim', 'layanan', 'keterangan'].forEach(f => setFieldError(f, ''));
  });
}

/* =========================================================
   HALAMAN TABEL (tabel.html)
   ========================================================= */

function initTablePage() {
  const tableBody = document.getElementById('tableBody');
  const tableWrap = document.getElementById('tableWrap');
  const emptyState = document.getElementById('emptyState');
  const countPill = document.getElementById('countPill');
  const searchInput = document.getElementById('searchInput');

  function render() {
    const tickets = getTickets().slice().sort((a, b) => b.id - a.id);
    const query = searchInput.value.trim().toLowerCase();

    const filtered = query
      ? tickets.filter(t =>
          t.nama.toLowerCase().includes(query) ||
          t.nim.toLowerCase().includes(query) ||
          t.layanan.toLowerCase().includes(query)
        )
      : tickets;

    countPill.textContent = `${tickets.length} tiket`;

    if (tickets.length === 0) {
      tableWrap.hidden = true;
      emptyState.hidden = false;
      tableBody.innerHTML = '';
      return;
    }

    tableWrap.hidden = false;
    emptyState.hidden = true;

    if (filtered.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; color: var(--slate); padding: 2rem;">
            Tidak ada data yang cocok dengan pencarian.
          </td>
        </tr>`;
      return;
    }

    tableBody.innerHTML = filtered.map(t => `
      <tr data-id="${t.id}">
        <td class="col-queue">${escapeHtml(t.queue)}</td>
        <td>${escapeHtml(t.nama)}</td>
        <td class="col-nim">${escapeHtml(t.nim)}</td>
        <td><span class="badge">${escapeHtml(t.layanan)}</span></td>
        <td>${t.keterangan ? escapeHtml(t.keterangan) : '<span style="color: var(--slate)">&mdash;</span>'}</td>
        <td>${formatDate(t.createdAt)}</td>
        <td><button class="btn btn--danger" data-action="delete" data-id="${t.id}">Hapus</button></td>
      </tr>
    `).join('');
  }

  tableBody.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-action="delete"]');
    if (!btn) return;

    const id = Number(btn.dataset.id);
    const confirmed = confirm('Hapus tiket ini? Tindakan tidak dapat dibatalkan.');
    if (!confirmed) return;

    const tickets = getTickets().filter(t => t.id !== id);
    saveTickets(tickets);
    render();
    showToast('Tiket berhasil dihapus.');
  });

  searchInput.addEventListener('input', render);

  render();
}

/* =========================================================
   Bootstrap: deteksi halaman aktif lalu jalankan logikanya
   ========================================================= */

document.addEventListener('DOMContentLoaded', function () {
  if (document.getElementById('serviceForm')) {
    initFormPage();
  }
  if (document.getElementById('dataTable')) {
    initTablePage();
  }
});
