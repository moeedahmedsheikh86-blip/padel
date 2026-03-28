import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSettings, updateSettings, getUsers, createUser, updateUser, deleteUser, getRoles, generateApiKey, getWidgets, createWidget, updateWidget, deleteWidget, getCourts } from '../api';
import Modal from '../components/Modal';
import { Plus, Shield, Key, Copy, Check, ExternalLink, Trash2, UserCheck, UserX, Layout, Globe, Palette } from 'lucide-react';
import { CURRENCIES } from '../constants/currencies';

const Settings = () => {
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState<'general' | 'staff' | 'developer' | 'widgets'>('general');
    const { data: settings, isLoading: settingsLoading } = useQuery({ queryKey: ['settings'], queryFn: getSettings });
    const { data: users, isLoading: usersLoading } = useQuery({ queryKey: ['users'], queryFn: getUsers });
    const { data: roles } = useQuery({ queryKey: ['roles'], queryFn: getRoles });
    const { data: widgets, isLoading: widgetsLoading } = useQuery({ queryKey: ['widgets'], queryFn: getWidgets });
    const { data: courts } = useQuery({ queryKey: ['courts'], queryFn: getCourts });

    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [isWidgetModalOpen, setIsWidgetModalOpen] = useState(false);
    const [editingWidget, setEditingWidget] = useState<any>(null);
    const [widgetFormData, setWidgetFormData] = useState({
        name: '',
        title: '',
        primaryColor: '#000000',
        logoUrl: '',
        enabled: true,
        courtId: ''
    });
    const [copied, setCopied] = useState(false);

    const [newUserData, setNewUserData] = useState({
        name: '',
        email: '',
        password: '',
        designation: '',
        roleId: ''
    });

    const [formData, setFormData] = useState({
        bookingPrefix: '',
        bookingSequence: '',
        currency: 'EUR'
    });

    // Populate form on load
    useEffect(() => {
        if (settings) {
            setFormData({
                bookingPrefix: settings.bookingPrefix || '',
                bookingSequence: settings.bookingSequence || '',
                currency: settings.currency || 'EUR'
            });
        }
    }, [settings]);

    const mutation = useMutation({
        mutationFn: updateSettings,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['settings'] });
            alert('Settings updated successfully');
        },
        onError: () => alert('Failed to update settings')
    });

    const userMutation = useMutation({
        mutationFn: createUser,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
            setIsUserModalOpen(false);
            setNewUserData({ name: '', email: '', password: '', designation: '', roleId: '' });
            alert('User created successfully');
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to create user')
    });

    const apiKeyMutation = useMutation({
        mutationFn: generateApiKey,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['settings'] });
            alert('New API Key generated successfully');
        },
        onError: () => alert('Failed to generate API Key')
    });

    const updateUserMutation = useMutation({
        mutationFn: ({ id, data }: { id: string, data: any }) => updateUser(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to update user')
    });

    const deleteUserMutation = useMutation({
        mutationFn: deleteUser,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
            alert('User deleted successfully');
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to delete user')
    });

    const widgetMutation = useMutation({
        mutationFn: (data: any) => editingWidget ? updateWidget(editingWidget.id, data) : createWidget(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['widgets'] });
            setIsWidgetModalOpen(false);
            setEditingWidget(null);
            setWidgetFormData({ name: '', title: '', primaryColor: '#000000', logoUrl: '', enabled: true, courtId: '' });
            alert(editingWidget ? 'Widget updated' : 'Widget created');
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to save widget')
    });

    const deleteWidgetMutation = useMutation({
        mutationFn: deleteWidget,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['widgets'] });
            alert('Widget deleted');
        },
        onError: (err: any) => alert(err.response?.data?.error || 'Failed to delete widget')
    });

    const handleWidgetSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        widgetMutation.mutate(widgetFormData);
    };

    const openEditWidget = (w: any) => {
        setEditingWidget(w);
        setWidgetFormData({
            name: w.name,
            title: w.title || '',
            primaryColor: w.primaryColor || '#000000',
            logoUrl: w.logoUrl || '',
            enabled: w.enabled,
            courtId: w.courtId || ''
        });
        setIsWidgetModalOpen(true);
    };

    const handleDeleteWidget = (id: string) => {
        if (window.confirm('Delete this widget?')) {
            deleteWidgetMutation.mutate(id);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        mutation.mutate(formData);
    };

    const handleUserSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        userMutation.mutate(newUserData);
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleToggleStatus = (u: any) => {
        updateUserMutation.mutate({ id: u.id, data: { isActive: !u.isActive } });
    };

    const handleDeleteUser = (u: any) => {
        if (window.confirm(`Are you sure you want to delete ${u.name}? This action cannot be undone.`)) {
            deleteUserMutation.mutate(u.id);
        }
    };

    if (settingsLoading || usersLoading) return <div>Loading...</div>;

    return (
        <div className="max-w-4xl mx-auto pb-12">
            <h2 className="text-2xl font-bold mb-6">Settings</h2>

            {/* Tabs */}
            <div className="flex space-x-1 border-b mb-8">
                {['general', 'staff', 'developer', 'widgets'].map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab as any)}
                        className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 capitalize ${activeTab === tab
                            ? 'border-primary text-primary font-bold'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* General Tab */}
            {activeTab === 'general' && (
                <div className="bg-white p-6 rounded-lg shadow-sm border">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <h3 className="text-lg font-medium text-gray-900 mb-4">Platform Configuration</h3>

                            <div className="grid grid-cols-1 gap-6 max-w-xl">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Currency</label>
                                    <select
                                        value={formData.currency}
                                        onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                                        className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 bg-white"
                                    >
                                        {CURRENCIES.map((c) => (
                                            <option key={c.code} value={c.code}>
                                                {c.code} - {c.name} ({c.symbol})
                                            </option>
                                        ))}
                                    </select>
                                    <p className="text-xs text-gray-500 mt-1">This currency will be used for all court prices and bookings.</p>
                                </div>
                            </div>
                        </div>

                        <div className="border-t pt-4">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">Booking ID Configuration</h3>
                            <p className="text-sm text-gray-500 mb-4">
                                Configure how Booking IDs are generated. Example: If Prefix is "PPRO" and Sequence is "1000", the next booking will be "PPRO-1000".
                            </p>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">ID Prefix</label>
                                    <input
                                        type="text"
                                        value={formData.bookingPrefix}
                                        onChange={(e) => setFormData({ ...formData, bookingPrefix: e.target.value })}
                                        className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 uppercase"
                                        placeholder="e.g. BKG"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Next Sequence Number</label>
                                    <input
                                        type="number"
                                        value={formData.bookingSequence}
                                        onChange={(e) => setFormData({ ...formData, bookingSequence: e.target.value })}
                                        className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                                        placeholder="e.g. 1000"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end border-t pt-4">
                            <button
                                type="submit"
                                disabled={mutation.isPending}
                                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
                            >
                                {mutation.isPending ? 'Saving...' : 'Save Settings'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Staff Tab */}
            {activeTab === 'staff' && (
                <div>
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-medium">Employee Users & Access</h3>
                        <button
                            onClick={() => setIsUserModalOpen(true)}
                            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors"
                        >
                            <Plus size={18} />
                            Add Employee
                        </button>
                    </div>

                    <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Designation</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {users?.map((u: any) => (
                                    <tr key={u.id}>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="flex-shrink-0 h-10 w-10 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600 font-bold uppercase">
                                                    {u.name.charAt(0)}
                                                </div>
                                                <div className="ml-4">
                                                    <div className="text-sm font-medium text-gray-900">{u.name}</div>
                                                    <div className="text-sm text-gray-500">{u.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${u.role?.name === 'Admin' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                                                {u.role?.name}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {u.designation}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${u.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                                {u.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => handleToggleStatus(u)}
                                                    title={u.isActive ? 'Deactivate User' : 'Activate User'}
                                                    className={`p-1 rounded-md transition-colors ${u.isActive ? 'text-amber-600 hover:bg-amber-50' : 'text-green-600 hover:bg-green-50'}`}
                                                >
                                                    {u.isActive ? <UserX size={18} /> : <UserCheck size={18} />}
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteUser(u)}
                                                    title="Delete User"
                                                    className="p-1 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="mt-8 bg-indigo-50 border border-indigo-100 rounded-lg p-6">
                        <div className="flex items-start">
                            <Shield className="text-indigo-600 mt-1 mr-4" />
                            <div>
                                <h3 className="text-lg font-medium text-indigo-900 mb-1">Role-Based Access Control</h3>
                                <p className="text-sm text-indigo-700">
                                    Permissions are assigned based on roles. Admin roles have full access, while Manager, Receptionist, and Staff have granular permissions managed by the system.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Developer Tab */}
            {activeTab === 'developer' && (
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-lg shadow-sm border">
                        <div className="flex items-start mb-6">
                            <div className="bg-amber-50 p-3 rounded-lg mr-4">
                                <Key className="text-amber-600" />
                            </div>
                            <div>
                                <h3 className="text-lg font-medium">API Integration (n8n, CRM, etc.)</h3>
                                <p className="text-sm text-gray-500">
                                    Generate a long-lived JWT token to allow external tools to securely access your business data.
                                </p>
                            </div>
                        </div>

                        {settings?.apiKey ? (
                            <div className="space-y-4">
                                <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                                    <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Your Long-Lived API Key</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="password"
                                            readOnly
                                            value={settings.apiKey}
                                            className="flex-1 bg-white border rounded p-2 text-sm font-mono"
                                        />
                                        <button
                                            onClick={() => copyToClipboard(settings.apiKey)}
                                            className="flex items-center gap-2 px-4 py-2 bg-white border rounded hover:bg-gray-50 transition-colors"
                                        >
                                            {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                                            {copied ? 'Copied' : 'Copy'}
                                        </button>
                                    </div>
                                    <p className="text-xs text-red-500 mt-2">
                                        <b>Warning:</b> Keep this key secret. Anyone with this key has Admin access to your business.
                                    </p>
                                </div>
                                <div className="flex justify-between items-center">
                                    <p className="text-sm text-gray-500 italic">Key generated and saved to your system config.</p>
                                    <button
                                        onClick={() => apiKeyMutation.mutate()}
                                        className="text-sm text-blue-600 hover:underline"
                                    >
                                        Revoke & Generate New Key
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-8 border-2 border-dashed rounded-xl">
                                <p className="text-gray-500 mb-4">No API key generated yet.</p>
                                <button
                                    onClick={() => apiKeyMutation.mutate()}
                                    disabled={apiKeyMutation.isPending}
                                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {apiKeyMutation.isPending ? 'Generating...' : 'Generate API Key'}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="bg-blue-50 border border-blue-100 p-6 rounded-lg">
                        <div className="flex items-start gap-4">
                            <ExternalLink className="text-blue-600 flex-shrink-0" />
                            <div>
                                <h4 className="font-bold text-blue-900 mb-1">Developer Documentation</h4>
                                <p className="text-sm text-blue-800 mb-3">
                                    View our interactive API documentation to see all available endpoints and testing tools.
                                </p>
                                <a
                                    href={window.location.hostname === 'localhost' ? 'http://localhost:3000/api-docs' : 'https://api.whatsapp4padel.com/api-docs'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-block bg-blue-600 text-white px-4 py-1.5 rounded text-sm hover:bg-blue-700"
                                >
                                    Open API Docs
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Widgets Tab */}
            {activeTab === 'widgets' && (
                <div>
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-medium">Booking Widgets</h3>
                        <button
                            onClick={() => {
                                setEditingWidget(null);
                                setWidgetFormData({ name: '', title: '', primaryColor: '#000000', logoUrl: '', enabled: true, courtId: '' });
                                setIsWidgetModalOpen(true);
                            }}
                            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors"
                        >
                            <Plus size={18} />
                            Create Widget
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {widgetsLoading ? <p>Loading widgets...</p> : widgets?.map((w: any) => (
                            <div key={w.id} className="bg-white border rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-gray-100">
                                            <Layout className="text-gray-500" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900">{w.name}</h4>
                                            <div className="flex items-center gap-2 mt-1">
                                                <span className={`w-2 h-2 rounded-full ${w.enabled ? 'bg-green-500' : 'bg-gray-300'}`} />
                                                <span className="text-xs text-gray-500">{w.enabled ? 'Active' : 'Disabled'}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => openEditWidget(w)} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-gray-50 rounded">
                                            <Palette size={18} />
                                        </button>
                                        <button onClick={() => handleDeleteWidget(w.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-gray-50 rounded">
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    {w.title && <p className="text-sm text-gray-600">Title: "{w.title}"</p>}
                                    <div className="bg-gray-50 p-3 rounded text-xs font-mono break-all text-gray-500 flex justify-between items-center">
                                        <span>&lt;iframe src="{window.location.origin}/embed/{w.id}" ... &gt;&lt;/iframe&gt;</span>
                                        <button onClick={() => copyToClipboard(`<iframe src="${window.location.origin}/embed/${w.id}" width="100%" height="600" frameborder="0"></iframe>`)} title="Copy Embed Code">
                                            <Copy size={14} className="hover:text-black cursor-pointer" />
                                        </button>
                                    </div>
                                    <a href={`/embed/${w.id}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full py-2 border border-gray-300 rounded text-sm font-medium text-gray-700 hover:bg-gray-50">
                                        <Globe size={16} />
                                        Preview Widget
                                    </a>
                                </div>
                            </div>
                        ))}
                        {!widgetsLoading && widgets?.length === 0 && (
                            <div className="col-span-2 text-center py-12 text-gray-500 bg-gray-50 rounded-lg border border-dashed">
                                No widgets created yet. Create one to embed the booking form on your website.
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Widget Modal */}
            <Modal isOpen={isWidgetModalOpen} onClose={() => setIsWidgetModalOpen(false)} title={editingWidget ? 'Edit Widget' : 'Create Widget'}>
                <form onSubmit={handleWidgetSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Internal Name</label>
                        <input type="text" required value={widgetFormData.name} onChange={e => setWidgetFormData({ ...widgetFormData, name: e.target.value })} className="mt-1 block w-full border border-gray-300 rounded-md p-2" placeholder="e.g. Main Website" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Display Title</label>
                        <input type="text" value={widgetFormData.title} onChange={e => setWidgetFormData({ ...widgetFormData, title: e.target.value })} className="mt-1 block w-full border border-gray-300 rounded-md p-2" placeholder="Book Your Court" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Primary Color</label>
                        <div className="flex gap-2">
                            <input type="color" value={widgetFormData.primaryColor} onChange={e => setWidgetFormData({ ...widgetFormData, primaryColor: e.target.value })} className="h-10 w-20 p-1 border rounded" />
                            <input type="text" value={widgetFormData.primaryColor} onChange={e => setWidgetFormData({ ...widgetFormData, primaryColor: e.target.value })} className="flex-1 border border-gray-300 rounded-md p-2" />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Limit to Specific Court (Optional)</label>
                        <select
                            value={widgetFormData.courtId}
                            onChange={e => setWidgetFormData({ ...widgetFormData, courtId: e.target.value })}
                            className="mt-1 block w-full border border-gray-300 rounded-md p-2 bg-white"
                        >
                            <option value="">Show All Courts</option>
                            {courts?.map((c: any) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                        <p className="text-xs text-gray-500 mt-1">If selected, the widget will only show slots for this court.</p>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Logo URL (Optional)</label>
                        <input type="url" value={widgetFormData.logoUrl} onChange={e => setWidgetFormData({ ...widgetFormData, logoUrl: e.target.value })} className="mt-1 block w-full border border-gray-300 rounded-md p-2" placeholder="https://..." />
                    </div>
                    <div className="flex items-center gap-2">
                        <input type="checkbox" id="wEnabled" checked={widgetFormData.enabled} onChange={e => setWidgetFormData({ ...widgetFormData, enabled: e.target.checked })} className="h-4 w-4 text-indigo-600 rounded" />
                        <label htmlFor="wEnabled" className="text-sm font-medium text-gray-700">Enable Widget</label>
                    </div>
                    <div className="flex justify-end gap-3 pt-4 border-t">
                        <button type="button" onClick={() => setIsWidgetModalOpen(false)} className="px-4 py-2 border rounded hover:bg-gray-50">Cancel</button>
                        <button type="submit" disabled={widgetMutation.isPending} className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50">{widgetMutation.isPending ? 'Saving...' : 'Save Widget'}</button>
                    </div>
                </form>
            </Modal>

            {/* User Creation Modal */}
            <Modal
                isOpen={isUserModalOpen}
                onClose={() => setIsUserModalOpen(false)}
                title="Add New Employee"
            >
                <form onSubmit={handleUserSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Full Name</label>
                            <input
                                type="text"
                                required
                                value={newUserData.name}
                                onChange={(e) => setNewUserData({ ...newUserData, name: e.target.value })}
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Email Address</label>
                            <input
                                type="email"
                                required
                                value={newUserData.email}
                                onChange={(e) => setNewUserData({ ...newUserData, email: e.target.value })}
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Password</label>
                            <input
                                type="password"
                                required
                                value={newUserData.password}
                                onChange={(e) => setNewUserData({ ...newUserData, password: e.target.value })}
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Designation</label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Front Desk, Floor Manager"
                                value={newUserData.designation}
                                onChange={(e) => setNewUserData({ ...newUserData, designation: e.target.value })}
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">System Role</label>
                        <select
                            required
                            value={newUserData.roleId}
                            onChange={(e) => setNewUserData({ ...newUserData, roleId: e.target.value })}
                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 bg-white"
                        >
                            <option value="">Select a role</option>
                            {roles?.map((role: any) => (
                                <option key={role.id} value={role.id}>
                                    {role.name} - {role.description}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t">
                        <button
                            type="button"
                            onClick={() => setIsUserModalOpen(false)}
                            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={userMutation.isPending}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                        >
                            {userMutation.isPending ? 'Creating...' : 'Create Employee'}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default Settings;
