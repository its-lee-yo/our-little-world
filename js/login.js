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
    const { data: profile, error } = await supabaseClient
        .from('profiles')
        .select('user_id, display_name, role')
        .eq('user_id', user.id)
        .maybeSingle();

    if (error || !profile) {
        await supabaseClient.auth.signOut();
        errorMessage.textContent = 'You do not have access to this world.';
        return false;
    }

    window.location.href = 'index.html';
    return true;
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    errorMessage.textContent = '';
    loginButton.disabled = true;
    loginButton.textContent = 'ENTERING...';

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
            loginButton.textContent = 'ENTER OUR WORLD';
        }

    } catch (error) {
        errorMessage.textContent =
            'Incorrect email or password. Try again.';

        loginButton.disabled = false;
        loginButton.textContent = 'ENTER OUR WORLD';
    }
});

checkExistingSession();
