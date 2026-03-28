import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createBooking, createCustomer, updateBooking, getCourts, getCustomers, getBookings } from '../api';
import { format, parseISO } from 'date-fns';
import Modal from '../components/Modal';

const Bookings = () => {
    const queryClient = useQueryClient();
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

    // Queries
    const { data: bookings } = useQuery({
        queryKey: ['bookings', date],
        queryFn: () => getBookings(date)
    });
    const { data: courts } = useQuery({ queryKey: ['courts'], queryFn: getCourts });
    const { data: customers } = useQuery({ queryKey: ['customers'], queryFn: getCustomers });

    // State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
    const [selectedBooking, setSelectedBooking] = useState<any>(null);
    const [formData, setFormData] = useState({
        courtId: '',
        customerId: '',
        startTime: '',
        endTime: '',
        source: 'Website'
    });
    const [newCustomerData, setNewCustomerData] = useState({
        name: '',
        email: '',
        phone: '',
        gender: '',
        dateOfBirth: ''
    });

    // Mutations
    const createMutation = useMutation({
        mutationFn: createBooking,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['bookings'] });
            setIsModalOpen(false);
            resetForm();
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to create booking')
    });

    const createCustomerMutation = useMutation({
        mutationFn: createCustomer,
        onSuccess: (newCustomer) => {
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            setFormData({ ...formData, customerId: newCustomer.id });
            setIsCustomerModalOpen(false);
            setNewCustomerData({ name: '', email: '', phone: '', gender: '', dateOfBirth: '' });
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to create customer')
    });

    const updateMutation = useMutation({
        mutationFn: (data: any) => updateBooking(selectedBooking?.id || data.id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['bookings'] });
            setIsModalOpen(false);
            resetForm();
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to update booking')
    });

    // Handle soft cancel
    const handleCancelBooking = (booking: any) => {
        if (booking.status === 'CANCELLED') return;
        if (window.confirm('Are you sure you want to cancel this booking?')) {
            updateMutation.mutate({ id: booking.id, status: 'CANCELLED' });
        }
    };

    const resetForm = () => {
        setFormData({ courtId: '', customerId: '', startTime: '', endTime: '', source: 'Website' });
        setSelectedBooking(null);
    };

    const handleCreateClick = () => {
        setModalMode('create');
        // Default times based on selected date
        setFormData({
            courtId: courts?.[0]?.id || '',
            customerId: customers?.[0]?.id || '',
            startTime: `${date}T10:00`,
            endTime: `${date}T11:00`,
            source: 'Website'
        });
        setIsModalOpen(true);
    };

    const handleEditClick = (booking: any) => {
        setModalMode('edit');
        setSelectedBooking(booking);
        setFormData({
            courtId: booking.courtId,
            customerId: booking.customerId,
            startTime: format(parseISO(booking.startTime), "yyyy-MM-dd'T'HH:mm"),
            endTime: format(parseISO(booking.endTime), "yyyy-MM-dd'T'HH:mm"),
            source: booking.source || 'Website'
        });
        setIsModalOpen(true);
    };

    const handleCustomerChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        if (e.target.value === 'new-customer') {
            setIsCustomerModalOpen(true);
        } else {
            setFormData({ ...formData, customerId: e.target.value });
        }
    };

    const handleCustomerFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        createCustomerMutation.mutate(newCustomerData);
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const payload = {
            ...formData,
            startTime: new Date(formData.startTime).toISOString(),
            endTime: new Date(formData.endTime).toISOString()
        };

        if (modalMode === 'create') {
            createMutation.mutate(payload);
        } else {
            updateMutation.mutate(payload);
        }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Bookings</h2>
                <div className="flex gap-4">
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="border rounded p-2"
                    />
                    <button
                        onClick={handleCreateClick}
                        className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                    >
                        New Booking
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-lg shadow overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Court</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Source</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {bookings?.map((booking: any) => {
                            const price = booking.slot?.price || booking.court?.hourlyRate;
                            const isPeak = price > (booking.court?.hourlyRate || 0);

                            return (
                                <tr key={booking.id} className={booking.status === 'CANCELLED' ? 'bg-gray-50 opacity-60' : ''}>
                                    <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500 font-mono">
                                        {booking.displayId || booking.id.slice(0, 8)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-gray-900 font-medium">
                                        {booking.court?.name || 'Unknown Court'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                                        {booking.customer?.name || 'Unknown Customer'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                                        {format(parseISO(booking.startTime), 'HH:mm')} - {format(parseISO(booking.endTime), 'HH:mm')}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                                        ${price}
                                        {isPeak && (
                                            <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800">
                                                Peak
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {booking.source || 'Website'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                                        ${booking.status === 'CONFIRMED' ? 'bg-green-100 text-green-800' :
                                                booking.status === 'CANCELLED' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-800'}`}>
                                            {booking.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        {booking.status !== 'CANCELLED' && (
                                            <>
                                                <button
                                                    onClick={() => handleEditClick(booking)}
                                                    className="text-indigo-600 hover:text-indigo-900 mr-4"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => handleCancelBooking(booking)}
                                                    className="text-red-600 hover:text-red-900"
                                                >
                                                    Cancel
                                                </button>
                                            </>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                        {bookings?.length === 0 && (
                            <tr>
                                <td colSpan={6} className="px-6 py-4 text-center text-gray-500">No bookings for this date.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={modalMode === 'create' ? 'New Booking' : 'Edit Booking'}
            >
                <form onSubmit={handleFormSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Court</label>
                        <select
                            value={formData.courtId}
                            onChange={(e) => setFormData({ ...formData, courtId: e.target.value })}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            required
                        >
                            <option value="">Select a court</option>
                            {courts?.map((court: any) => (
                                <option key={court.id} value={court.id}>{court.name} ({court.type}) - ${court.hourlyRate}/hr</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Customer</label>
                        <select
                            value={formData.customerId}
                            onChange={handleCustomerChange}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            required
                        >
                            <option value="">Select a customer</option>
                            <option value="new-customer" className="font-semibold text-indigo-600">+ New Customer</option>
                            {customers?.map((customer: any) => (
                                <option key={customer.id} value={customer.id}>{customer.name} ({customer.email})</option>
                            ))}
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Start Time</label>
                            <input
                                type="datetime-local"
                                value={formData.startTime}
                                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">End Time</label>
                            <input
                                type="datetime-local"
                                value={formData.endTime}
                                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                                required
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Source</label>
                        <select
                            value={formData.source}
                            onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                        >
                            <option value="Website">Website</option>
                            <option value="WhatsApp AI Agent">WhatsApp AI Agent</option>
                            <option value="Phone">Phone</option>
                            <option value="Walk-in">Walk-in</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>
                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
                        >
                            {modalMode === 'create' ? 'Create' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Customer Creation Modal */}
            <Modal
                isOpen={isCustomerModalOpen}
                onClose={() => setIsCustomerModalOpen(false)}
                title="Create New Customer"
            >
                <form onSubmit={handleCustomerFormSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Name</label>
                        <input
                            type="text"
                            value={newCustomerData.name}
                            onChange={(e) => setNewCustomerData({ ...newCustomerData, name: e.target.value })}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Email</label>
                        <input
                            type="email"
                            value={newCustomerData.email}
                            onChange={(e) => setNewCustomerData({ ...newCustomerData, email: e.target.value })}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Phone</label>
                        <input
                            type="text"
                            value={newCustomerData.phone}
                            onChange={(e) => setNewCustomerData({ ...newCustomerData, phone: e.target.value })}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Gender</label>
                            <select
                                value={newCustomerData.gender}
                                onChange={(e) => setNewCustomerData({ ...newCustomerData, gender: e.target.value })}
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            >
                                <option value="">Select Gender</option>
                                <option value="male">Male</option>
                                <option value="female">Female</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Date of Birth</label>
                            <input
                                type="date"
                                value={newCustomerData.dateOfBirth}
                                onChange={(e) => setNewCustomerData({ ...newCustomerData, dateOfBirth: e.target.value })}
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={() => setIsCustomerModalOpen(false)}
                            className="bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
                        >
                            Create Customer
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default Bookings;
