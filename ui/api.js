const API_BASE_URL = 'http://localhost:8080/api';

async function api(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const config = {
        headers: { 'Content-Type': 'application/json' },
        ...options
    };

    try {
        const response = await fetch(url, config);
        const data = response.headers.get('content-type')?.includes('json') 
            ? await response.json() 
            : await response.text();

        if (!response.ok) {
            console.log('Error response:', data);
            
            let errorMessage = `HTTP ${response.status}`;
            
            if (typeof data === 'object' && data !== null) {
                errorMessage = data.message || 
                              data.error || 
                              data.details || 
                              data.path ||
                              data.status ||
                              errorMessage;
            } else if (typeof data === 'string' && data.trim() !== '') {
                errorMessage = data;
            }
            
            throw new Error(errorMessage);
        }

        return data;
    } catch (error) {
        console.error(`API error ${endpoint}:`, error);
        throw error;
    }
}
