// Único lugar do front que lê import.meta.env (invariante G5).
// O script de subida define VITE_API_URL com o endereço da API desta cópia.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'
