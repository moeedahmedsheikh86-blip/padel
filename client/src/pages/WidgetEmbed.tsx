import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { getPublicWidget, getPublicWidgetSlots, createBooking } from '../api';
import { format, addDays } from 'date-fns';
import { Calendar, Clock, Phone, CheckCircle } from 'lucide-react';

const WidgetEmbed = () => {
    const { widgetId } = useParams();
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [selectedCourtId, setSelectedCourtId] = useState<string | null>(null);
    const [selectedSlot, setSelectedSlot] = useState<any>(null);
    const [customerDetails, setCustomerDetails] = useState({ name: '', email: '', phone: '' });
    const [isBookingDetailsStep, setIsBookingDetailsStep] = useState(false);
    const [isSuccessStep, setIsSuccessStep] = useState(false);

    const { data: widget, isLoading: widgetLoading, error: widgetError } = useQuery({
        queryKey: ['publicWidget', widgetId],
        queryFn: () => getPublicWidget(widgetId!),
        enabled: !!widgetId
    });

    const { data: availability, isLoading: slotsLoading } = useQuery({
        queryKey: ['publicWidgetSlots', widgetId, format(selectedDate, 'yyyy-MM-dd'), selectedCourtId],
        queryFn: () => getPublicWidgetSlots(widgetId!, format(selectedDate, 'yyyy-MM-dd'), selectedCourtId || undefined),
        enabled: !!widget && !!selectedCourtId
    });

    // Auto-select court logic
    React.useEffect(() => {
        if (widget) {
            if (widget.courtId) {
                setSelectedCourtId(widget.courtId);
            } else if (widget.courts && widget.courts.length === 1) {
                setSelectedCourtId(widget.courts[0].id);
            }
        }
    }, [widget]);

    const bookingMutation = useMutation({
        mutationFn: createBooking,
        onSuccess: () => setIsSuccessStep(true),
        onError: (err: any) => alert(err.response?.data?.error || 'Booking failed')
    });

    if (widgetLoading) return <div className="flex justify-center items-center h-screen bg-gray-50">Loading...</div>;
    if (widgetError || !widget) return <div className="flex justify-center items-center h-screen bg-gray-50 text-red-500">Widget not found or disabled.</div>;

    const allSlots = Array.isArray(availability) ? availability : [];
    const primaryColor = widget.primaryColor || '#3b82f6';

    const formatPrice = (amount: number) => {
        const currency = widget?.currency || 'EUR';
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 2
        }).format(amount);
    };

    // Determine view state
    const showCourtSelection = !selectedCourtId;
    const showDateAndSlots = selectedCourtId && !isBookingDetailsStep && !isSuccessStep;
    const showBookingForm = isBookingDetailsStep && !isSuccessStep;

    const handleBooking = (e: React.FormEvent) => {
        e.preventDefault();
        bookingMutation.mutate({
            courtId: selectedSlot.courtId,
            startTime: selectedSlot.startTime,
            endTime: selectedSlot.endTime,
            customerPhone: customerDetails.phone,
            customerName: customerDetails.name,
            customerEmail: customerDetails.email,
            source: `Widget: ${widget.name}`
        });
    };

    return (
        <div className="min-h-screen bg-gray-50 font-sans">
            {/* Header */}
            <div className="bg-white shadow-sm sticky top-0 z-10">
                <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        {widget.logoUrl && <img src={widget.logoUrl} alt="Logo" className="h-8 w-8 object-contain" />}
                        <h1 className="font-bold text-gray-900 truncate">{widget.title || 'Book a Court'}</h1>
                    </div>
                </div>
            </div>

            <main className="max-w-md mx-auto px-4 py-6">

                {/* VIEW 1: Court Selection */}
                {showCourtSelection && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <h2 className="text-xl font-bold text-gray-900">Choose a Court</h2>
                        {widget.courts && widget.courts.length > 0 ? (
                            <div className="grid gap-3">
                                {widget.courts.map((court: any) => (
                                    <button
                                        key={court.id}
                                        onClick={() => setSelectedCourtId(court.id)}
                                        className="p-4 bg-white rounded-xl border border-gray-200 shadow-sm hover:border-blue-500 hover:shadow-md transition-all text-left flex justify-between items-center group"
                                    >
                                        <span className="font-medium text-gray-900 group-hover:text-blue-600 transition-colors">{court.name}</span>
                                        <Clock size={18} className="text-gray-400 group-hover:text-blue-500 transition-colors" />
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-gray-500">No courts available.</div>
                        )}
                    </div>
                )}

                {/* VIEW 2: Date & Slot Selection */}
                {showDateAndSlots && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                        {(!widget.courtId && (!widget.courts || widget.courts.length > 1)) && (
                            <button
                                onClick={() => { setSelectedCourtId(null); setSelectedSlot(null); }}
                                className="text-sm text-gray-500 hover:text-gray-900 hover:underline flex items-center gap-1 mb-2"
                            >
                                ← Change Court
                            </button>
                        )}

                        {/* Date Picker */}
                        <div className="bg-white p-4 rounded-xl shadow-sm border">
                            <h2 className="text-sm font-medium text-gray-500 mb-3 flex items-center gap-2">
                                <Calendar size={16} /> Select Date
                            </h2>
                            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                                {Array.from({ length: 14 }).map((_, i) => {
                                    const d = addDays(new Date(), i);
                                    const isSelected = format(d, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd');
                                    return (
                                        <button
                                            key={i}
                                            onClick={() => { setSelectedDate(d); setSelectedSlot(null); }}
                                            className={`flex-shrink-0 flex flex-col items-center justify-center w-14 h-16 rounded-lg border transition-all ${isSelected ? 'border-transparent text-white shadow-md' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'}`}
                                            style={isSelected ? { backgroundColor: primaryColor } : {}}
                                        >
                                            <span className="text-xs font-medium">{format(d, 'EEE')}</span>
                                            <span className="text-lg font-bold">{format(d, 'd')}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Slots */}
                        <div className="space-y-3">
                            <h2 className="text-sm font-medium text-gray-500 flex items-center gap-2">
                                <Clock size={16} /> Available Slots
                            </h2>
                            {slotsLoading ? (
                                <div className="text-center py-12 text-gray-400 flex flex-col items-center">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400 mb-2"></div>
                                    Loading slots...
                                </div>
                            ) : allSlots.length === 0 ? (
                                <div className="text-center py-12 bg-white rounded-xl border border-dashed text-gray-500">
                                    No slots available for this date.
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 gap-3">
                                    {allSlots.map((slot: any) => (
                                        <button
                                            key={slot.id}
                                            onClick={() => { setSelectedSlot(slot); setIsBookingDetailsStep(true); }}
                                            className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm hover:border-blue-500 hover:shadow-md transition-all text-left group relative"
                                            style={{ borderColor: selectedSlot?.id === slot.id ? primaryColor : '' }}
                                        >
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <div className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{format(new Date(slot.startTime), 'h:mm a')}</div>
                                                    <div className="text-xs text-gray-500 truncate">{slot.courtName}</div>
                                                </div>
                                                {slot.price > (slot.hourlyRate || 0) && (
                                                    <span className="bg-amber-100 text-amber-700 text-[10px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                                                        Peak
                                                    </span>
                                                )}
                                            </div>
                                            <div className={`text-xs font-bold mt-1 ${slot.price > (slot.hourlyRate || 0) ? 'text-amber-600' : ''}`} style={{ color: slot.price <= (slot.hourlyRate || 0) ? primaryColor : undefined }}>
                                                {formatPrice(slot.price)}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* VIEW 3: Booking Form */}
                {showBookingForm && selectedSlot && (
                    <div className="bg-white p-6 rounded-xl shadow-lg border animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <h2 className="text-xl font-bold mb-6">Confirm Booking</h2>

                        <div className="bg-gray-50 p-4 rounded-lg mb-6 space-y-2 border border-gray-100">
                            <div className="flex justify-between">
                                <span className="text-gray-500">Date</span>
                                <span className="font-medium text-gray-900">{format(selectedDate, 'PPP')}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-500">Time</span>
                                <span className="font-medium text-gray-900">{format(new Date(selectedSlot.startTime), 'h:mm a')} - {format(new Date(selectedSlot.endTime), 'h:mm a')}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-500">Court</span>
                                <span className="font-medium text-gray-900">{selectedSlot.courtName}</span>
                            </div>
                            <div className="border-t pt-2 mt-2 flex justify-between items-center">
                                <span className="text-gray-900 font-bold">Total Price</span>
                                <span className="font-bold text-lg" style={{ color: primaryColor }}>{formatPrice(selectedSlot.price)}</span>
                            </div>
                        </div>

                        <form onSubmit={handleBooking} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. John Doe"
                                    className="block w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-opacity-50 outline-none"
                                    style={{ borderColor: primaryColor }}
                                    value={customerDetails.name}
                                    onChange={e => setCustomerDetails({ ...customerDetails, name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                                <input
                                    type="email"
                                    required
                                    placeholder="e.g. john@example.com"
                                    className="block w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-opacity-50 outline-none"
                                    style={{ borderColor: primaryColor }}
                                    value={customerDetails.email}
                                    onChange={e => setCustomerDetails({ ...customerDetails, email: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                                <div className="relative">
                                    <Phone className="absolute left-3 top-2.5 text-gray-400" size={18} />
                                    <input
                                        type="tel"
                                        required
                                        placeholder="e.g. +1234567890"
                                        className="pl-10 block w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-opacity-50 outline-none"
                                        style={{ borderColor: primaryColor }}
                                        value={customerDetails.phone}
                                        onChange={e => setCustomerDetails({ ...customerDetails, phone: e.target.value })}
                                    />
                                </div>
                                <p className="text-xs text-gray-500 mt-1">We'll use this to send your booking confirmation.</p>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => { setIsBookingDetailsStep(false); setSelectedSlot(null); }}
                                    className="flex-1 py-3 border border-gray-300 rounded-xl font-medium text-gray-700 hover:bg-gray-50 bg-white transition-colors"
                                >
                                    Back
                                </button>
                                <button
                                    type="submit"
                                    disabled={bookingMutation.isPending}
                                    className="flex-1 py-3 rounded-xl font-bold text-white shadow-md hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                    style={{ backgroundColor: primaryColor }}
                                >
                                    {bookingMutation.isPending ? 'Booking...' : 'Confirm'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* VIEW 4: Success */}
                {isSuccessStep && (
                    <div className="text-center py-12 bg-white rounded-xl shadow-sm border animate-in zoom-in duration-300">
                        <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">
                            <CheckCircle className="text-green-600" size={40} />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Booking Confirmed!</h2>
                        <p className="text-gray-500 mb-8 max-w-xs mx-auto">Your court has been successfully booked. See you on the court!</p>
                        <button
                            onClick={() => { setIsSuccessStep(false); setIsBookingDetailsStep(false); setSelectedSlot(null); }}
                            className="text-sm font-bold hover:underline px-6 py-2 rounded-lg"
                            style={{ color: primaryColor }}
                        >
                            Book another slot
                        </button>
                    </div>
                )}
            </main>
        </div>
    );
};

export default WidgetEmbed;
