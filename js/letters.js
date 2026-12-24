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

    const formatDate = value => new Date(value).toLocaleString('es-ES', {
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
                <div><h2>Nuestras cartas</h2><p>Un lugar para guardar las palabras que queremos conservar.</p></div>
                <button class="letters-compose" id="compose-letter">Escribir una carta</button>
            </div>
            <div class="letters-tabs">
                <button class="active" data-tab="inbox">Recibidas</button>
                <button data-tab="sent">Enviadas</button>
            </div>
            <div id="letters-list"><p>Cargando cartas...</p></div>
        `;

        if (!client) {
            document.getElementById('letters-list').innerHTML =
                '<p>No hay conexión con Supabase. Actualiza la página.</p>';
            return;
        }

        if (!currentUser) {
            document.getElementById('letters-list').innerHTML =
                '<p>Tu sesión todavía está cargando. Cierra esta ventana e inténtalo de nuevo.</p>';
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
        list.innerHTML = '<p>Cargando cartas...</p>';

        const column = tab === 'inbox' ? 'recipient_id' : 'sender_id';
        const { data, error } = await client.from('letters').select('*')
            .eq(column, currentUser.id).order('created_at', { ascending: false });

        if (error) {
            console.error('Letters load error:', error);
            list.innerHTML = '<p>No se pudieron cargar las cartas.</p>';
            return;
        }

        if (!data?.length) {
            list.innerHTML = `<div class="letters-empty"><span>♡</span><p>${
                tab === 'inbox' ? 'Tu buzón está vacío.' : 'Todavía no has enviado cartas.'
            }</p></div>`;
            return;
        }

        list.innerHTML = data.map(letter => {
            const otherId = tab === 'inbox' ? letter.sender_id : letter.recipient_id;
            return `
                <button class="letter-item" data-letter-id="${escapeHTML(letter.id)}">
                    <div class="letter-item-top">
                        <strong>${escapeHTML(USERS[otherId] || 'Desconocido')}</strong>
                        <span class="letter-date">${formatDate(letter.created_at)}</span>
                    </div>
                    <div class="letter-item-bottom">
                        <span>${escapeHTML(letter.title)}</span>
                        ${tab === 'inbox' && !letter.read_at ? '<span class="letter-unread">NUEVA</span>' : ''}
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
            <button class="letters-back" id="letters-back">← Volver a las cartas</button>
            <h2 class="composer-title">Escribir una carta</h2>
            <form id="letter-form" class="letter-form">
                <label for="letter-title">TÍTULO</label>
                <input id="letter-title" maxlength="100" placeholder="Algo especial..." required>
                <label for="letter-content">TU CARTA</label>
                <textarea id="letter-content" rows="9" maxlength="10000"
                    placeholder="Escribe lo que quieras decir..." required></textarea>
                <p id="letter-error" class="letter-error" role="alert"></p>
                <button type="submit" id="send-letter">Enviar carta</button>
            </form>`;
        document.getElementById('letters-back').addEventListener('click', render);
        document.getElementById('letter-form').addEventListener('submit', sendLetter);
    }

    async function sendLetter(event) {
        event.preventDefault();
        const button = document.getElementById('send-letter');
        const errorBox = document.getElementById('letter-error');
        button.disabled = true;
        button.textContent = 'Enviando...';
        errorBox.textContent = '';

        const title = document.getElementById('letter-title').value.trim();
        const body = document.getElementById('letter-content').value.trim();
        const recipientId = Object.keys(USERS).find(id => id !== currentUser.id);

        if (!recipientId || !title || !body) {
            errorBox.textContent = 'Completa los dos campos.';
            button.disabled = false;
            button.textContent = 'Enviar carta';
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
            errorBox.textContent = 'No se pudo enviar tu carta. Inténtalo de nuevo.';
            button.disabled = false;
            button.textContent = 'Enviar carta';
            return;
        }

        content().innerHTML = `
            <div class="letter-success">
                <span>♡</span><h2>Carta enviada.</h2>
                <p>Tus palabras ya están de camino.</p>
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
            <button class="letters-back" id="letters-back">← Volver a las cartas</button>
            <article class="letter-reading">
                <p class="letter-sender">${tab === 'inbox' ? 'DE' : 'PARA'} ${escapeHTML(USERS[otherId] || 'Desconocido')}</p>
                <h2>${escapeHTML(letter.title)}</h2>
                <p class="letter-reading-date">${formatDate(letter.created_at)}</p>
                <div class="letter-divider"></div>
                <div class="letter-body">${escapeHTML(letter.content)}</div>
            </article>`;
        document.getElementById('letters-back').addEventListener('click', () => loadLetters(tab));
    }

    window.LettersApp = { render };
})();
