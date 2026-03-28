import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getCourts, createCourt, updateCourt, deleteCourt, getSlots, generateSlots, updateSlot } from '../api';
import Modal from '../components/Modal';
import { format, parseISO } from 'date-fns';
import { Trash2, Plus, Pencil, X } from 'lucide-react';

import { useCurrency } from '../hooks/useCurrency';

const Courts = () => {
    const queryClient = useQueryClient();
    const { formatPrice } = useCurrency();
    const { data: courts, isLoading } = useQuery({ queryKey: ['courts'], queryFn: getCourts });

    // Court Form
    const [editingId, setEditingId] = useState<string | null>(null);
    const [name, setName] = useState('');
    const [type, setType] = useState('Indoor');
    const [hourlyRate, setHourlyRate] = useState('');
    const [peakHourRate, setPeakHourRate] = useState('');
    const [peakRanges, setPeakRanges] = useState<{ start: number; end: number }[]>([]);

    const createCourtMutation = useMutation({
        mutationFn: createCourt,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['courts'] });
            resetForm();
        }
    });

    const updateCourtMutation = useMutation({
        mutationFn: ({ id, data }: { id: string, data: any }) => updateCourt(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['courts'] });
            resetForm();
        }
    });

    const deleteCourtMutation = useMutation({
        mutationFn: deleteCourt,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['courts'] });
        },
        onError: () => alert('Failed to delete court. It may have associated bookings.')
    });

    const resetForm = () => {
        setEditingId(null);
        setName('');
        setType('Indoor');
        setHourlyRate('');
        setPeakHourRate('');
        setPeakRanges([]);
    };

    const handleCreateOrUpdateCourt = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !hourlyRate) return;

        const payload = {
            name,
            type,
            hourlyRate: parseFloat(hourlyRate),
            peakHourRate: peakHourRate ? parseFloat(peakHourRate) : undefined,
            peakHours: peakRanges.length > 0 ? peakRanges : undefined
        };

        if (editingId) {
            updateCourtMutation.mutate({ id: editingId, data: payload });
        } else {
            createCourtMutation.mutate(payload);
        }
    };

    const handleEdit = (court: any) => {
        setEditingId(court.id);
        setName(court.name);
        setType(court.type);
        setHourlyRate(court.hourlyRate.toString());
        setPeakHourRate(court.peakHourRate ? court.peakHourRate.toString() : '');
        setPeakRanges(court.peakHours || []);
    };

    const handleDelete = (id: string) => {
        if (confirm('Are you sure you want to delete this court? This action cannot be undone.')) {
            deleteCourtMutation.mutate(id);
        }
    };

    const addPeakRange = () => {
        setPeakRanges([...peakRanges, { start: 18, end: 22 }]);
    };

    const removePeakRange = (index: number) => {
        setPeakRanges(peakRanges.filter((_, i) => i !== index));
    };

    const updatePeakRange = (index: number, field: 'start' | 'end', value: number) => {
        const newRanges = [...peakRanges];
        newRanges[index] = { ...newRanges[index], [field]: value };
        setPeakRanges(newRanges);
    };

    // Slot Management
    const [selectedCourt, setSelectedCourt] = useState<any>(null);
    const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
    const [slotDate, setSlotDate] = useState(new Date().toISOString().split('T')[0]);
    const [generateConfig, setGenerateConfig] = useState({ startHour: '09:00', endHour: '22:00', durationMinutes: 60 });

    const { data: slots, refetch: refetchSlots } = useQuery({
        queryKey: ['slots', selectedCourt?.id, slotDate],
        queryFn: () => getSlots(selectedCourt.id, slotDate),
        enabled: !!selectedCourt
    });

    const generateSlotsMutation = useMutation({
        mutationFn: (data: any) => generateSlots(selectedCourt.id, { ...data, date: slotDate }),
        onSuccess: () => {
            refetchSlots();
            alert('Slots generated successfully');
        }
    });

    const updateSlotMutation = useMutation({
        mutationFn: ({ id, data }: { id: string, data: any }) => updateSlot(id, data),
        onSuccess: () => refetchSlots()
    });

    const handleManageSlots = (court: any) => {
        setSelectedCourt(court);
        setIsSlotModalOpen(true);
    };

    const handleGenerate = () => {
        generateSlotsMutation.mutate(generateConfig);
    };

    const toggleSlotStatus = (slot: any) => {
        const newStatus = slot.status === 'AVAILABLE' ? 'BLOCKED' : 'AVAILABLE';
        updateSlotMutation.mutate({ id: slot.id, data: { status: newStatus } });
    };

    if (isLoading) return <div>Loading...</div>;

    return (
        <div>
            <h2 className="text-2xl font-bold mb-6">Court Management</h2>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* List */}
                <div className="lg:col-span-2">
                    <div className="bg-white rounded-lg shadow overflow-hidden">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rate</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {courts?.map((court: any) => (
                                    <tr key={court.id}>
                                        <td className="px-6 py-4 whitespace-nowrap">{court.name}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">{court.type}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">{formatPrice(court.hourlyRate)}/hr</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => handleManageSlots(court)}
                                                    className="text-blue-600 hover:text-blue-900 border border-blue-200 px-2 py-1 rounded text-xs"
                                                >
                                                    Manage Slots
                                                </button>
                                                <button
                                                    onClick={() => handleEdit(court)}
                                                    className="text-indigo-600 hover:text-indigo-900 p-1"
                                                >
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(court.id)}
                                                    className="text-red-600 hover:text-red-900 p-1"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {courts?.length === 0 && <div className="p-4 text-center text-gray-500">No courts found.</div>}
                    </div>
                </div>

                {/* Form */}
                <div>
                    <div className="bg-white p-6 rounded-lg shadow">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-bold">{editingId ? 'Edit Court' : 'Add New Court'}</h3>
                            {editingId && (
                                <button
                                    onClick={resetForm}
                                    className="text-gray-500 hover:text-gray-700 text-sm flex items-center gap-1"
                                >
                                    <X size={16} /> Cancel
                                </button>
                            )}
                        </div>
                        <form onSubmit={handleCreateOrUpdateCourt} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Court Name</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2"
                                    placeholder="Court 1"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Type</label>
                                <select
                                    value={type}
                                    onChange={(e) => setType(e.target.value)}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2"
                                >
                                    <option>Indoor</option>
                                    <option>Outdoor</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Hourly Rate</label>
                                <input
                                    type="number"
                                    value={hourlyRate}
                                    onChange={(e) => setHourlyRate(e.target.value)}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2"
                                    placeholder="40"
                                />
                            </div>

                            <div className="border-t pt-4">
                                <h4 className="font-medium text-gray-900 mb-2">Peak Pricing (Optional)</h4>
                                <div className="mb-3">
                                    <label className="block text-sm font-medium text-gray-700">Peak Hourly Rate</label>
                                    <input
                                        type="number"
                                        value={peakHourRate}
                                        onChange={(e) => setPeakHourRate(e.target.value)}
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 border p-2"
                                        placeholder="e.g. 60"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <label className="block text-sm font-medium text-gray-700">Peak Hours</label>
                                        <button type="button" onClick={addPeakRange} className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1">
                                            <Plus size={14} /> Add Range
                                        </button>
                                    </div>
                                    {peakRanges.map((range, idx) => (
                                        <div key={idx} className="flex gap-2 items-center">
                                            <select
                                                value={range.start}
                                                onChange={(e) => updatePeakRange(idx, 'start', parseInt(e.target.value))}
                                                className="block w-20 rounded-md border-gray-300 border p-1 text-sm"
                                            >
                                                {Array.from({ length: 24 }).map((_, i) => (
                                                    <option key={i} value={i}>{i}:00</option>
                                                ))}
                                            </select>
                                            <span className="text-gray-500">-</span>
                                            <select
                                                value={range.end}
                                                onChange={(e) => updatePeakRange(idx, 'end', parseInt(e.target.value))}
                                                className="block w-20 rounded-md border-gray-300 border p-1 text-sm"
                                            >
                                                {Array.from({ length: 24 }).map((_, i) => (
                                                    <option key={i} value={i}>{i}:00</option>
                                                ))}
                                            </select>
                                            <button type="button" onClick={() => removePeakRange(idx)} className="text-red-500 hover:text-red-700">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    ))}
                                    {peakRanges.length === 0 && <p className="text-xs text-gray-500 italic">No peak hours defined.</p>}
                                </div>
                            </div>
                            <button
                                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                                disabled={createCourtMutation.isPending || updateCourtMutation.isPending}
                            >
                                {createCourtMutation.isPending || updateCourtMutation.isPending ? 'Saving...' : (editingId ? 'Update Court' : 'Add Court')}
                            </button>
                        </form>
                    </div>
                </div>
            </div>

            {selectedCourt && (
                <Modal
                    isOpen={isSlotModalOpen}
                    onClose={() => setIsSlotModalOpen(false)}
                    title={`Manage Slots - ${selectedCourt.name}`}
                >
                    <div className="mb-6">
                        <div className="flex justify-between items-center mb-4">
                            <input
                                type="date"
                                value={slotDate}
                                onChange={(e) => setSlotDate(e.target.value)}
                                className="border rounded p-2"
                            />
                        </div>

                        <div className="bg-gray-50 p-4 rounded mb-4">
                            <h4 className="font-semibold mb-2">Generate Slots</h4>
                            <div className="flex gap-2 items-end">
                                <div>
                                    <label className="block text-xs text-gray-500">Start</label>
                                    <input
                                        type="time"
                                        value={generateConfig.startHour}
                                        onChange={(e) => setGenerateConfig({ ...generateConfig, startHour: e.target.value })}
                                        className="border rounded p-1"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500">End</label>
                                    <input
                                        type="time"
                                        value={generateConfig.endHour}
                                        onChange={(e) => setGenerateConfig({ ...generateConfig, endHour: e.target.value })}
                                        className="border rounded p-1"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500">Duration (min)</label>
                                    <input
                                        type="number"
                                        value={generateConfig.durationMinutes}
                                        onChange={(e) => setGenerateConfig({ ...generateConfig, durationMinutes: parseInt(e.target.value) })}
                                        className="border rounded p-1 w-20"
                                    />
                                </div>
                                <button
                                    onClick={handleGenerate}
                                    className="bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700"
                                >
                                    Generate
                                </button>
                            </div>
                        </div>

                        <div className="border rounded-lg max-h-60 overflow-y-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-2 text-left text-xs text-gray-500">Time</th>
                                        <th className="px-4 py-2 text-left text-xs text-gray-500">Status</th>
                                        <th className="px-4 py-2 text-right text-xs text-gray-500">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {slots?.map((slot: any) => (
                                        <tr key={slot.id} className="border-t">
                                            <td className="px-4 py-2 text-sm">
                                                {format(parseISO(slot.startTime), 'HH:mm')} - {format(parseISO(slot.endTime), 'HH:mm')}
                                            </td>
                                            <td className="px-4 py-2 text-sm">
                                                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${slot.status === 'AVAILABLE' ? 'bg-green-100 text-green-800' :
                                                    slot.status === 'BLOCKED' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'
                                                    }`}>
                                                    {slot.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2 text-right text-sm">
                                                {slot.status !== 'BOOKED' && (
                                                    <button
                                                        onClick={() => toggleSlotStatus(slot)}
                                                        className="text-indigo-600 hover:text-indigo-900 text-xs"
                                                    >
                                                        {slot.status === 'AVAILABLE' ? 'Block' : 'Unblock'}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                    {(!slots || slots.length === 0) && (
                                        <tr>
                                            <td colSpan={3} className="px-4 py-4 text-center text-sm text-gray-500">
                                                No slots for this date.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    );
};

export default Courts;
