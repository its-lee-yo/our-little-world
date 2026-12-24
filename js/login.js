const form = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const errorMessage = document.getElementById('login-error');
const loginButton = document.getElementById('login-button');

async function checkExistingSession() {
    const { data: { session } } =
        await supabaseClient.auth.getSession();

    if (session) {
        await verifyAccess(session.user);
    }
}

async function verifyAccess(user) {
    const allowedEmails = [
        'leo04ru@icloud.com',
        'rubipromax0102@gmail.com'
    ];

    const email = (user.email || '').trim().toLowerCase();

    if (!allowedEmails.includes(email)) {
        await supabaseClient.auth.signOut();
        errorMessage.textContent = 'Esta cuenta no tiene acceso a nuestro espacio.';
        return false;
    }

    // Authentication is confirmed by Supabase Auth. Do not block entry
    // because a profile SELECT is temporarily hidden by an RLS policy.
    window.location.replace('index.html');
    return true;
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    errorMessage.textContent = '';
    loginButton.disabled = true;
    loginButton.textContent = 'ENTRANDO...';

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    try {
        const { data, error } = await supabaseClient.auth
            .signInWithPassword({
                email,
                password
            });

        if (error) {
            throw error;
        }

        const accessGranted = await verifyAccess(data.user);

        if (!accessGranted) {
            loginButton.disabled = false;
            loginButton.textContent = 'ENTRAR A NUESTRO MUNDO';
        }

    } catch (error) {
        errorMessage.textContent =
            'El correo o la contraseña no son correctos. Inténtalo de nuevo.';

        loginButton.disabled = false;
        loginButton.textContent = 'ENTRAR A NUESTRO MUNDO';
    }
});

checkExistingSession();
