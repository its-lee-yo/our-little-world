/* ==========================================
   OUR LITTLE WORLD
   DESKTOP
   ========================================== */

const client = window.supabaseClient;

let currentUser = null;
let currentProfile = null;
let notificationChannel = null;
window.currentUser = null;

const appWindow = document.getElementById('app-window');
const windowTitle = document.getElementById('window-title');
const windowContent = document.getElementById('window-content');

const applications = {
    letters: {
        title: 'Cartas',
        heading: 'Nuestras cartas',
        description: 'Un lugar para guardar las palabras que queremos conservar.'
    },

    memories: {
        title: 'Recuerdos',
        heading: 'Nuestros recuerdos',
        description: 'Pequeños momentos que queremos recordar.'
    },

    board: {
        title: 'Nuestro tablón',
        heading: 'Nuestro pequeño tablón',
        description: 'Tareas, peticiones y cosas de las que queremos hablar.'
    },

    daily: {
        title: 'Muro diario',
        heading: 'Un mensaje para hoy',
        description: 'Pequeños mensajes para nosotros.'
    }
};

/* AUTHENTICATION */

async function initializeDesktop() {
    const { data: { session }, error } =
        await client.auth.getSession();

    if (error || !session) {
        window.location.replace('login.html');
        return;
    }

    currentUser = session.user;
    window.currentUser = currentUser;

    const { data: profile, error: profileError } = await client
        .from('profiles')
        .select('user_id, display_name, role')
        .eq('user_id', currentUser.id)
        .maybeSingle();

    if (profileError || !profile) {
        await client.auth.signOut();
        window.location.replace('login.html');
        return;
    }

    currentProfile = profile;

    // Match each login email to its expected Auth UID. Never guess a person's
    // identity from the profile display name.
    const normalizedEmail = (currentUser.email || '').trim().toLowerCase();
    const knownAccounts = {
        'leo04ru@icloud.com': {
            id: 'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa',
            name: 'Leito',
            greeting: 'Bienvenido'
        },
        'rubipromax0102@gmail.com': {
            id: 'e6727462-6b6f-4682-89db-fed01a295d2c',
            name: 'Rubi',
            greeting: 'Bienvenida'
        }
    };

    const identity = knownAccounts[normalizedEmail];

    if (!identity || identity.id !== currentUser.id) {
        console.error('Cuenta no reconocida o UID/email no coinciden:', {
            email: normalizedEmail,
            userId: currentUser.id
        });
        await client.auth.signOut();
        window.location.replace('login.html?error=identity');
        return;
    }

    document.getElementById('welcome-name').textContent =
        `${identity.greeting}, ${identity.name}.`;

    if (profile.role === 'admin') {
        document.getElementById('admin-link').hidden = false;
    }

    updateDateTime();
    setInterval(updateDateTime, 1000);

    await updateNotifications();
    subscribeToNotifications();
}

/* CLOCK */

function updateDateTime() {
    const now = new Date();

    document.getElementById('desktop-clock').textContent =
        now.toLocaleTimeString('es-ES', {
            hour: '2-digit',
            minute: '2-digit'
        });

    document.getElementById('desktop-date').textContent =
        now.toLocaleDateString('es-ES', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
}

/* APPLICATION WINDOWS */

function openApplication(appName) {
    const app = applications[appName];
    if (!app) return;

    windowTitle.textContent = app.title;
    appWindow.hidden = false;
    document.getElementById('start-menu').hidden = true;

    if (appName === 'letters' && window.LettersApp) {
        window.LettersApp.render();
        return;
    }

    windowContent.innerHTML = `
        <h2>${app.heading}</h2>
        <p>${app.description}</p>
    `;
}

document.querySelectorAll('[data-app]').forEach(button => {
    button.addEventListener('click', () => {
        openApplication(button.dataset.app);
    });
});

document.getElementById('close-window').addEventListener('click', () => {
    appWindow.hidden = true;
});

/* START MENU */

document.getElementById('start-button').addEventListener('click', () => {
    const menu = document.getElementById('start-menu');
    menu.hidden = !menu.hidden;
});

/* NOTIFICATIONS */

async function updateNotifications() {
    const { count, error } = await client
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_id', currentUser.id)
        .is('read_at', null);

    if (error) {
        console.error('Notification error:', error);
        return;
    }

    document.getElementById('notification-count').textContent =
        count || 0;
}

function subscribeToNotifications() {
    notificationChannel = client
        .channel('user-notifications-' + currentUser.id)
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'notifications',
                filter: `recipient_id=eq.${currentUser.id}`
            },
            () => {
                updateNotifications();
            }
        )
        .subscribe();
}

document.getElementById('notification-button')
    .addEventListener('click', async () => {

        const { data, error } = await client
            .from('notifications')
            .select('id, title, body, created_at, read_at')
            .eq('recipient_id', currentUser.id)
            .order('created_at', { ascending: false })
            .limit(30);

        if (error) {
            openApplication('daily');
            windowTitle.textContent = 'Notificaciones';
            windowContent.innerHTML =
                '<p>No se pudieron cargar las notificaciones.</p>';
            return;
        }

        windowTitle.textContent = 'Notifications';

        if (!data || data.length === 0) {
            windowContent.innerHTML = `
                <h2>Tu bandeja está vacía.</h2>
                <p>Todavía no tienes notificaciones.</p>
            `;
        } else {
            windowContent.innerHTML = `
                <h2>Tus notificaciones</h2>
                <div class="notification-list">
                    ${data.map(item => `
                        <article style="
                            padding: 13px 0;
                            border-bottom: 1px solid #ead9df;
                            opacity: ${item.read_at ? '0.6' : '1'};
                        ">
                            <strong>${escapeHTML(item.title)}</strong>
                            <p>${escapeHTML(item.body || '')}</p>
                            <small>
                                ${new Date(item.created_at)
                                    .toLocaleDateString('es-ES')}
                            </small>
                        </article>
                    `).join('')}
                </div>
            `;
        }

        appWindow.hidden = false;

        const unreadIds = data
            .filter(item => !item.read_at)
            .map(item => item.id);

        if (unreadIds.length > 0) {
            await client
                .from('notifications')
                .update({ read_at: new Date().toISOString() })
                .in('id', unreadIds)
                .eq('recipient_id', currentUser.id);

            await updateNotifications();
        }
    });

/* HTML ESCAPE */

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[character]);
}

/* LOGOUT */

document.getElementById('logout-button').addEventListener('click', async () => {
    if (notificationChannel) {
        await client.removeChannel(notificationChannel);
    }

    await client.auth.signOut();
    window.location.replace('login.html');
});

/* START */

initializeDesktop();
