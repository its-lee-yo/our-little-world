/* OUR LITTLE WORLD — NUESTRO TABLÓN */
(() => {
    const client = window.supabaseClient;
    const root = () => document.getElementById('window-content');
    const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({
        '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'
    })[c]);

    const types = {
        task: { label:'Tarea', icon:'☐' },
        complaint: { label:'Queja', icon:'!' },
        request: { label:'Petición', icon:'♡' }
    };

    let items = [];
    let filter = 'all';
    let channel = null;

    function dateLabel(value) {
        return new Date(value).toLocaleDateString('es-MX', {
            day:'numeric', month:'long', year:'numeric'
        });
    }

    async function render() {
        root().innerHTML = `
            <div class="board-heading">
                <div><h2>Nuestro tablón</h2><p>Un espacio para organizarnos y hablar de lo que necesitamos.</p></div>
                <button class="board-primary" id="board-new">Agregar</button>
            </div>
            <div class="board-filters" role="group" aria-label="Filtrar publicaciones">
                <button class="active" data-filter="all">Todo</button>
                <button data-filter="task">Tareas</button>
                <button data-filter="complaint">Quejas</button>
                <button data-filter="request">Peticiones</button>
            </div>
            <div id="board-form-wrap"></div>
            <div id="board-list" class="board-list"><p class="board-empty">Cargando...</p></div>`;
        document.getElementById('board-new').addEventListener('click', showForm);
        root().querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
            filter = button.dataset.filter;
            root().querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active', b === button));
            drawItems();
        }));
        await loadItems();
        if (channel) await client.removeChannel(channel);
        channel = client.channel('board-items-live')
            .on('postgres_changes', { event:'*', schema:'public', table:'board_items' }, loadItems)
            .subscribe();
    }

    async function loadItems() {
        const { data, error } = await client.from('board_items')
            .select('id,author_id,item_type,title,description,is_completed,completed_by,completed_at,created_at')
            .order('is_completed', { ascending:true })
            .order('created_at', { ascending:false });
        if (error) {
            console.error('Board:', error);
            document.getElementById('board-list').innerHTML =
                '<p class="board-empty">No se pudo cargar el tablón. Revisa que hayas ejecutado board.sql.</p>';
            return;
        }
        items = data || [];
        drawItems();
    }

    function showForm() {
        document.getElementById('board-form-wrap').innerHTML = `
            <form class="board-form" id="board-form">
                <label for="board-type">TIPO</label>
                <select id="board-type">
                    <option value="task">Tarea</option>
                    <option value="complaint">Queja</option>
                    <option value="request">Petición</option>
                </select>
                <label for="board-title">TÍTULO</label>
                <input id="board-title" maxlength="120" placeholder="¿Qué tenemos pendiente?" required>
                <label for="board-description">DETALLES</label>
                <textarea id="board-description" rows="3" maxlength="1500" placeholder="Escribe un poco más (opcional)"></textarea>
                <p class="board-error" id="board-error" role="alert"></p>
                <div class="board-form-actions">
                    <button type="button" class="board-secondary" id="board-cancel">Cancelar</button>
                    <button type="submit" class="board-primary">Publicar</button>
                </div>
            </form>`;
        document.getElementById('board-cancel').addEventListener('click', () => {
            document.getElementById('board-form-wrap').innerHTML = '';
        });
        document.getElementById('board-form').addEventListener('submit', createItem);
    }

    async function createItem(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const submit = form.querySelector('[type="submit"]');
        const errorBox = document.getElementById('board-error');
        submit.disabled = true;
        submit.textContent = 'Publicando...';
        const payload = {
            author_id: window.currentUser.id,
            item_type: document.getElementById('board-type').value,
            title: document.getElementById('board-title').value.trim(),
            description: document.getElementById('board-description').value.trim()
        };
        const { error } = await client.from('board_items').insert(payload);
        if (error) {
            console.error('Board insert:', error);
            errorBox.textContent = 'Supabase: ' + [error.code,error.message,error.details].filter(Boolean).join(' — ');
            submit.disabled = false;
            submit.textContent = 'Publicar';
            return;
        }
        document.getElementById('board-form-wrap').innerHTML = '';
        await loadItems();
    }

    async function toggleComplete(id, completed) {
        const update = {
            is_completed: completed,
            completed_by: completed ? window.currentUser.id : null,
            completed_at: completed ? new Date().toISOString() : null
        };
        const { error } = await client.from('board_items').update(update).eq('id', id);
        if (error) {
            console.error('Board update:', error);
            alert('No se pudo actualizar. ' + error.message);
            return;
        }
        await loadItems();
    }

    function drawItems() {
        const list = document.getElementById('board-list');
        if (!list) return;
        const shown = filter === 'all' ? items : items.filter(item => item.item_type === filter);
        if (!shown.length) {
            list.innerHTML = '<div class="board-empty"><span>♡</span><p>Todavía no hay publicaciones en esta sección.</p></div>';
            return;
        }
        list.innerHTML = shown.map(item => {
            const type = types[item.item_type] || types.task;
            return `
                <article class="board-card ${item.is_completed ? 'is-completed' : ''}">
                    <div class="board-card-top">
                        <span class="board-type type-${item.item_type}">${type.icon} ${type.label}</span>
                        <time>${dateLabel(item.created_at)}</time>
                    </div>
                    <h3>${escapeHTML(item.title)}</h3>
                    ${item.description ? `<p>${escapeHTML(item.description)}</p>` : ''}
                    <div class="board-card-bottom">
                        <span class="board-state">${item.is_completed ? 'Terminado' : 'Pendiente'}</span>
                        <button class="board-toggle" data-id="${item.id}" data-complete="${item.is_completed}">
                            ${item.is_completed ? 'Marcar como pendiente' : 'Marcar como terminado'}
                        </button>
                    </div>
                </article>`;
        }).join('');
        list.querySelectorAll('.board-toggle').forEach(button => button.addEventListener('click', () =>
            toggleComplete(button.dataset.id, button.dataset.complete !== 'true')));
    }

    window.BoardApp = { render };
})();
