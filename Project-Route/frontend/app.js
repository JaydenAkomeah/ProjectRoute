// --- Route OS State Management ---

const API_PROTOCOL = window.location.protocol === 'https:' ? 'https:' : 'http:';
const API_HOST = window.location.hostname || 'localhost';
const API_BASE_URL = 'http://localhost:8000';

let authMode = 'signin';
let currentUser = null;
let currentRole = 'client';
let discoverEngineers = [];
let discoverCompanies = [];

const ROLE_LABELS = {
    engineer: 'Engineer',
    client: 'Client',
    company: 'Company'
};

const ROLE_NAV = {
    engineer: [
        ['home', 'Home'],
        ['requests', 'Requests'],
        ['events', 'Events'],
        ['messages', 'Messages']
    ],
    client: [
        ['home', 'Home'],
        ['discover', 'Discover'],
        ['events', 'Events'],
        ['messages', 'Messages']
    ],
    company: [
        ['home', 'Dashboard'],
        ['events', 'Events'],
        ['team', 'Team'],
        ['engineers', 'Engineers'],
        ['messages', 'Messages'],
        ['analytics', 'Analytics'],
        ['settings', 'Settings']
    ]
};

const ROLE_HOME_COPY = {
    engineer: {
        kicker: 'Live sound business',
        title: 'Good evening',
        body: 'Manage requests, confirmed gigs, reputation, availability, and your public engineer profile.',
        primary: 'Update Availability',
        secondary: 'View Profile',
        search: 'Search requests, gigs, clients, or equipment...'
    },
    client: {
        kicker: 'Event planning',
        title: 'Welcome back',
        body: 'Create events, discover reliable engineers, track booking requests, and keep every event organized.',
        primary: 'Create Event',
        secondary: 'Browse Engineers',
        search: 'Search engineers, events, messages, or venues...'
    },
    company: {
        kicker: 'Operations command',
        title: 'Operations dashboard',
        body: 'Coordinate multiple events, teams, engineers, assignments, deadlines, and operational performance.',
        primary: 'New Event',
        secondary: 'Assign Crew',
        search: 'Search events, crew, team members, or deadlines...'
    }
};

document.addEventListener('DOMContentLoaded', () => {
    checkAuthStatus();
    initAuthForm();
    initRoleDashboard();
    initNavigation();
    initMobileMenu();
    initDashboardSearch();
    loadUserProfile();
});

function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const sectionId = item.getAttribute('data-section');
            
            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            
            closeMobileMenu();
            loadSection(sectionId);
        });
    });
}

function initMobileMenu() {
    const menuToggle = document.getElementById('mobile-menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    const backdrop = document.getElementById('mobile-backdrop');

    if (!menuToggle || !sidebar || !backdrop) return;

    const toggleMenu = () => {
        const isOpen = sidebar.classList.toggle('mobile-open');
        menuToggle.setAttribute('aria-expanded', String(isOpen));
        if (isOpen) {
            backdrop.classList.remove('hidden');
            menuToggle.classList.add('hidden');
        } else {
            backdrop.classList.add('hidden');
            menuToggle.classList.remove('hidden');
        }
    };

    menuToggle.addEventListener('click', toggleMenu);
    backdrop.addEventListener('click', () => {
        sidebar.classList.remove('mobile-open');
        backdrop.classList.add('hidden');
        menuToggle.classList.remove('hidden');
        menuToggle.setAttribute('aria-expanded', 'false');
    });
}

function closeMobileMenu() {
    const sidebar = document.querySelector('.sidebar');
    const backdrop = document.getElementById('mobile-backdrop');
    const menuToggle = document.getElementById('mobile-menu-toggle');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (backdrop) backdrop.classList.add('hidden');
    if (menuToggle) {
        menuToggle.classList.remove('hidden');
        menuToggle.setAttribute('aria-expanded', 'false');
    }
}

function normalizeRole(role) {
    const normalized = String(role || '').trim().toLowerCase();
    return ROLE_NAV[normalized] ? normalized : 'client';
}

function getStoredRole() {
    return normalizeRole(localStorage.getItem('user_role') || localStorage.getItem('pending_signup_role') || 'client');
}

function isDashboardPage() {
    return window.location.pathname.includes('dashboard.html');
}

function initRoleDashboard() {
    if (!isDashboardPage()) return;

    currentRole = getStoredRole();
    renderRoleShell(currentRole);
}

function renderRoleShell(role) {
    const safeRole = normalizeRole(role);
    const nav = ROLE_NAV[safeRole];
    const copy = ROLE_HOME_COPY[safeRole];
    const sidebarNav = document.querySelector('.side-nav');
    const topActions = document.querySelector('.top-actions');
    const searchInput = document.querySelector('.search-wrap input');

    document.body.dataset.role = safeRole;

    if (sidebarNav) {
        sidebarNav.innerHTML = nav.map(([section, label], index) => `
            <a href="#" class="nav-item ${index === 0 ? 'active' : ''}" data-section="${section}">
                <span class="nav-dot">${label.slice(0, 2).toUpperCase()}</span>
                ${label}
            </a>
        `).join('');
    }

    if (topActions) {
        topActions.innerHTML = `
            <button class="btn-secondary" data-section="${safeRole === 'company' ? 'team' : safeRole === 'engineer' ? 'settings' : 'discover'}">${copy.secondary}</button>
            <button class="btn-create" data-section="${safeRole === 'engineer' ? 'requests' : 'events'}">${copy.primary}</button>
        `;

        topActions.querySelectorAll('[data-section]').forEach(button => {
            button.addEventListener('click', () => setActiveSection(button.dataset.section));
        });
    }

    if (searchInput) {
        searchInput.placeholder = copy.search;
    }

    renderRoleHome(safeRole);
}

function setActiveSection(sectionId) {
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    navItems.forEach(item => item.classList.toggle('active', item.getAttribute('data-section') === sectionId));
    closeMobileMenu();
    loadSection(sectionId);
}

function loadSection(sectionId) {
    const contentArea = document.getElementById('dynamic-content');
    if (!contentArea) return;

    const role = getStoredRole();

    if (sectionId === 'home' || sectionId === 'overview') {
        renderRoleHome(role);
    } else if (role === 'engineer') {
        renderEngineerSection(sectionId);
    } else if (role === 'company') {
        renderCompanySection(sectionId);
    } else {
        renderClientSection(sectionId);
    }

    applyDashboardSearch();
}

function initDashboardSearch() {
    if (!isDashboardPage()) return;

    const searchInput = document.querySelector('.search-wrap input');
    if (!searchInput) return;

    searchInput.setAttribute('aria-label', 'Search dashboard');
    searchInput.addEventListener('input', applyDashboardSearch);
    searchInput.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            searchInput.value = '';
            applyDashboardSearch();
        }
    });
}

function getSearchableItems(contentArea) {
    return [...contentArea.querySelectorAll([
        '.kpi-card',
        '.production-row',
        '.request-card',
        '.eng-card',
        '.workspace-card',
        '.marketplace-card',
        '.compact-profile',
        '.pipeline-card',
        '.payment-method',
        '.transaction-row:not(.header)',
        '.flow-steps > div',
        '.trust-stat',
        '.highlight-card'
    ].join(','))];
}

function applyDashboardSearch() {
    if (!isDashboardPage()) return;

    const searchInput = document.querySelector('.search-wrap input');
    const contentArea = document.getElementById('dynamic-content');
    if (!searchInput || !contentArea) return;

    const query = searchInput.value.trim().toLowerCase();
    const searchableItems = getSearchableItems(contentArea);
    let visibleCount = 0;

    searchableItems.forEach(item => {
        const matches = !query || item.textContent.toLowerCase().includes(query);
        item.classList.toggle('search-hidden', !matches);
        if (matches) visibleCount += 1;
    });

    contentArea.querySelectorAll('.pipeline-column').forEach(column => {
        const hasVisibleCards = [...column.querySelectorAll('.pipeline-card')]
            .some(card => !card.classList.contains('search-hidden'));
        column.classList.toggle('search-hidden', Boolean(query) && !hasVisibleCards);
    });

    updateSearchEmptyState(contentArea, query, visibleCount, searchableItems.length);
}

function updateSearchEmptyState(contentArea, query, visibleCount, totalCount) {
    let emptyState = contentArea.querySelector('.search-empty-state');

    if (!query || visibleCount > 0 || totalCount === 0) {
        if (emptyState) emptyState.remove();
        return;
    }

    if (!emptyState) {
        emptyState = document.createElement('div');
        emptyState.className = 'search-empty-state';
        emptyState.innerHTML = `
            <h2>No dashboard results</h2>
            <p>Try another event, crew member, service, status, or payment term.</p>
        `;
        contentArea.appendChild(emptyState);
    }
}

function initAuthForm() {
    const toggleMode = document.getElementById('toggle-auth-mode');
    const authForm = document.getElementById('auth-form');
    const togglePass = document.getElementById('toggle-pass');

    if (!toggleMode || !authForm) return;

    toggleMode.addEventListener('click', () => {
        authMode = authMode === 'signin' ? 'signup' : 'signin';
        updateAuthModeUI();
    });

    authForm.addEventListener('submit', handleAuth);

    if (togglePass) {
        togglePass.addEventListener('click', () => {
            const passwordInput = document.getElementById('password');
            const eyeOpen = document.getElementById('eye-open');
            const eyeClosed = document.getElementById('eye-closed');
            if (!passwordInput || !eyeOpen || !eyeClosed) return;

            const visible = passwordInput.type === 'text';
            passwordInput.type = visible ? 'password' : 'text';
            eyeOpen.style.display = visible ? 'block' : 'none';
            eyeClosed.style.display = visible ? 'none' : 'block';
        });
    }

    updateAuthModeUI();
}

function updateAuthModeUI() {
    const authTitle = document.getElementById('auth-title');
    const authSubtitle = document.getElementById('auth-subtitle');
    const btnText = document.getElementById('btn-text');
    const nameRow = document.getElementById('name-row');
    const roleGroup = document.getElementById('role-group');
    const toggleButton = document.querySelector('#toggle-auth-mode .inline-link');

    const signupOnlyElements = document.querySelectorAll('.signup-only');
    const loginOnlyElements = document.querySelectorAll('.login-only');

    if (authMode === 'signup') {
        if (authTitle) authTitle.textContent = 'Create your account';
        if (authSubtitle) authSubtitle.textContent = 'Sign up and start managing events, engineers, and payments.';
        if (btnText) btnText.textContent = 'Sign Up';
        signupOnlyElements.forEach(el => el.classList.remove('hidden'));
        loginOnlyElements.forEach(el => el.classList.add('hidden'));
        if (toggleButton) toggleButton.textContent = 'Sign in';
        if (roleGroup) roleGroup.classList.remove('hidden');
        if (nameRow) nameRow.classList.remove('hidden');
    } else {
        if (authTitle) authTitle.textContent = 'Sign in';
        if (authSubtitle) authSubtitle.textContent = 'Enter your account credentials to open your live production hub.';
        if (btnText) btnText.textContent = 'Sign In';
        signupOnlyElements.forEach(el => el.classList.add('hidden'));
        loginOnlyElements.forEach(el => el.classList.remove('hidden'));
        if (toggleButton) toggleButton.textContent = 'Create one free';
        if (roleGroup) roleGroup.classList.add('hidden');
        if (nameRow) nameRow.classList.add('hidden');
    }
}

async function handleAuth(event) {
    event.preventDefault();
    const email = document.getElementById('email')?.value.trim();
    const password = document.getElementById('password')?.value.trim();
    const fullName = document.getElementById('full_name')?.value.trim();
    const role = document.getElementById('role')?.value || 'client';
    const errorMessage = document.getElementById('error-message');
    const spinner = document.getElementById('btn-spinner');

    if (!email || !password) {
        if (errorMessage) errorMessage.textContent = 'Please enter both email and password.';
        return;
    }

    if (authMode === 'signup' && !fullName) {
        if (errorMessage) errorMessage.textContent = 'Please enter your full name.';
        return;
    }

    if (errorMessage) {
        errorMessage.textContent = '';
    }
    if (spinner) {
        spinner.classList.remove('hidden');
    }

    try {
        if (authMode === 'signup') {
            await signupUser({ email, password, fullName, role });
        } else {
            await loginUser({ email, password });
        }
    } catch (error) {
        console.error(error);
        if (errorMessage) {
            errorMessage.textContent = error instanceof Error ? error.message : 'Unable to sign in. Please try again.';
        }
    } finally {
        if (spinner) {
            spinner.classList.add('hidden');
        }
    }
}

async function signupUser({ email, password, fullName, role }) {
    const payload = { email, password, full_name: fullName, role_name: role };
    const body = await postJson('/signup', payload);

    localStorage.setItem('pending_signup_role', normalizeRole(body.role || role));

    await loginUser({ email, password });
}

async function loginUser({ email, password }) {
    const body = await postJson('/login', { email, password });

    if (!body.access_token) {
        throw new Error('Missing access token from backend.');
    }

    localStorage.setItem('access_token', body.access_token);
    if (body.user?.email || body.email) {
        localStorage.setItem('user_email', body.user?.email || body.email);
    }

    await hydrateSessionProfile(body.access_token, body.user || {});
    window.location.href = 'dashboard.html';
}

async function hydrateSessionProfile(token, authUser = {}) {
    const fallbackRole = getStoredRole();
    let profileBody = null;

    try {
        const response = await fetch(`${API_BASE_URL}/profile`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (response.ok) {
            profileBody = await response.json();
        }
    } catch (_error) {
        profileBody = null;
    }

    const profile = profileBody?.profile || {};
    const user = profileBody?.user || authUser || {};
    const metadata = user.user_metadata || {};
    const role = normalizeRole(user.role || profile.role || metadata.role || fallbackRole);
    const fullName = profile.full_name || metadata.full_name || user.full_name || user.email || authUser.email || 'User';
    const displayName = profile.display_name || metadata.display_name || '';
    const bio = profile.bio || metadata.bio || '';
    const email = user.email || authUser.email;

    localStorage.setItem('user_role', role);
    localStorage.removeItem('pending_signup_role');
    if (fullName) localStorage.setItem('user_name', fullName);
    if (displayName) localStorage.setItem('user_display_name', displayName);
    if (bio) localStorage.setItem('user_bio', bio);
    if (email) localStorage.setItem('user_email', email);
}

async function postJson(path, payload) {
    let response;

    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
    } catch (error) {
        throw new Error(`Cannot reach the backend at ${API_BASE_URL}. Start it with "uvicorn main:app --reload --host 0.0.0.0 --port 8000" and try again.`);
    }

    return parseApiResponse(response);
}

async function parseApiResponse(response) {
    const text = await response.text();
    let body = {};

    if (text) {
        try {
            body = JSON.parse(text);
        } catch (_error) {
            body = { message: text };
        }
    }

    if (!response.ok) {
        const detail = body.detail || body.message || `Request failed with status ${response.status}`;
        throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    }

    return body;
}

// --- User Profile Management ---

function loadUserProfile() {
    const userName = localStorage.getItem('user_name') || 'User';
    const userEmail = localStorage.getItem('user_email') || 'user@example.com';
    const userRole = getStoredRole();
    
    currentUser = { name: userName, email: userEmail, role: userRole };
    
    // Update sidebar user info
    const userNameElement = document.querySelector('.user-info strong');
    const avatarElement = document.querySelector('.avatar-circle');
    const welcomeElement = document.querySelector('.page-header h1');
    
    if (userNameElement) {
        userNameElement.textContent = userName;
    }

    const roleElement = document.querySelector('.user-info span');
    if (roleElement) {
        roleElement.textContent = ROLE_LABELS[userRole] || 'Client';
    }
    
    if (avatarElement) {
        const initials = userName.split(' ').map(n => n.charAt(0)).join('').substring(0, 2).toUpperCase();
        avatarElement.textContent = initials;
    }
    
    if (welcomeElement && isDashboardPage()) {
        const firstName = userName.split(' ')[0];
        const copy = ROLE_HOME_COPY[userRole];
        welcomeElement.textContent = `${copy.title}, ${firstName}.`;
    }
}

function getEditableProfile() {
    return {
        fullName: localStorage.getItem('user_name') || 'User',
        displayName: localStorage.getItem('user_display_name') || '',
        email: localStorage.getItem('user_email') || '',
        bio: localStorage.getItem('user_bio') || ''
    };
}

function getInitials(name) {
    return String(name || 'User')
        .trim()
        .split(/\s+/)
        .map(part => part.charAt(0))
        .join('')
        .substring(0, 2)
        .toUpperCase() || 'U';
}

function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

function openProfileEditor() {
    const profile = getEditableProfile();
    let modal = document.getElementById('profile-edit-modal');

    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'profile-edit-modal';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2>Edit Profile</h2>
                    <button class="modal-close" type="button" onclick="closeProfileEditor()">x</button>
                </div>
                <form id="profile-edit-form" onsubmit="saveProfileEdit(event)">
                    <div class="form-group">
                        <label for="profile-full-name">Full Name</label>
                        <input type="text" id="profile-full-name" required>
                    </div>
                    <div class="form-group">
                        <label for="profile-display-name">Display Name</label>
                        <input type="text" id="profile-display-name" placeholder="Name shown on your public profile">
                    </div>
                    <div class="form-group">
                        <label for="profile-bio">Bio</label>
                        <textarea id="profile-bio" rows="5" placeholder="Tell clients what you do best"></textarea>
                    </div>
                    <p id="profile-edit-message" class="form-msg"></p>
                    <div class="form-actions">
                        <button type="button" class="btn-cancel" onclick="closeProfileEditor()">Cancel</button>
                        <button type="submit" class="btn-confirm">Save Profile</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);
    }

    document.getElementById('profile-full-name').value = profile.fullName;
    document.getElementById('profile-display-name').value = profile.displayName;
    document.getElementById('profile-bio').value = profile.bio;
    const message = document.getElementById('profile-edit-message');
    if (message) {
        message.textContent = '';
        message.classList.remove('success');
    }
    modal.classList.remove('hidden');
}

function closeProfileEditor() {
    const modal = document.getElementById('profile-edit-modal');
    if (modal) modal.classList.add('hidden');
}

async function saveProfileEdit(event) {
    event.preventDefault();

    const fullName = document.getElementById('profile-full-name')?.value.trim();
    const displayName = document.getElementById('profile-display-name')?.value.trim();
    const bio = document.getElementById('profile-bio')?.value.trim();
    const message = document.getElementById('profile-edit-message');

    if (!fullName) {
        if (message) message.textContent = 'Please enter your full name.';
        return;
    }

    const profile = { full_name: fullName, display_name: displayName, bio };
    localStorage.setItem('user_name', fullName);
    localStorage.setItem('user_display_name', displayName || '');
    localStorage.setItem('user_bio', bio || '');

    loadUserProfile();
    loadSection('settings');

    try {
        await updateProfileOnServer(profile);
        closeProfileEditor();
    } catch (error) {
        if (message) {
            message.textContent = 'Saved on this device. Backend profile update was not available.';
            message.classList.add('success');
        }
        console.warn(error);
    }
}

async function updateProfileOnServer(profile) {
    const token = localStorage.getItem('access_token');
    if (!token) return;

    const response = await fetch(`${API_BASE_URL}/profile`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(profile)
    });

    if (!response.ok) {
        throw new Error('Profile update failed.');
    }
}

// --- Component Rendering ---

function renderRoleHome(role) {
    if (role === 'engineer') {
        renderEngineerHome();
    } else if (role === 'company') {
        renderCompanyHome();
    } else {
        renderClientHome();
    }
}

function renderHeroHeader({ kicker, title, body, primary, secondary, primarySection, secondarySection, primaryAction }) {
    return `
        <header class="page-header role-hero">
            <div>
                <span class="section-kicker">${kicker}</span>
                <h1>${title}</h1>
                <p>${body}</p>
            </div>
            <div class="role-actions">
                ${secondary ? `<button class="btn-secondary" onclick="setActiveSection('${secondarySection}')">${secondary}</button>` : ''}
                ${primary ? `<button class="btn-create" onclick="${primaryAction || `setActiveSection('${primarySection}')`}">${primary}</button>` : ''}
            </div>
        </header>
    `;
}

function renderStats(stats) {
    return `
        <div class="kpi-grid">
            ${stats.map(stat => `
                <div class="kpi-card">
                    <div class="kpi-icon">${stat.icon}</div>
                    <span class="kpi-label">${stat.label}</span>
                    <div class="kpi-value">${stat.value}</div>
                    <span class="kpi-trend ${stat.positive ? 'positive' : ''}">${stat.detail}</span>
                </div>
            `).join('')}
        </div>
    `;
}

function renderEngineerHome() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({
            kicker: 'Live sound business',
            title: 'Good evening',
            body: 'Your bookings, requests, availability, reputation, and portfolio performance are all in one place.',
            primary: 'Update Availability',
            secondary: 'Preview Profile',
            primarySection: 'settings',
            secondarySection: 'settings'
        })}
        <div class="status-strip">
            <span class="status-pill green">Available this weekend</span>
            <span>Average response time: 18 minutes</span>
            <span>Profile strength: 82%</span>
        </div>
        ${renderStats([
            { icon: 'UG', label: 'Upcoming gigs', value: '6', detail: '2 this week', positive: true },
            { icon: 'PR', label: 'Pending requests', value: '4', detail: 'Respond today' },
            { icon: 'CE', label: 'Completed events', value: '38', detail: '4.9 average rating', positive: true },
            { icon: 'PV', label: 'Profile views', value: '214', detail: '+28 this month', positive: true }
        ])}
        <div class="overview-layout">
            <section class="panel span-2">
                <div class="panel-header">
                    <div>
                        <h2>Booking Requests</h2>
                        <p>Fast responses help you win better gigs.</p>
                    </div>
                    <button class="btn-text" onclick="setActiveSection('requests')">View all</button>
                </div>
                <div class="request-list">
                    ${renderRequestCard('Palm Wine Festival', 'Concert', 'Jun 12, 2026', '1,200 guests', 'Accra Conference Centre', ['FOH mix', 'Wireless coordination'])}
                    ${renderRequestCard('City Chapel Night', 'Church', 'Jun 15, 2026', '600 guests', 'East Legon', ['Monitor mix', 'Band setup'])}
                </div>
            </section>
            <section class="panel">
                <div class="panel-header"><div><h2>Upcoming Events</h2><p>Your confirmed jobs.</p></div></div>
                <div class="production-list">
                    ${renderMiniEvent('Corporate Awards', 'Client: Mina Events', '2 days', 'Setup pending')}
                    ${renderMiniEvent('Indie Live Session', 'Client: Gold Coast Media', '5 days', 'Confirmed')}
                    ${renderMiniEvent('Campus Festival', 'Client: Wave House', '9 days', 'Advance sent')}
                </div>
            </section>
        </div>
    `;
}

function renderClientHome() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({
            kicker: 'Simple event planning',
            title: 'Welcome back',
            body: 'Create an event, compare reliable engineers, send booking requests, and keep the event moving without stress.',
            primary: 'Create Event',
            secondary: 'Browse Engineers',
            primarySection: 'events',
            secondarySection: 'discover'
        })}
        ${renderStats([
            { icon: 'UE', label: 'Upcoming events', value: '3', detail: '1 engineer pending' },
            { icon: 'SE', label: 'Suggested engineers', value: '12', detail: 'Available for your dates', positive: true },
            { icon: 'SR', label: 'Saved engineers', value: '8', detail: 'Ready to request' },
            { icon: 'ER', label: 'Event readiness', value: '76%', detail: 'Upload venue docs' }
        ])}
        <div class="overview-layout">
            <section class="panel span-2">
                <div class="panel-header">
                    <div><h2>Upcoming Events</h2><p>Your event command centers.</p></div>
                    <button class="btn-text" onclick="setActiveSection('events')">Manage events</button>
                </div>
                <div class="production-list">
                    ${renderMiniEvent('Wedding Reception', 'Engineer: Sarah Jenkins', 'Jun 18', 'Confirmed')}
                    ${renderMiniEvent('Product Launch', 'Engineer: pending', 'Jun 24', 'Needs booking')}
                    ${renderMiniEvent('Church Conference', 'Engineer: Ama Mensah', 'Jul 02', 'Docs needed')}
                </div>
            </section>
            <section class="panel">
                <div class="panel-header"><div><h2>Suggested Engineers</h2><p>Matched to your saved event types.</p></div></div>
                <div class="profile-summary-list">
                    ${renderCompactProfile('Sarah Jenkins', 'FOH specialist', '94% match')}
                    ${renderCompactProfile('Marcus Chen', 'Monitor engineer', '92% match')}
                    ${renderCompactProfile('Ama Mensah', 'RF coordinator', '89% match')}
                </div>
            </section>
        </div>
    `;
}

function renderCompanyHome() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({
            kicker: 'Operations system',
            title: 'Operations dashboard',
            body: 'Manage event pipelines, team assignments, reusable crews, engineer availability, and operational performance.',
            primary: 'New Event',
            secondary: 'Assign Crew',
            primarySection: 'events',
            secondarySection: 'team'
        })}
        ${renderStats([
            { icon: 'AE', label: 'Active events', value: '14', detail: '5 live this week', positive: true },
            { icon: 'TA', label: 'Team activity', value: '37', detail: 'Assignments updated' },
            { icon: 'PA', label: 'Pending assignments', value: '9', detail: 'Needs coordinator' },
            { icon: 'DL', label: 'Upcoming deadlines', value: '6', detail: 'Next 48 hours' }
        ])}
        <div class="overview-layout">
            <section class="panel span-2">
                <div class="panel-header">
                    <div><h2>Event Pipeline</h2><p>Track work across planning, setup, live, and completed stages.</p></div>
                    <button class="btn-text" onclick="setActiveSection('events')">Open board</button>
                </div>
                ${renderPipeline()}
            </section>
            <section class="panel">
                <div class="panel-header"><div><h2>Crew Systems</h2><p>Reusable teams for repeatable delivery.</p></div></div>
                <div class="profile-summary-list">
                    ${renderCompactProfile('Concert Team A', 'FOH, monitors, RF', '6 members')}
                    ${renderCompactProfile('Corporate AV Core', 'TD, A1, A2', '4 members')}
                    ${renderCompactProfile('Church Broadcast', 'FOH, stream, comms', '5 members')}
                </div>
            </section>
        </div>
    `;
}

function renderRequestCard(name, type, date, crowd, location, services) {
    return `
        <article class="request-card">
            <div>
                <span class="section-kicker">${type}</span>
                <h3>${name}</h3>
                <p>${date} - ${crowd} - ${location}</p>
                <div class="tech-tags">${services.map(service => `<span class="tag">${service}</span>`).join('')}</div>
            </div>
            <div class="request-actions">
                <button class="btn-confirm">Accept</button>
                <button class="btn-cancel">Decline</button>
                <button class="btn-secondary">Suggest changes</button>
            </div>
        </article>
    `;
}

function renderMiniEvent(name, detail, date, status) {
    return `
        <article class="production-row">
            <div>
                <h3>${name}</h3>
                <p>${detail}</p>
            </div>
            <div class="event-meta-stack">
                <strong>${date}</strong>
                <span class="status-pill blue">${status}</span>
            </div>
        </article>
    `;
}

function renderCompactProfile(name, role, meta) {
    return `
        <article class="compact-profile">
            <div class="eng-avatar-lg">${name.slice(0, 2).toUpperCase()}</div>
            <div>
                <h3>${name}</h3>
                <p>${role}</p>
            </div>
            <span class="status-pill green">${meta}</span>
        </article>
    `;
}

function renderPipeline() {
    const columns = [
        ['Planning', ['Outdoor Festival', 'Product Launch']],
        ['Confirmed', ['Wedding Reception', 'Worship Night']],
        ['Setup', ['Corporate Summit']],
        ['Live', ['Arena Concert']],
        ['Completed', ['Studio Tour']]
    ];

    return `
        <div class="pipeline-board">
            ${columns.map(([title, items]) => `
                <div class="pipeline-column">
                    <h3>${title}</h3>
                    ${items.map(item => `<div class="pipeline-card">${item}</div>`).join('')}
                </div>
            `).join('')}
        </div>
    `;
}

function renderEngineerSection(sectionId) {
    if (sectionId === 'requests') {
        renderEngineerRequests();
    } else if (sectionId === 'events') {
        renderEngineerEvents();
    } else if (sectionId === 'messages') {
        renderMessages('Engineer messages', 'Prioritize clients with confirmed gigs and active booking requests.');
    } else if (sectionId === 'settings') {
        renderEngineerProfile();
    } else {
        renderEngineerHome();
    }
}

function renderClientSection(sectionId) {
    if (sectionId === 'discover') {
        renderTalentDiscovery();
    } else if (sectionId === 'events') {
        renderClientEvents();
    } else if (sectionId === 'messages') {
        renderMessages('Client messages', 'Keep engineer communication, venue questions, and event updates together.');
    } else if (sectionId === 'settings') {
        renderClientProfile();
    } else {
        renderClientHome();
    }
}

function renderCompanySection(sectionId) {
    if (sectionId === 'events') {
        renderCompanyEvents();
    } else if (sectionId === 'team') {
        renderCompanyTeam();
    } else if (sectionId === 'engineers') {
        renderCompanyEngineers();
    } else if (sectionId === 'messages') {
        renderMessages('Company messages', 'Coordinate internal staff, engineers, and client-side decision makers.');
    } else if (sectionId === 'analytics') {
        renderCompanyAnalytics();
    } else {
        renderCompanySettings();
    }
}

function renderEngineerRequests() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Booking inbox', title: 'Requests', body: 'Review event fit, requested services, date, venue, and client expectations before accepting.', primary: 'Update Availability', primarySection: 'settings' })}
        <div class="request-list">
            ${renderRequestCard('Palm Wine Festival', 'Concert', 'Jun 12, 2026', '1,200 guests', 'Accra Conference Centre', ['FOH mix', 'PA tuning', 'Wireless coordination'])}
            ${renderRequestCard('City Chapel Night', 'Church', 'Jun 15, 2026', '600 guests', 'East Legon', ['Monitor mix', 'Band setup'])}
            ${renderRequestCard('Executive Summit', 'Corporate', 'Jun 20, 2026', '300 guests', 'Kempinski Ballroom', ['Speech reinforcement', 'Recording feed'])}
        </div>
    `;
}

function renderEngineerEvents() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Gig workspace', title: 'Confirmed Events', body: 'Each job includes event details, client info, venue requirements, files, chat, and setup tasks.', primary: 'Open Tasks', primarySection: 'events' })}
        <div class="workspace-grid">
            ${renderEventWorkspace('Corporate Awards', 'Client: Mina Events', ['Equipment packed', 'Setup complete', 'Soundcheck pending'])}
            ${renderEventWorkspace('Campus Festival', 'Client: Wave House', ['Input list received', 'Console file pending', 'Crew call confirmed'])}
            ${renderEventWorkspace('Indie Live Session', 'Client: Gold Coast Media', ['Venue advanced', 'Stage plot uploaded', 'Payment secured'])}
        </div>
    `;
}

function renderEngineerProfile() {
    const content = document.getElementById('dynamic-content');
    const profile = getEditableProfile();
    const name = escapeHtml(profile.displayName || profile.fullName || 'Route Engineer');
    const initials = getInitials(profile.displayName || profile.fullName || 'RE');
    const bio = escapeHtml(profile.bio || 'Verified FOH engineer - 8 years experience - Concerts, church audio, and corporate events.');

    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Account settings', title: 'Settings', body: 'Manage your public profile details and the information clients see before booking you.', primary: 'Edit Profile', primarySection: 'settings', primaryAction: 'openProfileEditor()' })}
        <div class="overview-layout">
            <section class="panel span-2 profile-panel">
                <div class="profile-cover">
                    <div class="eng-avatar-xl">${initials}</div>
                    <div>
                        <h2>${name}</h2>
                        <p>${bio}</p>
                        <div class="tech-tags"><span class="tag">Live concerts</span><span class="tag">FOH engineer</span><span class="tag">Church audio</span><span class="tag">4.9 rating</span></div>
                    </div>
                </div>
                <div class="portfolio-grid">
                    <div>Gig photo</div><div>Stage setup</div><div>Event clip</div>
                </div>
            </section>
            <section class="panel">
                <div class="panel-header"><div><h2>Equipment</h2><p>Owned and available for bookings.</p></div></div>
                <div class="check-list"><span>Mixer</span><span>Microphones</span><span>Speakers</span><span>Monitors</span><span>Wireless systems</span></div>
            </section>
        </div>
    `;
}

function renderClientEvents() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Event command center', title: 'Events', body: 'Create events, define requirements, review suggested engineers, and track readiness.', primary: 'Create Event', primarySection: 'events' })}
        <div class="overview-layout">
            <section class="panel span-2">
                <div class="panel-header"><div><h2>Create Event Flow</h2><p>Basics, requirements, notes, then suggested engineers.</p></div></div>
                <div class="flow-steps">
                    <div><strong>1</strong><span>Basics: name, date, venue</span></div>
                    <div><strong>2</strong><span>Requirements: crowd, band or DJ, equipment</span></div>
                    <div><strong>3</strong><span>Notes: extra details and risks</span></div>
                    <div><strong>4</strong><span>Suggested engineers</span></div>
                </div>
            </section>
            <section class="panel">
                <div class="panel-header"><div><h2>Active Events</h2><p>Current event status.</p></div></div>
                <div class="production-list">
                    ${renderMiniEvent('Wedding Reception', 'Venue docs uploaded', 'Jun 18', 'Confirmed')}
                    ${renderMiniEvent('Product Launch', 'Needs engineer', 'Jun 24', 'Booking')}
                </div>
            </section>
        </div>
    `;
}

function renderClientProfile() {
    const content = document.getElementById('dynamic-content');
    const profile = getEditableProfile();
    const name = escapeHtml(profile.displayName || profile.fullName || 'Organizer');
    const email = escapeHtml(profile.email || 'No email saved');
    const bio = escapeHtml(profile.bio || 'Add a short note about the events you organize, preferred venues, and booking style.');

    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Account settings', title: 'Settings', body: 'Keep your organizer identity, preferred event types, and saved engineers ready for faster bookings.', primary: 'Edit Profile', primarySection: 'settings', primaryAction: 'openProfileEditor()' })}
        <div class="workspace-grid">
            <div class="workspace-card"><div class="workspace-icon">${getInitials(name)}</div><h3>${name}</h3><p>${email}</p><p>${bio}</p></div>
            <div class="workspace-card"><div class="workspace-icon">ET</div><h3>Preferred Event Types</h3><p>Weddings, concerts, church, corporate, festivals.</p></div>
            <div class="workspace-card"><div class="workspace-icon">SE</div><h3>Saved Engineers</h3><p>Your shortlist for recurring events.</p></div>
        </div>
    `;
}

function renderCompanyEvents() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Pipeline and calendar', title: 'Events', body: 'Run multiple events through planning, confirmed, setup, live, and completed stages.', primary: 'New Event', primarySection: 'events' })}
        <section class="panel">${renderPipeline()}</section>
    `;
}

function renderCompanyTeam() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Internal staff', title: 'Team Management', body: 'Invite managers, coordinators, technical directors, and staff with role-based permissions.', primary: 'Invite Member', primarySection: 'team' })}
        <div class="workspace-grid">
            ${renderTeamRole('Admin', 'Full access to company settings, billing, team, and events.')}
            ${renderTeamRole('Event Manager', 'Owns event timelines, staff assignments, and client coordination.')}
            ${renderTeamRole('Technical Director', 'Owns technical requirements, engineers, files, and readiness.')}
            ${renderTeamRole('Assistant Coordinator', 'Supports tasks, checklists, messages, and documentation.')}
        </div>
    `;
}

function renderCompanyEngineers() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Preferred technicians', title: 'Engineers', body: 'Manage favorite engineers, preferred technicians, and reusable crews.', primary: 'Create Crew', primarySection: 'engineers' })}
        <div class="overview-layout">
            <section class="panel span-2">
                <div class="panel-header"><div><h2>Reusable Crews</h2><p>Save combinations for repeatable event types.</p></div></div>
                <div class="profile-summary-list">
                    ${renderCompactProfile('Concert Team A', 'FOH, monitor engineer, RF tech', 'Ready')}
                    ${renderCompactProfile('Church Team Prime', 'FOH, broadcast, stage tech', 'Ready')}
                    ${renderCompactProfile('Corporate AV Squad', 'TD, A1, A2, comms', 'Partial')}
                </div>
            </section>
            <section class="panel">
                <div class="panel-header"><div><h2>Favorite Engineers</h2><p>High reliability technicians.</p></div></div>
                <div class="profile-summary-list">
                    ${renderCompactProfile('Sarah Jenkins', 'FOH', '4.9')}
                    ${renderCompactProfile('Ama Mensah', 'RF', '4.8')}
                </div>
            </section>
        </div>
    `;
}

function renderCompanyAnalytics() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Operational analytics', title: 'Analytics', body: 'Measure event completion, response time, workload, team reliability, and engineer performance.', primary: 'Export Report', primarySection: 'analytics' })}
        ${renderStats([
            { icon: 'TE', label: 'Total events', value: '128', detail: '+18 this quarter', positive: true },
            { icon: 'CR', label: 'Completion rate', value: '96%', detail: 'On-time closeout', positive: true },
            { icon: 'RT', label: 'Avg response', value: '22m', detail: 'Team-wide' },
            { icon: 'WL', label: 'Workload', value: '74%', detail: 'Healthy capacity' }
        ])}
    `;
}

function renderCompanySettings() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Company setup', title: 'Settings', body: 'Manage company info, logo, industry, team size, permissions, and operational preferences.', primary: 'Save Changes', primarySection: 'settings' })}
        <div class="workspace-grid">
            <div class="workspace-card"><div class="workspace-icon">CO</div><h3>Company Info</h3><p>Name, logo, industry, and team size.</p></div>
            <div class="workspace-card"><div class="workspace-icon">PM</div><h3>Permissions</h3><p>Admin, event manager, technical director, assistant coordinator.</p></div>
            <div class="workspace-card"><div class="workspace-icon">WF</div><h3>Workflow Defaults</h3><p>Pipeline stages, readiness checks, and assignment rules.</p></div>
        </div>
    `;
}

function renderTeamRole(title, body) {
    return `<div class="workspace-card"><div class="workspace-icon">${title.slice(0, 2).toUpperCase()}</div><h3>${title}</h3><p>${body}</p><button class="btn-workspace">Configure</button></div>`;
}

function renderEventWorkspace(name, client, tasks) {
    return `
        <div class="workspace-card">
            <div class="workspace-icon">${name.slice(0, 2).toUpperCase()}</div>
            <h3>${name}</h3>
            <p>${client}</p>
            <div class="check-list">${tasks.map(task => `<span>${task}</span>`).join('')}</div>
            <button class="btn-workspace">Open Workspace</button>
        </div>
    `;
}

function renderMessages(title, body) {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        ${renderHeroHeader({ kicker: 'Communication hub', title, body, primary: 'New Message', primarySection: 'messages' })}
        <div class="overview-layout">
            <section class="panel span-2">
                <div class="panel-header"><div><h2>Active Conversations</h2><p>Recent project communication.</p></div></div>
                <div class="profile-summary-list">
                    ${renderCompactProfile('Mina Events', 'Corporate Awards details', '2m ago')}
                    ${renderCompactProfile('Wave House', 'Festival input list', '18m ago')}
                    ${renderCompactProfile('Sarah Jenkins', 'Venue access question', '1h ago')}
                </div>
            </section>
            <section class="panel">
                <div class="panel-header"><div><h2>Shared Files</h2><p>Recent docs and media.</p></div></div>
                <div class="check-list"><span>Stage plot.pdf</span><span>Input list.xlsx</span><span>Venue rules.docx</span></div>
            </section>
        </div>
    `;
}

function renderTalentDiscovery() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        <header class="page-header talent-header">
            <div class="header-main">
                <span class="section-kicker">Verified network</span>
                <h1>Discover Profiles</h1>
                <p>Find available engineers and production companies by role, location, service area, and project fit.</p>
            </div>
            <div class="view-toggles">
                <button class="btn-toggle active" type="button">Profiles</button>
                <button class="btn-toggle" type="button">Saved</button>
            </div>
        </header>

        <div class="talent-filters">
            <input type="text" placeholder="Search by name, company, service, or location..." class="filter-input" id="discover-search">
            <select class="filter-select" id="discover-type-filter">
                <option value="">All Profiles</option>
                <option value="engineer">Engineers</option>
                <option value="company">Companies</option>
            </select>
            <select class="filter-select" id="discover-specialty-filter">
                <option value="">All Specialties</option>
                <option value="foh">FOH</option>
                <option value="monitor">Monitor Engineer</option>
                <option value="system">System Engineer</option>
                <option value="production">Production Company</option>
                <option value="corporate">Corporate Events</option>
            </select>
        </div>

        <div class="engineer-grid" id="discover-engineer-grid">
            <div class="search-empty-state">
                <h2>Loading profiles</h2>
                <p>Pulling verified engineers and companies.</p>
            </div>
        </div>

        <div id="booking-modal" class="modal hidden">
            <div class="modal-content">
                <div class="modal-header">
                    <h2>Book Engineer</h2>
                    <button class="modal-close" onclick="closeBookingModal()">x</button>
                </div>
                <form id="booking-form" onsubmit="submitBooking(event)">
                    <div class="form-group">
                        <label>Profile Name</label>
                        <input type="text" id="engineer-name" readonly>
                    </div>
                    <div class="form-group">
                        <label>Event Type</label>
                        <input type="text" id="event-type" placeholder="e.g., Concert, Conference" required>
                    </div>
                    <div class="form-group">
                        <label>Location</label>
                        <input type="text" id="location" placeholder="Event location" required>
                    </div>
                    <div class="form-group">
                        <label>Date & Time</label>
                        <select id="booking-date" required>
                            <option value="">Select an available slot</option>
                        </select>
                    </div>
                    <div class="form-actions">
                        <button type="button" class="btn-cancel" onclick="closeBookingModal()">Cancel</button>
                        <button type="submit" class="btn-confirm">Confirm Booking</button>
                    </div>
                </form>
            </div>
        </div>
    `;

    loadEngineerProfiles();
}

function renderEngineerCard(data) {
    const name = escapeHtml(data.name || 'Route Engineer');
    const role = escapeHtml(data.role || 'Audio Engineer');
    const location = escapeHtml(data.location || 'Location not listed');
    const rate = escapeHtml(data.rate || 'Request quote');
    const match = escapeHtml(data.match || 'Verified');
    const profileType = data.type === 'company' ? 'Company' : 'Engineer';
    const badgeClass = data.type === 'company' ? 'verified-badge company-badge' : 'verified-badge';
    const id = escapeJs(data.id || data.name || '');
    const safeName = escapeJs(data.name || 'Route Engineer');
    const tags = Array.isArray(data.tags) && data.tags.length ? data.tags : ['Live sound', 'Available profile'];
    const action = data.type === 'company'
        ? `<button type="button" class="btn-view-profile" onclick="openBookingModal('${safeName}', '${id}')">Request Quote</button>`
        : `<button type="button" class="btn-view-profile" onclick="openBookingModal('${safeName}', '${id}')">Book Now</button>`;

    return `
        <div class="eng-card">
            <div class="eng-card-header">
                <div class="eng-avatar-lg">${getInitials(name)}</div>
                <div class="eng-name-meta">
                    <h4>${name}</h4>
                    <span class="match-indicator">${match}</span>
                </div>
                <span class="${badgeClass}">${profileType}</span>
            </div>
            <div class="eng-card-body">
                <p class="role-loc">${role} - ${location}</p>
                <div class="tech-tags">
                    ${tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}
                </div>
            </div>
            <div class="eng-card-footer">
                <div class="rate-info">
                    <span>${data.type === 'company' ? 'Workload' : 'Day Rate from'}</span>
                    <strong>${rate}</strong>
                </div>
                ${action}
            </div>
        </div>
    `;
}

async function loadEngineerProfiles() {
    const grid = document.getElementById('discover-engineer-grid');
    if (!grid) return;

    const [engineerResult, companyResult] = await Promise.allSettled([
        fetchEngineerProfiles(),
        fetchCompanyProfiles()
    ]);

    if (engineerResult.status === 'rejected') console.error(engineerResult.reason);
    if (companyResult.status === 'rejected') console.error(companyResult.reason);

    if (engineerResult.status === 'rejected' && companyResult.status === 'rejected') {
        discoverEngineers = [];
        discoverCompanies = [];
        grid.innerHTML = `
            <div class="search-empty-state">
                <h2>Unable to load real profiles</h2>
                <p>Check that the backend is running and the profiles table has engineer or company users.</p>
            </div>
        `;
        return;
    }

    discoverEngineers = engineerResult.status === 'fulfilled'
        ? engineerResult.value.map(normalizeEngineerProfile)
        : [];
    discoverCompanies = companyResult.status === 'fulfilled'
        ? companyResult.value.map(normalizeCompanyProfile)
        : [];

    renderDiscoverEngineers([...discoverEngineers, ...discoverCompanies]);
    initDiscoverFilters();
}

async function fetchEngineerProfiles() {
    const token = localStorage.getItem('access_token');
    const response = await fetch(`${API_BASE_URL}/engineers`, {
        headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok) {
        throw new Error('Failed to fetch engineer profiles.');
    }

    const body = await response.json();
    if (Array.isArray(body.engineers)) return body.engineers;
    if (Array.isArray(body)) return body;
    return [];
}

async function fetchCompanyProfiles() {
    const token = localStorage.getItem('access_token');
    const response = await fetch(`${API_BASE_URL}/companies`, {
        headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok) {
        throw new Error('Failed to fetch company profiles.');
    }

    const body = await response.json();
    if (Array.isArray(body.companies)) return body.companies;
    if (Array.isArray(body)) return body;
    return [];
}

function normalizeEngineerProfile(profile) {
    const name = profile.display_name || profile.full_name || profile.name || profile.email || 'Route Engineer';
    const bio = profile.bio || 'Engineer profile available for booking requests.';
    const tags = getEngineerTags(profile, bio);

    return {
        type: 'engineer',
        id: profile.id || profile.engineer_id || profile.email || name,
        name,
        role: profile.specialty || profile.title || 'Audio Engineer',
        location: profile.location || 'Location not listed',
        rate: profile.day_rate || profile.rate || 'Request quote',
        match: profile.verified === false ? 'Profile' : 'Verified profile',
        tags,
        searchableText: ['engineer', name, bio, profile.email, profile.specialty, profile.title, profile.location, tags.join(' ')]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
    };
}

function normalizeCompanyProfile(profile) {
    const name = profile.display_name || profile.full_name || profile.name || profile.email || 'Route Company';
    const bio = profile.bio || 'Company profile available for production requests.';
    const tags = Array.isArray(profile.tags) && profile.tags.length ? profile.tags.slice(0, 4) : ['Production company', 'Event operations'];

    return {
        type: 'company',
        id: profile.id || profile.company_id || profile.email || name,
        name,
        role: profile.specialty || profile.title || profile.role || 'Production Company',
        location: profile.location || 'Location not listed',
        rate: profile.active_briefs || profile.rate || 'Request quote',
        match: profile.match || 'Company profile',
        tags,
        searchableText: ['company', 'production', name, bio, profile.email, profile.specialty, profile.title, profile.location, tags.join(' ')]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
    };
}

function getEngineerTags(profile, bio) {
    if (Array.isArray(profile.specialties) && profile.specialties.length) {
        return profile.specialties.slice(0, 4);
    }

    const text = `${profile.specialty || ''} ${profile.title || ''} ${bio || ''}`.toLowerCase();
    const detectedTags = [];

    if (text.includes('foh') || text.includes('front of house')) detectedTags.push('FOH');
    if (text.includes('monitor')) detectedTags.push('Monitor engineer');
    if (text.includes('system')) detectedTags.push('System engineer');
    if (text.includes('rf') || text.includes('wireless')) detectedTags.push('RF coordination');
    if (text.includes('broadcast')) detectedTags.push('Broadcast');
    if (text.includes('church')) detectedTags.push('Church audio');
    if (text.includes('concert')) detectedTags.push('Live concerts');

    return detectedTags.length ? detectedTags.slice(0, 4) : ['Audio engineer', 'Verified profile'];
}

function initDiscoverFilters() {
    const searchInput = document.getElementById('discover-search');
    const typeSelect = document.getElementById('discover-type-filter');
    const specialtySelect = document.getElementById('discover-specialty-filter');

    if (searchInput) searchInput.addEventListener('input', filterDiscoverEngineers);
    if (typeSelect) typeSelect.addEventListener('change', filterDiscoverEngineers);
    if (specialtySelect) specialtySelect.addEventListener('change', filterDiscoverEngineers);
}

function filterDiscoverEngineers() {
    const searchInput = document.getElementById('discover-search');
    const typeSelect = document.getElementById('discover-type-filter');
    const specialtySelect = document.getElementById('discover-specialty-filter');
    const query = searchInput?.value.trim().toLowerCase() || '';
    const type = typeSelect?.value.trim().toLowerCase() || '';
    const specialty = specialtySelect?.value.trim().toLowerCase() || '';
    const profiles = [...discoverEngineers, ...discoverCompanies];

    const filtered = profiles.filter(profile => {
        const matchesQuery = !query || profile.searchableText.includes(query);
        const matchesType = !type || profile.type === type;
        const matchesSpecialty = !specialty || profile.searchableText.includes(specialty);
        return matchesQuery && matchesType && matchesSpecialty;
    });

    renderDiscoverEngineers(filtered);
}

function renderDiscoverEngineers(engineers) {
    const grid = document.getElementById('discover-engineer-grid');
    if (!grid) return;

    if (!engineers.length) {
        grid.innerHTML = `
            <div class="search-empty-state">
                <h2>No profiles found</h2>
                <p>No engineer or company profiles match the current filters.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = engineers.map(renderEngineerCard).join('');
}

function escapeJs(value) {
    return String(value || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

// --- Auth Utilities ---

function checkAuthStatus() {
    const token = localStorage.getItem('access_token');
    const currentPath = window.location.pathname;

    if (token && currentPath.includes('landing.html')) {
        window.location.href = 'dashboard.html';
        return;
    }

    if (!token && !currentPath.includes('index.html') && !currentPath.includes('landing.html')) {
        window.location.href = 'landing.html';
    }
}

function logout() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_name');
    localStorage.removeItem('user_email');
    localStorage.removeItem('user_role');
    localStorage.removeItem('pending_signup_role');
    window.location.href = 'landing.html';
}

// --- Booking Functions ---

function openBookingModal(engineerName, engineerId) {
    const modal = document.getElementById('booking-modal');
    const engineerInput = document.getElementById('engineer-name');
    const dateSelect = document.getElementById('booking-date');
    if (modal && engineerInput) {
        engineerInput.value = engineerName;
        modal.dataset.engineerId = engineerId;
        if (dateSelect) {
            const slots = getDemoSlots(engineerId);
            dateSelect.innerHTML = '<option value="">Select an available slot</option>' +
                slots.map(slot => `<option value="${slot.replace(' ', 'T')}">${formatSlot(slot)}</option>`).join('');
        }
        modal.classList.remove('hidden');
    }
}

function getDemoSlots(engineerId) {
    const slotsByEngineer = {
        E001: ['2026-06-01 09:00', '2026-06-01 10:00', '2026-06-02 14:00'],
        E002: ['2026-06-01 13:00', '2026-06-03 16:00'],
        E003: ['2026-06-02 11:00', '2026-06-04 15:30']
    };
    return slotsByEngineer[engineerId] || ['2026-06-04 10:00', '2026-06-05 14:00', '2026-06-06 16:30'];
}

function formatSlot(slot) {
    const date = new Date(slot.replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return slot;
    return date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    });
}

function closeBookingModal() {
    const modal = document.getElementById('booking-modal');
    const form = document.getElementById('booking-form');
    if (modal) {
        modal.classList.add('hidden');
    }
    if (form) {
        form.reset();
    }
}

async function submitBooking(event) {
    event.preventDefault();
    
    const modal = document.getElementById('booking-modal');
    const engineerId = modal.dataset.engineerId;
    const eventType = document.getElementById('event-type').value;
    const location = document.getElementById('location').value;
    const bookingDate = document.getElementById('booking-date').value;
    
    const token = localStorage.getItem('access_token');
    const userEmail = localStorage.getItem('user_email');
    
    try {
        const response = await fetch(`${API_BASE_URL}/bookings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                engineer_id: engineerId,
                client_id: userEmail,
                event_type: eventType,
                date: bookingDate,
                location: location
            })
        });
        
        if (response.ok) {
            const data = await response.json();
            alert('Booking confirmed! Booking ID: ' + data.booking_id);
            closeBookingModal();
        } else {
            alert('Failed to create booking. Please try again.');
        }
    } catch (error) {
        console.error('Booking error:', error);
        alert('Error: ' + error.message);
    }
}

// --- Section Renderers ---

function renderWorkspaces() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        <header class="page-header">
            <div class="header-main">
                <span class="section-kicker">Production spaces</span>
                <h1>Workspaces</h1>
                <p>Organize briefs, crew files, run sheets, and approvals by production.</p>
            </div>
            <button class="btn-create">New Workspace</button>
        </header>

        <div class="workspace-grid">
            <div class="workspace-card">
                <div class="workspace-icon">MS</div>
                <h3>Main Studio</h3>
                <p>Studio A - Central Location</p>
                <div class="workspace-stats">
                    <span>12 Projects</span>
                    <span>8 Members</span>
                </div>
                <button class="btn-workspace">Open</button>
            </div>

            <div class="workspace-card">
                <div class="workspace-icon">EP</div>
                <h3>Event Production</h3>
                <p>Live Events & Conferences</p>
                <div class="workspace-stats">
                    <span>24 Projects</span>
                    <span>15 Members</span>
                </div>
                <button class="btn-workspace">Open</button>
            </div>

            <div class="workspace-card">
                <div class="workspace-icon">PP</div>
                <h3>Post Production</h3>
                <p>Editing & Audio Suite</p>
                <div class="workspace-stats">
                    <span>8 Projects</span>
                    <span>5 Members</span>
                </div>
                <button class="btn-workspace">Open</button>
            </div>

            <div class="workspace-card add-workspace">
                <div class="plus-icon">+</div>
                <h3>Create New Workspace</h3>
                <p>Start a focused hub for a new production or client.</p>
            </div>
        </div>
    `;
}

function renderMarketplace() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        <header class="page-header">
            <div class="header-main">
                <span class="section-kicker">Gear and services</span>
                <h1>Marketplace</h1>
                <p>Reserve vetted equipment packages, technical services, and production add-ons.</p>
            </div>
        </header>

        <div class="marketplace-filters">
            <input type="text" placeholder="Search marketplace..." class="filter-input">
            <select class="filter-select">
                <option value="">All Categories</option>
                <option value="equipment">Equipment</option>
                <option value="services">Services</option>
                <option value="addons">Add-ons</option>
            </select>
        </div>

        <div class="marketplace-grid">
            <div class="marketplace-card">
                <div class="marketplace-image">MK</div>
                <h3>Premium Microphone Kit</h3>
                <p class="marketplace-desc">Professional-grade microphone set for studio use</p>
                <div class="price-tag">$2,499</div>
                <button class="btn-add-cart">Add to Cart</button>
            </div>

            <div class="marketplace-card">
                <div class="marketplace-image">MC</div>
                <h3>Mixing Console Rental</h3>
                <p class="marketplace-desc">48-channel analog mixing console - daily rental</p>
                <div class="price-tag">$450/day</div>
                <button class="btn-add-cart">Add to Cart</button>
            </div>

            <div class="marketplace-card">
                <div class="marketplace-image">24</div>
                <h3>24-Hour Support Package</h3>
                <p class="marketplace-desc">Priority technical support for your projects</p>
                <div class="price-tag">$199/month</div>
                <button class="btn-add-cart">Subscribe</button>
            </div>

            <div class="marketplace-card">
                <div class="marketplace-image">AN</div>
                <h3>Advanced Analytics</h3>
                <p class="marketplace-desc">In-depth analytics and reporting tools</p>
                <div class="price-tag">$99/month</div>
                <button class="btn-add-cart">Subscribe</button>
            </div>
        </div>
    `;
}

function renderPayments() {
    const content = document.getElementById('dynamic-content');
    content.innerHTML = `
        <header class="page-header">
            <div class="header-main">
                <span class="section-kicker">Financial control</span>
                <h1>Payments & Billing</h1>
                <p>Track escrow balances, production payouts, invoices, and payment methods.</p>
            </div>
        </header>

        <div class="payments-container">
            <div class="payment-section">
                <h2>Account Balance</h2>
                <div class="balance-card">
                    <div class="balance-info">
                        <span class="balance-label">Current Balance</span>
                        <span class="balance-amount">$1,250.00</span>
                    </div>
                    <button class="btn-deposit">Add Funds</button>
                </div>
            </div>

            <div class="payment-section">
                <h2>Recent Transactions</h2>
                <div class="transactions-table">
                    <div class="transaction-row header">
                        <span>Date</span>
                        <span>Description</span>
                        <span>Amount</span>
                        <span>Status</span>
                    </div>
                    <div class="transaction-row">
                        <span>May 10, 2026</span>
                        <span>Engineer Booking - Marcus Thorne</span>
                        <span class="amount">-GBP 450</span>
                        <span class="status completed">Completed</span>
                    </div>
                    <div class="transaction-row">
                        <span>May 8, 2026</span>
                        <span>Marketplace Purchase - Mic Kit</span>
                        <span class="amount">-$2,499</span>
                        <span class="status completed">Completed</span>
                    </div>
                    <div class="transaction-row">
                        <span>May 5, 2026</span>
                        <span>Fund Deposit</span>
                        <span class="amount">+$5,000</span>
                        <span class="status completed">Completed</span>
                    </div>
                </div>
            </div>

            <div class="payment-section">
                <h2>Payment Methods</h2>
                <div class="payment-methods">
                    <div class="payment-method">
                        <div class="method-icon">VI</div>
                        <div class="method-info">
                            <span class="method-name">Visa ending in 4242</span>
                            <span class="method-detail">Expires 12/28</span>
                        </div>
                        <button class="btn-edit">Edit</button>
                    </div>
                </div>
                <button class="btn-add-method">Add Payment Method</button>
            </div>
        </div>
    `;
}
