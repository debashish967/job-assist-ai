const btnAdminLogin = document.getElementById('btnAdminLogin');
const adminKeyInput = document.getElementById('adminKeyInput');
const authSection = document.getElementById('authSection');
const statsSection = document.getElementById('statsSection');
const usersSection = document.getElementById('usersSection');
const usersTableBody = document.getElementById('usersTableBody');

const statUsers = document.getElementById('statUsers');
const statUsage = document.getElementById('statUsage');
const statResumes = document.getElementById('statResumes');
const statDownloads = document.getElementById('statDownloads');
const statInterviews = document.getElementById('statInterviews');

btnAdminLogin.addEventListener('click', async () => {
    const key = adminKeyInput.value.trim();
    if (!key) return alert('Enter the admin key');

    try {
        const res = await fetch('/api/admin/analytics', {
            method: 'GET',
            headers: {
                'x-admin-key': key
            }
        });
        const data = await res.json();

        if (data.success) {
            // Update stats
            const stats = data.data;
            statUsers.textContent = stats.total_users || 0;
            statUsage.textContent = stats.total_usage || 0;
            statResumes.textContent = stats.resume_generated || 0;
            statDownloads.textContent = stats.downloads || 0;
            statInterviews.textContent = stats.interviews || 0;

            // Show dashboard
            authSection.classList.add('hidden');
            statsSection.classList.remove('hidden');

            // Fetch users
            const usersRes = await fetch('/api/admin/users', { headers: { 'x-admin-key': key } });
            const usersData = await usersRes.json();
            if (usersData.success) {
                renderUsers(usersData.data, key);
                usersSection.classList.remove('hidden');
            }
        } else {
            alert(data.error || 'Invalid Admin Key');
        }
    } catch(err) {
        alert('Server connection error. Please try again.');
    }
});

function renderUsers(users, adminKey) {
    usersTableBody.innerHTML = '';
    users.forEach(u => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid var(--border-color)';
        
        tr.innerHTML = `
            <td style="padding: 0.5rem;">${u.email}</td>
            <td style="padding: 0.5rem;">${u.plan}</td>
            <td style="padding: 0.5rem;">${u.usage_count}</td>
            <td style="padding: 0.5rem;">${u.is_suspended ? '<span style="color:#ef4444">Suspended</span>' : '<span style="color:#22c55e">Active</span>'}</td>
            <td style="padding: 0.5rem; display: flex; gap: 0.5rem;">
                <button class="btn-secondary btn-reset" style="padding: 0.25rem 0.5rem;" data-id="${u.id}">Reset Usage</button>
                <button class="btn-${u.is_suspended ? 'green' : 'primary'} btn-suspend" style="padding: 0.25rem 0.5rem;" data-id="${u.id}" data-suspended="${u.is_suspended}">${u.is_suspended ? 'Unsuspend' : 'SuspendUser'}</button>
            </td>
        `;
        usersTableBody.appendChild(tr);
    });

    document.querySelectorAll('.btn-reset').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = e.target.getAttribute('data-id');
            await performUserAction(adminKey, id, 'reset', null);
            btnAdminLogin.click(); // refresh
        });
    });

    document.querySelectorAll('.btn-suspend').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = e.target.getAttribute('data-id');
            const currentSuspended = e.target.getAttribute('data-suspended') === '1' || e.target.getAttribute('data-suspended') === 'true';
            await performUserAction(adminKey, id, 'suspend', !currentSuspended);
            btnAdminLogin.click(); // refresh
        });
    });
}

async function performUserAction(key, userId, action, suspendStatus) {
    try {
        const res = await fetch('/api/admin/user-action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-admin-key': key },
            body: JSON.stringify({ userId, action, suspendStatus })
        });
        const data = await res.json();
        if (data.success) alert(data.message);
        else alert(data.error || 'Action failed');
    } catch(err) {
        alert('Action failed');
    }
}
