import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getCourts, getSlots, createBooking, createCustomer, getCustomers, getBookings } from '../api';
import { format } from 'date-fns';
import Modal from '../components/Modal';

import { useCurrency } from '../hooks/useCurrency';

const Dashboard = () => {
    const queryClient = useQueryClient();
    const { formatPrice } = useCurrency();
    const [selectedCourtId, setSelectedCourtId] = useState<string>('');
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [statsDate, setStatsDate] = useState(new Date().toISOString().split('T')[0]);
    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
    const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<any>(null);
    const [bookingForm, setBookingForm] = useState({
        customerId: '',
        source: 'Website'
    });
    const [newCustomerData, setNewCustomerData] = useState({
        name: '',
        email: '',
        phone: '',
        gender: '',
        dateOfBirth: ''
    });

    // Queries
    const { data: courts } = useQuery({ queryKey: ['courts'], queryFn: getCourts });
    const { data: customers } = useQuery({ queryKey: ['customers'], queryFn: getCustomers });
    const { data: bookingsForStats } = useQuery({
        queryKey: ['bookings-stats', statsDate],
        queryFn: () => getBookings(statsDate)
    });
    const { data: slots } = useQuery({
        queryKey: ['slots', selectedCourtId, selectedDate],
        queryFn: () => getSlots(selectedCourtId, selectedDate),
        enabled: !!selectedCourtId
    });

    // Set default court when courts load
    useEffect(() => {
        if (courts && courts.length > 0 && !selectedCourtId) {
            setSelectedCourtId(courts[0].id);
        }
    }, [courts, selectedCourtId]);

    // Calculate statistics
    const stats = {
        totalBookings: bookingsForStats?.filter((b: any) => b.status === 'CONFIRMED').length || 0,
        newCustomers: 0,
        returningCustomers: 0,
        revenue: 0
    };

    if (bookingsForStats && customers) {
        const confirmedBookings = bookingsForStats.filter((b: any) => b.status === 'CONFIRMED');
        const customerIds = new Set<string>(confirmedBookings.map((b: any) => b.customerId));

        Array.from(customerIds).forEach((customerId) => {
            const customer = customers.find((c: any) => c.id === customerId);
            if (customer) {
                // Check if this is their first booking on this date
                const customerBookingsOnDate = confirmedBookings.filter((b: any) => b.customerId === customerId);
                const allCustomerBookings = customer.bookingCount || 0;

                if (allCustomerBookings === customerBookingsOnDate.length) {
                    stats.newCustomers++;
                } else {
                    stats.returningCustomers++;
                }
            }
        });

        // Calculate revenue
        stats.revenue = confirmedBookings.reduce((sum: number, booking: any) => {
            const durationHours = (new Date(booking.endTime).getTime() - new Date(booking.startTime).getTime()) / (1000 * 60 * 60);
            const cost = durationHours * (booking.court?.hourlyRate || 0);
            return sum + cost;
        }, 0);
    }

    const createBookingMutation = useMutation({
        mutationFn: createBooking,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['slots'] });
            queryClient.invalidateQueries({ queryKey: ['bookings-stats'] });
            setIsBookingModalOpen(false);
            setBookingForm({ customerId: '', source: 'Website' });
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to create booking')
    });

    const createCustomerMutation = useMutation({
        mutationFn: createCustomer,
        onSuccess: (newCustomer) => {
            queryClient.invalidateQueries({ queryKey: ['customers'] });
            setBookingForm({ ...bookingForm, customerId: newCustomer.id });
            setIsCustomerModalOpen(false);
            setNewCustomerData({ name: '', email: '', phone: '', gender: '', dateOfBirth: '' });
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to create customer')
    });

    const handleSlotClick = (slot: any) => {
        if (slot.status === 'AVAILABLE') {
            setSelectedSlot(slot);
            setBookingForm({ customerId: customers?.[0]?.id || '', source: 'Website' });
            setIsBookingModalOpen(true);
        }
    };

    const handleCustomerChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        if (e.target.value === 'new-customer') {
            setIsCustomerModalOpen(true);
        } else {
            setBookingForm({ ...bookingForm, customerId: e.target.value });
        }
    };

    const handleCustomerFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        createCustomerMutation.mutate(newCustomerData);
    };

    const handleBookingSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedSlot) return;

        createBookingMutation.mutate({
            courtId: selectedCourtId,
            customerId: bookingForm.customerId,
            startTime: selectedSlot.startTime,
            endTime: selectedSlot.endTime,
            source: bookingForm.source
        });
    };

    const getSlotColor = (status: string) => {
        switch (status) {
            case 'AVAILABLE':
                return 'bg-green-100 hover:bg-green-200 border-green-300 text-green-800 cursor-pointer';
            case 'BOOKED':
                return 'bg-red-100 border-red-300 text-red-800 cursor-not-allowed';
            case 'BLOCKED':
                return 'bg-gray-100 border-gray-300 text-gray-500 cursor-not-allowed';
            default:
                return 'bg-gray-50 border-gray-200 text-gray-600';
        }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Dashboard</h2>
                <div>
                    <label className="text-sm font-medium text-gray-700 mr-2">Stats Date:</label>
                    <input
                        type="date"
                        value={statsDate}
                        onChange={(e) => setStatsDate(e.target.value)}
                        className="border border-gray-300 rounded-md shadow-sm p-2"
                    />
                </div>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-white p-6 rounded-lg shadow">
                    <h3 className="text-gray-500 font-medium text-sm">Total Bookings</h3>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{stats.totalBookings}</p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow">
                    <h3 className="text-gray-500 font-medium text-sm">New Customers</h3>
                    <p className="text-3xl font-bold text-green-600 mt-2">{stats.newCustomers}</p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow">
                    <h3 className="text-gray-500 font-medium text-sm">Returning Customers</h3>
                    <p className="text-3xl font-bold text-blue-600 mt-2">{stats.returningCustomers}</p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow">
                    <h3 className="text-gray-500 font-medium text-sm">Revenue</h3>
                    <p className="text-3xl font-bold text-indigo-600 mt-2">{formatPrice(stats.revenue)}</p>
                </div>
            </div>

            {/* Court Availability Section */}
            <div className="bg-white p-6 rounded-lg shadow mb-6">
                <h3 className="text-lg font-bold mb-4">Court Availability</h3>

                <div className="flex gap-4 mb-6">
                    <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Select Court</label>
                        <select
                            value={selectedCourtId}
                            onChange={(e) => setSelectedCourtId(e.target.value)}
                            className="w-full border border-gray-300 rounded-md shadow-sm p-2"
                        >
                            <option value="">Select a court</option>
                            {courts?.map((court: any) => (
                                <option key={court.id} value={court.id}>
                                    {court.name} ({court.type})
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Select Date</label>
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="w-full border border-gray-300 rounded-md shadow-sm p-2"
                        />
                    </div>
                </div>

                {/* Legend */}
                <div className="flex gap-4 mb-4 text-sm">
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-green-100 border border-green-300 rounded"></div>
                        <span>Available</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-red-100 border border-red-300 rounded"></div>
                        <span>Booked</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-gray-100 border border-gray-300 rounded"></div>
                        <span>Blocked</span>
                    </div>
                </div>

                {/* Slots Grid */}
                {selectedCourtId ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                        {slots && slots.length > 0 ? (
                            slots.map((slot: any) => {
                                const isPeak = slot.price && slot.court && slot.price > slot.court.hourlyRate;

                                return (
                                    <button
                                        key={slot.id}
                                        onClick={() => handleSlotClick(slot)}
                                        className={`p-3 border-2 rounded-lg text-center transition-colors relative ${getSlotColor(slot.status)} ${isPeak && slot.status === 'AVAILABLE' ? 'border-amber-300 bg-amber-50' : ''}`}
                                        disabled={slot.status !== 'AVAILABLE'}
                                    >
                                        {isPeak && (
                                            <span className="absolute -top-2 -right-2 bg-amber-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold shadow-sm">
                                                {formatPrice(slot.price)}
                                            </span>
                                        )}
                                        <div className="font-semibold text-sm">
                                            {format(new Date(slot.startTime), 'HH:mm')}
                                        </div>
                                        <div className="text-xs mt-1">
                                            {format(new Date(slot.endTime), 'HH:mm')}
                                        </div>
                                    </button>
                                );
                            })
                        ) : (
                            <div className="col-span-full text-center text-gray-500 py-8">
                                No slots available. Generate slots for this court in the Courts page.
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="text-center text-gray-500 py-8">
                        Please select a court to view availability
                    </div>
                )}
            </div>

            {/* Quick Booking Modal */}
            <Modal
                isOpen={isBookingModalOpen}
                onClose={() => setIsBookingModalOpen(false)}
                title="Quick Booking"
            >
                <form onSubmit={handleBookingSubmit} className="space-y-4">
                    <div className="bg-blue-50 p-3 rounded-md">
                        <p className="text-sm font-medium text-blue-900">
                            {courts?.find((c: any) => c.id === selectedCourtId)?.name}
                        </p>
                        <p className="text-sm text-blue-700">
                            {selectedSlot && format(new Date(selectedSlot.startTime), 'MMM d, yyyy')} • {' '}
                            {selectedSlot && format(new Date(selectedSlot.startTime), 'HH:mm')} - {' '}
                            {selectedSlot && format(new Date(selectedSlot.endTime), 'HH:mm')}
                        </p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Customer</label>
                        <select
                            value={bookingForm.customerId}
                            onChange={handleCustomerChange}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            required
                        >
                            <option value="">Select a customer</option>
                            <option value="new-customer" className="font-semibold text-indigo-600">+ New Customer</option>
                            {customers?.map((customer: any) => (
                                <option key={customer.id} value={customer.id}>
                                    {customer.name} ({customer.email})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Source</label>
                        <select
                            value={bookingForm.source}
                            onChange={(e) => setBookingForm({ ...bookingForm, source: e.target.value })}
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
                            onClick={() => setIsBookingModalOpen(false)}
                            className="bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
                        >
                            Create Booking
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

export default Dashboard;
