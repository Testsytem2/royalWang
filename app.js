/* =====================================================================
   Royal Palace Portal — Interactive Application Logic
   ===================================================================== */

let currentPage = 'home';
let currentEdictFilter = 'ทั้งหมด';
let currentAdminTab = 'petitions';

function initApp() {
  const dateEl = document.getElementById('headerDateDisplay');
  if (dateEl) dateEl.textContent = `วันราชการ: ${getThaiDateShort()}`;

  loadProfileBadge();
  syncAdminLockUI();
  renderAllViews();
  initOptionalSupabase();

  document.addEventListener('click', (e) => {
    const panel = document.getElementById('divisionsDropdownPanel');
    const btn = document.getElementById('divisionsDropdownBtn');
    if (panel && btn && !panel.contains(e.target) && !btn.contains(e.target)) {
      panel.classList.remove('open');
    }
  });
}

const DIVISION_ICON_CHOICES = [
  'fa-dharmachakra', 'fa-id-badge', 'fa-torii-gate', 'fa-coins',
  'fa-crown', 'fa-shield-halved', 'fa-scroll', 'fa-scale-balanced',
  'fa-landmark', 'fa-chess-rook', 'fa-feather-alt', 'fa-users',
  'fa-gavel', 'fa-book-open', 'fa-compass', 'fa-fan'
];

function renderAllViews() {
  applySiteSettings();
  applySitePermissions();
  populateDivisionSelects();
  renderHomeDashboard();
  renderPetitionSidebar();
  renderRecruitmentTable();
  renderPersonnelTable();
  renderResignationDatalist();
  renderResignationSidebar();
  renderEdictsTable();
  renderVenueSidebar();
  renderVenueAvailabilityHint();
  renderTreasuryLedger();
  renderDisburseBalanceBanner();
  renderTreasuryBudget();
  renderDivisionsPage();
  renderCalendarPage();
  renderReportsPage();
  if (isAdminUnlocked()) renderAdminTab(currentAdminTab);
}

function populateDivisionSelects() {
  const divs = palaceState.divisions || [];
  const orgTitle = (palaceState.siteSettings && palaceState.siteSettings.orgTitle) || 'กรมวัง';
  const centralLabel = `${orgTitle} (ส่วนกลาง)`;

  const setOpts = (id, optionsHtml) => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = optionsHtml;
    if (prev && Array.from(el.options).some((o) => o.value === prev)) {
      el.value = prev;
    }
  };

  setOpts(
    'recruitDivisionFilter',
    `<option value="all">ตำแหน่งทั้งหมด (ทุกหมวดงาน)</option>` +
      divs.map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('')
  );

  setOpts(
    'personnelDivisionFilter',
    `<option value="all">ทุกกรม/หมวด</option>` +
      `<option value="${escapeHtml(centralLabel)}">${escapeHtml(centralLabel)}</option>` +
      divs.map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('')
  );

  setOpts(
    'disbDivision',
    divs.map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('')
  );
}

function hasSitePerm(key) {
  const perms = palaceState.sitePermissions || DEFAULT_PALACE_STATE.sitePermissions;
  return perms[key] !== false;
}

function setRestrictedGate(sectionId, restricted, title, msg) {
  const sec = document.getElementById(sectionId);
  if (!sec) return;
  let gate = sec.querySelector('.perm-gate-card');
  const contentEls = Array.from(sec.children).filter((el) => !el.classList.contains('subpage-hero') && !el.classList.contains('home-hero') && !el.classList.contains('perm-gate-card'));

  if (!restricted) {
    if (gate) gate.remove();
    contentEls.forEach((el) => { el.style.display = ''; });
    return;
  }

  contentEls.forEach((el) => { el.style.display = 'none'; });
  if (!gate) {
    gate = document.createElement('div');
    gate.className = 'perm-gate-card page-container';
    sec.appendChild(gate);
  }
  gate.innerHTML = `
    <div class="parchment-panel" style="max-width:560px; margin:1.5rem auto; text-align:center;">
      <i class="fas fa-shield-halved" style="font-size:2.4rem; color:var(--crimson-main); margin-bottom:0.75rem;"></i>
      <h3 style="font-family:'Maitree',serif; color:#162642; margin-bottom:0.4rem;">${escapeHtml(title)}</h3>
      <p style="color:var(--ink-muted); margin-bottom:1rem;">${escapeHtml(msg)}</p>
      <button class="btn btn-navy btn-sm" onclick="navigateTo('admin')"><i class="fas fa-key"></i> เข้าสู่ระบบผู้ดูแล</button>
    </div>
  `;
}

function toggleFormAccess(formId, allowed, noticeMsg) {
  const form = document.getElementById(formId);
  if (!form || !form.parentElement) return;
  let notice = form.parentElement.querySelector(`.form-lock-notice[data-for="${formId}"]`);
  if (allowed || isAdminUnlocked()) {
    form.style.display = '';
    if (notice) notice.remove();
    return;
  }
  form.style.display = 'none';
  if (!notice) {
    notice = document.createElement('div');
    notice.className = 'form-lock-notice';
    notice.setAttribute('data-for', formId);
    notice.style.cssText = 'background:#fef3c7; border:1.5px solid #f59e0b; color:#78350f; border-radius:10px; padding:1rem; text-align:center; font-weight:600;';
    form.parentElement.appendChild(notice);
  }
  notice.innerHTML = `<i class="fas fa-lock"></i> ${escapeHtml(noticeMsg)}`;
}

function applySitePermissions() {
  const perms = palaceState.sitePermissions || DEFAULT_PALACE_STATE.sitePermissions;
  const adminActive = isAdminUnlocked();

  const maintActive = perms.maintenanceMode === true && !adminActive;
  const publicSections = ['home', 'petition', 'recruitment', 'personnel', 'resignation', 'edicts', 'venues', 'treasury', 'divisions', 'calendar', 'reports'];
  if (maintActive) {
    publicSections.forEach((sec) => {
      setRestrictedGate(
        `page-${sec}`,
        true,
        'ปิดปรับปรุงระบบราชสำนักชั่วคราว',
        perms.maintenanceMessage || 'ขณะนี้ระบบอยู่ระหว่างปิดปรับปรุงชั่วคราว'
      );
    });
    return;
  }

  publicSections.forEach((sec) => setRestrictedGate(`page-${sec}`, false));

  if (!adminActive) {
    setRestrictedGate('page-personnel', !hasSitePerm('allowPublicPersonnel'), 'จำกัดสิทธิ์การเข้าดูทะเบียนบุคลากร', 'หน้านี้สงวนไว้เฉพาะผู้ดูแลระบบตามการตั้งค่าสิทธิ์ของสำนักพระราชวัง');
    setRestrictedGate('page-treasury', !hasSitePerm('allowPublicTreasury'), 'จำกัดสิทธิ์การเข้าดูพระคลังข้างที่', 'หน้าตรวจสอบบัญชีพระคลังข้างที่สงวนสิทธิ์เฉพาะผู้ดูแลระบบ');
    setRestrictedGate('page-reports', !hasSitePerm('allowPublicReports'), 'จำกัดสิทธิ์การเข้าดูรายงานและสถิติ', 'หน้าสรุปรายงานและสถิติสงวนสิทธิ์เฉพาะผู้ดูแลระบบ');
    setRestrictedGate('page-divisions', !hasSitePerm('allowPublicDivisions'), 'จำกัดสิทธิ์การเข้าดูโครงสร้างหมวดงาน', 'หน้าข้อมูลหน่วยงานภายในกรมวังสงวนสิทธิ์เฉพาะผู้ดูแลระบบ');
  }

  toggleFormAccess('petitionForm', hasSitePerm('allowSubmitPetition'), 'ขณะนี้ผู้ดูแลระบบปิดรับการยื่นฎีกาถวายชั่วคราว');
  toggleFormAccess('venueForm', hasSitePerm('allowSubmitVenue'), 'ขณะนี้ผู้ดูแลระบบปิดรับคำร้องขอใช้สถานที่ชั่วคราว');
  toggleFormAccess('resignationForm', hasSitePerm('allowSubmitResignation'), 'ขณะนี้ผู้ดูแลระบบปิดรับคำร้องแจ้งลาออกชั่วคราว');
  toggleFormAccess('disburseForm', hasSitePerm('allowSubmitDisbursement'), 'ขณะนี้ผู้ดูแลระบบปิดรับคำขอเบิกจ่ายชั่วคราว');
}

function applySiteSettings() {
  const s = Object.assign({}, DEFAULT_PALACE_STATE.siteSettings, palaceState.siteSettings || {});
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val || '';
  };
  const setHtmlLines = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = escapeHtml(val || '').replace(/\n/g, '<br>');
  };
  setTxt('brandTitleEn', s.brandTitleEn);
  setTxt('brandTitleTh', s.brandTitleTh);
  setTxt('brandSub', s.brandSub);
  setHtmlLines('heroQuoteText', s.heroQuote);
  setTxt('heroSubText', s.heroSub);
  setHtmlLines('sidebarQuoteBox', s.sidebarQuote);
  setTxt('footerTitleText', s.footerTitle);
  setTxt('footerSubText', s.footerSub);
  setTxt('homeOrgSectionTitle', s.orgSectionTitle);
  setTxt('homeOrgTitlePill', s.orgTitle);
  setTxt('homeDivisionsDivider', `— ${(palaceState.divisions || []).length} หมวดงานหลัก —`);
  setTxt('divisionsPageTitle', s.divisionsPageTitle);
  setTxt('divisionsPageSub', s.divisionsPageSub);
  setTxt('divisionsLeadershipHeading', s.leadershipHeading);
}

/* ---------- Navigation & Dropdown ---------- */
function navigateTo(pageId, optionalFilter) {
  currentPage = pageId;
  document.querySelectorAll('.page-section').forEach((sec) => {
    sec.classList.toggle('active-page', sec.id === `page-${pageId}`);
  });

  document.querySelectorAll('.main-nav .nav-btn').forEach((btn) => {
    const target = btn.getAttribute('data-page');
    const isDivisionChild = ['divisions', 'treasury', 'resignation', 'calendar', 'reports'].includes(pageId);
    if (pageId === 'edicts' && optionalFilter === 'ประกาศ') {
      btn.classList.toggle('active', target === 'announcements');
    } else if (isDivisionChild && target === 'divisions') {
      btn.classList.add('active');
    } else {
      btn.classList.toggle('active', target === pageId);
    }
  });

  if (pageId === 'edicts' && optionalFilter) {
    currentEdictFilter = optionalFilter;
    document.querySelectorAll('#edictTabs .subtab-btn').forEach((b) => {
      b.classList.toggle('active', b.textContent.trim() === optionalFilter);
    });
    renderEdictsTable();
  }

  const panel = document.getElementById('divisionsDropdownPanel');
  if (panel) panel.classList.remove('open');
  const nav = document.getElementById('mainNav');
  if (nav) nav.classList.remove('mobile-open');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleDivisionsMenu(e) {
  e.stopPropagation();
  const btn = document.getElementById('divisionsDropdownBtn');
  const panel = document.getElementById('divisionsDropdownPanel');
  if (!btn || !panel) return;
  const rect = btn.getBoundingClientRect();
  panel.style.top = `${rect.bottom + 6}px`;
  panel.style.left = `${Math.min(rect.left, window.innerWidth - 240)}px`;
  panel.classList.toggle('open');
}

function toggleMobileNav() {
  const nav = document.getElementById('mainNav');
  if (nav) nav.classList.toggle('mobile-open');
}

/* ---------- Profile & Login State ---------- */
function getLoggedInMember() {
  try {
    const raw = localStorage.getItem(PALACE_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.loggedIn) return parsed;
    }
  } catch (e) {}
  return null;
}

function getCurrentAuthUser() {
  const adminSess = getAdminSession();
  if (adminSess && adminSess.unlocked) {
    if (adminSess.level === 'super') {
      return { loggedIn: true, name: 'แอดมินสูงสุด', role: 'เจ้ากรมวัง (Super Admin)', avatar: 'ส', isAdmin: true };
    }
    const rawLabel = String(adminSess.label || 'เจ้าหน้าที่');
    const namePart = rawLabel.split('(')[0].trim() || rawLabel;
    const roleMatch = rawLabel.match(/\(([^)]+)\)/);
    return {
      loggedIn: true,
      name: namePart,
      role: roleMatch ? roleMatch[1] : 'เจ้าหน้าที่ผู้ดูแล',
      avatar: namePart.charAt(0),
      isAdmin: true
    };
  }
  const member = getLoggedInMember();
  if (member) return member;
  return null;
}

function getActiveProfile() {
  const user = getCurrentAuthUser();
  if (user) return user;
  return { loggedIn: false, name: 'ผู้เยี่ยมชม', role: 'บุคคลทั่วไป', avatar: 'ผ' };
}

function loadProfileBadge() {
  const user = getCurrentAuthUser();
  const loginBtn = document.getElementById('headerLoginBtn');
  const pill = document.getElementById('headerProfilePill');
  const av = document.getElementById('headerAvatar');
  const gr = document.getElementById('headerUserGreeting');
  const rl = document.getElementById('headerUserRole');

  if (!user) {
    if (pill) pill.style.display = 'none';
    if (loginBtn) loginBtn.style.display = 'inline-flex';
    return;
  }

  if (loginBtn) loginBtn.style.display = 'none';
  if (pill) pill.style.display = 'flex';
  if (av) av.textContent = user.avatar || user.name.charAt(0);
  if (gr) gr.textContent = `สวัสดี, ${user.name}`;
  if (rl) rl.textContent = `ตำแหน่ง : ${user.role}`;
}

function openLoginModal() {
  openModal('เข้าสู่ระบบสำนักพระราชวัง', `
    <div style="display:grid; gap:1rem;">
      <form onsubmit="loginAsMember(event)" style="background:#fffdf7; border:1px solid var(--parchment-border); padding:0.95rem; border-radius:10px;">
        <h4 style="color:#162642; margin-bottom:0.55rem;"><i class="fas fa-user"></i> เข้าสู่ระบบบุคลากร / สมาชิก</h4>
        <div class="form-group">
          <label class="form-label">ชื่อ-นามสกุล หรือชื่อผู้ใช้งาน <span class="req">*</span></label>
          <input type="text" id="loginMemberName" list="personnelNamesDatalist" class="form-control" placeholder="ระบุชื่อของท่าน..." required>
        </div>
        <div class="form-group">
          <label class="form-label">ตำแหน่ง / บทบาท</label>
          <select id="loginMemberRole" class="form-control">
            <option value="ข้าราชสำนัก">ข้าราชสำนัก</option>
            <option value="เจ้าหน้าที่กรมวัง">เจ้าหน้าที่กรมวัง</option>
            <option value="ราษฎร / ผู้ยื่นเรื่อง">ราษฎร / ผู้ยื่นเรื่อง</option>
          </select>
        </div>
        <button type="submit" class="btn btn-navy btn-sm"><i class="fas fa-right-to-bracket"></i> เข้าสู่ระบบสมาชิก</button>
      </form>

      <div style="background:#fffdf7; border:1px solid var(--parchment-border); padding:0.95rem; border-radius:10px;">
        <h4 style="color:#162642; margin-bottom:0.45rem;"><i class="fas fa-shield-halved"></i> เข้าสู่ระบบผู้ดูแล / เจ้าหน้าที่กรมวัง</h4>
        <div class="form-group">
          <input type="password" id="modalAdminPassInput" class="form-control" placeholder="กรอกรหัสผ่าน" autocomplete="off" onkeydown="if(event.key==='Enter'){ event.preventDefault(); loginAdminFromModal(); }">
        </div>
        <button type="button" class="btn btn-gold btn-sm" onclick="loginAdminFromModal()"><i class="fas fa-key"></i> ยืนยันสิทธิ์ผู้ดูแล</button>
      </div>
    </div>
  `);
}

function loginAsMember(e) {
  e.preventDefault();
  const name = (document.getElementById('loginMemberName').value || '').trim();
  if (!name) return;
  const matched = palaceState.personnel.find((p) => p.name === name);
  const role = matched ? matched.position : (document.getElementById('loginMemberRole').value || 'ข้าราชสำนัก');
  localStorage.setItem(PALACE_PROFILE_KEY, JSON.stringify({
    loggedIn: true,
    name,
    role,
    avatar: name.charAt(0)
  }));
  loadProfileBadge();
  closeModal();
  showToast(`เข้าสู่ระบบในชื่อ "${name}" เรียบร้อยแล้ว`);
}

async function loginAdminFromModal() {
  const modalPass = document.getElementById('modalAdminPassInput');
  const pagePass = document.getElementById('adminPassInput');
  if (modalPass && pagePass) {
    pagePass.value = modalPass.value;
  }
  await unlockAdmin();
  if (isAdminUnlocked()) {
    closeModal();
  }
}

function logoutCurrentUser() {
  localStorage.removeItem(PALACE_PROFILE_KEY);
  sessionStorage.removeItem(PALACE_ADMIN_SESSION_KEY);
  syncAdminLockUI();
  applySitePermissions();
  loadProfileBadge();
  closeModal();
  showToast('ออกจากระบบเรียบร้อยแล้ว');
}

function openProfileModal() {
  const user = getCurrentAuthUser();
  if (!user) {
    openLoginModal();
    return;
  }
  const canEditRole = hasSitePerm('allowRoleSwitch') || isAdminUnlocked();
  openModal('ข้อมูลผู้ใช้งานที่เข้าสู่ระบบ', `
    <div style="margin-bottom:0.5rem;">
      <p style="font-size:0.92rem; color:var(--ink-muted); margin-bottom:0.85rem;">
        เข้าสู่ระบบในชื่อ: <strong>${escapeHtml(user.name)}</strong> (${escapeHtml(user.role)})
      </p>
      ${!user.isAdmin && canEditRole ? `
        <div class="form-group">
          <label class="form-label">แก้ไขชื่อที่ใช้แสดง</label>
          <input type="text" id="profileNameInput" class="form-control" value="${escapeHtml(user.name)}">
        </div>
        <div class="form-group">
          <label class="form-label">ตำแหน่ง / บทบาท</label>
          <select id="profileRoleInput" class="form-control">
            <option value="ข้าราชสำนัก" ${user.role === 'ข้าราชสำนัก' ? 'selected' : ''}>ข้าราชสำนัก</option>
            <option value="เจ้าหน้าที่กรมวัง" ${user.role === 'เจ้าหน้าที่กรมวัง' ? 'selected' : ''}>เจ้าหน้าที่กรมวัง</option>
            <option value="ราษฎร / ผู้ยื่นเรื่อง" ${user.role === 'ราษฎร / ผู้ยื่นเรื่อง' ? 'selected' : ''}>ราษฎร / ผู้ยื่นเรื่อง</option>
          </select>
        </div>
      ` : ''}
      <div class="btn-row">
        ${!user.isAdmin && canEditRole ? `<button class="btn btn-navy btn-sm" onclick="saveProfileModal()"><i class="fas fa-save"></i> บันทึกข้อมูล</button>` : ''}
        <button class="btn btn-gold btn-sm" onclick="closeModal(); navigateTo('admin');"><i class="fas fa-cog"></i> หน้าจัดการระบบ</button>
        <button class="btn btn-crimson btn-sm" onclick="logoutCurrentUser()"><i class="fas fa-right-from-bracket"></i> ออกจากระบบ</button>
      </div>
    </div>
  `);
}

function saveProfileModal() {
  const name = (document.getElementById('profileNameInput')?.value || '').trim();
  if (!name) return;
  const role = document.getElementById('profileRoleInput')?.value || 'ข้าราชสำนัก';
  localStorage.setItem(PALACE_PROFILE_KEY, JSON.stringify({ loggedIn: true, name, role, avatar: name.charAt(0) }));
  loadProfileBadge();
  closeModal();
  showToast(`อัปเดตข้อมูลผู้ใช้งานเป็น "${name}" แล้ว`);
}

/* ---------- 1. HOME DASHBOARD ---------- */
function renderHomeDashboard() {
  const activePersonnel = palaceState.personnel.filter((p) => p.status !== 'พ้นหน้าที่').length;
  const pendingPetitions = palaceState.petitions.filter((p) => p.stage < 3 && p.status !== 'ไม่อนุมัติ').length;
  const pendingVenues = palaceState.venueRequests.filter((v) => v.status === 'รอตรวจสอบ').length;
  const openJobs = palaceState.jobs.filter((j) => j.status === 'เปิดรับสมัคร').length;

  const kpiGrid = document.getElementById('homeKpiGrid');
  if (kpiGrid) {
    kpiGrid.innerHTML = `
      <div class="kpi-tile" onclick="navigateTo('personnel')">
        <i class="fas fa-users"></i>
        <div class="kpi-label">บุคลากรทั้งหมด</div>
        <div class="kpi-value">${activePersonnel} <span style="font-size:0.78rem;font-weight:400;">คน</span></div>
      </div>
      <div class="kpi-tile" onclick="navigateTo('petition')">
        <i class="fas fa-scroll"></i>
        <div class="kpi-label">ฎีกาที่รอพิจารณา</div>
        <div class="kpi-value">${pendingPetitions} <span style="font-size:0.78rem;font-weight:400;">ฉบับ</span></div>
      </div>
      <div class="kpi-tile" onclick="navigateTo('venues')">
        <i class="fas fa-torii-gate"></i>
        <div class="kpi-label">คำร้องขอใช้สถานที่</div>
        <div class="kpi-value">${palaceState.venueRequests.length} <span style="font-size:0.78rem;font-weight:400;">รายการ</span></div>
      </div>
      <div class="kpi-tile" onclick="navigateTo('recruitment')">
        <i class="fas fa-user-plus"></i>
        <div class="kpi-label">ตำแหน่งเปิดรับสมัคร</div>
        <div class="kpi-value">${openJobs} <span style="font-size:0.78rem;font-weight:400;">ตำแหน่ง</span></div>
      </div>
    `;
  }

  const leaderUl = document.getElementById('homeLeadershipList');
  if (leaderUl) {
    leaderUl.innerHTML = palaceState.leadership.map((l) => `
      <li title="${escapeHtml(l.name)}"><i class="fas fa-crown"></i> <span>${escapeHtml(l.role)}</span></li>
    `).join('');
  }

  const divMini = document.getElementById('homeDivisionsMini');
  if (divMini) {
    divMini.innerHTML = palaceState.divisions.map((d) => `
      <button class="div-mini-btn" onclick="openDivisionDetail('${d.id}')">
        <div class="div-mini-icon"><i class="fas ${d.icon}"></i></div>
        <span>${escapeHtml(d.name)}</span>
      </button>
    `).join('');
  }

  const featured = palaceState.edicts.find((e) => e.featured) || palaceState.edicts[0];
  const featuredBox = document.getElementById('homeFeaturedEdict');
  if (featuredBox && featured) {
    featuredBox.innerHTML = `
      <div style="text-align:center;"><span class="ribbon-tag">ประกาศสำคัญ</span></div>
      <div class="featured-edict-body">
        <img src="assets/palace-emblem.jpg" alt="ตราพระราชลัญจกร" class="featured-seal">
        <div class="featured-edict-text">
          <h3>${escapeHtml(featured.title)}</h3>
          <div class="edict-sub">${escapeHtml(featured.subtitle)}</div>
          <div class="edict-date">ประกาศ ณ วันที่ ${escapeHtml(featured.date)}</div>
        </div>
        <button class="btn btn-navy btn-sm" onclick="openEdictModal('${featured.id}')">อ่านรายละเอียด &raquo;</button>
      </div>
    `;
  }

  const newsBox = document.getElementById('homeNewsList');
  if (newsBox) {
    newsBox.innerHTML = palaceState.edicts.slice(0, 3).map((e) => `
      <div class="news-item" onclick="openEdictModal('${e.id}')">
        <div class="news-row">
          <span class="${e.type === 'ราชโองการ' ? 'badge-gold' : 'badge-crimson'}">${escapeHtml(e.type)}</span>
          <div>
            <div class="news-title">${escapeHtml(e.title)}</div>
            <div class="news-date">${escapeHtml(e.date)}</div>
          </div>
        </div>
      </div>
    `).join('');
  }

  const calBox = document.getElementById('homeCalendarBox');
  if (calBox) {
    const firstEv = palaceState.calendarEvents[0];
    calBox.innerHTML = firstEv ? `
      <div class="calendar-feature" onclick="openCalendarModal('${firstEv.id}')">
        <div class="calendar-date-box">
          <div class="cal-day">${escapeHtml(firstEv.day)}</div>
          <div class="cal-month">${escapeHtml(firstEv.month)}</div>
        </div>
        <div>
          <div style="font-weight:700; color:#162642; font-size:0.92rem;">${escapeHtml(firstEv.title)}</div>
          <div style="font-size:0.78rem; color:var(--ink-muted);">${escapeHtml(firstEv.location)}</div>
          <div style="font-size:0.78rem; color:var(--ink-muted);">${escapeHtml(firstEv.time)}</div>
        </div>
      </div>
    ` : '<p style="font-size:0.85rem; color:var(--ink-muted);">ยังไม่มีกำหนดการเร็วๆ นี้</p>';
  }

  populateTrackerDropdown();
  renderHomeTracker();
}

function populateTrackerDropdown() {
  const sel = document.getElementById('homeTrackerSelect');
  if (!sel) return;
  const currentVal = sel.value;
  const items = [
    ...palaceState.petitions.map((p) => ({ id: p.id, label: `[ฎีกา] ${p.id} — ${p.title}` })),
    ...palaceState.venueRequests.map((v) => ({ id: v.id, label: `[สถานที่] ${v.id} — ${v.place}` })),
    ...palaceState.resignations.map((r) => ({ id: r.id, label: `[ลาออก/พ้นหน้าที่] ${r.id} — ${r.applicant}` })),
    ...palaceState.applications.map((a) => ({ id: a.id, label: `[สมัครงาน] ${a.id} — ${a.applicantName}` })),
    ...palaceState.treasuryTransactions.filter((t) => t.type === 'รายจ่าย').map((t) => ({ id: t.id, label: `[เบิกคลัง] ${t.id} — ${t.title}` }))
  ];
  sel.innerHTML = items.map((it) => `<option value="${escapeHtml(it.id)}">${escapeHtml(it.label)}</option>`).join('');
  if (currentVal && items.some((i) => i.id === currentVal)) {
    sel.value = currentVal;
  }
}

function renderHomeTracker() {
  const sel = document.getElementById('homeTrackerSelect');
  const box = document.getElementById('homeTrackerRender');
  if (!sel || !box) return;
  const id = sel.value;
  let item = palaceState.petitions.find((p) => p.id === id);
  let kind = 'ฎีกาถวาย';
  let stage = item ? item.stage : 1;
  let statusText = item ? item.status : '';
  let titleText = item ? `${item.title} (${item.applicant})` : '';

  if (!item) {
    const v = palaceState.venueRequests.find((x) => x.id === id);
    if (v) {
      item = v;
      kind = 'ขอใช้สถานที่';
      stage = v.status === 'อนุมัติแล้ว' ? 3 : v.status === 'เสร็จสิ้น' ? 4 : v.status === 'ไม่อนุมัติ' ? -1 : 2;
      statusText = v.status;
      titleText = `${v.place} — ${v.applicant}`;
    }
  }
  if (!item) {
    const r = palaceState.resignations.find((x) => x.id === id);
    if (r) {
      item = r;
      kind = 'แจ้งลาออก/พ้นหน้าที่';
      stage = r.status === 'อนุมัติแล้ว' ? 4 : r.status === 'ไม่อนุมัติ' ? -1 : 2;
      statusText = r.status;
      titleText = `${r.type} — ${r.applicant}`;
    }
  }
  if (!item) {
    const a = palaceState.applications.find((x) => x.id === id);
    if (a) {
      item = a;
      kind = 'สมัครบุคลากร';
      stage = a.status === 'รับเข้าทำงาน' ? 4 : a.status === 'ไม่ผ่านคัดเลือก' ? -1 : 2;
      statusText = a.status;
      titleText = `${a.jobTitle} — ${a.applicantName}`;
    }
  }
  if (!item) {
    const t = palaceState.treasuryTransactions.find((x) => x.id === id);
    if (t) {
      item = t;
      kind = 'เบิกจ่ายพระคลัง';
      stage = ['เบิกจ่ายแล้ว', 'บันทึกแล้ว'].includes(t.status) ? 4 : t.status === 'ไม่อนุมัติ' ? -1 : 2;
      statusText = t.status;
      titleText = `${t.title} (${formatNumber(t.amount)} ตำลึง)`;
    }
  }

  if (!item) {
    box.innerHTML = '<div class="tracker-steps">ยังไม่มีรายการคำร้องในระบบ</div>';
    return;
  }

  const steps = ['ยื่นคำร้อง', 'อยู่ระหว่างพิจารณา', 'อนุมัติแล้ว', 'ดำเนินการเสร็จสิ้น'];
  const rejected = stage === -1 || ['ไม่อนุมัติ', 'ไม่ผ่านคัดเลือก'].includes(statusText);

  box.innerHTML = `
    <div class="tracker-steps">
      ${steps.map((label, idx) => {
        const stepNum = idx + 1;
        let cls = '';
        let icon = 'fa-circle';
        if (rejected && stepNum === 2) {
          cls = 'current rejected';
          icon = 'fa-times';
        } else if (!rejected && stage > stepNum) {
          cls = 'done';
          icon = 'fa-check';
        } else if (!rejected && stage === stepNum) {
          cls = stage === 4 ? 'done' : 'current';
          icon = stage === 4 ? 'fa-check' : 'fa-hourglass-half';
        }
        return `
          <div class="tracker-step ${cls}">
            <span class="tracker-step-dot"><i class="fas ${icon}"></i></span>
            <span>${label}</span>
          </div>
          ${idx < steps.length - 1 ? '<span class="tracker-arrow"><i class="fas fa-chevron-right"></i></span>' : ''}
        `;
      }).join('')}
    </div>
    <div class="tracker-meta">
      <span><strong>${escapeHtml(item.id)}</strong> (${kind}) : ${escapeHtml(titleText)}</span>
      <span style="color:var(--gold-bright);">สถานะปัจจุบัน: <strong>${escapeHtml(statusText)}</strong></span>
    </div>
  `;
}

function lookupTrackingCode() {
  const input = document.getElementById('homeTrackerCodeInput');
  const code = (input ? input.value : '').trim().toUpperCase();
  if (!code) {
    showToast('กรุณากรอกรหัสคำร้อง เช่น PT-101 หรือ VN-301');
    return;
  }
  const sel = document.getElementById('homeTrackerSelect');
  const opt = Array.from(sel.options).find((o) => o.value.toUpperCase() === code);
  if (opt) {
    sel.value = opt.value;
    renderHomeTracker();
    showToast(`พบข้อมูลคำร้อง ${opt.value} แล้ว`);
  } else {
    showToast(`ไม่พบรหัสคำร้อง "${code}" ในระบบ`);
  }
}

function openTrackingLookupModal() {
  const rows = [
    ...palaceState.petitions.map((p) => ({ id: p.id, kind: 'ฎีกาถวาย', title: p.title, applicant: p.applicant, status: p.status })),
    ...palaceState.venueRequests.map((v) => ({ id: v.id, kind: 'ขอใช้สถานที่', title: v.place, applicant: v.applicant, status: v.status })),
    ...palaceState.resignations.map((r) => ({ id: r.id, kind: 'แจ้งลาออก', title: r.type, applicant: r.applicant, status: r.status })),
    ...palaceState.applications.map((a) => ({ id: a.id, kind: 'สมัครบุคลากร', title: a.jobTitle, applicant: a.applicantName, status: a.status })),
    ...palaceState.treasuryTransactions.filter((t) => t.type === 'รายจ่าย').map((t) => ({ id: t.id, kind: 'เบิกพระคลัง', title: t.title, applicant: t.actor, status: t.status }))
  ];
  openModal('ติดตามสถานะคำร้องทั้งหมด', `
    <div class="table-wrap">
      <table class="palace-table">
        <thead><tr><th>รหัส</th><th>ประเภท</th><th>เรื่อง</th><th>ผู้ยื่น</th><th>สถานะ</th></tr></thead>
        <tbody>
          ${rows.map((r) => `
            <tr>
              <td><strong>${escapeHtml(r.id)}</strong></td>
              <td>${escapeHtml(r.kind)}</td>
              <td>${escapeHtml(r.title)}</td>
              <td>${escapeHtml(r.applicant)}</td>
              <td>${renderStatusPill(r.status)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `);
}

/* ---------- 2. PETITIONS ---------- */
function selectPetitionCategory(cat) {
  const sel = document.getElementById('petCategory');
  if (sel) sel.value = cat;
}

function handleFileBadge(input, badgeId) {
  const badge = document.getElementById(badgeId);
  if (badge) {
    badge.textContent = input.files && input.files[0] ? `${input.files[0].name} (${Math.max(1, Math.round(input.files[0].size / 1024))} KB)` : 'ไม่มีไฟล์ที่เลือก';
  }
}

function resetFormWithBadge(formId, badgeId) {
  const f = document.getElementById(formId);
  if (f) f.reset();
  const b = document.getElementById(badgeId);
  if (b) b.textContent = 'ไม่มีไฟล์ที่เลือก';
}

function generateNextId(prefix, collection, startNum) {
  const nums = (collection || [])
    .map((x) => {
      const m = String(x.id || '').match(/\d+/);
      return m ? Number(m[0]) : 0;
    });
  const maxNum = nums.length ? Math.max(...nums) : startNum - 1;
  return `${prefix}-${Math.max(startNum, maxNum + 1)}`;
}

async function submitPetition(e) {
  e.preventDefault();
  if (!hasSitePerm('allowSubmitPetition') && !isAdminUnlocked()) {
    showToast('ขณะนี้ปิดรับการยื่นฎีกาชั่วคราว');
    return;
  }
  const category = document.getElementById('petCategory').value;
  const applicant = document.getElementById('petApplicant').value.trim();
  const title = document.getElementById('petTitle').value.trim();
  const details = document.getElementById('petDetails').value.trim();
  const fileEl = document.getElementById('petFile');
  const fileObj = fileEl && fileEl.files && fileEl.files[0] ? fileEl.files[0] : null;
  const uploaded = fileObj ? await uploadAttachmentFile(fileObj) : { name: '', url: '' };

  const newId = generateNextId('PT', palaceState.petitions, 101);
  palaceState.petitions.unshift({
    id: newId,
    category,
    title,
    applicant,
    details,
    attachment: uploaded.name,
    attachmentUrl: uploaded.url,
    submittedAt: getThaiDateShort(),
    stage: 1,
    status: 'ยื่นคำร้อง',
    remark: 'อยู่ระหว่างรอเจ้ากรมวังตรวจรับฎีกา'
  });
  logPalaceActivity('ยื่นฎีกาถวาย', `${newId} : ${title}`, newId, applicant);
  savePalaceState();
  resetFormWithBadge('petitionForm', 'petFileName');
  renderAllViews();
  openReceiptModal(newId, 'ใบรับคำร้องฎีกาถวาย', `${category} — ${title}`, applicant);
}

function renderPetitionSidebar() {
  const list = document.getElementById('recentPetitionsList');
  if (!list) return;
  list.innerHTML = palaceState.petitions.slice(0, 4).map((p) => `
    <div class="news-item" onclick="openPetitionModal('${p.id}')">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <strong style="color:#162642; font-size:0.86rem;">${escapeHtml(p.id)} : ${escapeHtml(p.title)}</strong>
        ${renderStatusPill(p.status)}
      </div>
      <div class="news-date">ผู้ยื่น: ${escapeHtml(p.applicant)} • ${escapeHtml(p.submittedAt)}</div>
    </div>
  `).join('');
}

function renderAttachmentBlock(name, url) {
  if (!name) return '';
  if (url) {
    return `
      <div style="margin-top:0.75rem; background:#fffdf7; border:1px solid var(--parchment-border); border-radius:8px; padding:0.6rem 0.8rem; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
        <span><i class="fas fa-paperclip"></i> <strong>เอกสารแนบ:</strong> ${escapeHtml(name)}</span>
        <a class="btn btn-navy btn-sm no-print" href="${escapeHtml(url)}" target="_blank" download="${escapeHtml(name)}"><i class="fas fa-download"></i> เปิด / ดาวน์โหลด</a>
      </div>
    `;
  }
  return `<p style="margin-top:0.6rem;"><strong>เอกสารแนบ:</strong> <i class="fas fa-paperclip"></i> ${escapeHtml(name)}</p>`;
}

function openPetitionModal(id) {
  const p = palaceState.petitions.find((x) => x.id === id);
  if (!p) return;
  openModal(`รายละเอียดฎีกา ${p.id}`, `
    <p><strong>เรื่อง:</strong> ${escapeHtml(p.title)}</p>
    <p><strong>ประเภท:</strong> ${escapeHtml(p.category)}</p>
    <p><strong>ผู้ยื่น:</strong> ${escapeHtml(p.applicant)}</p>
    <p><strong>วันที่ยื่น:</strong> ${escapeHtml(p.submittedAt)}</p>
    <p><strong>สถานะ:</strong> ${renderStatusPill(p.status)}</p>
    <hr style="margin:0.8rem 0; border-color:var(--parchment-border);">
    <p style="white-space:pre-line;">${escapeHtml(p.details)}</p>
    ${renderAttachmentBlock(p.attachment, p.attachmentUrl)}
    ${p.remark ? `<div style="margin-top:0.8rem; background:#efe2c2; padding:0.65rem; border-radius:8px;"><strong>หมายเหตุสำนักพระราชวัง:</strong> ${escapeHtml(p.remark)}</div>` : ''}
    <div class="btn-row no-print" style="margin-top:1rem;">
      <button class="btn btn-gold btn-sm" onclick="window.print()"><i class="fas fa-print"></i> พิมพ์เอกสารฎีกา</button>
    </div>
  `);
}

/* ---------- 3. RECRUITMENT ---------- */
function renderRecruitmentTable() {
  const tbody = document.getElementById('recruitmentTableBody');
  if (!tbody) return;
  const divF = document.getElementById('recruitDivisionFilter').value;
  const stF = document.getElementById('recruitStatusFilter').value;
  const q = (document.getElementById('recruitSearchInput').value || '').trim().toLowerCase();

  const rows = palaceState.jobs.filter((j) => {
    const matchDiv = divF === 'all' || j.division === divF;
    const matchSt = stF === 'all' || j.status === stF;
    const matchQ = !q || j.title.toLowerCase().includes(q) || j.qualification.toLowerCase().includes(q);
    return matchDiv && matchSt && matchQ;
  });

  tbody.innerHTML = rows.length ? rows.map((j, idx) => {
    const hiredCount = palaceState.applications.filter((a) => a.jobId === j.id && a.status === 'รับเข้าทำงาน').length;
    const appCount = palaceState.applications.filter((a) => a.jobId === j.id).length;
    return `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(j.title)}</strong><div style="font-size:0.75rem; color:var(--ink-muted);">มีผู้สมัครแล้ว ${appCount} ราย</div></td>
        <td>${escapeHtml(j.division)}</td>
        <td>${j.slots} อัตรา <span style="font-size:0.76rem; color:var(--ink-muted);">(บรรจุ ${hiredCount}/${j.slots})</span></td>
        <td>${escapeHtml(j.qualification)}</td>
        <td>${escapeHtml(j.period)}</td>
        <td>${renderStatusPill(j.status)}</td>
        <td>
          ${j.status === 'เปิดรับสมัคร'
            ? `<button class="btn btn-navy btn-sm" onclick="openJobApplyModal('${j.id}')">สมัคร</button>`
            : `<button class="btn btn-outline-dark btn-sm" onclick="openJobDetailModal('${j.id}')">ดูรายละเอียด</button>`}
        </td>
      </tr>
    `;
  }).join('') : '<tr><td colspan="8" style="text-align:center;">ไม่พบตำแหน่งที่ค้นหา</td></tr>';
}

function lookupApplicationStatus() {
  const input = document.getElementById('appLookupInput');
  const out = document.getElementById('appLookupResult');
  const code = (input ? input.value : '').trim().toUpperCase();
  if (!code) {
    if (out) out.textContent = 'กรุณากรอกรหัสใบสมัคร เช่น APP-201';
    return;
  }
  const found = palaceState.applications.find((a) => a.id.toUpperCase() === code);
  if (!found) {
    if (out) out.innerHTML = `<span style="color:#991b1b;">ไม่พบใบสมัครรหัส "${escapeHtml(code)}"</span>`;
    return;
  }
  if (out) {
    out.innerHTML = `<strong>${escapeHtml(found.applicantName)}</strong> (${escapeHtml(found.jobTitle)}) — ${renderStatusPill(found.status)}`;
  }
}

function openJobDetailModal(jobId) {
  const j = palaceState.jobs.find((x) => x.id === jobId);
  if (!j) return;
  openModal(`รายละเอียดตำแหน่ง: ${j.title}`, `
    <p><strong>หมวดงาน:</strong> ${escapeHtml(j.division)}</p>
    <p><strong>จำนวนที่รับ:</strong> ${j.slots} อัตรา</p>
    <p><strong>คุณสมบัติ:</strong> ${escapeHtml(j.qualification)}</p>
    <p><strong>กำหนดการ:</strong> ${escapeHtml(j.period)}</p>
    <p><strong>สถานะ:</strong> ${renderStatusPill(j.status)}</p>
    <hr style="margin:0.8rem 0; border-color:var(--parchment-border);">
    <p>${escapeHtml(j.description)}</p>
  `);
}

function openJobApplyModal(jobId) {
  if (!hasSitePerm('allowSubmitRecruitment') && !isAdminUnlocked()) {
    showToast('ขณะนี้ผู้ดูแลระบบปิดรับส่งใบสมัครชั่วคราว');
    return;
  }
  const j = palaceState.jobs.find((x) => x.id === jobId);
  if (!j) return;
  openModal(`สมัครตำแหน่ง: ${j.title}`, `
    <p style="font-size:0.86rem; color:var(--ink-muted); margin-bottom:0.85rem;">
      หมวดงาน: <strong>${escapeHtml(j.division)}</strong> • ${escapeHtml(j.qualification)}
    </p>
    <form onsubmit="submitJobApplication(event, '${j.id}')">
      <div class="form-group">
        <label class="form-label">ชื่อ-นามสกุลผู้สมัคร <span class="req">*</span></label>
        <input type="text" id="appFullName" class="form-control" required placeholder="ระบุชื่อ-นามสกุล">
      </div>
      <div class="form-group">
        <label class="form-label">ช่องทางติดต่อ (Discord / Roblox / หมายเลขติดต่อ) <span class="req">*</span></label>
        <input type="text" id="appContact" class="form-control" required placeholder="เช่น Discord: Username#0000">
      </div>
      <div class="form-group">
        <label class="form-label">ประสบการณ์และเหตุผลที่สมัคร <span class="req">*</span></label>
        <textarea id="appReason" class="form-control" required placeholder="เล่าประสบการณ์หรือความถนัดของท่าน..."></textarea>
      </div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-paper-plane"></i> ส่งใบสมัคร</button>
    </form>
  `);
}

function submitJobApplication(e, jobId) {
  e.preventDefault();
  const j = palaceState.jobs.find((x) => x.id === jobId);
  if (!j) return;
  const applicantName = document.getElementById('appFullName').value.trim();
  const appId = generateNextId('APP', palaceState.applications, 201);
  palaceState.applications.unshift({
    id: appId,
    jobId: j.id,
    jobTitle: j.title,
    division: j.division,
    applicantName,
    contact: document.getElementById('appContact').value.trim(),
    reason: document.getElementById('appReason').value.trim(),
    submittedAt: getThaiDateShort(),
    status: 'รอพิจารณา'
  });
  logPalaceActivity('ส่งใบสมัครบุคลากร', `${appId} ตำแหน่ง ${j.title}`, appId, applicantName);
  savePalaceState();
  closeModal();
  renderAllViews();
  openReceiptModal(appId, 'ใบรับสมัครเข้าทำงานกรมวัง', `ตำแหน่ง ${j.title} (${j.division})`, applicantName);
}

/* ---------- 4. PERSONNEL REGISTRY ---------- */
function renderPersonnelTable() {
  const tbody = document.getElementById('personnelTableBody');
  if (!tbody) return;
  const q = (document.getElementById('personnelSearchInput').value || '').trim().toLowerCase();
  const divF = document.getElementById('personnelDivisionFilter').value;
  const stF = document.getElementById('personnelStatusFilter').value;

  const rows = palaceState.personnel.filter((p) => {
    const matchDiv = divF === 'all' || p.division === divF;
    const matchSt = stF === 'all' || p.status === stF;
    const matchQ = !q || p.name.toLowerCase().includes(q) || p.position.toLowerCase().includes(q) || p.rank.toLowerCase().includes(q);
    return matchDiv && matchSt && matchQ;
  });

  tbody.innerHTML = rows.length ? rows.map((p, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td><strong>${escapeHtml(p.name)}</strong></td>
      <td>${escapeHtml(p.position)}</td>
      <td>${escapeHtml(p.rank)}</td>
      <td>${escapeHtml(p.division)}</td>
      <td>${renderStatusPill(p.status)}</td>
      <td><button class="btn btn-navy btn-sm" onclick="openPersonnelModal('${p.id}')">ดูข้อมูล</button></td>
    </tr>
  `).join('') : '<tr><td colspan="7" style="text-align:center;">ไม่พบข้อมูลบุคลากร</td></tr>';
}

function openPersonnelModal(id) {
  const p = palaceState.personnel.find((x) => x.id === id);
  if (!p) return;
  openModal(`แฟ้มประวัติบุคลากร: ${p.name}`, `
    <p><strong>รหัสทะเบียน:</strong> ${escapeHtml(p.id)}</p>
    <p><strong>ชื่อ-นามสกุล:</strong> ${escapeHtml(p.name)}</p>
    <p><strong>ตำแหน่ง:</strong> ${escapeHtml(p.position)}</p>
    <p><strong>ยศ / บรรดาศักดิ์:</strong> ${escapeHtml(p.rank)}</p>
    <p><strong>สังกัดกรม / หมวด:</strong> ${escapeHtml(p.division)}</p>
    <p><strong>วันที่เข้ารับตำแหน่ง:</strong> ${escapeHtml(p.appointedDate || '-')}</p>
    <p><strong>สถานะ:</strong> ${renderStatusPill(p.status)}</p>
    <hr style="margin:0.8rem 0; border-color:var(--parchment-border);">
    <p><strong>หน้าที่ความรับผิดชอบ / บันทึก:</strong><br>${escapeHtml(p.note || '-')}</p>
  `);
}

/* ---------- 5. RESIGNATION ---------- */
function selectResType(val) {
  const sel = document.getElementById('resType');
  if (sel) sel.value = val;
}

function renderResignationDatalist() {
  const dl = document.getElementById('personnelNamesDatalist');
  if (!dl) return;
  dl.innerHTML = palaceState.personnel
    .filter((p) => p.status !== 'พ้นหน้าที่')
    .map((p) => `<option value="${escapeHtml(p.name)}">${escapeHtml(p.position)} (${escapeHtml(p.division)})</option>`)
    .join('');
}

function autoFillResignationFromPersonnel() {
  const nameVal = (document.getElementById('resApplicant')?.value || '').trim();
  const match = palaceState.personnel.find((p) => p.name === nameVal);
  const posEl = document.getElementById('resPosition');
  if (match && posEl) {
    posEl.value = `${match.position} (${match.division})`;
  }
}

async function submitResignation(e) {
  e.preventDefault();
  if (!hasSitePerm('allowSubmitResignation') && !isAdminUnlocked()) {
    showToast('ขณะนี้ปิดรับคำร้องแจ้งลาออกชั่วคราว');
    return;
  }
  const fileEl = document.getElementById('resFile');
  const fileObj = fileEl && fileEl.files && fileEl.files[0] ? fileEl.files[0] : null;
  const uploaded = fileObj ? await uploadAttachmentFile(fileObj) : { name: '', url: '' };
  const applicant = document.getElementById('resApplicant').value.trim();
  const type = document.getElementById('resType').value;
  const newId = generateNextId('RS', palaceState.resignations, 401);
  palaceState.resignations.unshift({
    id: newId,
    type,
    applicant,
    position: document.getElementById('resPosition').value.trim(),
    effectiveDate: document.getElementById('resDate').value,
    reason: document.getElementById('resReason').value.trim(),
    attachment: uploaded.name,
    attachmentUrl: uploaded.url,
    status: 'รอพิจารณา'
  });
  logPalaceActivity('ยื่นคำร้องแจ้งลาออก/พ้นหน้าที่', `${newId} : ${type}`, newId, applicant);
  savePalaceState();
  resetFormWithBadge('resignationForm', 'resFileName');
  renderAllViews();
  openReceiptModal(newId, 'ใบรับคำร้องแจ้งลาออก / พ้นหน้าที่', type, applicant);
}

function renderResignationSidebar() {
  const list = document.getElementById('recentResignationsList');
  if (!list) return;
  list.innerHTML = palaceState.resignations.slice(0, 4).map((r) => `
    <div class="news-item" onclick="openResignationModal('${r.id}')">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <strong style="color:#162642; font-size:0.86rem;">${escapeHtml(r.id)} : ${escapeHtml(r.applicant)}</strong>
        ${renderStatusPill(r.status)}
      </div>
      <div class="news-date">${escapeHtml(r.type)} • มีผล ${escapeHtml(r.effectiveDate)}</div>
    </div>
  `).join('');
}

function openResignationModal(id) {
  const r = palaceState.resignations.find((x) => x.id === id);
  if (!r) return;
  openModal(`รายละเอียดคำร้อง ${r.id}`, `
    <p><strong>ผู้ยื่นคำร้อง:</strong> ${escapeHtml(r.applicant)}</p>
    <p><strong>ประเภท:</strong> ${escapeHtml(r.type)}</p>
    <p><strong>ตำแหน่ง / สังกัด:</strong> ${escapeHtml(r.position)}</p>
    <p><strong>วันที่มีผล:</strong> ${escapeHtml(r.effectiveDate)}</p>
    <p><strong>สถานะ:</strong> ${renderStatusPill(r.status)}</p>
    <hr style="margin:0.8rem 0; border-color:var(--parchment-border);">
    <p style="white-space:pre-line;"><strong>เหตุผล:</strong><br>${escapeHtml(r.reason)}</p>
    ${renderAttachmentBlock(r.attachment, r.attachmentUrl)}
  `);
}

/* ---------- 6. EDICTS & ANNOUNCEMENTS ---------- */
function filterEdicts(type, btn) {
  currentEdictFilter = type;
  document.querySelectorAll('#edictTabs .subtab-btn').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderEdictsTable();
}

function renderEdictsTable() {
  const tbody = document.getElementById('edictsTableBody');
  if (!tbody) return;
  const q = (document.getElementById('edictSearchInput')?.value || '').trim().toLowerCase();
  const rows = palaceState.edicts.filter((e) => {
    const matchType = currentEdictFilter === 'ทั้งหมด' || e.type === currentEdictFilter;
    const matchQ = !q || e.title.toLowerCase().includes(q) || e.content.toLowerCase().includes(q);
    return matchType && matchQ;
  });

  tbody.innerHTML = rows.length ? rows.map((e, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td><span class="${e.type === 'ราชโองการ' ? 'badge-gold' : 'badge-crimson'}">${escapeHtml(e.type)}</span></td>
      <td>
        <strong style="cursor:pointer; color:#162642;" onclick="openEdictModal('${e.id}')">${escapeHtml(e.title)}</strong>
        <div style="font-size:0.78rem; color:var(--ink-muted);">${escapeHtml(e.subtitle)}</div>
      </td>
      <td>${escapeHtml(e.date)}</td>
      <td>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button class="btn btn-navy btn-sm" onclick="openEdictModal('${e.id}')"><i class="fas fa-eye"></i> อ่าน</button>
          <button class="btn btn-gold btn-sm" onclick="downloadEdictText('${e.id}')"><i class="fas fa-download"></i> ดาวน์โหลด</button>
        </div>
      </td>
    </tr>
  `).join('') : '<tr><td colspan="5" style="text-align:center;">ไม่พบเอกสารราชโองการหรือประกาศ</td></tr>';
}

function openEdictModal(id) {
  const e = palaceState.edicts.find((x) => x.id === id);
  if (!e) return;
  openModal(`${e.type}: ${e.title}`, `
    <div style="text-align:center; margin-bottom:1rem;">
      <img src="assets/palace-emblem.jpg" alt="ตราพระราชลัญจกร" style="width:66px; height:66px; border-radius:50%; border:2px solid var(--gold-main);">
      <div style="margin-top:6px;"><span class="${e.type === 'ราชโองการ' ? 'badge-gold' : 'badge-crimson'}">${escapeHtml(e.type)}</span></div>
      <h3 style="font-family:'Maitree',serif; color:#162642; margin-top:6px;">${escapeHtml(e.title)}</h3>
      <div style="font-size:0.84rem; color:var(--ink-muted);">ประกาศ ณ วันที่ ${escapeHtml(e.date)}</div>
    </div>
    <div style="background:#fffdf7; border:1.5px solid var(--parchment-border); border-radius:10px; padding:1rem; line-height:1.75;">
      <p style="font-weight:600; margin-bottom:0.5rem;">${escapeHtml(e.subtitle)}</p>
      <p style="white-space:pre-line;">${escapeHtml(e.content)}</p>
    </div>
    <div class="btn-row no-print" style="margin-top:1rem;">
      <button class="btn btn-navy btn-sm" onclick="downloadEdictText('${e.id}')"><i class="fas fa-download"></i> ดาวน์โหลดฉบับเต็ม (.txt)</button>
      <button class="btn btn-gold btn-sm" onclick="window.print()"><i class="fas fa-print"></i> พิมพ์เอกสารราชการ</button>
    </div>
  `);
}

function downloadEdictText(id) {
  const e = palaceState.edicts.find((x) => x.id === id);
  if (!e) return;
  const body = [
    '====================================================',
    'สำนักพระราชวัง (กรมวัง) — Royal Palace Portal',
    '====================================================',
    `ประเภท : ${e.type}`,
    `เลขที่เอกสาร : ${e.id}`,
    `เรื่อง : ${e.title}`,
    `สาระสำคัญ : ${e.subtitle}`,
    `วันที่ประกาศ : ${e.date}`,
    '----------------------------------------------------',
    e.content,
    '===================================================='
  ].join('\n');
  const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${e.id}_${e.type}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast(`ดาวน์โหลด "${e.title}" สำเร็จ`);
}

/* ---------- 7. VENUES ---------- */
function selectVenuePlace(place) {
  const sel = document.getElementById('venPlace');
  if (sel) sel.value = place;
  renderVenueAvailabilityHint();
}

function normalizeComparableDate(dateStr) {
  const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(dateStr || '').trim();
  let year = Number(m[1]);
  if (year > 2400) year -= 543;
  return `${year}-${m[2]}-${m[3]}`;
}

function findVenueConflicts(place, dateStr) {
  if (!place || !dateStr) return [];
  const norm = normalizeComparableDate(dateStr);
  return palaceState.venueRequests.filter(
    (v) => v.place === place && normalizeComparableDate(v.date) === norm && v.status !== 'ไม่อนุมัติ'
  );
}

function renderVenueAvailabilityHint() {
  const box = document.getElementById('venueAvailabilityHint');
  const place = document.getElementById('venPlace')?.value || '';
  const dateStr = document.getElementById('venDate')?.value || '';
  if (!box) return;
  if (!place || !dateStr) {
    box.innerHTML = '';
    return;
  }
  const conflicts = findVenueConflicts(place, dateStr);
  const approved = conflicts.filter((c) => c.status === 'อนุมัติแล้ว');
  if (approved.length) {
    box.innerHTML = `
      <div style="background:#fee2e2; border:1px solid #fca5a5; color:#991b1b; padding:0.65rem 0.85rem; border-radius:8px; font-size:0.84rem;">
        <i class="fas fa-triangle-exclamation"></i> <strong>แจ้งเตือน:</strong> ${escapeHtml(place)} วันที่ ${escapeHtml(dateStr)} มีรายการอนุมัติแล้ว (${approved.map((a) => `${a.time} — ${a.applicant}`).join(', ')}) กรุณาเลือกช่วงเวลาที่ไม่ซ้ำซ้อน
      </div>
    `;
  } else if (conflicts.length) {
    box.innerHTML = `
      <div style="background:#fef3c7; border:1px solid #fcd34d; color:#92400e; padding:0.65rem 0.85rem; border-radius:8px; font-size:0.84rem;">
        <i class="fas fa-clock"></i> มีคำร้องรออนุมัติในวันเดียวกัน ${conflicts.length} รายการ (${conflicts.map((c) => c.time).join(', ')})
      </div>
    `;
  } else {
    box.innerHTML = `
      <div style="background:#dcfce7; border:1px solid #86efac; color:#166534; padding:0.6rem 0.85rem; border-radius:8px; font-size:0.84rem;">
        <i class="fas fa-check-circle"></i> ${escapeHtml(place)} วันที่ ${escapeHtml(dateStr)} ว่างพร้อมยื่นคำร้อง
      </div>
    `;
  }
}

function submitVenueRequest(e) {
  e.preventDefault();
  if (!hasSitePerm('allowSubmitVenue') && !isAdminUnlocked()) {
    showToast('ขณะนี้ปิดรับคำร้องขอใช้สถานที่ชั่วคราว');
    return;
  }
  const place = document.getElementById('venPlace').value;
  const applicant = document.getElementById('venApplicant').value.trim();
  const date = document.getElementById('venDate').value;
  const time = document.getElementById('venTime').value.trim();
  const purpose = document.getElementById('venPurpose').value.trim();

  const exactConflict = findVenueConflicts(place, date).find(
    (c) => c.status === 'อนุมัติแล้ว' && c.time.trim() === time
  );
  if (exactConflict) {
    showToast(`ไม่สามารถจองซ้ำได้: ${place} ช่วงเวลา ${time} ได้รับการอนุมัติให้ ${exactConflict.applicant} แล้ว`);
    return;
  }

  const newId = generateNextId('VN', palaceState.venueRequests, 301);
  palaceState.venueRequests.unshift({
    id: newId,
    place,
    applicant,
    date,
    time,
    purpose,
    status: 'รอตรวจสอบ'
  });
  logPalaceActivity('ยื่นคำร้องขอใช้สถานที่', `${newId} : ${place} (${date} ${time})`, newId, applicant);
  savePalaceState();
  document.getElementById('venueForm').reset();
  renderAllViews();
  openReceiptModal(newId, 'ใบรับคำร้องขออนุญาตใช้สถานที่', `${place} วันที่ ${date} (${time})`, applicant);
}

function renderVenueSidebar() {
  const list = document.getElementById('recentVenuesList');
  if (!list) return;
  list.innerHTML = palaceState.venueRequests.slice(0, 4).map((v) => `
    <div class="news-item" onclick="openVenueModal('${v.id}')">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <strong style="color:#162642; font-size:0.86rem;">${escapeHtml(v.place)} (${escapeHtml(v.id)})</strong>
        ${renderStatusPill(v.status)}
      </div>
      <div class="news-date">${escapeHtml(v.date)} เวลา ${escapeHtml(v.time)} • ${escapeHtml(v.applicant)}</div>
    </div>
  `).join('');
}

function openVenueModal(id) {
  const v = palaceState.venueRequests.find((x) => x.id === id);
  if (!v) return;
  openModal(`คำร้องใช้สถานที่ ${v.id}`, `
    <p><strong>สถานที่:</strong> ${escapeHtml(v.place)}</p>
    <p><strong>ผู้ขอใช้:</strong> ${escapeHtml(v.applicant)}</p>
    <p><strong>วันที่ใช้งาน:</strong> ${escapeHtml(v.date)}</p>
    <p><strong>ช่วงเวลา:</strong> ${escapeHtml(v.time)}</p>
    <p><strong>สถานะ:</strong> ${renderStatusPill(v.status)}</p>
    <hr style="margin:0.8rem 0; border-color:var(--parchment-border);">
    <p><strong>วัตถุประสงค์:</strong><br>${escapeHtml(v.purpose)}</p>
  `);
}

/* ---------- 8. TREASURY ---------- */
function switchTreasuryTab(tab, btn) {
  ['ledger', 'disburse', 'budget'].forEach((t) => {
    const el = document.getElementById(`treasury-tab-${t}`);
    if (el) el.style.display = t === tab ? 'block' : 'none';
  });
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.subtab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  }
  if (tab === 'budget') renderTreasuryBudget();
}

function renderTreasuryLedger() {
  const kpiRow = document.getElementById('treasuryKpiRow');
  const tbody = document.getElementById('treasuryTableBody');
  if (!kpiRow || !tbody) return;

  const approvedIncome = palaceState.treasuryTransactions
    .filter((t) => t.type === 'รายรับ')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const approvedExpense = palaceState.treasuryTransactions
    .filter((t) => t.type === 'รายจ่าย' && t.status !== 'รออนุมัติ' && t.status !== 'ไม่อนุมัติ')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const balance = approvedIncome - approvedExpense;

  kpiRow.innerHTML = `
    <div class="treasury-card t-income">
      <div class="treasury-icon"><i class="fas fa-arrow-trend-up"></i></div>
      <div>
        <div class="t-label">รายรับทั้งหมด</div>
        <div class="t-amount">${formatNumber(approvedIncome)} ตำลึง</div>
      </div>
    </div>
    <div class="treasury-card t-expense">
      <div class="treasury-icon"><i class="fas fa-arrow-trend-down"></i></div>
      <div>
        <div class="t-label">รายจ่ายทั้งหมด</div>
        <div class="t-amount">${formatNumber(approvedExpense)} ตำลึง</div>
      </div>
    </div>
    <div class="treasury-card t-balance">
      <div class="treasury-icon"><i class="fas fa-coins"></i></div>
      <div>
        <div class="t-label">ยอดคงเหลือ</div>
        <div class="t-amount">${formatNumber(balance)} ตำลึง</div>
      </div>
    </div>
  `;

  const typeF = document.getElementById('treasuryTypeFilter').value;
  const q = (document.getElementById('treasurySearchInput').value || '').trim().toLowerCase();

  const rows = palaceState.treasuryTransactions.filter((t) => {
    const matchT = typeF === 'all' || t.type === typeF;
    const matchQ = !q || t.title.toLowerCase().includes(q) || t.actor.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    return matchT && matchQ;
  });

  tbody.innerHTML = rows.map((t, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td>${escapeHtml(t.date)}</td>
      <td><strong>${escapeHtml(t.title)}</strong></td>
      <td>${t.type === 'รายรับ' ? '<span class="status-pill pill-green">รายรับ</span>' : '<span class="status-pill pill-red">รายจ่าย</span>'}</td>
      <td style="font-weight:700; color:${t.type === 'รายรับ' ? '#166534' : '#991b1b'};">
        ${t.type === 'รายรับ' ? '+' : '-'}${formatNumber(t.amount)} ตำลึง
      </td>
      <td>${escapeHtml(t.actor)}</td>
      <td>${renderStatusPill(t.status)}</td>
      <td><button class="btn btn-navy btn-sm" onclick="openTreasuryModal('${t.id}')">ดูรายละเอียด</button></td>
    </tr>
  `).join('');
}

function openTreasuryModal(id) {
  const t = palaceState.treasuryTransactions.find((x) => x.id === id);
  if (!t) return;
  openModal(`รายการพระคลังข้างที่ ${t.id}`, `
    <p><strong>รายการ:</strong> ${escapeHtml(t.title)}</p>
    <p><strong>ประเภท:</strong> ${escapeHtml(t.type)} (${escapeHtml(t.category)})</p>
    <p><strong>วันที่:</strong> ${escapeHtml(t.date)}</p>
    <p><strong>จำนวนเงิน:</strong> ${formatNumber(t.amount)} ตำลึง</p>
    <p><strong>ผู้เบิก / ผู้ดำเนินการ:</strong> ${escapeHtml(t.actor)}</p>
    <p><strong>สถานะ:</strong> ${renderStatusPill(t.status)}</p>
    <hr style="margin:0.8rem 0; border-color:var(--parchment-border);">
    <p><strong>บันทึกประกอบรายการ:</strong><br>${escapeHtml(t.note || '-')}</p>
  `);
}

function getTreasurySummary() {
  const approvedIncome = palaceState.treasuryTransactions
    .filter((t) => t.type === 'รายรับ')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const approvedExpense = palaceState.treasuryTransactions
    .filter((t) => t.type === 'รายจ่าย' && t.status !== 'รออนุมัติ' && t.status !== 'ไม่อนุมัติ')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  return {
    income: approvedIncome,
    expense: approvedExpense,
    balance: approvedIncome - approvedExpense
  };
}

function renderDisburseBalanceBanner() {
  const box = document.getElementById('disburseBalanceBanner');
  if (!box) return;
  const summary = getTreasurySummary();
  const divName = document.getElementById('disbDivision')?.value || 'หมวดพิธี';
  const divObj = palaceState.divisions.find((d) => d.name === divName);
  let divLine = '';
  if (divObj) {
    const spent = palaceState.treasuryTransactions
      .filter((t) => t.type === 'รายจ่าย' && t.category === divObj.name && t.status !== 'รออนุมัติ' && t.status !== 'ไม่อนุมัติ')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const rem = Math.max(0, divObj.budgetAllocated - spent);
    divLine = ` • งบคงเหลือของ ${escapeHtml(divObj.name)}: <strong>${formatNumber(rem)} ตำลึง</strong>`;
  }
  box.innerHTML = `
    <div style="background:#fffdf7; border:1px solid var(--parchment-border); border-radius:8px; padding:0.65rem 0.9rem; font-size:0.86rem; color:#162642;">
      <i class="fas fa-coins" style="color:var(--gold-muted);"></i> ยอดพระคลังข้างที่คงเหลือปัจจุบัน: <strong>${formatNumber(summary.balance)} ตำลึง</strong>${divLine}
    </div>
  `;
}

function submitDisbursement(e) {
  e.preventDefault();
  if (!hasSitePerm('allowSubmitDisbursement') && !isAdminUnlocked()) {
    showToast('ขณะนี้ปิดรับคำขอเบิกจ่ายชั่วคราว');
    return;
  }
  const amount = Number(document.getElementById('disbAmount').value);
  const summary = getTreasurySummary();
  if (amount > summary.balance) {
    showToast(`ไม่สามารถยื่นเบิก ${formatNumber(amount)} ตำลึงได้ เนื่องจากเกินยอดคงเหลือในคลัง (${formatNumber(summary.balance)} ตำลึง)`);
    return;
  }

  const applicant = document.getElementById('disbApplicant').value.trim();
  const title = document.getElementById('disbTitle').value.trim();
  const category = document.getElementById('disbDivision').value;
  const newId = generateNextId('TR', palaceState.treasuryTransactions, 501);
  palaceState.treasuryTransactions.unshift({
    id: newId,
    date: getThaiDateShort(),
    title,
    type: 'รายจ่าย',
    category,
    amount,
    actor: applicant,
    status: 'รออนุมัติ',
    note: document.getElementById('disbNote').value.trim()
  });
  logPalaceActivity('ขอเบิกจ่ายพระคลังข้างที่', `${newId} : ${title} (${formatNumber(amount)} ตำลึง)`, newId, applicant);
  savePalaceState();
  document.getElementById('disburseForm').reset();
  renderAllViews();
  openReceiptModal(newId, 'ใบคำขอเบิกจ่ายพระคลังข้างที่', `${title} — ${formatNumber(amount)} ตำลึง (${category})`, applicant);
}

function renderTreasuryBudget() {
  const box = document.getElementById('treasuryBudgetBreakdown');
  if (!box) return;
  box.innerHTML = palaceState.divisions.map((d) => {
    const spent = palaceState.treasuryTransactions
      .filter((t) => t.type === 'รายจ่าย' && t.category === d.name && t.status !== 'รออนุมัติ' && t.status !== 'ไม่อนุมัติ')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const pct = Math.min(100, Math.round((spent / d.budgetAllocated) * 100));
    const rem = Math.max(0, d.budgetAllocated - spent);
    return `
      <div style="background:#fffdf7; border:1px solid var(--parchment-border); border-radius:10px; padding:0.9rem; margin-bottom:0.8rem;">
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-bottom:0.4rem;">
          <strong><i class="fas ${d.icon}" style="color:var(--gold-muted);"></i> ${escapeHtml(d.name)}</strong>
          <span style="font-size:0.86rem;">ใช้ไป <strong>${formatNumber(spent)}</strong> / ${formatNumber(d.budgetAllocated)} ตำลึง (คงเหลือ ${formatNumber(rem)} ตำลึง)</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
      </div>
    `;
  }).join('');
}

/* ---------- 9. DIVISIONS ---------- */
function canManageDivisions() {
  return isSuperAdmin() || hasAdminPerm('divisions');
}

function renderDivisionsPage() {
  const adminBar = document.getElementById('divisionsAdminBar');
  const canManage = canManageDivisions();
  if (adminBar) adminBar.style.display = canManage ? 'block' : 'none';

  const leadersGrid = document.getElementById('divisionsLeadersGrid');
  const cardsGrid = document.getElementById('divisionsCardsGrid');
  if (leadersGrid) {
    leadersGrid.innerHTML = palaceState.leadership.map((l, idx) => `
      <div class="kpi-tile" style="text-align:left; padding:0.9rem; cursor:default;">
        <div style="color:var(--gold-bright); font-weight:700; font-size:0.95rem;"><i class="fas fa-crown"></i> ${escapeHtml(l.role)}</div>
        <div style="color:#fff; font-size:1.05rem; font-weight:600; margin-top:4px;">${escapeHtml(l.name)}</div>
        <div style="color:var(--text-light-muted); font-size:0.8rem; margin-top:2px;">ยศ: ${escapeHtml(l.rank)} • ${escapeHtml(l.division)}</div>
        ${canManage ? `
          <div style="display:flex; gap:5px; margin-top:0.65rem; flex-wrap:wrap;">
            <button class="btn btn-gold btn-sm" onclick="openEditLeaderModal(${idx})"><i class="fas fa-pen"></i> แก้ไข</button>
            <button class="btn btn-crimson btn-sm" onclick="deleteLeader(${idx})"><i class="fas fa-trash"></i></button>
          </div>
        ` : ''}
      </div>
    `).join('');
  }
  if (cardsGrid) {
    cardsGrid.innerHTML = palaceState.divisions.map((d, idx) => {
      const staffCount = palaceState.personnel.filter((p) => p.division === d.name && p.status !== 'พ้นหน้าที่').length;
      return `
        <div class="division-card">
          <div class="division-header">
            <div class="division-badge-lg"><i class="fas ${escapeHtml(d.icon || 'fa-sitemap')}"></i></div>
            <div>
              <h3 style="font-family:'Maitree',serif; color:#162642;">${escapeHtml(d.name)}</h3>
              <div style="font-size:0.82rem; color:var(--ink-muted);">หัวหน้าหน่วยงาน: <strong>${escapeHtml(d.head)}</strong></div>
            </div>
          </div>
          <p style="font-size:0.9rem; margin-bottom:0.85rem;">${escapeHtml(d.summary)}</p>
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <span class="status-pill pill-blue"><i class="fas fa-users"></i> บุคลากร ${staffCount} นาย</span>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">
              <button class="btn btn-navy btn-sm" onclick="filterPersonnelByDivision('${escapeHtml(d.name)}')">ดูรายชื่อบุคลากร</button>
              ${canManage ? `
                <button class="btn btn-outline-dark btn-sm" onclick="moveDivision('${d.id}', -1)" title="เลื่อนขึ้น" ${idx === 0 ? 'disabled' : ''}><i class="fas fa-arrow-up"></i></button>
                <button class="btn btn-outline-dark btn-sm" onclick="moveDivision('${d.id}', 1)" title="เลื่อนลง" ${idx === palaceState.divisions.length - 1 ? 'disabled' : ''}><i class="fas fa-arrow-down"></i></button>
                <button class="btn btn-gold btn-sm" onclick="openEditDivisionModal('${d.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                <button class="btn btn-crimson btn-sm" onclick="deleteDivision('${d.id}')"><i class="fas fa-trash"></i></button>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
}

function openDivisionDetail(divId) {
  const d = palaceState.divisions.find((x) => x.id === divId);
  if (!d) return;
  const members = palaceState.personnel.filter((p) => p.division === d.name);
  openModal(`ข้อมูลหน่วยงาน: ${d.name}`, `
    <p><strong>หัวหน้าหมวดงาน:</strong> ${escapeHtml(d.head)}</p>
    <p style="margin-top:0.4rem;">${escapeHtml(d.summary)}</p>
    <hr style="margin:0.8rem 0; border-color:var(--parchment-border);">
    <p><strong>ข้าราชสำนักในสังกัด (${members.length} ราย):</strong></p>
    <ul style="margin:0.4rem 0 0 1.2rem;">
      ${members.map((m) => `<li>${escapeHtml(m.name)} — ${escapeHtml(m.position)} (${escapeHtml(m.rank)})</li>`).join('')}
    </ul>
  `);
}

function filterPersonnelByDivision(divName) {
  navigateTo('personnel');
  const sel = document.getElementById('personnelDivisionFilter');
  if (sel) sel.value = divName;
  renderPersonnelTable();
}

/* ---------- 10. CALENDAR ---------- */
function renderCalendarPage() {
  const box = document.getElementById('calendarListContainer');
  if (!box) return;
  box.innerHTML = palaceState.calendarEvents.map((ev) => `
    <div class="calendar-feature" onclick="openCalendarModal('${ev.id}')">
      <div class="calendar-date-box">
        <div class="cal-day">${escapeHtml(ev.day)}</div>
        <div class="cal-month">${escapeHtml(ev.month)}</div>
      </div>
      <div style="flex:1;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong style="color:#162642; font-size:1rem;">${escapeHtml(ev.title)}</strong>
          <span class="badge-gold">${escapeHtml(ev.category)}</span>
        </div>
        <div style="font-size:0.84rem; color:var(--ink-muted); margin-top:2px;">${escapeHtml(ev.location)} • ${escapeHtml(ev.time)}</div>
        <div style="font-size:0.85rem; margin-top:4px;">${escapeHtml(ev.detail)}</div>
      </div>
    </div>
  `).join('');
}

function openCalendarModal(id) {
  const ev = palaceState.calendarEvents.find((x) => x.id === id);
  if (!ev) return;
  openModal(`กำหนดการ: ${ev.title}`, `
    <p><strong>วันที่:</strong> ${escapeHtml(ev.day)} ${escapeHtml(ev.month)}</p>
    <p><strong>เวลา:</strong> ${escapeHtml(ev.time)}</p>
    <p><strong>สถานที่:</strong> ${escapeHtml(ev.location)}</p>
    <p><strong>ประเภท:</strong> ${escapeHtml(ev.category)}</p>
    <hr style="margin:0.8rem 0; border-color:var(--parchment-border);">
    <p>${escapeHtml(ev.detail)}</p>
  `);
}

/* ---------- 11. REPORTS ---------- */
function renderReportsPage() {
  const grid = document.getElementById('reportsCardsGrid');
  if (!grid) return;

  const totalPet = palaceState.petitions.length || 1;
  const approvedPet = palaceState.petitions.filter((p) => p.stage >= 3).length;
  const pendingPet = palaceState.petitions.filter((p) => p.stage < 3 && p.status !== 'ไม่อนุมัติ').length;

  const divBars = palaceState.divisions.map((d) => {
    const cnt = palaceState.personnel.filter((p) => p.division === d.name).length;
    const pct = Math.min(100, Math.round((cnt / Math.max(1, palaceState.personnel.length)) * 100));
    return `
      <div style="margin-bottom:0.7rem;">
        <div style="display:flex; justify-content:space-between; font-size:0.85rem;">
          <span>${escapeHtml(d.name)}</span><strong>${cnt} คน (${pct}%)</strong>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
      </div>
    `;
  }).join('');

  grid.innerHTML = `
    <div class="division-card">
      <h3 style="font-family:'Maitree',serif; color:#162642; margin-bottom:0.8rem;"><i class="fas fa-users"></i> สัดส่วนบุคลากรตามหมวดงาน</h3>
      ${divBars}
    </div>
    <div class="division-card">
      <h3 style="font-family:'Maitree',serif; color:#162642; margin-bottom:0.8rem;"><i class="fas fa-scroll"></i> สรุปผลการพิจารณฎีกาและคำร้อง</h3>
      <p style="margin-bottom:0.5rem;">ฎีกาทั้งหมดในระบบ: <strong>${palaceState.petitions.length} เรื่อง</strong></p>
      <p style="margin-bottom:0.5rem;">อนุมัติ / ดำเนินการเสร็จสิ้น: <strong style="color:#166534;">${approvedPet} เรื่อง</strong></p>
      <p style="margin-bottom:0.9rem;">รอพิจารณา / อยู่ระหว่างดำเนินการ: <strong style="color:#b45309;">${pendingPet} เรื่อง</strong></p>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.round((approvedPet / totalPet) * 100)}%;"></div></div>
      <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:6px;">อัตราการพิจารณาแล้วเสร็จ ${Math.round((approvedPet / totalPet) * 100)}%</div>
    </div>
  `;
}

/* ---------- 12. ADMIN & SUPER ADMIN SYSTEM ---------- */
function getAdminSession() {
  try {
    const raw = sessionStorage.getItem(PALACE_ADMIN_SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}

function isAdminUnlocked() {
  const sess = getAdminSession();
  return !!(sess && sess.unlocked);
}

function isSuperAdmin() {
  const sess = getAdminSession();
  return !!(sess && sess.unlocked && sess.level === 'super');
}

function hasAdminPerm(permKey) {
  if (isSuperAdmin()) return true;
  const sess = getAdminSession();
  if (!sess || !sess.unlocked) return false;
  if (!sess.permissions) return false;
  return sess.permissions[permKey] === true;
}

function canDeleteInTab(tabKey) {
  return isSuperAdmin() || (hasAdminPerm('canDelete') && hasAdminPerm(tabKey));
}

function syncAdminLockUI() {
  const lockBox = document.getElementById('adminLockBox');
  const dashBox = document.getElementById('adminDashboardBox');
  if (!lockBox || !dashBox) return;
  const sess = getAdminSession();
  const unlocked = !!(sess && sess.unlocked);
  lockBox.style.display = unlocked ? 'none' : 'block';
  dashBox.style.display = unlocked ? 'block' : 'none';

  const badge = document.getElementById('adminRoleBadge');
  if (badge && sess) {
    badge.textContent = sess.level === 'super' ? 'แอดมินสูงสุด (Super Admin)' : `ผู้ดูแล: ${sess.label}`;
    badge.className = sess.level === 'super' ? 'status-pill pill-green' : 'status-pill pill-blue';
  }

  let firstAllowedTab = null;
  document.querySelectorAll('#adminSubtabs .subtab-btn').forEach((btn) => {
    const isSuperOnly = btn.getAttribute('data-super-only') === '1';
    const perm = btn.getAttribute('data-perm');
    const allowed = isSuperOnly ? isSuperAdmin() : (perm ? hasAdminPerm(perm) : isSuperAdmin());
    btn.style.display = allowed ? 'inline-flex' : 'none';
    if (allowed && !firstAllowedTab) {
      firstAllowedTab = perm || (isSuperOnly ? 'settings' : null);
    }
  });

  if (unlocked) {
    const currentAllowed = ['settings', 'security'].includes(currentAdminTab) ? isSuperAdmin() : hasAdminPerm(currentAdminTab);
    if (!currentAllowed && firstAllowedTab) {
      currentAdminTab = firstAllowedTab;
    }
    document.querySelectorAll('#adminSubtabs .subtab-btn').forEach((btn) => {
      const targetTab = btn.getAttribute('data-perm') || (btn.getAttribute('onclick')?.includes("'settings'") ? 'settings' : btn.getAttribute('onclick')?.includes("'security'") ? 'security' : '');
      btn.classList.toggle('active', targetTab === currentAdminTab);
    });
    renderAdminTab(currentAdminTab);
  }
  loadProfileBadge();
}

async function unlockAdmin() {
  const input = document.getElementById('adminPassInput');
  const val = (input ? input.value : '').trim();
  if (!val) {
    showToast('กรุณากรอกรหัสผ่าน');
    return;
  }

  if (isServerBackendActive) {
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: val })
      });
      if (res.ok) {
        const auth = await res.json();
        if (auth && auth.ok) {
          sessionStorage.setItem(PALACE_ADMIN_SESSION_KEY, JSON.stringify({
            unlocked: true,
            level: auth.level,
            label: auth.label,
            permissions: auth.permissions || undefined
          }));
          if (input) input.value = '';
          syncAdminLockUI();
          applySitePermissions();
          logPalaceActivity('เข้าสู่ระบบผู้ดูแล', `ยืนยันสิทธิ์: ${auth.label}`, 'AUTH', auth.label);
          savePalaceState();
          showToast(auth.level === 'super' ? 'ยืนยันสิทธิ์แอดมินสูงสุดสำเร็จ' : `เข้าสู่ระบบผู้ดูแล (${auth.label}) สำเร็จ`);
          return;
        }
      } else if (res.status === 401) {
        if (input) input.value = '';
        showToast('รหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบและลองใหม่อีกครั้ง');
        return;
      }
    } catch (e) {}
  }

  if (val === MASTER_ADMIN_PASSCODE) {
    sessionStorage.setItem(PALACE_ADMIN_SESSION_KEY, JSON.stringify({
      unlocked: true,
      level: 'super',
      label: 'แอดมินสูงสุด'
    }));
    if (input) input.value = '';
    syncAdminLockUI();
    applySitePermissions();
    logPalaceActivity('เข้าสู่ระบบผู้ดูแล', 'ยืนยันสิทธิ์แอดมินสูงสุด', 'AUTH', 'แอดมินสูงสุด');
    savePalaceState();
    showToast('ยืนยันสิทธิ์แอดมินสูงสุดสำเร็จ');
    return;
  }

  const sub = (palaceState.subAdmins || []).find((a) => a.passcode === val && a.active !== false);
  if (sub) {
    sessionStorage.setItem(PALACE_ADMIN_SESSION_KEY, JSON.stringify({
      unlocked: true,
      level: 'officer',
      label: `${sub.name} (${sub.role})`,
      permissions: sub.permissions || { petitions: true }
    }));
    if (input) input.value = '';
    syncAdminLockUI();
    applySitePermissions();
    logPalaceActivity('เข้าสู่ระบบผู้ดูแล', `เข้าสู่ระบบโดย ${sub.name}`, 'AUTH', sub.name);
    savePalaceState();
    showToast(`เข้าสู่ระบบผู้ดูแล (${sub.name}) สำเร็จ`);
    return;
  }

  if (input) input.value = '';
  showToast('รหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบและลองใหม่อีกครั้ง');
}

function lockAdmin() {
  sessionStorage.removeItem(PALACE_ADMIN_SESSION_KEY);
  syncAdminLockUI();
  applySitePermissions();
  showToast('ออกจากโหมดผู้ดูแลระบบแล้ว');
}

function switchAdminTab(tab, btn) {
  const allowed = ['settings', 'security'].includes(tab) ? isSuperAdmin() : hasAdminPerm(tab);
  if (!allowed) {
    showToast('ท่านไม่มีสิทธิ์เข้าถึงหมวดจัดการนี้');
    return;
  }
  currentAdminTab = tab;
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.subtab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  }
  renderAdminTab(tab);
}

function renderAdminTab(tab) {
  const box = document.getElementById('adminTabContent');
  if (!box) return;
  const superMode = isSuperAdmin();
  const canDeleteHere = canDeleteInTab(tab);
  if (!['settings', 'security'].includes(tab) && !hasAdminPerm(tab)) {
    box.innerHTML = '<div style="text-align:center; padding:1.5rem; color:var(--ink-muted);">ท่านไม่มีสิทธิ์เข้าถึงส่วนงานนี้</div>';
    return;
  }

  if (tab === 'petitions') {
    box.innerHTML = `
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>รหัส</th><th>หัวข้อฎีกา</th><th>ผู้ยื่น</th><th>สถานะ</th><th>จัดการขั้นตอน & แก้ไข</th></tr></thead>
          <tbody>
            ${palaceState.petitions.map((p) => `
              <tr>
                <td><strong>${escapeHtml(p.id)}</strong></td>
                <td>${escapeHtml(p.title)}<div style="font-size:0.78rem; color:var(--ink-muted);">${escapeHtml(p.category)}</div></td>
                <td>${escapeHtml(p.applicant)}</td>
                <td>${renderStatusPill(p.status)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-navy btn-sm" onclick="updatePetitionStage('${p.id}', 2, 'อยู่ระหว่างพิจารณา')">พิจารณา</button>
                    <button class="btn btn-jade btn-sm" onclick="updatePetitionStage('${p.id}', 3, 'อนุมัติแล้ว')">อนุมัติ</button>
                    <button class="btn btn-gold btn-sm" onclick="updatePetitionStage('${p.id}', 4, 'ดำเนินการเสร็จสิ้น')">เสร็จสิ้น</button>
                    <button class="btn btn-crimson btn-sm" onclick="updatePetitionStage('${p.id}', -1, 'ไม่อนุมัติ')">ไม่อนุมัติ</button>
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditPetitionModal('${p.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('petitions', '${p.id}', 'ฎีกา')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'venues') {
    box.innerHTML = `
      <div style="margin-bottom:0.8rem; display:flex; justify-content:flex-end;">
        <button class="btn btn-navy btn-sm" onclick="openAddVenueModal()"><i class="fas fa-plus"></i> เพิ่มการจองสถานที่</button>
      </div>
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>รหัส</th><th>สถานที่</th><th>ผู้ขอ</th><th>วัน-เวลา</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>
          <tbody>
            ${palaceState.venueRequests.map((v) => `
              <tr>
                <td><strong>${escapeHtml(v.id)}</strong></td>
                <td>${escapeHtml(v.place)}</td>
                <td>${escapeHtml(v.applicant)}</td>
                <td>${escapeHtml(v.date)} (${escapeHtml(v.time)})</td>
                <td>${renderStatusPill(v.status)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-jade btn-sm" onclick="updateVenueStatus('${v.id}', 'อนุมัติแล้ว')">อนุมัติ</button>
                    <button class="btn btn-crimson btn-sm" onclick="updateVenueStatus('${v.id}', 'ไม่อนุมัติ')">ปฏิเสธ</button>
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditVenueModal('${v.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('venueRequests', '${v.id}', 'คำร้องสถานที่')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'recruitment') {
    box.innerHTML = `
      <h4 style="margin-bottom:0.6rem; color:#162642;">ใบสมัครบุคลากร (${palaceState.applications.length})</h4>
      <div class="table-wrap" style="margin-bottom:1.2rem;">
        <table class="palace-table">
          <thead><tr><th>รหัส</th><th>ผู้สมัคร</th><th>ตำแหน่ง</th><th>ติดต่อ</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>
          <tbody>
            ${palaceState.applications.map((a) => `
              <tr>
                <td><strong>${escapeHtml(a.id)}</strong></td>
                <td>${escapeHtml(a.applicantName)}</td>
                <td>${escapeHtml(a.jobTitle)}</td>
                <td>${escapeHtml(a.contact)}</td>
                <td>${renderStatusPill(a.status)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-jade btn-sm" onclick="approveApplicant('${a.id}')">รับเข้าทำงาน</button>
                    <button class="btn btn-crimson btn-sm" onclick="rejectApplicant('${a.id}')">ไม่ผ่าน</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('applications', '${a.id}', 'ใบสมัคร')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.6rem;">
        <h4 style="color:#162642;">จัดการประกาศรับสมัครตำแหน่ง</h4>
        <button class="btn btn-navy btn-sm" onclick="openEditJobModal(null)"><i class="fas fa-plus"></i> เพิ่มตำแหน่งรับสมัคร</button>
      </div>
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>ตำแหน่ง</th><th>หมวดงาน</th><th>จำนวน</th><th>กำหนดการ</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.jobs.map((j) => `
              <tr>
                <td><strong>${escapeHtml(j.title)}</strong></td>
                <td>${escapeHtml(j.division)}</td>
                <td>${j.slots} อัตรา</td>
                <td>${escapeHtml(j.period)}</td>
                <td>${renderStatusPill(j.status)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-navy btn-sm" onclick="toggleJobStatus('${j.id}')">สลับสถานะ</button>
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditJobModal('${j.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('jobs', '${j.id}', 'ตำแหน่งรับสมัคร')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'personnel') {
    box.innerHTML = `
      <form onsubmit="adminAddPersonnel(event)" style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px; margin-bottom:1rem;">
        <h4 style="margin-bottom:0.65rem; color:#162642;"><i class="fas fa-user-plus"></i> เพิ่มรายชื่อในทะเบียนบุคลากร</h4>
        <div class="form-row-2">
          <div class="form-group"><input id="admPersName" class="form-control" placeholder="ชื่อ-นามสกุล *" required></div>
          <div class="form-group"><input id="admPersPos" class="form-control" placeholder="ตำแหน่ง *" required></div>
        </div>
        <div class="form-row-2">
          <div class="form-group"><input id="admPersRank" class="form-control" placeholder="ยศ (เช่น จางซาย / กงซุน) *" required></div>
          <div class="form-group">
            <select id="admPersDiv" class="form-control">
              ${(palaceState.divisions || []).map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('')}
              <option value="${escapeHtml(((palaceState.siteSettings && palaceState.siteSettings.orgTitle) || 'กรมวัง') + ' (ส่วนกลาง)')}">${escapeHtml(((palaceState.siteSettings && palaceState.siteSettings.orgTitle) || 'กรมวัง') + ' (ส่วนกลาง)')}</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-navy btn-sm"><i class="fas fa-plus"></i> เพิ่มบุคลากร</button>
      </form>
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>ชื่อ-นามสกุล</th><th>ตำแหน่ง</th><th>ยศ</th><th>หมวดงาน</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.personnel.map((p) => `
              <tr>
                <td><strong>${escapeHtml(p.name)}</strong></td>
                <td>${escapeHtml(p.position)}</td>
                <td>${escapeHtml(p.rank)}</td>
                <td>${escapeHtml(p.division)}</td>
                <td>${renderStatusPill(p.status)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-jade btn-sm" onclick="setPersonnelStatus('${p.id}', 'ปฏิบัติงาน')">ปฏิบัติงาน</button>
                    <button class="btn btn-gold btn-sm" onclick="setPersonnelStatus('${p.id}', 'ลาราชการ')">ลา</button>
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditPersonnelModal('${p.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('personnel', '${p.id}', 'บุคลากร')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'resignations') {
    box.innerHTML = `
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>รหัส</th><th>ผู้ยื่น</th><th>ประเภท</th><th>วันที่มีผล</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>
          <tbody>
            ${palaceState.resignations.map((r) => `
              <tr>
                <td><strong>${escapeHtml(r.id)}</strong></td>
                <td>${escapeHtml(r.applicant)}</td>
                <td>${escapeHtml(r.type)}</td>
                <td>${escapeHtml(r.effectiveDate)}</td>
                <td>${renderStatusPill(r.status)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-jade btn-sm" onclick="updateResignationStatus('${r.id}', 'อนุมัติแล้ว')">อนุมัติ</button>
                    <button class="btn btn-crimson btn-sm" onclick="updateResignationStatus('${r.id}', 'ไม่อนุมัติ')">ปฏิเสธ</button>
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditResignationModal('${r.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('resignations', '${r.id}', 'คำร้องลาออก')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'edicts') {
    box.innerHTML = `
      <form onsubmit="adminAddEdict(event)" style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px; margin-bottom:1rem;">
        <h4 style="margin-bottom:0.65rem; color:#162642;"><i class="fas fa-bullhorn"></i> ออกราชโองการ / ประกาศใหม่</h4>
        <div class="form-row-2">
          <div class="form-group">
            <select id="admEdType" class="form-control">
              <option value="ราชโองการ">ราชโองการ</option>
              <option value="ประกาศ">ประกาศ</option>
              <option value="คำสั่ง">คำสั่ง</option>
              <option value="ข่าวสาร">ข่าวสาร</option>
            </select>
          </div>
          <div class="form-group"><input id="admEdTitle" class="form-control" placeholder="หัวข้อเรื่อง *" required></div>
        </div>
        <div class="form-group"><input id="admEdSub" class="form-control" placeholder="คำโปรย / สาระสำคัญ *" required></div>
        <div class="form-group"><textarea id="admEdContent" class="form-control" placeholder="เนื้อหาฉบับเต็ม *" required></textarea></div>
        <label style="display:flex; align-items:center; gap:7px; margin-bottom:0.75rem; font-size:0.86rem;">
          <input type="checkbox" id="admEdFeatured"> ปักหมุดเป็น "ประกาศสำคัญ" บนหน้าหลัก
        </label>
        <button type="submit" class="btn btn-navy btn-sm"><i class="fas fa-paper-plane"></i> เผยแพร่ประกาศ</button>
      </form>

      <h4 style="margin-bottom:0.55rem; color:#162642;">รายการราชโองการและประกาศทั้งหมด</h4>
      <div class="table-wrap" style="margin-bottom:1.25rem;">
        <table class="palace-table">
          <thead><tr><th>รหัส</th><th>ประเภท</th><th>หัวข้อ</th><th>วันที่</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.edicts.map((ed) => `
              <tr>
                <td><strong>${escapeHtml(ed.id)}</strong></td>
                <td>${escapeHtml(ed.type)} ${ed.featured ? '<span class="badge-gold">ปักหมุด</span>' : ''}</td>
                <td>${escapeHtml(ed.title)}</td>
                <td>${escapeHtml(ed.date)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditEdictModal('${ed.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('edicts', '${ed.id}', 'ราชโองการ/ประกาศ')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.55rem;">
        <h4 style="color:#162642;">จัดการปฏิทินพระราชพิธีและกิจกรรม</h4>
        <button class="btn btn-navy btn-sm" onclick="openEditCalendarModal(null)"><i class="fas fa-plus"></i> เพิ่มกำหนดการ</button>
      </div>
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>วัน-เดือน</th><th>กิจกรรม</th><th>สถานที่</th><th>เวลา</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.calendarEvents.map((ev) => `
              <tr>
                <td><strong>${escapeHtml(ev.day)} ${escapeHtml(ev.month)}</strong></td>
                <td>${escapeHtml(ev.title)}</td>
                <td>${escapeHtml(ev.location)}</td>
                <td>${escapeHtml(ev.time)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditCalendarModal('${ev.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('calendarEvents', '${ev.id}', 'กำหนดการ')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'treasury') {
    box.innerHTML = `
      <form onsubmit="adminAddTreasuryEntry(event)" style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px; margin-bottom:1rem;">
        <h4 style="margin-bottom:0.65rem; color:#162642;"><i class="fas fa-coins"></i> บันทึกรายการพระคลังข้างที่</h4>
        <div class="form-row-2">
          <div class="form-group">
            <select id="admTrType" class="form-control">
              <option value="รายรับ">รายรับ</option>
              <option value="รายจ่าย">รายจ่าย</option>
            </select>
          </div>
          <div class="form-group">
            <select id="admTrCat" class="form-control">
              ${(palaceState.divisions || []).map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('')}
              <option value="งบประมาณแผ่นดิน">งบประมาณแผ่นดิน</option>
              <option value="อากรและผลประโยชน์">อากรและผลประโยชน์</option>
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group"><input id="admTrTitle" class="form-control" placeholder="ชื่อรายการ *" required></div>
          <div class="form-group"><input id="admTrAmount" type="number" min="1" class="form-control" placeholder="จำนวน (ตำลึง) *" required></div>
        </div>
        <button type="submit" class="btn btn-navy btn-sm"><i class="fas fa-plus"></i> บันทึกรายการ</button>
      </form>
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>รหัส</th><th>รายการ</th><th>ประเภท</th><th>จำนวน</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.treasuryTransactions.map((t) => `
              <tr>
                <td><strong>${escapeHtml(t.id)}</strong></td>
                <td>${escapeHtml(t.title)}</td>
                <td>${escapeHtml(t.type)}</td>
                <td>${formatNumber(t.amount)} ตำลึง</td>
                <td>${renderStatusPill(t.status)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    ${t.status === 'รออนุมัติ' ? `
                      <button class="btn btn-jade btn-sm" onclick="updateTreasuryStatus('${t.id}', 'เบิกจ่ายแล้ว')">อนุมัติเบิก</button>
                      <button class="btn btn-crimson btn-sm" onclick="updateTreasuryStatus('${t.id}', 'ไม่อนุมัติ')">ปฏิเสธ</button>
                    ` : ''}
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditTreasuryModal('${t.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    ${canDeleteHere ? `<button class="btn btn-crimson btn-sm" onclick="deleteItem('treasuryTransactions', '${t.id}', 'รายการบัญชี')"><i class="fas fa-trash"></i></button>` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'divisions') {
    const s = Object.assign({}, DEFAULT_PALACE_STATE.siteSettings, palaceState.siteSettings || {});
    box.innerHTML = `
      <div style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px; margin-bottom:1.1rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.6rem;">
          <h4 style="color:#162642;"><i class="fas fa-building-columns"></i> ข้อมูลองค์กรหลักและหัวข้อหน่วยงาน</h4>
          <button class="btn btn-navy btn-sm" onclick="openEditOrgHeaderModal()"><i class="fas fa-pen"></i> แก้ไขชื่อองค์กร</button>
        </div>
        <div style="font-size:0.88rem; color:var(--ink-dark);">
          <strong>ชื่อป้ายองค์กร:</strong> ${escapeHtml(s.orgTitle)} &bull;
          <strong>หัวข้อแถบซ้าย:</strong> ${escapeHtml(s.orgSectionTitle)} &bull;
          <strong>ชื่อหน้าหน่วยงาน:</strong> ${escapeHtml(s.divisionsPageTitle)}
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.55rem;">
        <h4 style="color:#162642;"><i class="fas fa-crown"></i> คณะผู้บริหาร (${palaceState.leadership.length})</h4>
        <button class="btn btn-navy btn-sm" onclick="openEditLeaderModal(-1)"><i class="fas fa-plus"></i> เพิ่มผู้บริหาร</button>
      </div>
      <div class="table-wrap" style="margin-bottom:1.2rem;">
        <table class="palace-table">
          <thead><tr><th>ตำแหน่งบริหาร</th><th>ชื่อ-นามสกุล</th><th>ยศ</th><th>สังกัด</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.leadership.length ? palaceState.leadership.map((l, idx) => `
              <tr>
                <td><strong>${escapeHtml(l.role)}</strong></td>
                <td>${escapeHtml(l.name)}</td>
                <td>${escapeHtml(l.rank)}</td>
                <td>${escapeHtml(l.division)}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditLeaderModal(${idx})"><i class="fas fa-pen"></i> แก้ไข</button>
                    <button class="btn btn-crimson btn-sm" onclick="deleteLeader(${idx})"><i class="fas fa-trash"></i></button>
                  </div>
                </td>
              </tr>
            `).join('') : '<tr><td colspan="5" style="text-align:center;">ยังไม่มีรายชื่อผู้บริหาร</td></tr>'}
          </tbody>
        </table>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.55rem;">
        <h4 style="color:#162642;"><i class="fas fa-sitemap"></i> หน่วยงาน / หมวดงานทั้งหมด (${palaceState.divisions.length})</h4>
        <button class="btn btn-navy btn-sm" onclick="openEditDivisionModal(null)"><i class="fas fa-plus"></i> เพิ่มหน่วยงานใหม่</button>
      </div>
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>ลำดับ</th><th>ไอคอน</th><th>ชื่อหน่วยงาน / หมวดงาน</th><th>หัวหน้าหน่วยงาน</th><th>งบจัดสรร</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.divisions.length ? palaceState.divisions.map((d, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td><i class="fas ${escapeHtml(d.icon || 'fa-sitemap')}" style="color:var(--gold-muted); font-size:1.1rem;"></i></td>
                <td><strong>${escapeHtml(d.name)}</strong><div style="font-size:0.76rem; color:var(--ink-muted);">${escapeHtml(d.summary)}</div></td>
                <td>${escapeHtml(d.head)}</td>
                <td>${formatNumber(d.budgetAllocated)} ตำลึง</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-outline-dark btn-sm" onclick="moveDivision('${d.id}', -1)" ${idx === 0 ? 'disabled' : ''}><i class="fas fa-arrow-up"></i></button>
                    <button class="btn btn-outline-dark btn-sm" onclick="moveDivision('${d.id}', 1)" ${idx === palaceState.divisions.length - 1 ? 'disabled' : ''}><i class="fas fa-arrow-down"></i></button>
                    <button class="btn btn-gold btn-sm" onclick="openEditDivisionModal('${d.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    <button class="btn btn-crimson btn-sm" onclick="deleteDivision('${d.id}')"><i class="fas fa-trash"></i></button>
                  </div>
                </td>
              </tr>
            `).join('') : '<tr><td colspan="6" style="text-align:center;">ยังไม่มีหน่วยงานในระบบ</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'settings') {
    if (!superMode) return;
    const s = palaceState.siteSettings || DEFAULT_PALACE_STATE.siteSettings;
    box.innerHTML = `
      <form onsubmit="saveSiteSettingsForm(event)" style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px; margin-bottom:1.1rem;">
        <h4 style="margin-bottom:0.7rem; color:#162642;"><i class="fas fa-sliders"></i> แก้ไขข้อความหลักของเว็บไซต์ (แอดมินสูงสุด)</h4>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">ชื่อหัวเว็บภาษาอังกฤษ</label>
            <input id="setBrandEn" class="form-control" value="${escapeHtml(s.brandTitleEn)}" required>
          </div>
          <div class="form-group">
            <label class="form-label">ชื่อระบบภาษาไทย</label>
            <input id="setBrandTh" class="form-control" value="${escapeHtml(s.brandTitleTh)}" required>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">คำขวัญใต้โลโก้</label>
          <input id="setBrandSub" class="form-control" value="${escapeHtml(s.brandSub)}" required>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">คำขวัญแบนเนอร์หน้าแรก (ขึ้นบรรทัดใหม่ได้)</label>
            <textarea id="setHeroQuote" class="form-control" style="min-height:70px;" required>${escapeHtml(s.heroQuote)}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label">คำขวัญกล่องท้ายแถบขวา</label>
            <textarea id="setSidebarQuote" class="form-control" style="min-height:70px;" required>${escapeHtml(s.sidebarQuote)}</textarea>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">ข้อความแท็กใต้คำขวัญหน้าแรก</label>
          <input id="setHeroSub" class="form-control" value="${escapeHtml(s.heroSub)}" required>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">ข้อความส่วนท้ายเว็บ (Footer ชื่อหลัก)</label>
            <input id="setFooterTitle" class="form-control" value="${escapeHtml(s.footerTitle)}" required>
          </div>
          <div class="form-group">
            <label class="form-label">ข้อความส่วนท้ายเว็บ (Footer คำขวัญ)</label>
            <input id="setFooterSub" class="form-control" value="${escapeHtml(s.footerSub)}" required>
          </div>
        </div>
        <button type="submit" class="btn btn-navy btn-sm"><i class="fas fa-save"></i> บันทึกการตั้งค่าเว็บไซต์</button>
      </form>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.55rem;">
        <h4 style="color:#162642;"><i class="fas fa-crown"></i> แก้ไขคณะผู้บริหารกรมวัง</h4>
        <button class="btn btn-navy btn-sm" onclick="openEditLeaderModal(-1)"><i class="fas fa-plus"></i> เพิ่มผู้บริหาร</button>
      </div>
      <div class="table-wrap" style="margin-bottom:1.1rem;">
        <table class="palace-table">
          <thead><tr><th>ตำแหน่งบริหาร</th><th>ชื่อ-นามสกุล</th><th>ยศ</th><th>สังกัด</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.leadership.map((l, idx) => `
              <tr>
                <td><strong>${escapeHtml(l.role)}</strong></td>
                <td>${escapeHtml(l.name)}</td>
                <td>${escapeHtml(l.rank)}</td>
                <td>${escapeHtml(l.division)}</td>
                <td>
                  <div style="display:flex; gap:5px;">
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditLeaderModal(${idx})"><i class="fas fa-pen"></i> แก้ไข</button>
                    <button class="btn btn-crimson btn-sm" onclick="deleteLeader(${idx})"><i class="fas fa-trash"></i></button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.55rem;">
        <h4 style="color:#162642;"><i class="fas fa-sitemap"></i> หน่วยงาน / หมวดงานทั้งหมด (${palaceState.divisions.length})</h4>
        <button class="btn btn-navy btn-sm" onclick="openEditDivisionModal(null)"><i class="fas fa-plus"></i> เพิ่มหน่วยงานใหม่</button>
      </div>
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>ชื่อหมวดงาน</th><th>หัวหน้าหมวด</th><th>งบจัดสรร (ตำลึง)</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${palaceState.divisions.map((d) => `
              <tr>
                <td><strong>${escapeHtml(d.name)}</strong></td>
                <td>${escapeHtml(d.head)}</td>
                <td>${formatNumber(d.budgetAllocated)} ตำลึง</td>
                <td>
                  <div style="display:flex; gap:5px;">
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditDivisionModal('${d.id}')"><i class="fas fa-pen"></i> แก้ไข</button>
                    <button class="btn btn-crimson btn-sm" onclick="deleteDivision('${d.id}')"><i class="fas fa-trash"></i></button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'security') {
    if (!superMode) return;
    const subs = palaceState.subAdmins || [];
    const sp = palaceState.sitePermissions || DEFAULT_PALACE_STATE.sitePermissions;
    const renderSitePermGroup = (groupName, heading) => `
      <div style="margin-bottom:0.85rem;">
        <div style="font-weight:700; color:#162642; font-size:0.88rem; margin-bottom:0.4rem;">${heading}</div>
        <div style="display:grid; gap:6px;">
          ${SITE_PERMISSION_DEFS.filter((d) => d.group === groupName).map((d) => `
            <label style="display:flex; align-items:center; gap:8px; font-size:0.88rem; cursor:pointer;">
              <input type="checkbox" id="sp_${d.key}" ${sp[d.key] ? 'checked' : ''}>
              <span>${escapeHtml(d.label)}</span>
            </label>
          `).join('')}
        </div>
      </div>
    `;

    box.innerHTML = `
      <form onsubmit="saveSitePermissionsForm(event)" style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px; margin-bottom:1.1rem;">
        <h4 style="color:#162642; margin-bottom:0.45rem;"><i class="fas fa-sliders-h"></i> ตั้งค่าสิทธิ์การเข้าถึงและการใช้งานเว็บไซต์</h4>
        <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:0.85rem;">
          กำหนดสิทธิ์ว่าบุคคลทั่วไปสามารถเข้าดูหน้าใด หรือส่งคำร้องใดได้บ้าง (ผู้ดูแลที่เข้าสู่ระบบแล้วยังสามารถเข้าถึงได้ทุกหน้า)
        </p>
        ${renderSitePermGroup('view', '<i class="fas fa-eye"></i> สิทธิ์การเข้าดูข้อมูลหน้าเว็บ')}
        ${renderSitePermGroup('form', '<i class="fas fa-paper-plane"></i> สิทธิ์การยื่นคำร้องและส่งฟอร์ม')}
        ${renderSitePermGroup('system', '<i class="fas fa-shield-halved"></i> สิทธิ์ระบบและโหมดปรับปรุง')}
        <div class="form-group">
          <label class="form-label">ข้อความแจ้งเมื่อเปิดโหมดปิดปรับปรุงเว็บไซต์</label>
          <input id="sp_maintenanceMessage" class="form-control" value="${escapeHtml(sp.maintenanceMessage || '')}">
        </div>
        <button type="submit" class="btn btn-navy btn-sm"><i class="fas fa-save"></i> บันทึกสิทธิ์การใช้งานเว็บไซต์</button>
      </form>

      <div style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px; margin-bottom:1rem;">
        <h4 style="color:#162642; margin-bottom:0.4rem;"><i class="fas fa-user-shield"></i> เพิ่มรหัสและกำหนดสิทธิ์เจ้าหน้าที่ผู้ดูแลรอง</h4>
        <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:0.85rem;">
          กำหนดได้ว่าเจ้าหน้าที่แต่ละคนมีสิทธิ์จัดการหมวดใดบ้าง และมีสิทธิ์ลบข้อมูลหรือไม่
        </p>
        <form onsubmit="addSubAdmin(event)" style="display:grid; gap:0.75rem;">
          <div class="form-row-2">
            <input id="subAdmName" class="form-control" placeholder="ชื่อเจ้าหน้าที่ *" required>
            <input id="subAdmRole" class="form-control" placeholder="ตำแหน่ง (เช่น รองเจ้ากรมวังฝ่ายใน) *" required>
          </div>
          <input id="subAdmCode" type="password" class="form-control" placeholder="ตั้งรหัสผ่านสำหรับเจ้าหน้าที่คนนี้ *" autocomplete="new-password" required>
          <div>
            <div style="font-weight:700; font-size:0.85rem; color:#162642; margin-bottom:0.4rem;">เลือกสิทธิ์การจัดการของเจ้าหน้าที่คนนี้:</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:6px;">
              ${ADMIN_PERMISSION_DEFS.map((pd) => `
                <label style="display:flex; align-items:center; gap:7px; font-size:0.84rem; cursor:pointer;">
                  <input type="checkbox" class="sub-perm-add-cb" value="${pd.key}" ${['petitions', 'venues'].includes(pd.key) ? 'checked' : ''}>
                  <span>${escapeHtml(pd.label)}</span>
                </label>
              `).join('')}
            </div>
          </div>
          <div>
            <button type="submit" class="btn btn-navy btn-sm"><i class="fas fa-plus"></i> เพิ่มเจ้าหน้าที่พร้อมกำหนดสิทธิ์</button>
          </div>
        </form>
      </div>

      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>ชื่อเจ้าหน้าที่</th><th>ตำแหน่ง</th><th>สิทธิ์ที่ได้รับ</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${subs.length ? subs.map((sa) => {
              const pObj = sa.permissions || {};
              const granted = ADMIN_PERMISSION_DEFS.filter((d) => pObj[d.key]).map((d) => d.label);
              return `
              <tr>
                <td><strong>${escapeHtml(sa.name)}</strong></td>
                <td>${escapeHtml(sa.role)}</td>
                <td style="max-width:300px; font-size:0.78rem;">${granted.length ? granted.map((g) => `<span class="status-pill pill-blue" style="margin:2px;">${escapeHtml(g)}</span>`).join('') : '<span style="color:var(--ink-muted);">ยังไม่ได้กำหนดสิทธิ์</span>'}</td>
                <td>${sa.active !== false ? '<span class="status-pill pill-green">ใช้งานได้</span>' : '<span class="status-pill pill-red">ระงับชั่วคราว</span>'}</td>
                <td>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button class="btn btn-outline-dark btn-sm" onclick="openEditSubAdminModal('${sa.id}')"><i class="fas fa-pen"></i> แก้ไขสิทธิ์/รหัส</button>
                    <button class="btn btn-gold btn-sm" onclick="toggleSubAdmin('${sa.id}')">สลับระงับ/เปิด</button>
                    <button class="btn btn-crimson btn-sm" onclick="deleteItem('subAdmins', '${sa.id}', 'รหัสเจ้าหน้าที่')"><i class="fas fa-trash"></i></button>
                  </div>
                </td>
              </tr>
              `;
            }).join('') : '<tr><td colspan="5" style="text-align:center;">ยังไม่มีรหัสเจ้าหน้าที่รอง (มีเฉพาะสิทธิ์แอดมินสูงสุด)</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'logs') {
    const logs = palaceState.activityLogs || [];
    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.75rem;">
        <h4 style="color:#162642;"><i class="fas fa-clock-rotate-left"></i> บันทึกประวัติการทำงานจริงในระบบ (${logs.length} รายการ)</h4>
        ${superMode ? `<button class="btn btn-crimson btn-sm" onclick="clearActivityLogs()"><i class="fas fa-trash"></i> ล้างประวัติ</button>` : ''}
      </div>
      <div class="table-wrap">
        <table class="palace-table">
          <thead><tr><th>วัน-เวลา</th><th>ผู้ดำเนินการ</th><th>กิจกรรม</th><th>รายละเอียด</th><th>รหัสอ้างอิง</th></tr></thead>
          <tbody>
            ${logs.length ? logs.map((lg) => `
              <tr>
                <td style="white-space:nowrap;">${escapeHtml(lg.time)}</td>
                <td><strong>${escapeHtml(lg.actor)}</strong></td>
                <td><span class="status-pill pill-blue">${escapeHtml(lg.action)}</span></td>
                <td>${escapeHtml(lg.detail)}</td>
                <td><strong>${escapeHtml(lg.refId || '-')}</strong></td>
              </tr>
            `).join('') : '<tr><td colspan="5" style="text-align:center;">ยังไม่มีประวัติการทำงาน</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'sync') {
    const cfg = getSupabaseCfg() || { url: '', anonKey: '', table: 'royal_palace_portal_state' };
    const sqlText = getSupabaseSetupSql(cfg.table || 'royal_palace_portal_state');
    box.innerHTML = `
      <div style="display:grid; gap:1rem;">
        <div style="background:#fffdf7; border:1.5px solid ${isSupabaseConnected ? '#86efac' : '#fcd34d'}; border-left:5px solid ${isSupabaseConnected ? '#16a34a' : '#f59e0b'}; padding:1rem; border-radius:10px;">
          <h4 style="color:#162642; margin-bottom:0.45rem;"><i class="fas fa-satellite-dish"></i> สถานะการเชื่อมต่อฐานข้อมูล</h4>
          <div style="font-size:0.88rem; display:grid; gap:4px;">
            <div><strong>Supabase Cloud:</strong> ${isSupabaseConnected ? `<span class="status-pill pill-green">เชื่อมต่อแล้ว</span>` : `<span class="status-pill pill-amber">ยังไม่เชื่อมต่อ</span>`} ${escapeHtml(supabaseStatusMessage || '')}</div>
            <div><strong>SQLite Server ภายใน:</strong> ${isServerBackendActive ? `<span class="status-pill pill-green">ทำงานอยู่ (storage/palace.db)</span>` : `<span class="status-pill pill-gray">ไม่ได้รันผ่าน server.py</span>`}</div>
          </div>
        </div>

        <div style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px;">
          <h4 style="color:#162642; margin-bottom:0.45rem;"><i class="fas fa-database"></i> เชื่อมต่อฐานข้อมูล Supabase Cloud Real-time</h4>
          <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:0.7rem;">
            ใส่ค่าโปรเจกต์ Supabase ของท่านไว้ให้แล้ว หากเชื่อมต่อครั้งแรกให้คัดลอก SQL ด้านล่างไปรันใน <strong>Supabase &gt; SQL Editor</strong> เพียงครั้งเดียว จากนั้นกด <strong>ทดสอบเชื่อมต่อ &amp; ดึงข้อมูล</strong>
          </p>

          <div style="background:#14223a; color:#f7e7a9; border-radius:8px; padding:0.85rem; margin-bottom:0.9rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
              <span style="font-size:0.8rem; font-weight:700; color:var(--gold-bright);"><i class="fas fa-terminal"></i> SQL สำหรับสร้างตารางใน Supabase SQL Editor</span>
              <button type="button" class="btn btn-gold btn-sm" onclick="copyPalaceSupabaseSql()"><i class="fas fa-copy"></i> คัดลอก SQL</button>
            </div>
            <pre id="palaceSupabaseSqlPre" style="margin:0; font-family:monospace; font-size:0.75rem; white-space:pre-wrap; line-height:1.45; max-height:190px; overflow:auto;">${escapeHtml(sqlText)}</pre>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">Supabase URL</label>
              <input id="sbUrlInput" class="form-control" value="${escapeHtml(cfg.url)}" placeholder="https://xxxxx.supabase.co">
            </div>
            <div class="form-group">
              <label class="form-label">ชื่อตาราง (Table)</label>
              <input id="sbTableInput" class="form-control" value="${escapeHtml(cfg.table)}" oninput="updateSqlPreviewFromInput()">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Supabase Anon / Publishable Key</label>
            <input id="sbKeyInput" class="form-control" value="${escapeHtml(cfg.anonKey || cfg.publishableKey || '')}" placeholder="eyJ... หรือ sb_publishable_...">
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-navy btn-sm" onclick="saveSupabaseSettings()"><i class="fas fa-plug"></i> บันทึกและทดสอบเชื่อมต่อ</button>
            <button type="button" class="btn btn-jade btn-sm" onclick="pushPalaceStateToSupabase(true)"><i class="fas fa-cloud-arrow-up"></i> ส่งข้อมูลขึ้น Supabase ทันที</button>
            <button type="button" class="btn btn-gold btn-sm" onclick="pullFromSupabase(true)"><i class="fas fa-cloud-arrow-down"></i> ดึงข้อมูลจาก Supabase</button>
            <button type="button" class="btn btn-outline-dark btn-sm" onclick="restoreDefaultSupabaseSettings()">คืนค่าโปรเจกต์เริ่มต้น</button>
            <button type="button" class="btn btn-crimson btn-sm" onclick="clearSupabaseSettings()">ปิดการเชื่อมต่อ</button>
          </div>
        </div>

        <div style="background:#fffdf7; border:1px solid var(--parchment-border); padding:1rem; border-radius:10px;">
          <h4 style="color:#162642; margin-bottom:0.5rem;"><i class="fas fa-download"></i> สำรอง / กู้คืนข้อมูล (JSON)</h4>
          <div class="btn-row">
            <button class="btn btn-navy btn-sm" onclick="exportStateJson()"><i class="fas fa-file-export"></i> ส่งออกข้อมูล JSON</button>
            <label class="btn btn-gold btn-sm" style="cursor:pointer;">
              <i class="fas fa-file-import"></i> นำเข้าข้อมูล JSON
              <input type="file" accept=".json" style="display:none;" onchange="importStateJson(this)">
            </label>
            ${superMode ? `<button class="btn btn-crimson btn-sm" onclick="resetDemoData()"><i class="fas fa-rotate-left"></i> รีเซ็ตเป็นข้อมูลเริ่มต้น</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }
}

/* ---------- Full Edit/Delete Modals for Super Admin ---------- */
function deleteItem(collectionKey, id, label) {
  if (!canDeleteInTab(currentAdminTab)) {
    showToast('ท่านไม่มีสิทธิ์ลบข้อมูลในหมวดนี้');
    return;
  }
  palaceState[collectionKey] = (palaceState[collectionKey] || []).filter((x) => x.id !== id);
  logPalaceActivity(`ลบ${label}`, `ลบรายการ ${id} ออกจากระบบ`, id, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`ลบ${label} (${id}) เรียบร้อยแล้ว`);
}

function openEditPetitionModal(id) {
  const p = palaceState.petitions.find((x) => x.id === id);
  if (!p) return;
  openModal(`แก้ไขฎีกา ${p.id}`, `
    <form onsubmit="saveEditedPetition(event, '${p.id}')">
      <div class="form-group"><label class="form-label">หัวข้อฎีกา</label><input id="edPetTitle" class="form-control" value="${escapeHtml(p.title)}" required></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ประเภท</label><input id="edPetCat" class="form-control" value="${escapeHtml(p.category)}" required></div>
        <div class="form-group"><label class="form-label">ผู้ยื่นฎีกา</label><input id="edPetApp" class="form-control" value="${escapeHtml(p.applicant)}" required></div>
      </div>
      <div class="form-group"><label class="form-label">รายละเอียด</label><textarea id="edPetDet" class="form-control" required>${escapeHtml(p.details)}</textarea></div>
      <div class="form-group"><label class="form-label">หมายเหตุสำนักพระราชวัง</label><input id="edPetRem" class="form-control" value="${escapeHtml(p.remark || '')}"></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกการแก้ไข</button>
    </form>
  `);
}

function saveEditedPetition(e, id) {
  e.preventDefault();
  const p = palaceState.petitions.find((x) => x.id === id);
  if (!p) return;
  p.title = document.getElementById('edPetTitle').value.trim();
  p.category = document.getElementById('edPetCat').value.trim();
  p.applicant = document.getElementById('edPetApp').value.trim();
  p.details = document.getElementById('edPetDet').value.trim();
  p.remark = document.getElementById('edPetRem').value.trim();
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast(`บันทึกการแก้ไขฎีกา ${id} แล้ว`);
}

function openAddVenueModal() {
  openModal('เพิ่มการจองสถานที่ใหม่', `
    <form onsubmit="saveNewAdminVenue(event)">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">สถานที่</label><input id="admVenPlace" class="form-control" placeholder="เช่น ท้องพระโรง" required></div>
        <div class="form-group"><label class="form-label">ผู้ขอ / หน่วยงาน</label><input id="admVenApp" class="form-control" required></div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">วันที่</label><input id="admVenDate" type="date" class="form-control" required></div>
        <div class="form-group"><label class="form-label">เวลา</label><input id="admVenTime" class="form-control" placeholder="09.00 - 12.00 น." required></div>
      </div>
      <div class="form-group"><label class="form-label">วัตถุประสงค์</label><textarea id="admVenPurpose" class="form-control" required></textarea></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-plus"></i> บันทึก</button>
    </form>
  `);
}

function saveNewAdminVenue(e) {
  e.preventDefault();
  palaceState.venueRequests.unshift({
    id: `VN-${301 + palaceState.venueRequests.length}`,
    place: document.getElementById('admVenPlace').value.trim(),
    applicant: document.getElementById('admVenApp').value.trim(),
    date: document.getElementById('admVenDate').value,
    time: document.getElementById('admVenTime').value.trim(),
    purpose: document.getElementById('admVenPurpose').value.trim(),
    status: 'อนุมัติแล้ว'
  });
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast('เพิ่มการจองสถานที่แล้ว');
}

function openEditVenueModal(id) {
  const v = palaceState.venueRequests.find((x) => x.id === id);
  if (!v) return;
  openModal(`แก้ไขคำร้องสถานที่ ${v.id}`, `
    <form onsubmit="saveEditedVenue(event, '${v.id}')">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">สถานที่</label><input id="edVenPlace" class="form-control" value="${escapeHtml(v.place)}" required></div>
        <div class="form-group"><label class="form-label">ผู้ขอ</label><input id="edVenApp" class="form-control" value="${escapeHtml(v.applicant)}" required></div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">วันที่</label><input id="edVenDate" class="form-control" value="${escapeHtml(v.date)}" required></div>
        <div class="form-group"><label class="form-label">เวลา</label><input id="edVenTime" class="form-control" value="${escapeHtml(v.time)}" required></div>
      </div>
      <div class="form-group"><label class="form-label">วัตถุประสงค์</label><textarea id="edVenPurpose" class="form-control" required>${escapeHtml(v.purpose)}</textarea></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกการแก้ไข</button>
    </form>
  `);
}

function saveEditedVenue(e, id) {
  e.preventDefault();
  const v = palaceState.venueRequests.find((x) => x.id === id);
  if (!v) return;
  v.place = document.getElementById('edVenPlace').value.trim();
  v.applicant = document.getElementById('edVenApp').value.trim();
  v.date = document.getElementById('edVenDate').value.trim();
  v.time = document.getElementById('edVenTime').value.trim();
  v.purpose = document.getElementById('edVenPurpose').value.trim();
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast(`แก้ไขข้อมูลสถานที่ ${id} แล้ว`);
}

function openEditJobModal(jobId) {
  const j = jobId ? palaceState.jobs.find((x) => x.id === jobId) : null;
  openModal(j ? `แก้ไขตำแหน่ง: ${j.title}` : 'เพิ่มตำแหน่งรับสมัครใหม่', `
    <form onsubmit="saveJobModal(event, '${jobId || ''}')">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ชื่อตำแหน่ง</label><input id="edJobTitle" class="form-control" value="${escapeHtml(j ? j.title : '')}" required></div>
        <div class="form-group">
          <label class="form-label">หมวดงาน</label>
          <select id="edJobDiv" class="form-control">
            ${(palaceState.divisions || []).map((d) => `<option value="${escapeHtml(d.name)}" ${j && j.division === d.name ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">จำนวนที่รับ (อัตรา)</label><input id="edJobSlots" type="number" min="1" class="form-control" value="${j ? j.slots : 1}" required></div>
        <div class="form-group"><label class="form-label">กำหนดการ</label><input id="edJobPeriod" class="form-control" value="${escapeHtml(j ? j.period : '15–30 ธ.ค. 2569')}" required></div>
      </div>
      <div class="form-group"><label class="form-label">คุณสมบัติ</label><input id="edJobQual" class="form-control" value="${escapeHtml(j ? j.qualification : '')}" required></div>
      <div class="form-group"><label class="form-label">รายละเอียดงาน</label><textarea id="edJobDesc" class="form-control" required>${escapeHtml(j ? j.description : '')}</textarea></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกตำแหน่ง</button>
    </form>
  `);
}

function saveJobModal(e, jobId) {
  e.preventDefault();
  const payload = {
    title: document.getElementById('edJobTitle').value.trim(),
    division: document.getElementById('edJobDiv').value,
    slots: Number(document.getElementById('edJobSlots').value) || 1,
    period: document.getElementById('edJobPeriod').value.trim(),
    qualification: document.getElementById('edJobQual').value.trim(),
    description: document.getElementById('edJobDesc').value.trim()
  };
  if (jobId) {
    const j = palaceState.jobs.find((x) => x.id === jobId);
    if (j) Object.assign(j, payload);
  } else {
    palaceState.jobs.unshift(Object.assign({ id: `JOB-${String(palaceState.jobs.length + 1).padStart(2, '0')}`, status: 'เปิดรับสมัคร' }, payload));
  }
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast('บันทึกตำแหน่งรับสมัครเรียบร้อยแล้ว');
}

function openEditPersonnelModal(id) {
  const p = palaceState.personnel.find((x) => x.id === id);
  if (!p) return;
  openModal(`แก้ไขประวัติบุคลากร: ${p.name}`, `
    <form onsubmit="saveEditedPersonnel(event, '${p.id}')">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ชื่อ-นามสกุล</label><input id="edPersName" class="form-control" value="${escapeHtml(p.name)}" required></div>
        <div class="form-group"><label class="form-label">ตำแหน่ง</label><input id="edPersPos" class="form-control" value="${escapeHtml(p.position)}" required></div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ยศ</label><input id="edPersRank" class="form-control" value="${escapeHtml(p.rank)}" required></div>
        <div class="form-group">
          <label class="form-label">กรม / หมวด</label>
          <input id="edPersDiv" list="editPersDivList" class="form-control" value="${escapeHtml(p.division)}" required>
          <datalist id="editPersDivList">
            ${(palaceState.divisions || []).map((d) => `<option value="${escapeHtml(d.name)}">`).join('')}
            <option value="${escapeHtml(((palaceState.siteSettings && palaceState.siteSettings.orgTitle) || 'กรมวัง') + ' (ส่วนกลาง)')}">
          </datalist>
        </div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">วันที่บรรจุ</label><input id="edPersDate" class="form-control" value="${escapeHtml(p.appointedDate || '')}"></div>
        <div class="form-group">
          <label class="form-label">สถานะ</label>
          <select id="edPersStatus" class="form-control">
            ${['ปฏิบัติงาน', 'ลาราชการ', 'พ้นหน้าที่'].map((st) => `<option value="${st}" ${p.status === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group"><label class="form-label">บันทึก / หน้าที่</label><textarea id="edPersNote" class="form-control">${escapeHtml(p.note || '')}</textarea></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกข้อมูลบุคลากร</button>
    </form>
  `);
}

function saveEditedPersonnel(e, id) {
  e.preventDefault();
  const p = palaceState.personnel.find((x) => x.id === id);
  if (!p) return;
  p.name = document.getElementById('edPersName').value.trim();
  p.position = document.getElementById('edPersPos').value.trim();
  p.rank = document.getElementById('edPersRank').value.trim();
  p.division = document.getElementById('edPersDiv').value.trim();
  p.appointedDate = document.getElementById('edPersDate').value.trim();
  p.status = document.getElementById('edPersStatus').value;
  p.note = document.getElementById('edPersNote').value.trim();
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast(`แก้ไขข้อมูล ${p.name} แล้ว`);
}

function openEditResignationModal(id) {
  const r = palaceState.resignations.find((x) => x.id === id);
  if (!r) return;
  openModal(`แก้ไขคำร้อง ${r.id}`, `
    <form onsubmit="saveEditedResignation(event, '${r.id}')">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ผู้ยื่น</label><input id="edResApp" class="form-control" value="${escapeHtml(r.applicant)}" required></div>
        <div class="form-group"><label class="form-label">ประเภท</label><input id="edResType" class="form-control" value="${escapeHtml(r.type)}" required></div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ตำแหน่ง</label><input id="edResPos" class="form-control" value="${escapeHtml(r.position)}" required></div>
        <div class="form-group"><label class="form-label">วันที่มีผล</label><input id="edResDate" class="form-control" value="${escapeHtml(r.effectiveDate)}" required></div>
      </div>
      <div class="form-group"><label class="form-label">เหตุผล</label><textarea id="edResReason" class="form-control" required>${escapeHtml(r.reason)}</textarea></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึก</button>
    </form>
  `);
}

function saveEditedResignation(e, id) {
  e.preventDefault();
  const r = palaceState.resignations.find((x) => x.id === id);
  if (!r) return;
  r.applicant = document.getElementById('edResApp').value.trim();
  r.type = document.getElementById('edResType').value.trim();
  r.position = document.getElementById('edResPos').value.trim();
  r.effectiveDate = document.getElementById('edResDate').value.trim();
  r.reason = document.getElementById('edResReason').value.trim();
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast(`บันทึกการแก้ไขคำร้อง ${id} แล้ว`);
}

function openEditEdictModal(id) {
  const ed = palaceState.edicts.find((x) => x.id === id);
  if (!ed) return;
  openModal(`แก้ไขเอกสาร ${ed.id}`, `
    <form onsubmit="saveEditedEdict(event, '${ed.id}')">
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">ประเภท</label>
          <select id="edEdictType" class="form-control">
            ${['ราชโองการ', 'ประกาศ', 'คำสั่ง', 'ข่าวสาร'].map((t) => `<option value="${t}" ${ed.type === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">วันที่ประกาศ</label><input id="edEdictDate" class="form-control" value="${escapeHtml(ed.date)}" required></div>
      </div>
      <div class="form-group"><label class="form-label">หัวข้อเรื่อง</label><input id="edEdictTitle" class="form-control" value="${escapeHtml(ed.title)}" required></div>
      <div class="form-group"><label class="form-label">คำโปรย / สาระสำคัญ</label><input id="edEdictSub" class="form-control" value="${escapeHtml(ed.subtitle)}" required></div>
      <div class="form-group"><label class="form-label">เนื้อหาฉบับเต็ม</label><textarea id="edEdictBody" class="form-control" required>${escapeHtml(ed.content)}</textarea></div>
      <label style="display:flex; align-items:center; gap:7px; margin-bottom:0.85rem;">
        <input type="checkbox" id="edEdictFeat" ${ed.featured ? 'checked' : ''}> ปักหมุดเป็น "ประกาศสำคัญ"
      </label>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกการแก้ไข</button>
    </form>
  `);
}

function saveEditedEdict(e, id) {
  e.preventDefault();
  const ed = palaceState.edicts.find((x) => x.id === id);
  if (!ed) return;
  const feat = document.getElementById('edEdictFeat').checked;
  if (feat) palaceState.edicts.forEach((x) => { x.featured = false; });
  ed.type = document.getElementById('edEdictType').value;
  ed.date = document.getElementById('edEdictDate').value.trim();
  ed.title = document.getElementById('edEdictTitle').value.trim();
  ed.subtitle = document.getElementById('edEdictSub').value.trim();
  ed.content = document.getElementById('edEdictBody').value.trim();
  ed.featured = feat;
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast(`แก้ไขเอกสาร ${id} เรียบร้อยแล้ว`);
}

function openEditCalendarModal(evId) {
  const ev = evId ? palaceState.calendarEvents.find((x) => x.id === evId) : null;
  openModal(ev ? `แก้ไขกำหนดการ: ${ev.title}` : 'เพิ่มกำหนดการพระราชพิธี', `
    <form onsubmit="saveCalendarModal(event, '${evId || ''}')">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">วันที่ (เช่น 20)</label><input id="edCalDay" class="form-control" value="${escapeHtml(ev ? ev.day : '')}" required></div>
        <div class="form-group"><label class="form-label">เดือน-ปี (เช่น ธ.ค. 69)</label><input id="edCalMonth" class="form-control" value="${escapeHtml(ev ? ev.month : '')}" required></div>
      </div>
      <div class="form-group"><label class="form-label">ชื่อพระราชพิธี / กิจกรรม</label><input id="edCalTitle" class="form-control" value="${escapeHtml(ev ? ev.title : '')}" required></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">สถานที่</label><input id="edCalLoc" class="form-control" value="${escapeHtml(ev ? ev.location : 'ณ ท้องพระโรง')}" required></div>
        <div class="form-group"><label class="form-label">เวลา</label><input id="edCalTime" class="form-control" value="${escapeHtml(ev ? ev.time : 'เวลา 09.00 น.')}" required></div>
      </div>
      <div class="form-group"><label class="form-label">หมวดหมู่</label><input id="edCalCat" class="form-control" value="${escapeHtml(ev ? ev.category : 'พระราชพิธี')}" required></div>
      <div class="form-group"><label class="form-label">รายละเอียด</label><textarea id="edCalDetail" class="form-control" required>${escapeHtml(ev ? ev.detail : '')}</textarea></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกกำหนดการ</button>
    </form>
  `);
}

function saveCalendarModal(e, evId) {
  e.preventDefault();
  const payload = {
    day: document.getElementById('edCalDay').value.trim(),
    month: document.getElementById('edCalMonth').value.trim(),
    title: document.getElementById('edCalTitle').value.trim(),
    location: document.getElementById('edCalLoc').value.trim(),
    time: document.getElementById('edCalTime').value.trim(),
    category: document.getElementById('edCalCat').value.trim(),
    detail: document.getElementById('edCalDetail').value.trim()
  };
  if (evId) {
    const ev = palaceState.calendarEvents.find((x) => x.id === evId);
    if (ev) Object.assign(ev, payload);
  } else {
    palaceState.calendarEvents.unshift(Object.assign({ id: `EV-${601 + palaceState.calendarEvents.length}` }, payload));
  }
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast('บันทึกกำหนดการปฏิทินแล้ว');
}

function openEditTreasuryModal(id) {
  const t = palaceState.treasuryTransactions.find((x) => x.id === id);
  if (!t) return;
  openModal(`แก้ไขรายการบัญชี ${t.id}`, `
    <form onsubmit="saveEditedTreasury(event, '${t.id}')">
      <div class="form-group"><label class="form-label">ชื่อรายการ</label><input id="edTrTitle" class="form-control" value="${escapeHtml(t.title)}" required></div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">ประเภท</label>
          <select id="edTrType" class="form-control">
            <option value="รายรับ" ${t.type === 'รายรับ' ? 'selected' : ''}>รายรับ</option>
            <option value="รายจ่าย" ${t.type === 'รายจ่าย' ? 'selected' : ''}>รายจ่าย</option>
          </select>
        </div>
        <div class="form-group"><label class="form-label">หมวดหมู่</label><input id="edTrCat" class="form-control" value="${escapeHtml(t.category)}" required></div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">จำนวน (ตำลึง)</label><input id="edTrAmount" type="number" min="1" class="form-control" value="${t.amount}" required></div>
        <div class="form-group"><label class="form-label">ผู้ดำเนินการ</label><input id="edTrActor" class="form-control" value="${escapeHtml(t.actor)}" required></div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">วันที่</label><input id="edTrDate" class="form-control" value="${escapeHtml(t.date)}" required></div>
        <div class="form-group">
          <label class="form-label">สถานะ</label>
          <select id="edTrStatus" class="form-control">
            ${['บันทึกแล้ว', 'เบิกจ่ายแล้ว', 'รออนุมัติ', 'ไม่อนุมัติ'].map((st) => `<option value="${st}" ${t.status === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group"><label class="form-label">หมายเหตุ</label><textarea id="edTrNote" class="form-control">${escapeHtml(t.note || '')}</textarea></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกรายการ</button>
    </form>
  `);
}

function saveEditedTreasury(e, id) {
  e.preventDefault();
  const t = palaceState.treasuryTransactions.find((x) => x.id === id);
  if (!t) return;
  t.title = document.getElementById('edTrTitle').value.trim();
  t.type = document.getElementById('edTrType').value;
  t.category = document.getElementById('edTrCat').value.trim();
  t.amount = Number(document.getElementById('edTrAmount').value) || 0;
  t.actor = document.getElementById('edTrActor').value.trim();
  t.date = document.getElementById('edTrDate').value.trim();
  t.status = document.getElementById('edTrStatus').value;
  t.note = document.getElementById('edTrNote').value.trim();
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast(`แก้ไขรายการ ${id} เรียบร้อยแล้ว`);
}

/* ---------- Super Admin Site Settings, Leaders, Divisions, Security ---------- */
function saveSiteSettingsForm(e) {
  e.preventDefault();
  if (!isSuperAdmin()) return;
  palaceState.siteSettings = Object.assign({}, DEFAULT_PALACE_STATE.siteSettings, palaceState.siteSettings || {}, {
    brandTitleEn: document.getElementById('setBrandEn').value.trim(),
    brandTitleTh: document.getElementById('setBrandTh').value.trim(),
    brandSub: document.getElementById('setBrandSub').value.trim(),
    heroQuote: document.getElementById('setHeroQuote').value.trim(),
    sidebarQuote: document.getElementById('setSidebarQuote').value.trim(),
    heroSub: document.getElementById('setHeroSub').value.trim(),
    footerTitle: document.getElementById('setFooterTitle').value.trim(),
    footerSub: document.getElementById('setFooterSub').value.trim()
  });
  logPalaceActivity('แก้ไขการตั้งค่าเว็บ', 'อัปเดตข้อความหัวเว็บและคำขวัญ', 'SETTINGS', getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast('อัปเดตข้อความและหัวเว็บเรียบร้อยแล้ว');
}

function openEditOrgHeaderModal() {
  if (!canManageDivisions()) return;
  const s = Object.assign({}, DEFAULT_PALACE_STATE.siteSettings, palaceState.siteSettings || {});
  openModal('แก้ไขชื่อองค์กรและหัวข้อหน่วยงาน', `
    <form onsubmit="saveOrgHeaderModal(event)">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ชื่อป้ายองค์กรหลัก (เช่น กรมวัง)</label><input id="edOrgTitle" class="form-control" value="${escapeHtml(s.orgTitle)}" required></div>
        <div class="form-group"><label class="form-label">หัวข้อกล่องหน่วยงานหน้าแรก</label><input id="edOrgSecTitle" class="form-control" value="${escapeHtml(s.orgSectionTitle)}" required></div>
      </div>
      <div class="form-group"><label class="form-label">หัวข้อหน้าหน่วยงาน</label><input id="edDivPageTitle" class="form-control" value="${escapeHtml(s.divisionsPageTitle)}" required></div>
      <div class="form-group"><label class="form-label">คำอธิบายหน้าหน่วยงาน</label><input id="edDivPageSub" class="form-control" value="${escapeHtml(s.divisionsPageSub)}" required></div>
      <div class="form-group"><label class="form-label">หัวข้อคณะผู้บริหาร</label><input id="edLeadHeading" class="form-control" value="${escapeHtml(s.leadershipHeading)}" required></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกข้อมูลองค์กร</button>
    </form>
  `);
}

function saveOrgHeaderModal(e) {
  e.preventDefault();
  if (!canManageDivisions()) return;
  palaceState.siteSettings = Object.assign({}, DEFAULT_PALACE_STATE.siteSettings, palaceState.siteSettings || {}, {
    orgTitle: document.getElementById('edOrgTitle').value.trim(),
    orgSectionTitle: document.getElementById('edOrgSecTitle').value.trim(),
    divisionsPageTitle: document.getElementById('edDivPageTitle').value.trim(),
    divisionsPageSub: document.getElementById('edDivPageSub').value.trim(),
    leadershipHeading: document.getElementById('edLeadHeading').value.trim()
  });
  logPalaceActivity('แก้ไขข้อมูลองค์กร', `ชื่อองค์กร: ${palaceState.siteSettings.orgTitle}`, 'ORG', getAdminActorName());
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast('อัปเดตข้อมูลองค์กรและหัวข้อหน่วยงานแล้ว');
}

function openEditLeaderModal(idx) {
  if (!canManageDivisions()) return;
  const l = idx >= 0 ? palaceState.leadership[idx] : null;
  openModal(l ? `แก้ไขผู้บริหาร: ${l.role}` : 'เพิ่มผู้บริหาร', `
    <form onsubmit="saveLeaderModal(event, ${idx})">
      <div class="form-group"><label class="form-label">ตำแหน่งบริหาร</label><input id="edLeadRole" class="form-control" value="${escapeHtml(l ? l.role : '')}" required></div>
      <div class="form-group"><label class="form-label">ชื่อ-นามสกุล</label><input id="edLeadName" class="form-control" value="${escapeHtml(l ? l.name : '')}" required></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ยศ</label><input id="edLeadRank" class="form-control" value="${escapeHtml(l ? l.rank : '')}" required></div>
        <div class="form-group"><label class="form-label">สังกัด</label><input id="edLeadDiv" class="form-control" value="${escapeHtml(l ? l.division : ((palaceState.siteSettings && palaceState.siteSettings.orgTitle) || 'กรมวัง') + ' (ส่วนกลาง)')}" required></div>
      </div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึก</button>
    </form>
  `);
}

function saveLeaderModal(e, idx) {
  e.preventDefault();
  if (!canManageDivisions()) return;
  const payload = {
    role: document.getElementById('edLeadRole').value.trim(),
    name: document.getElementById('edLeadName').value.trim(),
    rank: document.getElementById('edLeadRank').value.trim(),
    division: document.getElementById('edLeadDiv').value.trim()
  };
  if (idx >= 0 && palaceState.leadership[idx]) {
    palaceState.leadership[idx] = payload;
  } else {
    palaceState.leadership.push(payload);
  }
  logPalaceActivity(idx >= 0 ? 'แก้ไขผู้บริหาร' : 'เพิ่มผู้บริหาร', `${payload.role} : ${payload.name}`, 'LEAD', getAdminActorName());
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast('บันทึกข้อมูลคณะผู้บริหารแล้ว');
}

function deleteLeader(idx) {
  if (!canManageDivisions()) return;
  const removed = palaceState.leadership.splice(idx, 1)[0];
  if (removed) {
    logPalaceActivity('ลบผู้บริหาร', `${removed.role} : ${removed.name}`, 'LEAD', getAdminActorName());
  }
  savePalaceState();
  renderAllViews();
  showToast('ลบรายชื่อผู้บริหารแล้ว');
}

function selectDivisionIcon(iconCls, btnEl) {
  const hidden = document.getElementById('edDivIcon');
  if (hidden) hidden.value = iconCls;
  document.querySelectorAll('#divIconPickerGrid .icon-pick-btn').forEach((b) => b.classList.remove('selected'));
  if (btnEl) btnEl.classList.add('selected');
}

function openEditDivisionModal(divId) {
  if (!canManageDivisions()) return;
  const d = divId ? palaceState.divisions.find((x) => x.id === divId) : null;
  const currentIcon = d && d.icon ? d.icon : 'fa-landmark';
  openModal(d ? `แก้ไขหน่วยงาน: ${d.name}` : 'เพิ่มหน่วยงาน / หมวดงานใหม่', `
    <form onsubmit="saveDivisionModal(event, '${divId || ''}')">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ชื่อหน่วยงาน / หมวดงาน <span class="req">*</span></label><input id="edDivName" class="form-control" value="${escapeHtml(d ? d.name : '')}" placeholder="เช่น หมวดองครักษ์" required></div>
        <div class="form-group"><label class="form-label">หัวหน้าหน่วยงาน <span class="req">*</span></label><input id="edDivHead" class="form-control" value="${escapeHtml(d ? d.head : '')}" placeholder="ระบุชื่อหัวหน้า" required></div>
      </div>
      <div class="form-group"><label class="form-label">งบประมาณจัดสรร (ตำลึง) <span class="req">*</span></label><input id="edDivBudget" type="number" min="0" class="form-control" value="${d ? d.budgetAllocated : 100000}" required></div>
      <div class="form-group">
        <label class="form-label">เลือกไอคอนประจำหน่วยงาน</label>
        <input type="hidden" id="edDivIcon" value="${escapeHtml(currentIcon)}">
        <div class="icon-picker-grid" id="divIconPickerGrid">
          ${DIVISION_ICON_CHOICES.map((ic) => `
            <button type="button" class="icon-pick-btn ${ic === currentIcon ? 'selected' : ''}" onclick="selectDivisionIcon('${ic}', this)" title="${ic}">
              <i class="fas ${ic}"></i>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="form-group"><label class="form-label">รายละเอียดภารกิจ <span class="req">*</span></label><textarea id="edDivSum" class="form-control" placeholder="อธิบายหน้าที่และความรับผิดชอบของหน่วยงาน..." required>${escapeHtml(d ? d.summary : '')}</textarea></div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> ${d ? 'บันทึกการแก้ไข' : 'เพิ่มหน่วยงาน'}</button>
    </form>
  `);
}

function saveDivisionModal(e, divId) {
  e.preventDefault();
  if (!canManageDivisions()) return;
  const newName = document.getElementById('edDivName').value.trim();
  const newHead = document.getElementById('edDivHead').value.trim();
  const newBudget = Number(document.getElementById('edDivBudget').value) || 0;
  const newIcon = document.getElementById('edDivIcon').value.trim() || 'fa-landmark';
  const newSummary = document.getElementById('edDivSum').value.trim();

  if (divId) {
    const d = palaceState.divisions.find((x) => x.id === divId);
    if (!d) return;
    const oldName = d.name;
    d.name = newName;
    d.head = newHead;
    d.budgetAllocated = newBudget;
    d.icon = newIcon;
    d.summary = newSummary;

    if (oldName && oldName !== newName) {
      palaceState.personnel.forEach((p) => { if (p.division === oldName) p.division = newName; });
      palaceState.jobs.forEach((j) => { if (j.division === oldName) j.division = newName; });
      palaceState.applications.forEach((a) => { if (a.division === oldName) a.division = newName; });
      palaceState.treasuryTransactions.forEach((t) => { if (t.category === oldName) t.category = newName; });
      palaceState.leadership.forEach((l) => { if (l.division === oldName) l.division = newName; });
    }
    logPalaceActivity('แก้ไขหน่วยงาน', `${oldName} -> ${newName}`, d.id, getAdminActorName());
    showToast(`แก้ไขข้อมูล "${newName}" เรียบร้อยแล้ว`);
  } else {
    const newId = `div_${Date.now().toString(36)}`;
    palaceState.divisions.push({
      id: newId,
      name: newName,
      icon: newIcon,
      head: newHead,
      summary: newSummary,
      budgetAllocated: newBudget
    });
    logPalaceActivity('เพิ่มหน่วยงานใหม่', `${newName} (หัวหน้า: ${newHead})`, newId, getAdminActorName());
    showToast(`เพิ่มหน่วยงาน "${newName}" เรียบร้อยแล้ว`);
  }

  savePalaceState();
  closeModal();
  renderAllViews();
}

function deleteDivision(divId) {
  if (!canManageDivisions()) return;
  const idx = palaceState.divisions.findIndex((x) => x.id === divId);
  if (idx === -1) return;
  const removed = palaceState.divisions.splice(idx, 1)[0];
  logPalaceActivity('ลบหน่วยงาน', `ลบหน่วยงาน ${removed.name}`, divId, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`ลบหน่วยงาน "${removed.name}" เรียบร้อยแล้ว`);
}

function moveDivision(divId, dir) {
  if (!canManageDivisions()) return;
  const idx = palaceState.divisions.findIndex((x) => x.id === divId);
  if (idx === -1) return;
  const targetIdx = idx + dir;
  if (targetIdx < 0 || targetIdx >= palaceState.divisions.length) return;
  const tmp = palaceState.divisions[idx];
  palaceState.divisions[idx] = palaceState.divisions[targetIdx];
  palaceState.divisions[targetIdx] = tmp;
  savePalaceState();
  renderAllViews();
}

function saveSitePermissionsForm(e) {
  e.preventDefault();
  if (!isSuperAdmin()) return;
  const nextPerms = Object.assign({}, DEFAULT_PALACE_STATE.sitePermissions);
  SITE_PERMISSION_DEFS.forEach((d) => {
    const cb = document.getElementById(`sp_${d.key}`);
    nextPerms[d.key] = !!(cb && cb.checked);
  });
  const msgEl = document.getElementById('sp_maintenanceMessage');
  nextPerms.maintenanceMessage = msgEl ? msgEl.value.trim() : DEFAULT_PALACE_STATE.sitePermissions.maintenanceMessage;
  palaceState.sitePermissions = nextPerms;
  savePalaceState();
  renderAllViews();
  showToast('บันทึกการตั้งค่าสิทธิ์เว็บไซต์เรียบร้อยแล้ว');
}

function addSubAdmin(e) {
  e.preventDefault();
  if (!isSuperAdmin()) return;
  const name = document.getElementById('subAdmName').value.trim();
  const role = document.getElementById('subAdmRole').value.trim();
  const passcode = document.getElementById('subAdmCode').value.trim();
  if (passcode === MASTER_ADMIN_PASSCODE) {
    showToast('ไม่สามารถใช้รหัสซ้ำกับรหัสหลักได้');
    return;
  }
  const permissions = {};
  document.querySelectorAll('.sub-perm-add-cb').forEach((cb) => {
    permissions[cb.value] = cb.checked;
  });
  palaceState.subAdmins = palaceState.subAdmins || [];
  palaceState.subAdmins.push({
    id: `SA-${Date.now()}`,
    name,
    role,
    passcode,
    permissions,
    active: true
  });
  savePalaceState();
  renderAllViews();
  showToast(`เพิ่มผู้ช่วย "${name}" พร้อมกำหนดสิทธิ์เรียบร้อยแล้ว`);
}

function openEditSubAdminModal(id) {
  if (!isSuperAdmin()) return;
  const sa = (palaceState.subAdmins || []).find((x) => x.id === id);
  if (!sa) return;
  const pObj = sa.permissions || {};
  openModal(`แก้ไขสิทธิ์และรหัส: ${sa.name}`, `
    <form onsubmit="saveEditedSubAdmin(event, '${sa.id}')">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">ชื่อเจ้าหน้าที่</label><input id="edSaName" class="form-control" value="${escapeHtml(sa.name)}" required></div>
        <div class="form-group"><label class="form-label">ตำแหน่ง</label><input id="edSaRole" class="form-control" value="${escapeHtml(sa.role)}" required></div>
      </div>
      <div class="form-group">
        <label class="form-label">ตั้งรหัสผ่านใหม่ (เว้นว่างไว้หากไม่เปลี่ยน)</label>
        <input id="edSaCode" type="password" class="form-control" autocomplete="new-password" placeholder="กรอกรหัสใหม่หากต้องการเปลี่ยน">
      </div>
      <div class="form-group">
        <label class="form-label">สิทธิ์การจัดการที่อนุญาต</label>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:6px;">
          ${ADMIN_PERMISSION_DEFS.map((pd) => `
            <label style="display:flex; align-items:center; gap:7px; font-size:0.85rem; cursor:pointer;">
              <input type="checkbox" class="sub-perm-edit-cb" value="${pd.key}" ${pObj[pd.key] ? 'checked' : ''}>
              <span>${escapeHtml(pd.label)}</span>
            </label>
          `).join('')}
        </div>
      </div>
      <button type="submit" class="btn btn-navy"><i class="fas fa-save"></i> บันทึกสิทธิ์เจ้าหน้าที่</button>
    </form>
  `);
}

function saveEditedSubAdmin(e, id) {
  e.preventDefault();
  if (!isSuperAdmin()) return;
  const sa = (palaceState.subAdmins || []).find((x) => x.id === id);
  if (!sa) return;
  const newPass = document.getElementById('edSaCode').value.trim();
  if (newPass && newPass === MASTER_ADMIN_PASSCODE) {
    showToast('ไม่สามารถใช้รหัสซ้ำกับรหัสหลักได้');
    return;
  }
  sa.name = document.getElementById('edSaName').value.trim();
  sa.role = document.getElementById('edSaRole').value.trim();
  if (newPass) sa.passcode = newPass;
  const permissions = {};
  document.querySelectorAll('.sub-perm-edit-cb').forEach((cb) => {
    permissions[cb.value] = cb.checked;
  });
  sa.permissions = permissions;
  savePalaceState();
  closeModal();
  renderAllViews();
  showToast(`อัปเดตสิทธิ์ของ "${sa.name}" แล้ว`);
}

function toggleSubAdmin(id) {
  if (!isSuperAdmin()) return;
  const sa = (palaceState.subAdmins || []).find((x) => x.id === id);
  if (!sa) return;
  sa.active = sa.active === false;
  savePalaceState();
  renderAllViews();
  showToast(`อัปเดตสถานะผู้ช่วย ${sa.name} แล้ว`);
}

function clearActivityLogs() {
  if (!isSuperAdmin()) return;
  palaceState.activityLogs = [];
  savePalaceState();
  renderAllViews();
  showToast('ล้างประวัติการทำงานระบบแล้ว');
}

/* ---------- Admin Mutations ---------- */
function getAdminActorName() {
  const sess = getAdminSession();
  return sess && sess.label ? sess.label : getActiveProfile().name;
}

function updatePetitionStage(id, stage, status) {
  const p = palaceState.petitions.find((x) => x.id === id);
  if (!p) return;
  p.stage = stage;
  p.status = status;
  logPalaceActivity('อัปเดตสถานะฎีกา', `${id} -> ${status}`, id, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`อัปเดตสถานะฎีกา ${id} เป็น "${status}"`);
}

function formatThaiDayMonthShort(dateStr) {
  const norm = normalizeComparableDate(dateStr);
  const m = norm.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return { day: '01', month: 'ธ.ค. 69' };
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const yrShort = String((Number(m[1]) + 543) % 100).padStart(2, '0');
  const monName = months[Math.max(0, Math.min(11, Number(m[2]) - 1))];
  return { day: m[3], month: `${monName} ${yrShort}` };
}

function updateVenueStatus(id, status) {
  const v = palaceState.venueRequests.find((x) => x.id === id);
  if (!v) return;
  v.status = status;
  if (status === 'อนุมัติแล้ว') {
    const calId = `EV-VN-${v.id}`;
    const exists = palaceState.calendarEvents.some((ev) => ev.id === calId);
    if (!exists) {
      const dm = formatThaiDayMonthShort(v.date);
      palaceState.calendarEvents.unshift({
        id: calId,
        day: dm.day,
        month: dm.month,
        title: `ขอใช้พื้นที่${v.place} (${v.applicant})`,
        location: `ณ ${v.place}`,
        time: v.time,
        category: 'การจองสถานที่',
        detail: v.purpose
      });
    }
  }
  logPalaceActivity('พิจารณาคำร้องสถานที่', `${id} (${v.place}) -> ${status}`, id, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`อัปเดตคำร้องสถานที่ ${id} เป็น "${status}"${status === 'อนุมัติแล้ว' ? ' และลงปฏิทินกิจกรรมแล้ว' : ''}`);
}

function approveApplicant(appId) {
  const a = palaceState.applications.find((x) => x.id === appId);
  if (!a) return;
  a.status = 'รับเข้าทำงาน';
  const newPersId = generateNextId('P', palaceState.personnel, 1);
  palaceState.personnel.unshift({
    id: newPersId,
    name: a.applicantName,
    position: a.jobTitle,
    rank: 'ข้าราชสำนักใหม่',
    division: a.division,
    status: 'ปฏิบัติงาน',
    appointedDate: getThaiDateShort(),
    note: `ผ่านการคัดเลือกจากใบสมัคร ${a.id}`
  });

  const job = palaceState.jobs.find((j) => j.id === a.jobId);
  if (job) {
    const hired = palaceState.applications.filter((x) => x.jobId === job.id && x.status === 'รับเข้าทำงาน').length;
    if (hired >= Number(job.slots || 1)) {
      job.status = 'ปิดรับสมัคร';
    }
  }

  logPalaceActivity('รับเข้าทำงาน', `${a.applicantName} (${a.jobTitle})`, appId, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`อนุมัติ "${a.applicantName}" เข้าสู่ทะเบียนบุคลากรแล้ว`);
}

function rejectApplicant(appId) {
  const a = palaceState.applications.find((x) => x.id === appId);
  if (!a) return;
  a.status = 'ไม่ผ่านคัดเลือก';
  logPalaceActivity('พิจารณาใบสมัคร', `${appId} -> ไม่ผ่านคัดเลือก`, appId, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`อัปเดตสถานะใบสมัคร ${appId} แล้ว`);
}

function toggleJobStatus(jobId) {
  const j = palaceState.jobs.find((x) => x.id === jobId);
  if (!j) return;
  j.status = j.status === 'เปิดรับสมัคร' ? 'ปิดรับสมัคร' : 'เปิดรับสมัคร';
  logPalaceActivity('สลับสถานะรับสมัคร', `${j.title} -> ${j.status}`, jobId, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`สลับสถานะ "${j.title}" เป็น "${j.status}"`);
}

function adminAddPersonnel(e) {
  e.preventDefault();
  const name = document.getElementById('admPersName').value.trim();
  const newId = generateNextId('P', palaceState.personnel, 1);
  palaceState.personnel.unshift({
    id: newId,
    name,
    position: document.getElementById('admPersPos').value.trim(),
    rank: document.getElementById('admPersRank').value.trim(),
    division: document.getElementById('admPersDiv').value,
    status: 'ปฏิบัติงาน',
    appointedDate: getThaiDateShort(),
    note: 'บันทึกโดยผู้ดูแลระบบกรมวัง'
  });
  logPalaceActivity('เพิ่มบุคลากร', `${name} (${newId})`, newId, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast('เพิ่มรายชื่อบุคลากรใหม่เรียบร้อยแล้ว');
}

function setPersonnelStatus(id, status) {
  const p = palaceState.personnel.find((x) => x.id === id);
  if (!p) return;
  p.status = status;
  logPalaceActivity('เปลี่ยนสถานะบุคลากร', `${p.name} -> ${status}`, id, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`เปลี่ยนสถานะ ${p.name} เป็น "${status}"`);
}

function updateResignationStatus(id, status) {
  const r = palaceState.resignations.find((x) => x.id === id);
  if (!r) return;
  r.status = status;
  if (status === 'อนุมัติแล้ว') {
    const match = palaceState.personnel.find((p) => p.name.includes(r.applicant) || r.applicant.includes(p.name));
    if (match) {
      match.status = r.type.includes('พัก') ? 'ลาราชการ' : 'พ้นหน้าที่';
    }
  }
  logPalaceActivity('พิจารณาคำร้องลาออก', `${id} (${r.applicant}) -> ${status}`, id, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`อัปเดตคำร้อง ${id} เป็น "${status}"`);
}

function adminAddEdict(e) {
  e.preventDefault();
  const isFeatured = document.getElementById('admEdFeatured').checked;
  if (isFeatured) {
    palaceState.edicts.forEach((ed) => { ed.featured = false; });
  }
  const newId = generateNextId('ED', palaceState.edicts, 1);
  const title = document.getElementById('admEdTitle').value.trim();
  palaceState.edicts.unshift({
    id: newId,
    type: document.getElementById('admEdType').value,
    title,
    subtitle: document.getElementById('admEdSub').value.trim(),
    date: getThaiDateShort(),
    featured: isFeatured,
    content: document.getElementById('admEdContent').value.trim()
  });
  logPalaceActivity('ออกราชโองการ/ประกาศ', `${newId} : ${title}`, newId, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast('เผยแพร่ราชโองการ/ประกาศใหม่เรียบร้อยแล้ว');
}

function adminAddTreasuryEntry(e) {
  e.preventDefault();
  const type = document.getElementById('admTrType').value;
  const title = document.getElementById('admTrTitle').value.trim();
  const amount = Number(document.getElementById('admTrAmount').value);
  const newId = generateNextId('TR', palaceState.treasuryTransactions, 501);
  palaceState.treasuryTransactions.unshift({
    id: newId,
    date: getThaiDateShort(),
    title,
    type,
    category: document.getElementById('admTrCat').value,
    amount,
    actor: getAdminActorName(),
    status: type === 'รายรับ' ? 'บันทึกแล้ว' : 'เบิกจ่ายแล้ว',
    note: 'บันทึกโดยผู้ดูแลพระคลังข้างที่'
  });
  logPalaceActivity('บันทึกรายการพระคลัง', `${newId} (${type}) ${formatNumber(amount)} ตำลึง`, newId, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast('บันทึกรายการพระคลังข้างที่เรียบร้อยแล้ว');
}

function updateTreasuryStatus(id, status) {
  const t = palaceState.treasuryTransactions.find((x) => x.id === id);
  if (!t) return;
  if (status === 'เบิกจ่ายแล้ว') {
    const summary = getTreasurySummary();
    if (Number(t.amount) > summary.balance) {
      showToast(`ไม่สามารถอนุมัติได้: ยอดเบิก (${formatNumber(t.amount)}) เกินยอดคงเหลือ (${formatNumber(summary.balance)} ตำลึง)`);
      return;
    }
  }
  t.status = status;
  logPalaceActivity('พิจารณาเบิกจ่ายพระคลัง', `${id} -> ${status}`, id, getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast(`อัปเดตสถานะรายการ ${id} เป็น "${status}"`);
}

/* ---------- Backup & Supabase Config ---------- */
function exportStateJson() {
  const blob = new Blob([JSON.stringify(palaceState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `royal_palace_backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('ส่งออกไฟล์สำรองข้อมูลเรียบร้อยแล้ว');
}

function importStateJson(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      palaceState = mergeStateWithDefaults(parsed);
      logPalaceActivity('นำเข้าข้อมูล JSON', 'กู้คืนข้อมูลสำรองเข้าสู่ระบบ', 'BACKUP', getAdminActorName());
      savePalaceState();
      renderAllViews();
      showToast('นำเข้าข้อมูลสำเร็จ');
    } catch (e) {
      showToast('ไฟล์ JSON ไม่ถูกต้อง');
    }
  };
  reader.readAsText(file);
}

function resetDemoData() {
  palaceState = deepClone(DEFAULT_PALACE_STATE);
  logPalaceActivity('รีเซ็ตข้อมูลระบบ', 'คืนค่าข้อมูลเริ่มต้นทั้งหมด', 'RESET', getAdminActorName());
  savePalaceState();
  renderAllViews();
  showToast('รีเซ็ตระบบเป็นข้อมูลเริ่มต้นเรียบร้อยแล้ว');
}

function updateSqlPreviewFromInput() {
  const tbl = document.getElementById('sbTableInput')?.value.trim() || 'royal_palace_portal_state';
  const pre = document.getElementById('palaceSupabaseSqlPre');
  if (pre) pre.textContent = getSupabaseSetupSql(tbl);
}

function copyPalaceSupabaseSql() {
  const pre = document.getElementById('palaceSupabaseSqlPre');
  const txt = pre ? pre.textContent : getSupabaseSetupSql('royal_palace_portal_state');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast('คัดลอกคำสั่ง SQL แล้ว นำไปวางใน Supabase > SQL Editor ได้เลย'));
  } else {
    showToast('กรุณาคัดลอกคำสั่ง SQL จากกล่องด้านบน');
  }
}

async function saveSupabaseSettings() {
  const url = document.getElementById('sbUrlInput').value.trim();
  const table = document.getElementById('sbTableInput').value.trim() || 'royal_palace_portal_state';
  const key = document.getElementById('sbKeyInput').value.trim();
  if (!url || !key) {
    showToast('กรุณากรอก Supabase URL และ Key ให้ครบถ้วน');
    return;
  }
  localStorage.setItem(PALACE_SUPABASE_KEY, JSON.stringify({
    url,
    table,
    anonKey: key,
    publishableKey: key
  }));
  showToast('กำลังทดสอบเชื่อมต่อ Supabase...');
  await initOptionalSupabase();
  if (isAdminUnlocked()) renderAdminTab('sync');
}

async function restoreDefaultSupabaseSettings() {
  localStorage.removeItem(PALACE_SUPABASE_KEY);
  showToast('คืนค่าการเชื่อมต่อ Supabase เริ่มต้นแล้ว กำลังทดสอบ...');
  await initOptionalSupabase();
  if (isAdminUnlocked()) renderAdminTab('sync');
}

function clearSupabaseSettings() {
  localStorage.setItem(PALACE_SUPABASE_KEY, JSON.stringify({ disabled: true }));
  isSupabaseConnected = false;
  sbClient = null;
  if (sbChannel) {
    try { sbChannel.unsubscribe(); } catch (e) {}
    sbChannel = null;
  }
  supabaseStatusMessage = 'ปิดการเชื่อมต่อ Supabase ชั่วคราว';
  refreshSyncStatusIndicator();
  if (isAdminUnlocked()) renderAdminTab('sync');
  showToast('ปิดการเชื่อมต่อ Supabase แล้ว');
}

/* ---------- Helpers: Status Pills, Modals, Toasts ---------- */
function renderStatusPill(status) {
  const s = String(status || '');
  if (['ปฏิบัติงาน', 'เปิดรับสมัคร', 'อนุมัติแล้ว', 'ดำเนินการเสร็จสิ้น', 'บันทึกแล้ว', 'เบิกจ่ายแล้ว', 'รับเข้าทำงาน'].includes(s)) {
    return `<span class="status-pill pill-green"><i class="fas fa-circle" style="font-size:0.5rem;"></i> ${escapeHtml(s)}</span>`;
  }
  if (['ปิดรับสมัคร', 'ไม่อนุมัติ', 'ไม่ผ่านคัดเลือก'].includes(s)) {
    return `<span class="status-pill pill-red"><i class="fas fa-circle" style="font-size:0.5rem;"></i> ${escapeHtml(s)}</span>`;
  }
  if (['พ้นหน้าที่'].includes(s)) {
    return `<span class="status-pill pill-gray"><i class="fas fa-circle" style="font-size:0.5rem;"></i> ${escapeHtml(s)}</span>`;
  }
  if (['อยู่ระหว่างพิจารณา'].includes(s)) {
    return `<span class="status-pill pill-blue"><i class="fas fa-circle" style="font-size:0.5rem;"></i> ${escapeHtml(s)}</span>`;
  }
  return `<span class="status-pill pill-amber"><i class="fas fa-circle" style="font-size:0.5rem;"></i> ${escapeHtml(s)}</span>`;
}

function openReceiptModal(refId, kind, summary, applicant) {
  openModal('บันทึกคำร้องเข้าสู่ระบบสำเร็จ', `
    <div style="text-align:center; padding:0.4rem 0 0.8rem;">
      <img src="assets/palace-emblem.jpg" alt="ตราประทับ" style="width:68px; height:68px; border-radius:50%; border:2px solid var(--gold-main); margin-bottom:0.5rem;">
      <h3 style="font-family:'Maitree',serif; color:#162642;">${escapeHtml(kind)}</h3>
      <div style="display:inline-block; background:#14294a; color:var(--gold-bright); font-size:1.25rem; font-weight:700; padding:6px 20px; border-radius:999px; border:1.5px solid var(--gold-main); margin:0.65rem 0;">
        รหัสติดตาม: ${escapeHtml(refId)}
      </div>
    </div>
    <div style="background:#fffdf7; border:1.5px solid var(--parchment-border); border-radius:10px; padding:0.9rem; font-size:0.9rem;">
      <p><strong>เรื่อง / รายการ:</strong> ${escapeHtml(summary)}</p>
      <p><strong>ผู้ยื่นคำร้อง:</strong> ${escapeHtml(applicant)}</p>
      <p><strong>วันเวลาที่บันทึก:</strong> ${escapeHtml(getThaiDateTimeNow())}</p>
      <p><strong>สถานะ:</strong> ${renderStatusPill('ยื่นคำร้อง')}</p>
    </div>
    <div class="btn-row no-print" style="margin-top:1rem; justify-content:center;">
      <button class="btn btn-navy btn-sm" onclick="copyRefCode('${escapeHtml(refId)}')"><i class="fas fa-copy"></i> คัดลอกรหัสคำร้อง</button>
      <button class="btn btn-gold btn-sm" onclick="window.print()"><i class="fas fa-print"></i> พิมพ์ใบรับคำร้อง</button>
      <button class="btn btn-outline-dark btn-sm" onclick="closeModal(); navigateTo('home');">กลับหน้าแรก</button>
    </div>
  `);
}

function copyRefCode(code) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => showToast(`คัดลอกรหัส "${code}" แล้ว`)).catch(() => showToast(`รหัสของท่านคือ ${code}`));
  } else {
    showToast(`รหัสของท่านคือ ${code}`);
  }
}

function openModal(title, htmlBody) {
  const modal = document.getElementById('globalModal');
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = htmlBody;
  modal.classList.add('open');
}

function closeModal() {
  document.getElementById('globalModal').classList.remove('open');
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<i class="fas fa-crown" style="color:var(--gold-bright);"></i> <span>${escapeHtml(msg)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.25s';
    setTimeout(() => toast.remove(), 260);
  }, 3400);
}

window.addEventListener('DOMContentLoaded', initApp);
