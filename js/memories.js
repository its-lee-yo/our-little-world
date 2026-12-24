/* OUR LITTLE WORLD — RECUERDOS */
(() => {
    const client = window.supabaseClient;
    const BUCKET = 'memories';
    const MAX_FILE_SIZE = 50 * 1024 * 1024;
    const ALLOWED = ['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm'];

    const panel = () => document.getElementById('window-content');
    const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({
        '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'
    })[c]);

    const dateLabel = value => new Date(value).toLocaleDateString('es-ES', {
        day:'numeric', month:'long', year:'numeric'
    });

    async function render() {
        const root = panel();
        root.innerHTML = `
            <div class="memories-head">
                <div><h2>Nuestros recuerdos</h2><p>Pequeños momentos que queremos conservar.</p></div>
                <button class="memory-add" id="memory-add">Agregar recuerdo</button>
            </div>
            <div id="memory-form-wrap"></div>
            <div class="memories-grid" id="memories-grid"><p class="memory-status">Cargando recuerdos...</p></div>
            <div class="memory-viewer" id="memory-viewer" hidden>
                <button class="memory-viewer-close" id="viewer-close" aria-label="Cerrar">×</button>
                <button class="memory-nav memory-prev" id="viewer-prev" aria-label="Anterior">‹</button>
                <div class="memory-viewer-content" id="viewer-content"></div>
                <button class="memory-nav memory-next" id="viewer-next" aria-label="Siguiente">›</button>
            </div>`;
        document.getElementById('memory-add').addEventListener('click', showForm);
        document.getElementById('viewer-close').addEventListener('click', closeViewer);
        document.getElementById('viewer-prev').addEventListener('click', () => showViewer(viewerIndex - 1));
        document.getElementById('viewer-next').addEventListener('click', () => showViewer(viewerIndex + 1));
        await loadMemories();
    }

    async function loadMemories() {
        const grid = document.getElementById('memories-grid');
        const { data, error } = await client.from('memories')
            .select('id,title,description,storage_path,media_type,author_id,created_at')
            .order('created_at', { ascending:false });
        if (error) {
            console.error('Memories:', error);
            grid.innerHTML = '<p class="memory-status">No se pudieron cargar los recuerdos. Revisa que hayas ejecutado memories.sql.</p>';
            return;
        }
        memories = [];
        for (const item of (data || [])) {
            const { data: signed, error: signedError } = await client.storage
                .from(BUCKET).createSignedUrl(item.storage_path, 3600);
            if (signedError) {
                console.error('Storage signed URL:', signedError);
                continue;
            }
            memories.push({ ...item, url:signed.signedUrl });
        }
        if (!memories.length) {
            grid.innerHTML = '<div class="memory-empty"><span>♡</span><p>Todavía no hay recuerdos. Pueden guardar aquí su primer momento.</p></div>';
            return;
        }
        grid.innerHTML = memories.map((item, index) => `
            <button class="memory-card" data-index="${index}" aria-label="Abrir ${escapeHTML(item.title)}">
                <span class="memory-thumb">
                    ${item.media_type === 'video'
                        ? '<span class="memory-play">▶</span><span class="memory-video-label">VÍDEO</span>'
                        : `<img src="${item.url}" alt="">`}
                </span>
                <span class="memory-card-title">${escapeHTML(item.title)}</span>
                <span class="memory-card-date">${dateLabel(item.created_at)}</span>
            </button>`).join('');
        grid.querySelectorAll('[data-index]').forEach(button =>
            button.addEventListener('click', () => showViewer(Number(button.dataset.index))));
    }

    function showForm() {
        const wrap = document.getElementById('memory-form-wrap');
        wrap.innerHTML = `
            <form class="memory-form" id="memory-form">
                <label for="memory-title">TÍTULO</label>
                <input id="memory-title" maxlength="120" placeholder="Un día especial..." required>
                <label for="memory-description">DESCRIPCIÓN</label>
                <textarea id="memory-description" rows="3" maxlength="1500" placeholder="Escribe algo sobre este recuerdo..."></textarea>
                <label for="memory-file">FOTO, GIF O VÍDEO</label>
                <input id="memory-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" required>
                <small>Máximo 50 MB. Formatos: JPG, PNG, WebP, GIF, MP4 y WebM.</small>
                <p class="memory-error" id="memory-error" role="alert"></p>
                <div class="memory-form-actions">
                    <button type="button" class="memory-cancel" id="memory-cancel">Cancelar</button>
                    <button type="submit" class="memory-add">Guardar recuerdo</button>
                </div>
            </form>`;
        document.getElementById('memory-cancel').addEventListener('click', () => wrap.innerHTML = '');
        document.getElementById('memory-form').addEventListener('submit', uploadMemory);
    }

    async function uploadMemory(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const submit = form.querySelector('[type="submit"]');
        const errorBox = document.getElementById('memory-error');
        const file = document.getElementById('memory-file').files[0];
        const title = document.getElementById('memory-title').value.trim();
        const description = document.getElementById('memory-description').value.trim();
        if (!file || !title) return;
        if (!ALLOWED.includes(file.type)) {
            errorBox.textContent = 'Ese formato no es compatible.';
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            errorBox.textContent = 'El archivo supera el límite de 50 MB.';
            return;
        }
        submit.disabled = true;
        submit.textContent = 'Subiendo...';
        errorBox.textContent = '';
        const extension = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g,'');
        const path = `${window.currentUser.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await client.storage.from(BUCKET).upload(path, file, {
            contentType:file.type, cacheControl:'3600', upsert:false
        });
        if (uploadError) {
            console.error('Memory upload:', uploadError);
            errorBox.textContent = 'No se pudo subir el archivo. Revisa los permisos de Storage.';
            submit.disabled = false;
            submit.textContent = 'Guardar recuerdo';
            return;
        }
        const { error: insertError } = await client.from('memories').insert({
            title, description, storage_path:path, media_type:(file.type === 'image/gif' ? 'gif' : (file.type.startsWith('video/') ? 'video' : 'image')), author_id:window.currentUser.id
        });
        if (insertError) {
            console.error('Memory record:', insertError);
            await client.storage.from(BUCKET).remove([path]);
            const details = [insertError.code, insertError.message, insertError.details, insertError.hint]
                .filter(Boolean).join(' — ');
            errorBox.textContent = 'Supabase: ' + (details || 'Error desconocido al guardar el registro.');

            submit.disabled = false;
            submit.textContent = 'Guardar recuerdo';
            return;
        }
        document.getElementById('memory-form-wrap').innerHTML = '';
        await loadMemories();
    }

    let memories = [];
    let viewerIndex = 0;
    function showViewer(index) {
        if (!memories.length) return;
        viewerIndex = (index + memories.length) % memories.length;
        const item = memories[viewerIndex];
        const media = String(item.media_type).startsWith('video/')
            ? `<video src="${item.url}" controls autoplay playsinline></video>`
            : `<img src="${item.url}" alt="${escapeHTML(item.title)}">`;
        document.getElementById('viewer-content').innerHTML = `
            <div class="memory-large-media">${media}</div>
            <div class="memory-viewer-caption">
                <h2>${escapeHTML(item.title)}</h2>
                <p>${escapeHTML(item.description)}</p>
                <small>${dateLabel(item.created_at)}</small>
            </div>`;
        document.getElementById('viewer-prev').disabled = memories.length < 2;
        document.getElementById('viewer-next').disabled = memories.length < 2;
        document.getElementById('memory-viewer').hidden = false;
    }
    function closeViewer() {
        const video = document.querySelector('#viewer-content video');
        if (video) video.pause();
        document.getElementById('memory-viewer').hidden = true;
        document.getElementById('viewer-content').innerHTML = '';
    }
    document.addEventListener('keydown', event => {
        const viewer = document.getElementById('memory-viewer');
        if (!viewer || viewer.hidden) return;
        if (event.key === 'Escape') closeViewer();
        if (event.key === 'ArrowLeft') showViewer(viewerIndex - 1);
        if (event.key === 'ArrowRight') showViewer(viewerIndex + 1);
    });
    window.MemoriesApp = { render };
})();
