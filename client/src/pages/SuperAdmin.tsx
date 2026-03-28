import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../api';
import { Building2, Plus, Users, Calendar, MapPin } from 'lucide-react';

const SuperAdmin = () => {
    const queryClient = useQueryClient();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        slug: '',
        adminName: '',
        adminEmail: '',
        adminPassword: ''
    });

    const { data: businesses, isLoading } = useQuery({
        queryKey: ['admin-businesses'],
        queryFn: async () => {
            const res = await api.get('/admin/businesses');
            return res.data;
        }
    });

    const createBusinessMutation = useMutation({
        mutationFn: async (newBusiness: typeof formData) => {
            const res = await api.post('/admin/businesses', newBusiness);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-businesses'] });
            setIsModalOpen(false);
            setFormData({ name: '', slug: '', adminName: '', adminEmail: '', adminPassword: '' });
        }
    });

    const [selectedBusiness, setSelectedBusiness] = useState<any>(null);
    const [isDeactivateModalOpen, setIsDeactivateModalOpen] = useState(false);
    const [deactivationMsg, setDeactivationMsg] = useState('');

    const updateStatusMutation = useMutation({
        mutationFn: async ({ id, isActive, deactivationMessage }: { id: string, isActive: boolean, deactivationMessage?: string }) => {
            const res = await api.patch(`/admin/businesses/${id}`, { isActive, deactivationMessage });
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['admin-businesses'] });
            setIsDeactivateModalOpen(false);
            setSelectedBusiness(null);
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        createBusinessMutation.mutate(formData);
    };

    const handleDeactivate = (business: any) => {
        setSelectedBusiness(business);
        setDeactivationMsg(business.deactivationMessage || '');
        setIsDeactivateModalOpen(true);
    };

    const confirmDeactivate = () => {
        updateStatusMutation.mutate({
            id: selectedBusiness.id,
            isActive: !selectedBusiness.isActive,
            deactivationMessage: deactivationMsg
        });
    };

    if (isLoading) return <div className="p-8 text-center text-gray-500">Loading platform data...</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Platform Management</h1>
                    <p className="text-gray-500 text-sm">Overview of all businesses on the platform</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 hover:bg-blue-700 transition-colors"
                >
                    <Plus size={20} />
                    <span>New Business</span>
                </button>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <div className="flex items-center space-x-3 text-blue-600 mb-2">
                        <Building2 size={24} />
                        <span className="font-semibold">Total Businesses</span>
                    </div>
                    <p className="text-3xl font-bold">{businesses?.length || 0}</p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <div className="flex items-center space-x-3 text-green-600 mb-2">
                        <Users size={24} />
                        <span className="font-semibold">Total Staff</span>
                    </div>
                    <p className="text-3xl font-bold">
                        {businesses?.reduce((acc: number, b: any) => acc + (b._count?.users || 0), 0)}
                    </p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <div className="flex items-center space-x-3 text-purple-600 mb-2">
                        <Calendar size={24} />
                        <span className="font-semibold">Total Bookings</span>
                    </div>
                    <p className="text-3xl font-bold">
                        {businesses?.reduce((acc: number, b: any) => acc + (b._count?.bookings || 0), 0)}
                    </p>
                </div>
            </div>

            {/* Business List */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 text-sm font-medium">
                        <tr>
                            <th className="px-6 py-4">Business</th>
                            <th className="px-6 py-4">Slug</th>
                            <th className="px-6 py-4">Resources</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4">Created</th>
                            <th className="px-6 py-4">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {businesses?.map((business: any) => (
                            <tr key={business.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="font-medium text-gray-900">{business.name}</div>
                                    <div className="text-xs text-gray-500">ID: {business.id.slice(0, 8)}...</div>
                                </td>
                                <td className="px-6 py-4 text-gray-600">{business.slug}</td>
                                <td className="px-6 py-4">
                                    <div className="flex space-x-4 text-sm text-gray-600">
                                        <div className="flex items-center space-x-1">
                                            <MapPin size={14} />
                                            <span>{business._count?.courts}</span>
                                        </div>
                                        <div className="flex items-center space-x-1">
                                            <Users size={14} />
                                            <span>{business._count?.users}</span>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${business.isActive
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-red-100 text-red-700'
                                        }`}>
                                        {business.isActive ? 'Active' : 'Suspended'}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-500">
                                    {new Date(business.createdAt).toLocaleDateString()}
                                </td>
                                <td className="px-6 py-4">
                                    <button
                                        onClick={() => handleDeactivate(business)}
                                        className={`text-sm ${business.isActive ? 'text-red-600 hover:text-red-800' : 'text-green-600 hover:text-green-800'
                                            } font-medium`}
                                    >
                                        {business.isActive ? 'Suspend' : 'Activate'}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* New Business Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <h2 className="text-xl font-bold mb-4">Create New Business</h2>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Business Name</label>
                                <input
                                    required
                                    className="w-full p-2 border rounded-lg"
                                    placeholder="e.g. Smash Padel"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Slug (URL friendly)</label>
                                <input
                                    required
                                    className="w-full p-2 border rounded-lg"
                                    placeholder="e.g. smash-padel"
                                    value={formData.slug}
                                    onChange={e => setFormData({ ...formData, slug: e.target.value })}
                                />
                            </div>
                            <hr className="my-4" />
                            <h3 className="font-semibold text-gray-700">Initial Admin User</h3>
                            <div>
                                <label className="block text-sm font-medium mb-1">Admin Name</label>
                                <input
                                    required
                                    className="w-full p-2 border rounded-lg"
                                    placeholder="Full Name"
                                    value={formData.adminName}
                                    onChange={e => setFormData({ ...formData, adminName: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Admin Email</label>
                                <input
                                    required
                                    type="email"
                                    className="w-full p-2 border rounded-lg"
                                    placeholder="email@example.com"
                                    value={formData.adminEmail}
                                    onChange={e => setFormData({ ...formData, adminEmail: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Admin Password</label>
                                <input
                                    required
                                    type="password"
                                    className="w-full p-2 border rounded-lg"
                                    placeholder="••••••••"
                                    value={formData.adminPassword}
                                    onChange={e => setFormData({ ...formData, adminPassword: e.target.value })}
                                />
                            </div>
                            <div className="flex space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={createBusinessMutation.isPending}
                                    className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {createBusinessMutation.isPending ? 'Creating...' : 'Create Business'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Deactivation/Activation Modal */}
            {isDeactivateModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl max-w-md w-full p-6">
                        <h2 className="text-xl font-bold mb-2">
                            {selectedBusiness.isActive ? 'Suspend Business' : 'Reactivate Business'}
                        </h2>
                        <p className="text-gray-500 text-sm mb-4">
                            {selectedBusiness.isActive
                                ? `Suspending ${selectedBusiness.name} will block all its users from logging in.`
                                : `Reactivating ${selectedBusiness.name} will allow its users to log in again.`
                            }
                        </p>

                        {selectedBusiness.isActive && (
                            <div className="mb-4">
                                <label className="block text-sm font-medium mb-1">Deactivation Message</label>
                                <textarea
                                    className="w-full p-2 border rounded-lg h-24"
                                    placeholder="Enter reason or instructions for the customer..."
                                    value={deactivationMsg}
                                    onChange={e => setDeactivationMsg(e.target.value)}
                                />
                                <p className="text-xs text-gray-400 mt-1">
                                    This message will be shown to users when they try to login.
                                </p>
                            </div>
                        )}

                        <div className="flex space-x-3">
                            <button
                                onClick={() => setIsDeactivateModalOpen(false)}
                                className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDeactivate}
                                disabled={updateStatusMutation.isPending}
                                className={`flex-1 text-white px-4 py-2 rounded-lg disabled:opacity-50 ${selectedBusiness.isActive ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
                                    }`}
                            >
                                {updateStatusMutation.isPending ? 'Processing...' : (selectedBusiness.isActive ? 'Suspend' : 'Activate')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SuperAdmin;
