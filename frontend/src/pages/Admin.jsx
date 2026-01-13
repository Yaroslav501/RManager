import { useState, useEffect } from 'react'
import { getUsers, getAuditLogs, updateUser, deleteUser, deleteUserSchedules, getSettings, updateSettings } from '../services/api'

function ConfirmDialog({ isOpen, onConfirm, onCancel, title, message, danger }) {
    if (!isOpen) return null
    return (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onCancel}></div>
            <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full relative z-10">
                <div className="text-center mb-4">
                    <div className={`w-12 h-12 ${danger ? 'bg-red-100' : 'bg-blue-100'} rounded-full flex items-center justify-center mx-auto mb-3`}>
                        <svg className={`w-6 h-6 ${danger ? 'text-red-600' : 'text-blue-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h3 className="text-lg font-bold text-slate-800">{title}</h3>
                    <p className="text-slate-500 text-sm mt-1">{message}</p>
                </div>
                <div className="flex gap-3">
                    <button onClick={onCancel} className="flex-1 btn-secondary py-2.5">Отмена</button>
                    <button onClick={onConfirm} className={`flex-1 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'} text-white font-medium py-2.5 rounded-xl transition-colors`}>
                        Подтвердить
                    </button>
                </div>
            </div>
        </div>
    )
}

function EditLoginModal({ isOpen, user, onClose, onSave }) {
    const [login, setLogin] = useState('')
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (user) setLogin(user.login || '')
    }, [user])

    if (!isOpen || !user) return null

    const handleSave = async () => {
        if (!login.trim()) return
        setLoading(true)
        try {
            await onSave(login)
            onClose()
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose}></div>
            <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full relative z-10">
                <h3 className="text-lg font-bold text-slate-800 mb-4">Изменить логин</h3>
                <input
                    type="text"
                    className="input-field mb-4"
                    value={login}
                    onChange={e => setLogin(e.target.value)}
                    placeholder="Новый логин"
                />
                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 btn-secondary py-2.5">Отмена</button>
                    <button onClick={handleSave} disabled={loading} className="flex-1 btn-primary py-2.5">
                        {loading ? 'Сохранение...' : 'Сохранить'}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default function Admin() {
    const [users, setUsers] = useState([])
    const [auditLogs, setAuditLogs] = useState([])
    const [settings, setSettings] = useState({ max_wagons: 100, max_speed: 400, max_recur_count: 20 })
    const [activeTab, setActiveTab] = useState('users')
    const [confirmAction, setConfirmAction] = useState({ show: false, title: '', message: '', action: null, danger: false })
    const [editLogin, setEditLogin] = useState({ show: false, user: null })
    const [settingsSaving, setSettingsSaving] = useState(false)
    const [settingsSuccess, setSettingsSuccess] = useState('')

    useEffect(() => {
        fetchData()
    }, [activeTab])

    const fetchData = async () => {
        try {
            if (activeTab === 'users') {
                const res = await getUsers()
                setUsers(res.data)
            } else if (activeTab === 'audit') {
                const res = await getAuditLogs()
                setAuditLogs(res.data)
            } else if (activeTab === 'settings') {
                const res = await getSettings()
                setSettings(res.data)
            }
        } catch (err) {
            console.error(err)
        }
    }

    const handleRoleChange = async (userId, newRole) => {
        try {
            await updateUser(userId, { role: newRole })
            fetchData()
        } catch (err) {
            alert('Ошибка обновления роли')
        }
    }

    const handleDeleteSchedules = (user) => {
        setConfirmAction({
            show: true,
            title: 'Удалить все рейсы?',
            message: `Все рейсы пользователя «${user.login}» будут удалены`,
            danger: true,
            action: async () => {
                await deleteUserSchedules(user.id)
                fetchData()
            }
        })
    }

    const handleDeleteUser = (user) => {
        setConfirmAction({
            show: true,
            title: 'Удалить пользователя?',
            message: `Пользователь «${user.login}» будет удалён без возможности восстановления`,
            danger: true,
            action: async () => {
                await deleteUser(user.id)
                fetchData()
            }
        })
    }

    const handleEditLogin = (user) => {
        setEditLogin({ show: true, user })
    }

    const saveLogin = async (newLogin) => {
        await updateUser(editLogin.user.id, { login: newLogin })
        fetchData()
    }

    const executeAction = async () => {
        if (confirmAction.action) {
            try {
                await confirmAction.action()
            } catch (err) {
                alert('Ошибка выполнения действия')
            }
        }
        setConfirmAction({ show: false, title: '', message: '', action: null, danger: false })
    }

    const handleSaveSettings = async () => {
        setSettingsSaving(true)
        try {
            await updateSettings(settings)
            setSettingsSuccess('Настройки сохранены')
            setTimeout(() => setSettingsSuccess(''), 3000)
        } catch (err) {
            alert('Ошибка сохранения')
        } finally {
            setSettingsSaving(false)
        }
    }

    const actionNames = {
        CREATE: 'Создание',
        UPDATE: 'Изменение',
        DELETE: 'Удаление'
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold text-slate-800">Администрирование</h1>

                <div className="flex bg-white rounded-xl p-1 shadow-sm border border-slate-100">
                    <button
                        onClick={() => setActiveTab('users')}
                        className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'users' ? 'bg-slate-100 text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Пользователи
                    </button>
                    <button
                        onClick={() => setActiveTab('audit')}
                        className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'audit' ? 'bg-slate-100 text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Журнал аудита
                    </button>
                    <button
                        onClick={() => setActiveTab('settings')}
                        className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'settings' ? 'bg-slate-100 text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Настройки
                    </button>
                </div>
            </div>

            {activeTab === 'settings' ? (
                <div className="card-new">
                    <h2 className="text-xl font-bold text-slate-800 mb-6">Системные лимиты</h2>
                    {settingsSuccess && (
                        <div className="bg-green-50 text-green-700 px-4 py-3 rounded-xl text-sm font-medium border border-green-100 mb-4">
                            {settingsSuccess}
                        </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Макс. вагонов</label>
                            <input
                                type="number"
                                className="input-field"
                                value={settings.max_wagons}
                                onChange={e => setSettings({ ...settings, max_wagons: parseInt(e.target.value) || 0 })}
                                min="1"
                                max="1000"
                            />
                            <p className="text-xs text-slate-400 mt-1">Максимальное количество вагонов в поезде</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Макс. скорость (км/ч)</label>
                            <input
                                type="number"
                                className="input-field"
                                value={settings.max_speed}
                                onChange={e => setSettings({ ...settings, max_speed: parseInt(e.target.value) || 0 })}
                                min="10"
                                max="1000"
                            />
                            <p className="text-xs text-slate-400 mt-1">Максимальная скорость поезда</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">Макс. повторений</label>
                            <input
                                type="number"
                                className="input-field"
                                value={settings.max_recur_count}
                                onChange={e => setSettings({ ...settings, max_recur_count: parseInt(e.target.value) || 0 })}
                                min="1"
                                max="365"
                            />
                            <p className="text-xs text-slate-400 mt-1">Макс. количество повторяющихся рейсов</p>
                        </div>
                    </div>
                    <div className="mt-6">
                        <button onClick={handleSaveSettings} disabled={settingsSaving} className="btn-primary px-8">
                            {settingsSaving ? 'Сохранение...' : 'Сохранить настройки'}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="card-new">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-slate-100">
                                    {activeTab === 'users' ? (
                                        <>
                                            <th className="pb-4 px-4 text-sm font-medium text-slate-400">Пользователь</th>
                                            <th className="pb-4 px-4 text-sm font-medium text-slate-400">Роль</th>
                                            <th className="pb-4 px-4 text-sm font-medium text-slate-400">Дата регистрации</th>
                                            <th className="pb-4 px-4 text-sm font-medium text-slate-400">Действия</th>
                                        </>
                                    ) : (
                                        <>
                                            <th className="pb-4 px-4 text-sm font-medium text-slate-400">Действие</th>
                                            <th className="pb-4 px-4 text-sm font-medium text-slate-400">Пользователь</th>
                                            <th className="pb-4 px-4 text-sm font-medium text-slate-400">Объект</th>
                                            <th className="pb-4 px-4 text-sm font-medium text-slate-400">Время</th>
                                        </>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {activeTab === 'users' ? (
                                    users.map(user => (
                                        <tr key={user.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                                            <td className="py-4 px-4 font-medium text-slate-800">{user.login}</td>
                                            <td className="py-4 px-4">
                                                <select
                                                    value={user.role}
                                                    onChange={(e) => handleRoleChange(user.id, e.target.value)}
                                                    className="bg-slate-100 border-none rounded-lg text-xs py-1 px-3 font-medium text-slate-600 focus:ring-2 focus:ring-primary-500/20"
                                                >
                                                    <option value="Admin">Администратор</option>
                                                    <option value="Carrier">Перевозчик</option>
                                                    <option value="Company">Компания</option>
                                                    <option value="Viewer">Наблюдатель</option>
                                                </select>
                                            </td>
                                            <td className="py-4 px-4 text-slate-400">
                                                {new Date(user.created_at).toLocaleDateString('ru-RU')}
                                            </td>
                                            <td className="py-4 px-4">
                                                <div className="flex gap-1">
                                                    <button onClick={() => handleEditLogin(user)} title="Изменить логин" className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                                    </button>
                                                    <button onClick={() => handleDeleteSchedules(user)} title="Удалить все рейсы" className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors">
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                                                    </button>
                                                    <button onClick={() => handleDeleteUser(user)} title="Удалить пользователя" className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    auditLogs.map(log => (
                                        <tr key={log.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                                            <td className="py-4 px-4">
                                                <span className={`inline-block px-2 py-1 rounded text-xs font-bold ${log.action === 'CREATE' ? 'bg-green-100 text-green-700' : log.action === 'UPDATE' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}`}>
                                                    {actionNames[log.action] || log.action}
                                                </span>
                                            </td>
                                            <td className="py-4 px-4 text-slate-600">{log.user?.login}</td>
                                            <td className="py-4 px-4 font-medium text-slate-800">{log.entity} #{log.entity_id}</td>
                                            <td className="py-4 px-4 text-slate-400">{new Date(log.timestamp).toLocaleString('ru-RU')}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <ConfirmDialog
                isOpen={confirmAction.show}
                title={confirmAction.title}
                message={confirmAction.message}
                danger={confirmAction.danger}
                onCancel={() => setConfirmAction({ show: false, title: '', message: '', action: null, danger: false })}
                onConfirm={executeAction}
            />

            <EditLoginModal
                isOpen={editLogin.show}
                user={editLogin.user}
                onClose={() => setEditLogin({ show: false, user: null })}
                onSave={saveLogin}
            />
        </div>
    )
}
