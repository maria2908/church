export async function request(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        throw error;
    }
    return response.json();
}

export function get(url) {
    const target = new URL(url, location.origin);
    target.searchParams.set('lang', document.documentElement.lang);
    return request(target).then(data => ({ data })).catch(error => ({ error }));
}

export function send(url, method, data) {
    return request(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
}

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
