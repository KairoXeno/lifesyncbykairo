document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();

    const activeUserId = localStorage.getItem('lifesync_active_user') || sessionStorage.getItem('lifesync_active_user');
    if (activeUserId) {
        window.location.href = 'dashboard.html';
        return;
    }

    const savedTheme = localStorage.getItem('lifesync_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    document.getElementById('themeToggle').addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'light' ? 'night' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('lifesync_theme', next);
        updateThemeIcon(next);
    });

    function updateThemeIcon(theme) {
        const btn = document.getElementById('themeToggle');
        btn.innerHTML = theme === 'light' ? '<i data-lucide="moon"></i>' : '<i data-lucide="sun"></i>';
        lucide.createIcons();
    }

    const tabs = document.querySelectorAll('.auth-tab');
    const forms = document.querySelectorAll('.auth-form');
    const alertBox = document.getElementById('authAlert');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            forms.forEach(f => f.classList.add('hidden'));
            document.getElementById(tab.dataset.target).classList.remove('hidden');
            alertBox.classList.add('hidden');
        });
    });

    function showAlert(msg, type) {
        alertBox.textContent = msg;
        alertBox.className = `alert ${type}`;
    }

    function getUsers() {
        return JSON.parse(localStorage.getItem('lifesync_users') || '[]');
    }

    document.getElementById('registerForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target).entries());
        const users = getUsers();

        if (users.some(u => u.username.toLowerCase() === data.username.toLowerCase() || u.email.toLowerCase() === data.email.toLowerCase())) {
            showAlert('Username or Email already exists.', 'error');
            return;
        }

        const newUser = {
            id: 'user_' + Date.now(),
            full_name: data.full_name.trim(),
            username: data.username.trim(),
            email: data.email.trim(),
            password: data.password,
            height_cm: 170,
            target_weight: 65,
            created_at: new Date().toISOString()
        };

        users.push(newUser);
        localStorage.setItem('lifesync_users', JSON.stringify(users));
        localStorage.setItem('lifesync_active_user', newUser.id);

        showAlert('Account created! Redirecting...', 'success');
        setTimeout(() => window.location.href = 'dashboard.html', 600);
    });

    document.getElementById('loginForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target).entries());
        const remember = e.target.remember.checked;
        const users = getUsers();

        const user = users.find(u =>
            (u.username.toLowerCase() === data.login_id.trim().toLowerCase() ||
             u.email.toLowerCase() === data.login_id.trim().toLowerCase()) &&
            u.password === data.password
        );

        if (!user) {
            showAlert('Invalid username/email or password.', 'error');
            return;
        }

        if (remember) {
            localStorage.setItem('lifesync_active_user', user.id);
        } else {
            sessionStorage.setItem('lifesync_active_user', user.id);
        }
        window.location.href = 'dashboard.html';
    });
});