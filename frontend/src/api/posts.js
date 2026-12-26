const API_BASE = '/api/posts';

async function handleResponse(res) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const detailText = Array.isArray(data.details) ? data.details.join(' ') : '';
        const message = detailText || data.error || `Request failed (${res.status})`;
        const error = new Error(message);
        error.details = data.details || [];
        error.status = res.status;
        throw error;
    }
    return data;
}


export async function fetchPosts({ category = '', area = '', sort = 'recent' } = {}) {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (area) params.set('area', area);
    if (sort) params.set('sort', sort);

    const query = params.toString();
    const res = await fetch(query ? `${API_BASE}?${query}` : API_BASE);
    return handleResponse(res);
}

export async function createPost(payload) {
    const res = await fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    return handleResponse(res);
}


// It verifies a post is still active or not
export async function verifyOrExpirePost(id, action) {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(id)}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
    });
    return handleResponse(res);
}

// add comment api
export async function addComment(id, { author, text }) {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(id)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author, text }),
    });
    return handleResponse(res);
}
