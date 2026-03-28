import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api',
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            // Avoid infinite loop if already on login page
            if (!window.location.pathname.startsWith('/login')) {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

// --- AUTH ---
export const login = async (credentials: any) => (await api.post('/auth/login', credentials)).data;
export const getMe = async () => (await api.get('/auth/me')).data;

// --- USERS & ROLES ---
export const getUsers = async () => (await api.get('/users')).data;
export const createUser = async (user: any) => (await api.post('/users', user)).data;
export const updateUser = async (id: string, data: any) => (await api.patch(`/users/${id}`, data)).data;
export const deleteUser = async (id: string) => (await api.delete(`/users/${id}`)).data;
export const getRoles = async () => (await api.get('/roles')).data;

export const getCourts = async () => (await api.get('/courts')).data;
export const createCourt = async (court: { name: string; type: string; hourlyRate: number; peakHourRate?: number; peakHours?: any }) => (await api.post('/courts', court)).data;
export const updateCourt = async (id: string, court: any) => (await api.put(`/courts/${id}`, court)).data;
export const deleteCourt = async (id: string) => (await api.delete(`/courts/${id}`)).data;

export const getBookings = async (date?: string) => {
    const d = date || new Date().toISOString().split('T')[0];
    return (await api.get(`/bookings?date=${d}`)).data;
};
export const checkAvailability = async (date: string) => (await api.get(`/availability?date=${date}`)).data;
export const createBooking = async (booking: any) => (await api.post('/bookings', booking)).data;

export const getCustomers = async () => (await api.get('/customers')).data;
export const createCustomer = async (data: any) => (await api.post('/customers', data)).data;
export const updateCustomer = async (id: string, data: any) => (await api.put(`/customers/${id}`, data)).data;
export const getCustomerHistory = async (id: string) => (await api.get(`/customers/${id}/history`)).data;

export const getSlots = async (courtId: string, date: string) => (await api.get(`/courts/${courtId}/slots?date=${date}`)).data;
export const generateSlots = async (courtId: string, data: any) => (await api.post(`/courts/${courtId}/slots/generate`, data)).data;
export const updateSlot = async (slotId: string, data: any) => (await api.put(`/slots/${slotId}`, data)).data;

export const updateBooking = async (id: string, data: any) => (await api.put(`/bookings/${id}`, data)).data;
export const deleteBooking = async (id: string) => (await api.delete(`/bookings/${id}`)).data;

export const getSettings = async () => (await api.get('/settings')).data;
export const updateSettings = async (data: any) => (await api.post('/settings', data)).data;
export const generateApiKey = async () => (await api.post('/settings/api-key')).data;

export const getWidgets = async () => (await api.get('/widgets')).data;
export const createWidget = async (data: any) => (await api.post('/widgets', data)).data;
export const updateWidget = async (id: string, data: any) => (await api.put(`/widgets/${id}`, data)).data;
export const deleteWidget = async (id: string) => (await api.delete(`/widgets/${id}`)).data;
export const getPublicWidget = async (id: string) => (await api.get(`/public/widgets/${id}`)).data;
export const getPublicWidgetSlots = async (id: string, date: string, courtId?: string) => (await api.get(`/public/widgets/${id}/slots`, { params: { date, courtId } })).data;

export default api;
