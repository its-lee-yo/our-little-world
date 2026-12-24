/* OUR LITTLE WORLD — MURO DIARIO */
(() => {
    const client = window.supabaseClient;
    const LEITO_ID = 'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa';
    const root = () => document.getElementById('window-content');
    const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({
        '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'
    })[c]);

    function dateLabel(value) {
        if (!value) return '';
        return new Date(value).toLocaleString('es-MX', {
            day:'numeric', month:'long', year:'numeric',
            hour:'2-digit', minute:'2-digit'
        });
    }

    async function render() {
        root().innerHTML = '<div class="daily-loading">Cargando el mensaje...</div>';
        const { data, error } = await client.from('daily_message')
            .select('id,message,updated_by,updated_at')
            .eq('id', true)
            .maybeSingle();

        if (error) {
            console.error('Daily wall:', error);
            root().innerHTML = '<div class="daily-empty"><h2>No se pudo abrir el Muro diario</h2><p>Revisa que hayas ejecutado daily.sql en Supabase.</p></div>';
            return;
        }

        const currentEmail = (window.currentUser?.email || '').trim().toLowerCase();
        const canEdit = currentEmail === 'leo04ru@icloud.com' || window.currentUser?.id === LEITO_ID;
        root().innerHTML = `
            <section class="daily-wall">
                <div class="daily-kicker">UN MENSAJE PARA NOSOTROS</div>
                <div class="daily-ornament">✧ ── ♡ ── ✧</div>
                <h2>Un rinconcito para hoy</h2>
                <div class="daily-note" id="daily-note">
                    ${data?.message ? escapeHTML(data.message).replace(/\n/g, '<br>') : 'Todavía no hay un mensaje. Vuelve pronto.'}
                </div>
                <div class="daily-date">${data?.updated_at ? 'Actualizado el ' + dateLabel(data.updated_at) : ''}</div>
                ${canEdit ? '<button class="daily-edit" id="daily-edit">Escribir o cambiar mensaje</button><div id="daily-editor"></div>' : ''}
            </section>`;

        if (canEdit) {
            document.getElementById('daily-edit').addEventListener('click', () => showEditor(data));
        }
    }

    function showEditor(data) {
        const editor = document.getElementById('daily-editor');
        editor.innerHTML = `
            <form class="daily-form" id="daily-form">
                <label for="daily-message-input">TU MENSAJE</label>
                <textarea id="daily-message-input" maxlength="4000" rows="7" placeholder="Escríbele algo bonito...">${escapeHTML(data?.message || '')}</textarea>
                <p class="daily-error" id="daily-error" role="alert"></p>
                <div class="daily-actions">
                    <button type="button" class="daily-cancel" id="daily-cancel">Cancelar</button>
                    <button type="submit" class="daily-save">Guardar mensaje</button>
                </div>
            </form>`;
        document.getElementById('daily-cancel').addEventListener('click', () => editor.innerHTML = '');
        document.getElementById('daily-form').addEventListener('submit', saveMessage);
    }

    async function saveMessage(event) {
        event.preventDefault();
        const button = event.currentTarget.querySelector('[type="submit"]');
        const errorBox = document.getElementById('daily-error');
        const message = document.getElementById('daily-message-input').value.trim();
        if (!message) {
            errorBox.textContent = 'Escribe un mensaje antes de guardarlo.';
            return;
        }
        button.disabled = true;
        button.textContent = 'Guardando...';
        const payload = {
            id: true,
            message,
            updated_by: window.currentUser.id,
            updated_at: new Date().toISOString()
        };
        const { error } = await client.from('daily_message').upsert(payload, { onConflict: 'id' });
        if (error) {
            console.error('Daily message save:', error);
            errorBox.textContent = 'Supabase: ' + [error.code,error.message,error.details].filter(Boolean).join(' — ');
            button.disabled = false;
            button.textContent = 'Guardar mensaje';
            return;
        }
        await render();
    }

    window.DailyApp = { render };
})();
