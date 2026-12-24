/* OUR LITTLE WORLD — LETTERS */
(() => {
    const client = window.supabaseClient;
    const USERS = {
        'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa': 'Leito',
        'e6727462-6b6f-4682-89db-fed01a295d2c': 'Rubi'
    };

    let currentUser;

    const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[char]);

    const content = () => document.getElementById('window-content');

    const formatDate = value => new Date(value).toLocaleString('en-GB', {
        day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });

    async function render() {
        currentUser = window.currentUser;
        const panel = content();

        if (!panel) {
            console.error('Letters: window-content element was not found.');
            return;
        }

        panel.innerHTML = `
            <div class="letters-heading">
                <div><h2>Our letters</h2><p>A little place for the words we want to keep.</p></div>
                <button class="letters-compose" id="compose-letter">Write a letter</button>
            </div>
            <div class="letters-tabs">
                <button class="active" data-tab="inbox">Inbox</button>
                <button data-tab="sent">Sent</button>
            </div>
            <div id="letters-list"><p>Loading letters...</p></div>
        `;

        if (!client) {
            document.getElementById('letters-list').innerHTML =
                '<p>Supabase is not connected. Please refresh the page.</p>';
            return;
        }

        if (!currentUser) {
            document.getElementById('letters-list').innerHTML =
                '<p>Your session is still loading. Please close this window and try again.</p>';
            return;
        }

        panel.querySelectorAll('[data-tab]').forEach(button => {
            button.addEventListener('click', () => {
                panel.querySelectorAll('[data-tab]').forEach(tab => tab.classList.remove('active'));
                button.classList.add('active');
                loadLetters(button.dataset.tab);
            });
        });

        document.getElementById('compose-letter').addEventListener('click', showComposer);
        await loadLetters('inbox');
    }

    async function loadLetters(tab) {
        const list = document.getElementById('letters-list');
        if (!list) return;
        list.innerHTML = '<p>Loading letters...</p>';

        const column = tab === 'inbox' ? 'recipient_id' : 'sender_id';
        const { data, error } = await client.from('letters').select('*')
            .eq(column, currentUser.id).order('created_at', { ascending: false });

        if (error) {
            console.error('Letters load error:', error);
            list.innerHTML = '<p>Letters could not be loaded.</p>';
            return;
        }

        if (!data?.length) {
            list.innerHTML = `<div class="letters-empty"><span>♡</span><p>${
                tab === 'inbox' ? 'Your inbox is empty.' : 'You have not sent any letters yet.'
            }</p></div>`;
            return;
        }

        list.innerHTML = data.map(letter => {
            const otherId = tab === 'inbox' ? letter.sender_id : letter.recipient_id;
            return `
                <button class="letter-item" data-letter-id="${escapeHTML(letter.id)}">
                    <div class="letter-item-top">
                        <strong>${escapeHTML(USERS[otherId] || 'Unknown')}</strong>
                        <span class="letter-date">${formatDate(letter.created_at)}</span>
                    </div>
                    <div class="letter-item-bottom">
                        <span>${escapeHTML(letter.title)}</span>
                        ${tab === 'inbox' && !letter.read_at ? '<span class="letter-unread">NEW</span>' : ''}
                    </div>
                </button>`;
        }).join('');

        list.querySelectorAll('[data-letter-id]').forEach(button => {
            button.addEventListener('click', () => {
                const letter = data.find(item => String(item.id) === button.dataset.letterId);
                if (letter) showLetter(letter, tab);
            });
        });
    }

    function showComposer() {
        content().innerHTML = `
            <button class="letters-back" id="letters-back">← Back to letters</button>
            <h2 class="composer-title">Write a letter</h2>
            <form id="letter-form" class="letter-form">
                <label for="letter-title">TITLE</label>
                <input id="letter-title" maxlength="100" placeholder="A little something..." required>
                <label for="letter-content">YOUR LETTER</label>
                <textarea id="letter-content" rows="9" maxlength="10000"
                    placeholder="Write whatever is on your mind..." required></textarea>
                <p id="letter-error" class="letter-error" role="alert"></p>
                <button type="submit" id="send-letter">Send letter</button>
            </form>`;
        document.getElementById('letters-back').addEventListener('click', render);
        document.getElementById('letter-form').addEventListener('submit', sendLetter);
    }

    async function sendLetter(event) {
        event.preventDefault();
        const button = document.getElementById('send-letter');
        const errorBox = document.getElementById('letter-error');
        button.disabled = true;
        button.textContent = 'Sending...';
        errorBox.textContent = '';

        const title = document.getElementById('letter-title').value.trim();
        const body = document.getElementById('letter-content').value.trim();
        const recipientId = Object.keys(USERS).find(id => id !== currentUser.id);

        if (!recipientId || !title || !body) {
            errorBox.textContent = 'Please complete both fields.';
            button.disabled = false;
            button.textContent = 'Send letter';
            return;
        }

        const { error } = await client.from('letters').insert({
            sender_id: currentUser.id,
            recipient_id: recipientId,
            title,
            content: body
        });

        if (error) {
            console.error('Letter send error:', error);
            errorBox.textContent = 'Your letter could not be sent. Please try again.';
            button.disabled = false;
            button.textContent = 'Send letter';
            return;
        }

        content().innerHTML = `
            <div class="letter-success">
                <span>♡</span><h2>Letter sent.</h2>
                <p>Your words are on their way.</p>
                <button id="return-letters">Back to letters</button>
            </div>`;
        document.getElementById('return-letters').addEventListener('click', render);
    }

    async function showLetter(letter, tab) {
        if (tab === 'inbox' && !letter.read_at) {
            const { error } = await client.from('letters')
                .update({ read_at: new Date().toISOString() })
                .eq('id', letter.id).eq('recipient_id', currentUser.id);
            if (error) console.error('Could not mark letter as read:', error);
        }

        const otherId = tab === 'inbox' ? letter.sender_id : letter.recipient_id;
        content().innerHTML = `
            <button class="letters-back" id="letters-back">← Back to letters</button>
            <article class="letter-reading">
                <p class="letter-sender">${tab === 'inbox' ? 'FROM' : 'TO'} ${escapeHTML(USERS[otherId] || 'Unknown')}</p>
                <h2>${escapeHTML(letter.title)}</h2>
                <p class="letter-reading-date">${formatDate(letter.created_at)}</p>
                <div class="letter-divider"></div>
                <div class="letter-body">${escapeHTML(letter.content)}</div>
            </article>`;
        document.getElementById('letters-back').addEventListener('click', () => loadLetters(tab));
    }

    window.LettersApp = { render };
})();
