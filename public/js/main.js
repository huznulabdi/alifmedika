// ============================================================
// KLINIK SEHAT PRIMA - Main JavaScript
// ============================================================

document.addEventListener('DOMContentLoaded', () => {

  // ── Navbar scroll effect ──────────────────────────────────
  const nav = document.getElementById('mainNav');
  if (nav) {
    window.addEventListener('scroll', () => {
      nav.classList.toggle('scrolled', window.scrollY > 20);
    }, { passive: true });
  }

  // ── Mobile nav toggle ─────────────────────────────────────
  const toggle  = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  if (toggle && navMenu) {
    toggle.addEventListener('click', () => {
      navMenu.classList.toggle('open');
      const isOpen = navMenu.classList.contains('open');
      toggle.setAttribute('aria-expanded', isOpen);
    });
    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!nav.contains(e.target)) navMenu.classList.remove('open');
    });
  }

  // ── Flash message auto-dismiss ────────────────────────────
  const flash = document.getElementById('flashMsg');
  if (flash) {
    setTimeout(() => { flash.style.opacity = '0'; setTimeout(() => flash.remove(), 400); }, 5000);
    flash.querySelector('.flash-close')?.addEventListener('click', () => flash.remove());
  }

  // ── Scroll to top ─────────────────────────────────────────
  const scrollBtn = document.getElementById('scrollTop');
  if (scrollBtn) {
    window.addEventListener('scroll', () => {
      scrollBtn.classList.toggle('show', window.scrollY > 400);
    }, { passive: true });
    scrollBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  // ── Counter animation ─────────────────────────────────────
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length > 0) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el     = e.target;
        const target = parseInt(el.dataset.count);
        const suffix = el.dataset.suffix || '';
        let current  = 0;
        const step   = target / 60;
        const timer  = setInterval(() => {
          current += step;
          if (current >= target) { current = target; clearInterval(timer); }
          el.textContent = Math.floor(current).toLocaleString('id') + suffix;
        }, 20);
        observer.unobserve(el);
      });
    }, { threshold: 0.5 });
    counters.forEach(c => observer.observe(c));
  }

  // ── Scroll reveal ─────────────────────────────────────────
  const reveals = document.querySelectorAll('.reveal');
  if (reveals.length > 0) {
    const ro = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('visible'); ro.unobserve(e.target); }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    reveals.forEach(el => ro.observe(el));
  }

  // ── Dynamic doctor schedule on registration form ──────────
  const doctorSelect   = document.getElementById('doctor_id');
  const scheduleSelect = document.getElementById('schedule_id');
  const regDateInput   = document.getElementById('reg_date');
  if (doctorSelect && scheduleSelect) {
    doctorSelect.addEventListener('change', async () => {
      const doctorId = doctorSelect.value;
      scheduleSelect.innerHTML = '<option value="">-- Memuat jadwal... --</option>';
      if (!doctorId) return;
      try {
        const res  = await fetch(`/api/schedules/${doctorId}`);
        const data = await res.json();
        scheduleSelect.innerHTML = '<option value="">-- Pilih Jadwal --</option>';
        data.forEach(s => {
          const opt = document.createElement('option');
          opt.value = s.id;
          opt.textContent = `${s.day_of_week} | ${s.start_time.slice(0,5)}–${s.end_time.slice(0,5)} | ${s.room} (Kuota: ${s.quota})`;
          opt.dataset.day = s.day_of_week;
          scheduleSelect.appendChild(opt);
        });
      } catch { scheduleSelect.innerHTML = '<option value="">Gagal memuat jadwal</option>'; }
    });

    // Validate selected day matches reg_date
    function validateDate() {
      const selOpt = scheduleSelect.options[scheduleSelect.selectedIndex];
      if (!selOpt || !selOpt.dataset.day || !regDateInput.value) return;
      const days  = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
      const dIdx  = new Date(regDateInput.value + 'T00:00:00').getDay();
      const reqDay= days[dIdx];
      const hint  = document.getElementById('dateHint');
      if (hint) { hint.textContent = reqDay !== selOpt.dataset.day ? `⚠️ Tanggal ini adalah hari ${reqDay}, jadwal yang dipilih adalah hari ${selOpt.dataset.day}.` : ''; }
    }
    scheduleSelect.addEventListener('change', validateDate);
    if (regDateInput) regDateInput.addEventListener('change', validateDate);
  }

  // ── Admin: update queue status via AJAX ───────────────────
  document.querySelectorAll('[data-queue-action]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id     = btn.dataset.queueId;
      const status = btn.dataset.queueAction;
      try {
        const res = await fetch(`/admin/antrian/status/${id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status })
        });
        if (res.ok) location.reload();
      } catch (e) { alert('Gagal memperbarui status.'); }
    });
  });

  // ── Sidebar toggle on mobile (admin/user) ─────────────────
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebar       = document.querySelector('.sidebar');
  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener('click', () => sidebar.classList.toggle('open'));
  }

  // ── Notification bell mark as read ───────────────────────
  const notifBell = document.getElementById('notifBell');
  if (notifBell) {
    notifBell.addEventListener('click', async () => {
      await fetch('/user/notifications/read', { method: 'POST' });
      document.querySelectorAll('.notif-badge').forEach(b => b.remove());
    });
  }

  // ── Image preview on file input ───────────────────────────
  document.querySelectorAll('[data-preview]').forEach(input => {
    input.addEventListener('change', () => {
      const preview = document.getElementById(input.dataset.preview);
      if (!preview) return;
      const file = input.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = e => { preview.src = e.target.result; };
        reader.readAsDataURL(file);
      }
    });
  });

  // ── Form validation feedback ─────────────────────────────
  document.querySelectorAll('form.validate-form').forEach(form => {
    form.addEventListener('submit', (e) => {
      let valid = true;
      form.querySelectorAll('[required]').forEach(field => {
        if (!field.value.trim()) {
          field.classList.add('is-invalid');
          valid = false;
        } else {
          field.classList.remove('is-invalid');
        }
      });
      if (!valid) { e.preventDefault(); }
    });
  });

  // ── Auto-hide alerts ─────────────────────────────────────
  document.querySelectorAll('.alert-auto-hide').forEach(alert => {
    setTimeout(() => { alert.style.opacity = '0'; setTimeout(() => alert.remove(), 300); }, 4000);
  });

});
