// Jadwal Akademik Umad - Client Script (FULL FITUR + FIX FETCH DARI SPREADSHEET)
(function () {
  const INIT_KEY = '__JADWAL_UMAD_INIT__';
  if (window[INIT_KEY]) return;
  window[INIT_KEY] = true;

  const $ = (id) => document.getElementById(id);

  // ---------- STATE ----------
  let rawData = [];
  let filteredData = [];
  let currentDayName = '';

  let viewMode = localStorage.getItem('jadwal_view') || 'table';
  let lastNonCalendarView = localStorage.getItem('jadwal_last_view') || 'table';
  let focusTomorrow = localStorage.getItem('jadwal_focus') === 'tomorrow';
  let showPinnedOnly = false;
  let pinnedSchedules = JSON.parse(localStorage.getItem('jadwal_pinned') || '[]');

  let toastShown = false;
  let searchDebounce;

  // ---------- ICONS ----------
  function refreshIcons() {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') {
      refreshIcons.__tries = (refreshIcons.__tries || 0) + 1;
      if (refreshIcons.__tries <= 25) setTimeout(refreshIcons, 120);
      return;
    }
    try {
      window.lucide.createIcons();
    } catch (e) {}
  }

  window.addEventListener('load', function () { refreshIcons(); });

  // ---------- THEME ----------
  window.toggleTheme = function () {
    const html = document.documentElement;
    html.classList.toggle('dark');
    try {
      localStorage.theme = html.classList.contains('dark') ? 'dark' : 'light';
    } catch (e) {}
  };

  // ---------- CLOCK + NEXT CLASS ----------
  function updateClock() {
    const now = new Date();
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    currentDayName = days[now.getDay()];

    const timeString = now
      .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
      .replace('.', ':');

    const clockEl = $('realtimeClock');
    if (clockEl) clockEl.textContent = currentDayName + ', ' + timeString + ' WIB';

    checkNextClass(now);
  }

  function getDayNameForDate(dt) {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    return days[dt.getDay()];
  }
  
  function getTomorrowDayName() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return getDayNameForDate(d);
  }

  function checkNextClass(now) {
    if (toastShown || filteredData.length === 0) return;

    let upcoming = null;
    let bestDiff = 9999;

    const today = currentDayName.toLowerCase();

    for (let i = 0; i < filteredData.length; i++) {
      const row = filteredData[i];
      if (String(row['Hari'] || '').toLowerCase() !== today) continue;

      const timeStr = String(row['Waktu'] || '');
      const m = timeStr.match(/([0-9]{2})[.:]([0-9]{2})/);
      if (!m) continue;

      const classTime = new Date();
      classTime.setHours(parseInt(m[1], 10), parseInt(m[2], 10), 0, 0);

      const diffMins = (classTime.getTime() - now.getTime()) / 1000 / 60;
      if (diffMins > 0 && diffMins <= 60 && diffMins < bestDiff) {
        bestDiff = diffMins;
        upcoming = row;
      }
    }

    const toast = $('nextClassToast');
    if (!toast) return;

    if (upcoming) {
      const msg = $('nextClassMessage');
      if (msg) {
        msg.innerHTML =
          '<span class="text-white">' + (upcoming['Mata Kuliah'] || '-') +
          '</span> di <span class="text-white">' + (upcoming['Keterangan'] || '-') +
          '</span><br>Dimulai dalam <span class="text-amber-300 font-bold">' +
          String(Math.ceil(bestDiff)) + ' menit</span>';
      }
      toast.classList.remove('translate-y-24', 'opacity-0', 'pointer-events-none');
      toast.classList.add('toast-enter');
      toastShown = true;
    } else {
      window.closeToast();
    }
  }

  window.closeToast = function () {
    const toast = $('nextClassToast');
    if (!toast) return;
    toast.classList.add('translate-y-24', 'opacity-0', 'pointer-events-none');
    toast.classList.remove('toast-enter');
  };

  // ---------- BADGE THEME ----------
  function getBadgeTheme(text, type) {
    const t = (text || '').toString().toLowerCase().trim();
    if (!t) {
      return {
        bg: 'bg-slate-50 dark:bg-slate-800',
        text: 'text-slate-500 dark:text-slate-400',
        border: 'border-slate-200 dark:border-slate-700',
        muted: 'text-slate-400 dark:text-slate-500',
        icon: 'text-slate-400 dark:text-slate-500',
        badgeBg: 'bg-slate-100 dark:bg-slate-700',
      };
    }

    if (type === 'prodi') {
      const prodiThemes = {
        'informatika': {
          bg: 'bg-blue-50 dark:bg-blue-500/10',
          text: 'text-blue-900 dark:text-blue-300',
          border: 'border-blue-200 dark:border-blue-500/20',
          muted: 'text-blue-600 dark:text-blue-400/80',
          icon: 'text-blue-500 dark:text-blue-400',
          badgeBg: 'bg-blue-100 dark:bg-blue-500/20',
        },
        'bisnis digital': {
          bg: 'bg-purple-50 dark:bg-purple-500/10',
          text: 'text-purple-900 dark:text-purple-300',
          border: 'border-purple-200 dark:border-purple-500/20',
          muted: 'text-purple-600 dark:text-purple-400/80',
          icon: 'text-purple-500 dark:text-purple-400',
          badgeBg: 'bg-purple-100 dark:bg-purple-500/20',
        },
        'teknik sipil': {
          bg: 'bg-orange-50 dark:bg-orange-500/10',
          text: 'text-orange-900 dark:text-orange-300',
          border: 'border-orange-200 dark:border-orange-500/20',
          muted: 'text-orange-600 dark:text-orange-400/80',
          icon: 'text-orange-500 dark:text-orange-400',
          badgeBg: 'bg-orange-100 dark:bg-orange-500/20',
        },
        'arsitektur': {
          bg: 'bg-rose-50 dark:bg-rose-500/10',
          text: 'text-rose-900 dark:text-rose-300',
          border: 'border-rose-200 dark:border-rose-500/20',
          muted: 'text-rose-600 dark:text-rose-400/80',
          icon: 'text-rose-500 dark:text-rose-400',
          badgeBg: 'bg-rose-100 dark:bg-rose-500/20',
        },
        'kewirausahaan': {
          bg: 'bg-emerald-50 dark:bg-emerald-500/10',
          text: 'text-emerald-900 dark:text-emerald-300',
          border: 'border-emerald-200 dark:border-emerald-500/20',
          muted: 'text-emerald-600 dark:text-emerald-400/80',
          icon: 'text-emerald-500 dark:text-emerald-400',
          badgeBg: 'bg-emerald-100 dark:bg-emerald-500/20',
        },
        'semua prodi': {
          bg: 'bg-slate-100 dark:bg-slate-800/80',
          text: 'text-slate-700 dark:text-slate-300',
          border: 'border-slate-300 dark:border-slate-600',
          muted: 'text-slate-500 dark:text-slate-400',
          icon: 'text-slate-500 dark:text-slate-400',
          badgeBg: 'bg-slate-200 dark:bg-slate-700/50',
        },
      };

      let key = t;
      while (key.indexOf('  ') !== -1) key = key.replace('  ', ' ');
      key = key.trim();

      if (prodiThemes[key]) return prodiThemes[key];

      if (key.indexOf('teknik ') === 0) {
        return {
          bg: 'bg-amber-50 dark:bg-amber-500/10',
          text: 'text-amber-900 dark:text-amber-300',
          border: 'border-amber-200 dark:border-amber-500/20',
          muted: 'text-amber-600 dark:text-amber-400/80',
          icon: 'text-amber-500 dark:text-amber-400',
          badgeBg: 'bg-amber-100 dark:bg-amber-500/20',
        };
      }

      return {
        bg: 'bg-teal-50 dark:bg-teal-500/10',
        text: 'text-teal-900 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-500/20',
        muted: 'text-teal-600 dark:text-teal-400/80',
        icon: 'text-teal-500 dark:text-teal-400',
        badgeBg: 'bg-teal-100 dark:bg-teal-500/20',
      };
    }

    const palettes = [
      { bg: 'bg-blue-50 dark:bg-blue-500/10', text: 'text-blue-900 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-500/20', muted: 'text-blue-600 dark:text-blue-400/80', icon: 'text-blue-500 dark:text-blue-400', badgeBg: 'bg-blue-100 dark:bg-blue-500/20' },
      { bg: 'bg-emerald-50 dark:bg-emerald-500/10', text: 'text-emerald-900 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-500/20', muted: 'text-emerald-600 dark:text-emerald-400/80', icon: 'text-emerald-500 dark:text-emerald-400', badgeBg: 'bg-emerald-100 dark:bg-emerald-500/20' },
      { bg: 'bg-purple-50 dark:bg-purple-500/10', text: 'text-purple-900 dark:text-purple-300', border: 'border-purple-200 dark:border-purple-500/20', muted: 'text-purple-600 dark:text-purple-400/80', icon: 'text-purple-500 dark:text-purple-400', badgeBg: 'bg-purple-100 dark:bg-purple-500/20' },
      { bg: 'bg-orange-50 dark:bg-orange-500/10', text: 'text-orange-900 dark:text-orange-300', border: 'border-orange-200 dark:border-orange-500/20', muted: 'text-orange-600 dark:text-orange-400/80', icon: 'text-orange-500 dark:text-orange-400', badgeBg: 'bg-orange-100 dark:bg-orange-500/20' },
      { bg: 'bg-pink-50 dark:bg-pink-500/10', text: 'text-pink-900 dark:text-pink-300', border: 'border-pink-200 dark:border-pink-500/20', muted: 'text-pink-600 dark:text-pink-400/80', icon: 'text-pink-500 dark:text-pink-400', badgeBg: 'bg-pink-100 dark:bg-pink-500/20' },
      { bg: 'bg-teal-50 dark:bg-teal-500/10', text: 'text-teal-900 dark:text-teal-300', border: 'border-teal-200 dark:border-teal-500/20', muted: 'text-teal-600 dark:text-teal-400/80', icon: 'text-teal-500 dark:text-teal-400', badgeBg: 'bg-teal-100 dark:bg-teal-500/20' },
      { bg: 'bg-rose-50 dark:bg-rose-500/10', text: 'text-rose-900 dark:text-rose-300', border: 'border-rose-200 dark:border-rose-500/20', muted: 'text-rose-600 dark:text-rose-400/80', icon: 'text-rose-500 dark:text-rose-400', badgeBg: 'bg-rose-100 dark:bg-rose-500/20' },
    ];

    let hash = 0;
    for (let i = 0; i < t.length; i++) hash = t.charCodeAt(i) + ((hash << 5) - hash);

    const salt = type === 'mk' ? 1 : type === 'dosen' ? 2 : type === 'ruang' ? 3 : 4;
    return palettes[Math.abs(hash + salt) % palettes.length];
  }

  // ---------- ID + PIN ----------
  function getRowId(row) {
    const base = String(row['Kode MK'] || '') + '-' + String(row['Hari'] || '') + '-' + String(row['Waktu'] || '');
    return base.split(' ').join('');
  }

  window.togglePin = function (id) {
    const idx = pinnedSchedules.indexOf(id);
    if (idx >= 0) pinnedSchedules.splice(idx, 1);
    else pinnedSchedules.push(id);

    localStorage.setItem('jadwal_pinned', JSON.stringify(pinnedSchedules));
    applyFilters();
  };

  // ---------- UI STATES ----------
  function setUIState(mode) {
    $('loadingState')?.classList.add('hidden');
    $('errorState')?.classList.add('hidden');
    $('emptyState')?.classList.add('hidden');

    if (mode === 'loading') $('loadingState')?.classList.remove('hidden');
    else if (mode === 'error') $('errorState')?.classList.remove('hidden');
    else if (mode === 'empty') $('emptyState')?.classList.remove('hidden');
  }

  // ---------- DROPDOWNS + FILTER ----------
  function restoreFiltersFromStorage() {
    try {
      const s = localStorage.getItem('jadwal_search') || '';
      const p = localStorage.getItem('jadwal_prodi') || '';
      const smt = localStorage.getItem('jadwal_semester') || '';

      if ($('searchInput') && $('searchInput').value !== s) $('searchInput').value = s;

      if ($('filterProdi') && p) {
        const opts = $('filterProdi').options;
        for (let i = 0; i < opts.length; i++) {
          if (opts[i].value === p) { $('filterProdi').value = p; break; }
        }
      }

      if ($('filterSemester') && smt) {
        const opts2 = $('filterSemester').options;
        for (let i = 0; i < opts2.length; i++) {
          if (String(opts2[i].value) === String(smt)) { $('filterSemester').value = smt; break; }
        }
      }
    } catch (e) {}
  }

  function populateDropdowns() {
    const prodiSel = $('filterProdi');
    const smtSel = $('filterSemester');
    if (!prodiSel || !smtSel) return;

    const prodiSet = {};
    const smtSet = {};

    for (let i = 0; i < rawData.length; i++) {
      const r = rawData[i];
      const prodi = String(r['Program Studi'] || '').trim();
      const smt = String(r['Semester'] || '').trim();
      if (prodi && prodi.toLowerCase() !== 'semua prodi') prodiSet[prodi] = true;
      if (smt) smtSet[smt] = true;
    }

    const prodis = Object.keys(prodiSet).sort();
    const smts = Object.keys(smtSet).sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10); });

    prodiSel.innerHTML = '<option value="">Semua Program Studi</option>';
    for (let i = 0; i < prodis.length; i++) prodiSel.add(new Option(prodis[i], prodis[i]));

    smtSel.innerHTML = '<option value="">Semua Semester</option>';
    for (let i = 0; i < smts.length; i++) smtSel.add(new Option('Semester ' + smts[i], smts[i]));
  }

  function applyFilters() {
    const q = String($('searchInput')?.value || '').toLowerCase();
    const pf = String($('filterProdi')?.value || '').toLowerCase();
    const sf = String($('filterSemester')?.value || '');

    try {
      localStorage.setItem('jadwal_search', $('searchInput')?.value || '');
      localStorage.setItem('jadwal_prodi', $('filterProdi')?.value || '');
      localStorage.setItem('jadwal_semester', $('filterSemester')?.value || '');
    } catch (e) {}

    filteredData = rawData.filter(function (row) {
      const id = getRowId(row);
      if (showPinnedOnly && pinnedSchedules.indexOf(id) === -1) return false;

      const hay = Object.values(row).join(' ').toLowerCase();
      if (q && hay.indexOf(q) === -1) return false;

      const rp = String(row['Program Studi'] || '').toLowerCase();
      if (pf && !(rp === pf || rp === 'semua prodi')) return false;

      if (sf && String(row['Semester'] || '') !== String(sf)) return false;

      return true;
    });

    if (focusTomorrow) {
      const tmr = getTomorrowDayName().toLowerCase();
      filteredData = filteredData.filter(function (r) {
        return String(r['Hari'] || '').toLowerCase() === tmr;
      });
    }

    updateFilterUI();
    renderUI();

    toastShown = false;
    updateClock();
  }

  function updateFilterUI() {
    const active = [];
    const s = String($('searchInput')?.value || '').trim();
    const p = String($('filterProdi')?.value || '').trim();
    const smt = String($('filterSemester')?.value || '').trim();

    if (showPinnedOnly) active.push('Jadwal Saya⭐');
    if (focusTomorrow) active.push('Besok📅');
    if (s) active.push('"' + s + '"');
    if (p) active.push(p);
    if (smt) active.push('Smt ' + smt);

    const textEl = $('activeFilterText');
    const box = $('activeFilterContainer');
    const openBtn = $('openSettingsBtn');

    if (!textEl || !box) return;

    if (active.length) {
      textEl.innerHTML = 'Filter: <span class="font-bold text-blue-700 dark:text-blue-400">' + active.join(', ') + '</span>';
      box.classList.add('bg-blue-50', 'dark:bg-blue-900/20', 'border-blue-200', 'dark:border-blue-800');
      openBtn?.classList.add('bg-blue-600', 'dark:bg-slate-700');
    } else {
      textEl.textContent = 'Menampilkan Semua Jadwal';
      box.classList.remove('bg-blue-50', 'dark:bg-blue-900/20', 'border-blue-200', 'dark:border-blue-800');
      openBtn?.classList.remove('bg-blue-600', 'dark:bg-slate-700');
    }

    $('bookmarkToggleBtn')?.classList.toggle('bg-amber-500', showPinnedOnly);
    $('bookmarkToggleBtn')?.classList.toggle('text-white', showPinnedOnly);

    const tBtn = $('tomorrowFocusBtn');
    if (tBtn) {
      tBtn.classList.toggle('bg-amber-500', focusTomorrow);
      tBtn.classList.toggle('text-white', focusTomorrow);
    }
  }

  // ---------- RENDER TABLE + GRID ----------
  function renderUI() {
    const tableContainer = $('tableContainer');
    const gridContainer = $('gridContainer');
    const calendarContainer = $('calendarContainer');

    if (!filteredData.length) {
      setUIState('empty');
      tableContainer?.classList.add('hidden');
      gridContainer?.classList.add('hidden');
      calendarContainer?.classList.add('hidden');
      return;
    }

    const t = currentDayName.toLowerCase();
    filteredData.sort(function (a, b) {
      const ha = String(a['Hari'] || '').toLowerCase();
      const hb = String(b['Hari'] || '').toLowerCase();
      if (ha === t && hb !== t) return -1;
      if (ha !== t && hb === t) return 1;
      return 0;
    });

    $('tomorrowFocusBanner')?.classList.add('hidden');

    if (focusTomorrow) {
      const tmrName = getTomorrowDayName();
      $('tomorrowFocusBanner')?.classList.remove('hidden');
      $('todayClassBanner')?.classList.add('hidden');
      $('noTodayClassBanner')?.classList.add('hidden');
      if ($('tomorrowFocusDay')) $('tomorrowFocusDay').textContent = tmrName;
      if ($('tomorrowFocusCount')) $('tomorrowFocusCount').textContent = String(filteredData.length);
    } else {
      let todayCount = 0;
      for (let i = 0; i < filteredData.length; i++) {
        const r = filteredData[i];
        if (String(r['Hari'] || '').toLowerCase() === t) todayCount++;
      }
      const hasToday = todayCount > 0;

      $('noTodayClassBanner')?.classList.toggle('hidden', hasToday);
      $('todayClassBanner')?.classList.toggle('hidden', !hasToday);
      if ($('todayClassCount')) $('todayClassCount').textContent = String(todayCount);
      if ($('todayClassDay')) $('todayClassDay').textContent = currentDayName;

      if (hasToday) {
        const now2 = new Date();
        const next = getNextClassTodayInfo(now2);
        const card = $('todayNextCard');
        if (card && next && next.row && next.startAt) {
          const r = next.row;
          const pTh = getBadgeTheme(r['Program Studi'], 'prodi');

          card.classList.remove('hidden');
          if ($('todayNextTitle')) $('todayNextTitle').textContent = (r['Mata Kuliah'] || '-');
          if ($('todayNextTime')) $('todayNextTime').innerHTML = '<span class="text-slate-400 dark:text-slate-500">⏰</span>' + (r['Waktu'] || '-');

          const prodiEl = $('todayNextProdi');
          if (prodiEl) {
            prodiEl.className = 'inline-flex items-center gap-1.5 ' + pTh.bg + ' ' + pTh.text + ' border ' + pTh.border + ' rounded-full px-2 py-1 text-[10px] font-extrabold';
            prodiEl.innerHTML = '<i data-lucide="graduation-cap" class="w-3.5 h-3.5 ' + pTh.icon + '"></i>' + (r['Program Studi'] || '-');
          }

          if ($('todayNextKode')) $('todayNextKode').textContent = (r['Kode MK'] || '-');

          const cd = $('todayNextCountdown');
          if (cd) cd.setAttribute('data-start-iso', next.startAt.toISOString());

          const btn = $('todayNextBtn');
          if (btn) btn.setAttribute('onclick', 'focusSchedule(' + next.index + ')');

          const diff = next.startAt.getTime() - now2.getTime();
          const badge = $('todayNextBadge');
          if (badge) {
            if (diff <= 0) badge.textContent = 'MULAI';
            else if (diff <= 10 * 60 * 1000) badge.textContent = 'SEBENTAR';
            else badge.textContent = 'NEXT';
          }
        } else {
          card?.classList.add('hidden');
        }
      } else {
        $('todayNextCard')?.classList.add('hidden');
      }

      if (!hasToday) {
        const now = new Date();

        if ($('noClassDayName')) $('noClassDayName').textContent = currentDayName;
        if ($('noClassDate')) {
          try {
            $('noClassDate').textContent = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
          } catch (e) {
            $('noClassDate').textContent = '';
          }
        }

        function dayIndex(name) {
          const n = String(name || '').toLowerCase();
          if (n === 'minggu') return 0;
          if (n === 'senin') return 1;
          if (n === 'selasa') return 2;
          if (n === 'rabu') return 3;
          if (n === 'kamis') return 4;
          if (n === 'jumat') return 5;
          if (n === 'sabtu') return 6;
          return 99;
        }

        function startMinutes(timeStr) {
          const s = String(timeStr || '');
          const m = s.match(/([0-9]{2})[.:]([0-9]{2})/);
          if (!m) return 9999;
          return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
        }

        const nowDay = now.getDay();
        const nowMins = now.getHours() * 60 + now.getMinutes();

        let best = null;
        let bestKey = 999999;

        for (let i = 0; i < filteredData.length; i++) {
          const r = filteredData[i];
          const d = dayIndex(r['Hari']);
          if (d === 99) continue;

          let delta = (d - nowDay + 7) % 7;
          const sm = startMinutes(r['Waktu']);

          if (delta === 0 && sm <= nowMins) delta = 7;

          const key = delta * 1440 + sm;
          if (key < bestKey) {
            bestKey = key;
            best = r;
          }
        }

        if ($('noClassNextTitle') && $('noClassNextMeta')) {
          if (best) {
            $('noClassNextTitle').textContent = best['Mata Kuliah'] || '-';
            $('noClassNextMeta').textContent = [
              (best['Hari'] || '-'),
              (best['Waktu'] || '-'),
              (best['Keterangan'] || '-'),
              (best['Program Studi'] || '-')
            ].join(' • ');
          } else {
            $('noClassNextTitle').textContent = 'Belum ada jadwal berikutnya';
            $('noClassNextMeta').textContent = 'Coba segarkan data atau ubah filter.';
          }
        }
      }
    }

    setUIState('content');

    tableContainer?.classList.toggle('hidden', viewMode !== 'table');
    gridContainer?.classList.toggle('hidden', viewMode !== 'grid');
    calendarContainer?.classList.toggle('hidden', viewMode !== 'calendar');

    const viewBtn = $('viewToggleBtn');
    if (viewBtn) {
      viewBtn.innerHTML = (viewMode === 'table')
        ? '<i data-lucide="layout-grid" class="w-4 h-4"></i>'
        : (viewMode === 'grid')
          ? '<i data-lucide="calendar" class="w-4 h-4"></i>'
          : '<i data-lucide="list" class="w-4 h-4"></i>';
    }

    if (viewMode === 'table') renderTable();
    else if (viewMode === 'grid') renderGrid();
    else renderCalendar();

    refreshIcons();
  }

  function renderTable() {
    const tbody = $('tableBody');
    if (!tbody) return;

    let html = '';
    for (let i = 0; i < filteredData.length; i++) {
      const row = filteredData[i];
      if (!row['Hari'] && !row['Mata Kuliah']) continue;

      const isToday = String(row['Hari'] || '').toLowerCase() === currentDayName.toLowerCase();
      const id = getRowId(row);
      const isPinned = pinnedSchedules.indexOf(id) !== -1;

      let rowBg = 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80';
      let hariC = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
      const hariL = String(row['Hari'] || '').toLowerCase();
      if (hariL === 'senin') { rowBg = 'bg-red-50/30 dark:bg-red-900/10'; hariC = 'bg-red-100 dark:bg-red-500/20 text-red-800 dark:text-red-400 border-red-200 dark:border-red-500/30'; }
      else if (hariL === 'selasa') { rowBg = 'bg-orange-50/30 dark:bg-orange-900/10'; hariC = 'bg-orange-100 dark:bg-orange-500/20 text-orange-800 dark:text-orange-400 border-orange-200 dark:border-orange-500/30'; }
      else if (hariL === 'rabu') { rowBg = 'bg-amber-50/30 dark:bg-amber-900/10'; hariC = 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400 border-amber-200 dark:border-amber-500/30'; }
      else if (hariL === 'kamis') { rowBg = 'bg-green-50/30 dark:bg-green-900/10'; hariC = 'bg-green-100 dark:bg-green-500/20 text-green-800 dark:text-green-400 border-green-200 dark:border-green-500/30'; }
      else if (hariL === 'jumat') { rowBg = 'bg-emerald-50/30 dark:bg-emerald-900/10'; hariC = 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30'; }

      const rTh = getBadgeTheme(row['Keterangan'], 'ruang');
      const pTh = getBadgeTheme(row['Program Studi'], 'prodi');
      const dTh = getBadgeTheme(row['Dosen Pengampu'], 'dosen');
      const smTh = getBadgeTheme(row['Semester'], 'smt');

      const todayWrap = isToday ? ' bg-gradient-to-b from-blue-50/70 to-white/40 dark:from-blue-500/10 dark:to-slate-900/30 p-2.5 rounded-xl border border-blue-200/60 dark:border-blue-500/15 shadow-sm shadow-blue-500/10' : '';
      const todayRing = isToday ? ' ring-1 ring-blue-200/80 dark:ring-blue-500/20' : '';
      const timeCls = isToday ? 'text-slate-900 dark:text-white text-base font-extrabold tracking-tight' : 'text-slate-800 dark:text-slate-200 font-bold';
      const todayBadge = isToday ? '<span class="inline-flex items-center gap-1 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-500 dark:to-indigo-500 text-white text-[10px] px-2 py-1 rounded-full font-extrabold tracking-wide shadow-sm shadow-blue-500/20 ring-1 ring-white/15 mt-1" title="Jadwal hari ini"><span class="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse"></span>HARI INI</span>' : '';

      html += '<tr class="' + rowBg + ' transition-colors border-b border-slate-200 dark:border-slate-800/50 ' + (isToday ? 'border-l-4 border-l-blue-600 dark:border-l-blue-500' : 'border-l-4 border-l-transparent') + (isToday ? ' bg-blue-50/25 dark:bg-blue-500/5' : '') + '">';

      html += '<td class="px-3 py-4 whitespace-nowrap align-top"><div class="flex flex-col gap-1 items-start' + todayWrap + '">' +
        '<span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold w-fit border ' + hariC + '">' + (row['Hari'] || '-') + '</span>' +
        '<span class="' + timeCls + ' mt-1">' + (row['Waktu'] || '-') + '</span>' +
        todayBadge +
        '</div></td>';

      html += '<td class="px-3 py-4 whitespace-nowrap align-top">' +
        '<span class="inline-flex items-center gap-1.5 ' + rTh.bg + ' px-2.5 py-1.5 rounded-lg ' + rTh.text + ' font-bold border ' + rTh.border + todayRing + ' text-xs">' +
        '<i data-lucide="map-pin" class="w-3.5 h-3.5 ' + rTh.icon + '"></i>' + (row['Keterangan'] || '-') +
        '</span></td>';

      html += '<td class="px-3 py-4 align-top min-w-[200px] cursor-pointer hover:opacity-80 transition-opacity" onclick="openDetailModal(' + i + ')">' +
        '<div class="flex flex-col ' + pTh.bg + ' p-2.5 rounded-lg border ' + pTh.border + todayRing + ' h-full">' +
        '<span class="font-bold ' + pTh.text + ' text-sm leading-tight hover:underline">' + (row['Mata Kuliah'] || '-') + '</span>' +
        '<span class="text-[11px] ' + pTh.muted + ' font-bold mt-1.5 ' + pTh.badgeBg + ' w-fit px-1.5 py-0.5 rounded border ' + pTh.border + '">' + (row['Kode MK'] || '-') + '</span>' +
        '</div></td>';

      html += '<td class="px-3 py-4 whitespace-nowrap align-top">' +
        '<span class="inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-bold ' + pTh.bg + ' ' + pTh.text + ' border ' + pTh.border + todayRing + '">' +
        '<i data-lucide="graduation-cap" class="w-3.5 h-3.5 mr-1.5 ' + pTh.icon + '"></i>' + (row['Program Studi'] || '-') +
        '</span></td>';

      html += '<td class="px-3 py-4 align-top min-w-[180px]">' +
        '<div class="flex flex-col ' + dTh.bg + ' p-2.5 rounded-lg border ' + dTh.border + todayRing + ' h-full">' +
        '<span class="font-bold ' + dTh.text + ' text-sm leading-tight">' + (row['Dosen Pengampu'] || '-') + '</span>' +
        (row['Kontak Dosen'] ? '<span class="text-[11px] ' + dTh.muted + ' flex items-center gap-1 mt-1.5 font-bold"><i data-lucide="phone" class="w-3 h-3 ' + dTh.icon + '"></i>' + row['Kontak Dosen'] + '</span>' : '') +
        '</div></td>';

      html += '<td class="px-3 py-4 whitespace-nowrap align-top">' +
        '<div class="flex flex-col items-center ' + smTh.bg + ' p-2 rounded-lg border ' + smTh.border + todayRing + ' min-w-[4.5rem]">' +
        '<span class="font-extrabold ' + smTh.text + ' text-sm">' + (row['SKS'] || '-') + ' <span class="text-xs font-semibold">SKS</span></span>' +
        '</div></td>';

      html += '<td class="px-3 py-4 whitespace-nowrap align-top text-center">' +
        '<div class="flex flex-col gap-2 items-center">' +
        '<button onclick="togglePin(\'' + id + '\')" class="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors focus:outline-none" title="Simpan ke Jadwal Saya">' +
        '<i data-lucide="star" class="w-5 h-5 ' + (isPinned ? 'fill-amber-400 text-amber-500' : 'text-slate-400 dark:text-slate-500') + '"></i>' +
        '</button>' +
        '<button onclick="openDetailModal(' + i + ')" class="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors" title="Lihat Detail">' +
        '<i data-lucide="maximize-2" class="w-4 h-4"></i>' +
        '</button>' +
        '</div></td>';

      html += '</tr>';
    }

    tbody.innerHTML = html;
  }

  function renderGrid() {
    const container = $('gridContainer');
    if (!container) return;

    const grouped = {};
    for (let i = 0; i < filteredData.length; i++) {
      const row = filteredData[i];
      const day = row['Hari'] || 'Tidak Diketahui';
      if (!grouped[day]) grouped[day] = [];
      grouped[day].push({ row: row, index: i });
    }

    const dayColors = {
      senin: 'text-red-600 dark:text-red-400 border-red-200',
      selasa: 'text-orange-600 dark:text-orange-400 border-orange-200',
      rabu: 'text-amber-600 dark:text-amber-400 border-amber-200',
      kamis: 'text-green-600 dark:text-green-400 border-green-200',
      jumat: 'text-emerald-600 dark:text-emerald-400 border-emerald-200',
      sabtu: 'text-purple-600 dark:text-purple-400 border-purple-200',
    };

    let out = '';
    const days = Object.keys(grouped);
    for (let d = 0; d < days.length; d++) {
      const day = days[d];
      const dColor = dayColors[String(day).toLowerCase()] || 'text-slate-600 border-slate-200';
      const todayDayExtra = (String(day).toLowerCase() === String(currentDayName).toLowerCase())
        ? ' bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-500/10 dark:to-indigo-500/10 px-3 py-2 rounded-xl border border-blue-200/60 dark:border-blue-500/20 shadow-sm shadow-blue-500/10'
        : '';

      out += '<div class="mb-8">';
      out += '<h3 class="text-lg font-bold ' + dColor + todayDayExtra + ' border-b-2 pb-2 mb-4 capitalize flex items-center gap-2"><i data-lucide="calendar" class="w-5 h-5"></i> ' + day + '</h3>';
      out += '<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">';

      for (let k = 0; k < grouped[day].length; k++) {
        const it = grouped[day][k];
        const row = it.row;
        const idx = it.index;
        const id = getRowId(row);
        const isPinned = pinnedSchedules.indexOf(id) !== -1;
        const isToday = String(day).toLowerCase() === String(currentDayName).toLowerCase();

        out += '<div class="relative p-4 rounded-2xl border ' +
          (isToday ? 'border-blue-400/80 ring-1 ring-blue-400/40 shadow-lg shadow-blue-500/15 dark:shadow-blue-900/30 bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/40 dark:from-blue-500/10 dark:via-slate-800/60 dark:to-indigo-500/10' : 'border-slate-200 dark:border-slate-700 shadow-sm') +
          ' bg-white dark:bg-slate-800/80 hover:shadow-lg transition-all flex flex-col gap-3 group">';

        if (isToday) {
          out += '<div class="absolute -top-2.5 -right-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-500 dark:to-indigo-500 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-sm shadow-blue-500/30 border-2 border-white/80 dark:border-slate-900/80 ring-1 ring-white/10 flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse"></span>HARI INI</div>';
        }

        out += '<div class="flex justify-between items-start">' +
          '<div class="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded text-sm font-bold text-slate-700 dark:text-slate-300"><i data-lucide="clock" class="w-3.5 h-3.5"></i> ' + (row['Waktu'] || '-') + '</div>' +
          '<button onclick="togglePin(\'' + id + '\')" class="p-1 focus:outline-none"><i data-lucide="star" class="w-5 h-5 ' + (isPinned ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-600 hover:text-slate-400') + ' transition-colors"></i></button>' +
          '</div>';

        out += '<div class="cursor-pointer" onclick="openDetailModal(' + idx + ')">' +
          '<h4 class="font-bold text-lg text-slate-800 dark:text-white leading-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">' + (row['Mata Kuliah'] || '-') + '</h4>' +
          '<div class="flex items-center gap-2 mt-1.5">' +
          '<span class="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700/50 px-1.5 py-0.5 rounded">' + (row['Kode MK'] || '-') + '</span>' +
          '<span class="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1"><i data-lucide="map-pin" class="w-3 h-3"></i> ' + (row['Keterangan'] || '-') + '</span>' +
          '</div></div>';

        out += '<div class="mt-auto pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">' +
          '<div class="flex flex-col"><span class="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">Dosen Pengampu</span>' +
          '<span class="text-sm font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[150px]">' + (row['Dosen Pengampu'] || '-') + '</span></div>' +
          '<button onclick="openDetailModal(' + idx + ')" class="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center hover:bg-blue-100 dark:hover:bg-blue-800/50 transition-colors"><i data-lucide="arrow-right" class="w-4 h-4"></i></button>' +
          '</div>';

        out += '</div>';
      }

      out += '</div></div>';
    }

    container.innerHTML = out;
  }

  // ---------- NEXT CLASS (COUNTDOWN + FOCUS) ----------
  function parseStartHM(timeStr) {
    const s = String(timeStr || '');
    const m = s.match(/([0-9]{2})[.:]([0-9]{2})/);
    if (!m) return null;
    return { h: parseInt(m[1], 10), m: parseInt(m[2], 10) };
  }

  function getNextClassTodayInfo(now) {
    if (!filteredData || !filteredData.length) return null;
    const today = String(currentDayName || '').toLowerCase();

    let best = null;
    let bestStart = null;

    for (let i = 0; i < filteredData.length; i++) {
      const r = filteredData[i];
      if (String(r['Hari'] || '').toLowerCase() !== today) continue;
      const hm = parseStartHM(r['Waktu']);
      if (!hm) continue;

      const start = new Date(now);
      start.setHours(hm.h, hm.m, 0, 0);

      if (start.getTime() <= now.getTime()) continue;
      if (!bestStart || start.getTime() < bestStart.getTime()) {
        bestStart = start;
        best = { index: i, row: r, startAt: start };
      }
    }

    return best;
  }

  function fmtCountdown(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const hh = Math.floor(total / 3600);
    const mm = Math.floor((total % 3600) / 60);
    const ss = total % 60;

    if (hh > 0) {
      return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
    }
    return String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
  }

  function updateCountdownElements() {
    const els = document.querySelectorAll('[data-next-countdown]');
    if (!els.length) return;
    const now = new Date();

    els.forEach(function (el) {
      const iso = el.getAttribute('data-start-iso');
      if (!iso) return;
      const start = new Date(iso);
      const diff = start.getTime() - now.getTime();
      el.textContent = diff > 0 ? fmtCountdown(diff) : '00:00';

      const badge = el.closest('[data-next-card]')?.querySelector('[data-next-badge]');
      if (badge) {
        if (diff <= 0) badge.textContent = 'MULAI';
        else if (diff <= 10 * 60 * 1000) badge.textContent = 'SEBENTAR';
        else badge.textContent = 'NEXT';
      }
    });
  }

  window.focusSchedule = function (index) {
    try {
      const idx = Number(index);
      if (!Number.isFinite(idx)) return;

      window.openDetailModal(idx);

      const btn = document.querySelector('[data-item-index="' + idx + '"]');
      if (btn) {
        btn.classList.add('ring-2', 'ring-blue-500/60', 'shadow-lg', 'shadow-blue-500/15');
        setTimeout(function () {
          btn.classList.remove('ring-2', 'ring-blue-500/60', 'shadow-lg', 'shadow-blue-500/15');
        }, 1200);
      }
    } catch (e) {}
  };

  setInterval(updateCountdownElements, 1000);
  setTimeout(updateCountdownElements, 60);

  function renderCalendar() {
    const wrap = $('calendarGrid');
    if (!wrap) return;

    const weekLabel = $('calendarWeekLabel');

    const now = new Date();
    const start = new Date(now);
    const offset = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - offset);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 6);

    function fmt(d) {
      try {
        return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      } catch (e) {
        return d.getDate();
      }
    }

    if (weekLabel) weekLabel.textContent = fmt(start) + ' – ' + fmt(end);

    function startMinutes(timeStr) {
      const s = String(timeStr || '');
      const m = s.match(/([0-9]{2})[.:]([0-9]{2})/);
      if (!m) return 9999;
      return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    }

    const byDay = {};
    for (let i = 0; i < filteredData.length; i++) {
      const r = filteredData[i];
      const day = String(r['Hari'] || '');
      if (!byDay[day]) byDay[day] = [];
      byDay[day].push({ index: i, row: r });
    }

    const todayName = getDayNameForDate(now).toLowerCase();
    const tomorrowName = getTomorrowDayName().toLowerCase();

    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dayName = getDayNameForDate(d);
      const key = String(dayName);

      const items = (byDay[key] || []).slice();
      items.sort(function (a, b) {
        return startMinutes(a.row['Waktu']) - startMinutes(b.row['Waktu']);
      });

      const isToday = dayName.toLowerCase() === todayName;

      const headCls = isToday
        ? 'border-blue-200/70 dark:border-slate-700/60 bg-gradient-to-b from-white/80 to-slate-50/50 dark:from-slate-900/60 dark:to-slate-950/40'
        : 'border-slate-200/70 dark:border-slate-700/60 bg-white/65 dark:bg-slate-950/35';

      const colId = 'calcol-' + i;

      html += '<div id="' + colId + '" class="relative rounded-2xl border ' + headCls + ' backdrop-blur-xl shadow-sm overflow-hidden">';
      html += '  <div class="px-4 pt-4 pb-3 border-b border-slate-200/60 dark:border-slate-800/60">';
      html += '    <div class="flex items-center justify-between">';
      html += '      <div class="font-extrabold text-slate-900 dark:text-white">' + dayName + '</div>';
      html += '      <div class="text-xs font-bold text-slate-500 dark:text-slate-400">' + fmt(d) + '</div>';
      html += '    </div>';
      html += '    <div class="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">' + (items.length ? (items.length + ' kelas') : 'Tidak ada kelas') + '</div>';
      html += '  </div>';

      html += '  <div class="p-3 space-y-2">';

      if (isToday) {
        const next = getNextClassTodayInfo(now);
        if (next && next.startAt) {
          const r = next.row;
          const pThX = getBadgeTheme(r['Program Studi'], 'prodi');
          html += '    <div data-next-card class="relative overflow-hidden rounded-2xl border border-blue-200/70 dark:border-blue-500/20 bg-gradient-to-br from-blue-50/80 via-white/70 to-indigo-50/60 dark:from-blue-500/10 dark:via-slate-900/40 dark:to-indigo-500/10 shadow-sm">';
          html += '      <div class="absolute -top-16 -right-20 h-56 w-56 rounded-full bg-blue-400/15 dark:bg-blue-500/10 blur-3xl"></div>';
          html += '      <div class="relative p-3">';
          html += '        <div class="flex items-start justify-between gap-2">';
          html += '          <div>'; 
          html += '            <div class="text-[10px] font-extrabold tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5"><i data-lucide=\"timer\" class=\"w-3.5 h-3.5\"></i>KELAS BERIKUTNYA</div>';
          html += '            <div class="mt-1 font-extrabold text-slate-900 dark:text-white text-sm clamp-2">' + (r['Mata Kuliah'] || '-') + '</div>';
          html += '          </div>';
          html += '          <div class="shrink-0 flex flex-col items-end">';
          html += '            <span data-next-badge class="inline-flex items-center gap-1 bg-blue-600 dark:bg-blue-500 text-white text-[10px] px-2 py-1 rounded-full font-extrabold tracking-wide shadow-sm shadow-blue-500/20 ring-1 ring-white/15">NEXT</span>';
          html += '            <div class="mt-1 text-lg font-extrabold text-blue-700 dark:text-blue-300 tabular-nums" data-next-countdown data-start-iso="' + next.startAt.toISOString() + '">--:--</div>';
          html += '          </div>';
          html += '        </div>';

          html += '        <div class="mt-2 flex items-center gap-2 flex-wrap">';
          html += '          <span class="inline-flex items-center gap-1.5 bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 rounded-full px-2 py-1 text-[10px] font-extrabold text-slate-700 dark:text-slate-200"><span class="text-slate-400 dark:text-slate-500">⏰</span>' + (r['Waktu'] || '-') + '</span>';
          html += '          <span class="inline-flex items-center gap-1.5 ' + pThX.bg + ' ' + pThX.text + ' border ' + pThX.border + ' rounded-full px-2 py-1 text-[10px] font-extrabold">' + (r['Program Studi'] || '-') + '</span>';
          html += '          <span class="inline-flex items-center text-[10px] font-bold px-2 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-500/30">' + (r['Kode MK'] || '-') + '</span>';
          html += '        </div>';

          html += '        <button type="button" onclick="focusSchedule(' + next.index + ')" class="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 text-white font-extrabold text-xs py-2 transition-colors shadow-sm shadow-blue-500/20">';
          html += '          <i data-lucide="maximize-2" class="w-4 h-4"></i> Lihat Detail';
          html += '        </button>';
          html += '      </div>';
          html += '    </div>';
        }
      }
      if (!items.length) {
        html += '    <div class="text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 rounded-xl px-3 py-2 flex items-center gap-2">';
        html += '      <i data-lucide="coffee" class="w-4 h-4"></i><span>Free slot</span>';
        html += '    </div>';
      } else {
        for (let j = 0; j < items.length; j++) {
          const it = items[j];
          const r = it.row;
          const pTh = getBadgeTheme(r['Program Studi'], 'prodi');
          const rTh = getBadgeTheme(r['Keterangan'], 'ruang');

          const itemIsToday = isToday;
          const itemCls = itemIsToday
            ? 'border-blue-300/70 ring-1 ring-blue-300/40 shadow-md shadow-blue-500/10 bg-white/85 dark:border-blue-500/25 dark:ring-blue-500/20 dark:bg-slate-900/40'
            : 'border-slate-200/60 dark:border-slate-700/60 bg-white/75 dark:bg-slate-900/40 hover:bg-white dark:hover:bg-slate-900/60';

          html += '    <button type="button" data-item-index="' + it.index + '" onclick="openDetailModal(' + it.index + ')" class="relative w-full text-left group rounded-xl border ' + itemCls + ' transition-colors px-3 py-2.5 min-h-[86px] pb-7">';

          if (itemIsToday) {
            html += '      <div class="absolute -top-2.5 -right-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-500 dark:to-indigo-500 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-sm shadow-blue-500/30 border-2 border-white/80 dark:border-slate-950/80 ring-1 ring-white/10 flex items-center gap-1.5">' +
                    '        <span class="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse"></span>HARI INI' +
                    '      </div>';
          }

          html += '      <div class="flex items-start justify-between gap-2">';
          html += '        <div class="min-w-0">';
          html += '          <div class="text-xs font-extrabold text-slate-900 dark:text-white">' + (r['Waktu'] || '-') + '</div>';
          html += '          <div class="mt-0.5 font-semibold text-[11px] text-slate-800 dark:text-slate-200 leading-tight line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400">' + (r['Mata Kuliah'] || '-') + '</div>';
          html += '        </div>';
          html += '      </div>';

          html += '      <div class="mt-2 flex items-center gap-2 flex-wrap">';
          html += '        <span class="inline-flex items-center gap-1.5 ' + pTh.bg + ' ' + pTh.text + ' border ' + pTh.border + ' rounded-full px-2 py-1 text-[10px] font-extrabold">';
          html += '          <i data-lucide="graduation-cap" class="w-3.5 h-3.5 ' + pTh.icon + '"></i>' + (r['Program Studi'] || '-') + '</span>';

          html += '        <span class="inline-flex items-center text-[10px] font-semibold px-2 py-1 rounded-full bg-slate-200/70 dark:bg-slate-700/60 text-slate-700 dark:text-slate-200 border border-slate-300/30 dark:border-slate-600/40">' + (r['Keterangan'] || '-') + '</span>';

          html += '        <span class="inline-flex items-center text-[10px] font-bold px-2 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-500/30">' + (r['Kode MK'] || '-') + '</span>';
          html += '      </div>';

          html += '    </button>';
        }
      }
      html += '  </div>';
      html += '</div>';
    }

    wrap.innerHTML = html;

    try {
      if (viewMode === 'calendar') {
        const now2 = new Date();
        let todayIdx = (now2.getDay() + 6) % 7;
        const target = document.getElementById('calcol-' + todayIdx);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    } catch (e) {}

    updateCountdownElements();
  }

  // ---------- DETAIL MODAL ----------
  window.openDetailModal = function (index) {
    const row = filteredData[index];
    if (!row) return;

    const id = getRowId(row);
    const isPinned = pinnedSchedules.indexOf(id) !== -1;
    const pTh = getBadgeTheme(row['Program Studi'], 'prodi');

    const digits = String(row['Kontak Dosen'] || '').replace(/[^0-9]/g, '');
    const contactLink = digits
      ? '<a href="https://wa.me/' + digits + '" target="_blank" class="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 mt-0.5"><i data-lucide="phone" class="w-3 h-3"></i> Hubungi Dosen</a>'
      : '';

    const infoBlock = row['Status Info']
      ? '<div class="mt-4 bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-300 p-3 rounded-xl flex gap-3 text-sm"><i data-lucide="info" class="w-5 h-5 flex-shrink-0"></i><div><span class="font-bold block mb-0.5">Informasi Tambahan</span>' + row['Status Info'] + '</div></div>'
      : '';

    const content = $('detailModalContent');
    if (!content) return;

    content.innerHTML =
      '<div class="flex justify-between items-start mb-4">' +
      '  <div>' +
      '    <span class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">Mata Kuliah</span>' +
      '    <h2 class="text-2xl font-bold text-slate-800 dark:text-white leading-tight">' + (row['Mata Kuliah'] || '-') + '</h2>' +
      '    <span class="inline-block mt-2 text-xs font-bold ' + pTh.text + ' ' + pTh.badgeBg + ' border ' + pTh.border + ' px-2 py-0.5 rounded-md">' + (row['Kode MK'] || '-') + ' &bull; Smt ' + (row['Semester'] || '-') + '</span>' +
      '  </div>' +
      '  <button onclick="togglePin(\'' + id + '\'); openDetailModal(' + index + ')" class="p-2 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:scale-110 transition-transform">' +
      '    <i data-lucide="star" class="w-6 h-6 ' + (isPinned ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-600') + '"></i>' +
      '  </button>' +
      '</div>' +

      '<div class="grid grid-cols-2 gap-4 my-6">' +
      '  <div class="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">' +
      '    <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold mb-1"><i data-lucide="calendar" class="w-3.5 h-3.5"></i> Waktu</div>' +
      '    <div class="font-semibold text-slate-800 dark:text-slate-200">' + (row['Hari'] || '-') + ', ' + (row['Waktu'] || '-') + '</div>' +
      '  </div>' +
      '  <div class="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">' +
      '    <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold mb-1"><i data-lucide="map-pin" class="w-3.5 h-3.5"></i> Ruangan</div>' +
      '    <div class="font-semibold text-slate-800 dark:text-slate-200">' + (row['Keterangan'] || '-') + '</div>' +
      '  </div>' +
      '  <div class="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">' +
      '    <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold mb-1"><i data-lucide="graduation-cap" class="w-3.5 h-3.5"></i> Program Studi</div>' +
      '    <div class="font-semibold text-slate-800 dark:text-slate-200">' + (row['Program Studi'] || '-') + '</div>' +
      '  </div>' +
      '  <div class="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">' +
      '    <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-bold mb-1"><i data-lucide="book" class="w-3.5 h-3.5"></i> Bobot SKS</div>' +
      '    <div class="font-semibold text-slate-800 dark:text-slate-200">' + (row['SKS'] || '-') + ' SKS</div>' +
      '  </div>' +
      '</div>' +

      '<div class="border-t border-slate-200 dark:border-slate-700 pt-4 mt-2">' +
      '  <div class="flex items-center gap-3">' +
      '    <div class="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center flex-shrink-0"><i data-lucide="user" class="w-5 h-5"></i></div>' +
      '    <div>' +
      '      <span class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">Dosen Pengampu</span>' +
      '      <div class="font-bold text-slate-800 dark:text-slate-200 text-sm">' + (row['Dosen Pengampu'] || '-') + '</div>' +
      contactLink +
      '    </div>' +
      '  </div>' +
      '</div>' +
      infoBlock;

    $('detailModal')?.classList.remove('hidden');
    refreshIcons();
  };

  window.closeDetailModal = function () {
    $('detailModal')?.classList.add('hidden');
  };

  // ---------- EXPORT ----------
  window.downloadSchedule = async function () {
    const el = $('scheduleExportArea');
    const watermark = $('exportWatermark');
    if (!el || !watermark || !window.html2canvas) return;

    watermark.classList.remove('hidden');
    const originalBg = el.style.backgroundColor;
    el.style.backgroundColor = document.documentElement.classList.contains('dark') ? '#0f172a' : '#f8fafc';
    el.style.padding = '20px';

    try {
      await new Promise(function (r) { setTimeout(r, 120); });
      const canvas = await window.html2canvas(el, { scale: 2, useCORS: true, logging: false });
      const link = document.createElement('a');
      link.download = 'Jadwal_' + (currentDayName || 'Hari') + '.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (e) {
      console.error(e);
      alert('Gagal mengunduh jadwal.');
    } finally {
      watermark.classList.add('hidden');
      el.style.backgroundColor = originalBg;
      el.style.padding = '';
    }
  };

  // ---------- FETCH (Diperbarui dengan API Spreadsheet Anda) ----------
  window.fetchData = async function () {
    setUIState('loading');

    const scriptUrl = 'https://script.google.com/macros/s/AKfycbxMRcNCZNMLzZH77PUV5fCdTGUa3y9ZHshZ2L2e1NNAAWFV3Ym2SavMQwbdGS9fI7Ak/exec';

    try {
      const response = await fetch(scriptUrl);
      
      if (!response.ok) {
        throw new Error('Gagal terhubung ke server.');
      }

      const data = await response.json();
      
      if (data.error) {
          throw new Error(data.error);
      }

      rawData = data || [];
      populateDropdowns();
      restoreFiltersFromStorage();
      applyFilters();
      
    } catch (error) {
      console.error('Gagal mengambil data:', error);
      setUIState('error');
    }
  };

  // ---------- EVENTS ----------
  function bindEventsOnce() {
    const BIND_KEY = '__JADWAL_UMAD_BOUND__';
    if (window[BIND_KEY]) return;
    window[BIND_KEY] = true;

    $('searchInput')?.addEventListener('input', function () {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(applyFilters, 150);
    });

    $('filterProdi')?.addEventListener('change', applyFilters);
    $('filterSemester')?.addEventListener('change', applyFilters);

    $('bookmarkToggleBtn')?.addEventListener('click', function () {
      showPinnedOnly = !showPinnedOnly;
      applyFilters();
    });

    $('viewToggleBtn')?.addEventListener('click', function () {
      if (viewMode === 'table') viewMode = 'grid';
      else if (viewMode === 'grid') viewMode = 'calendar';
      else viewMode = 'table';

      try { localStorage.setItem('jadwal_view', viewMode); } catch (e) {}
      renderUI();
    });

    $('tomorrowFocusBtn')?.addEventListener('click', function () {
      focusTomorrow = !focusTomorrow;
      try {
        if (focusTomorrow) localStorage.setItem('jadwal_focus', 'tomorrow');
        else localStorage.removeItem('jadwal_focus');
      } catch (e) {}
      applyFilters();
    });

    const modal = $('settingsModal');
    $('openSettingsBtn')?.addEventListener('click', function () { modal?.classList.remove('hidden'); });

    modal?.querySelectorAll('.closeSettingsBtn').forEach(function (btn) {
      btn.addEventListener('click', function () { modal.classList.add('hidden'); });
    });

    modal?.querySelector('.modalOverlay')?.addEventListener('click', function () { modal.classList.add('hidden'); });

    $('applyFilterBtn')?.addEventListener('click', function () {
      applyFilters();
      modal?.classList.add('hidden');
    });
  }

  // ---------- INIT ----------
  function init() {
    refreshIcons();

    const yearEl = $('currentYear');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    updateClock();
    setInterval(updateClock, 10000);

    bindEventsOnce();

    window.fetchData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();