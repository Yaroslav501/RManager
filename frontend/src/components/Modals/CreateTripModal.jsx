import { useState, useEffect, useMemo } from 'react'
import Modal from '../common/Modal'
import { createSchedule, getStations } from '../../services/api'
import DatePicker from '../Calendar/DatePicker'

const emptySegment = () => ({
    from_station_id: '', to_station_id: '',
    departure_date: '', departure_time: '12:00',
    arrival_date: '', arrival_time: '14:00', track_number: 1
})

export default function CreateTripModal({ isOpen, onClose, trains, onSuccess }) {
    const [stations, setStations] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [segments, setSegments] = useState([emptySegment()])
    const [formData, setFormData] = useState({
        train_id: '', recurrence: 'none', recur_count: 0, custom_days: '', unlimited: false
    })

    const hasUnsavedChanges = useMemo(() => formData.train_id || segments[0].from_station_id || segments[0].departure_date, [formData, segments])

    const typeLabels = { Cargo: 'Грузовой', Service: 'Служебный', Passager: 'Пассажирский' }

    useEffect(() => {
        if (isOpen) {
            fetchStations()
            setError('')
            setSegments([emptySegment()])
            setFormData({ train_id: '', recurrence: 'none', recur_count: 0, custom_days: '', unlimited: false })
        }
    }, [isOpen])

    const fetchStations = async () => {
        try { const res = await getStations(); setStations(res.data || []) } catch (err) { console.error(err) }
    }

    const handleChange = (field, value) => setFormData(prev => ({ ...prev, [field]: value }))

    const updateSegment = (index, field, value) => {
        const newSegments = [...segments]
        newSegments[index] = { ...newSegments[index], [field]: value }
        if (field === 'to_station_id' && index < segments.length - 1) {
            newSegments[index + 1] = { ...newSegments[index + 1], from_station_id: value }
        }
        setSegments(newSegments)
    }

    const addSegment = () => {
        const lastSeg = segments[segments.length - 1]
        setSegments([...segments, {
            ...emptySegment(),
            from_station_id: lastSeg.to_station_id,
            departure_date: lastSeg.arrival_date,
            departure_time: lastSeg.arrival_time
        }])
    }

    const removeSegment = (index) => {
        if (segments.length > 1) {
            setSegments(segments.filter((_, i) => i !== index))
        }
    }

    const getFilteredStations = (excludeId) => stations.filter(s => s.id != excludeId)

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        if (!formData.train_id) { setError('Выберите поезд'); return }

        for (let i = 0; i < segments.length; i++) {
            const seg = segments[i]
            if (!seg.departure_date || !seg.arrival_date) { setError(`Сегмент ${i + 1}: укажите даты`); return }
            if (seg.from_station_id && seg.to_station_id && seg.from_station_id === seg.to_station_id) {
                setError(`Сегмент ${i + 1}: станции должны отличаться`); return
            }
            const dep = new Date(`${seg.departure_date}T${seg.departure_time}`)
            const arr = new Date(`${seg.arrival_date}T${seg.arrival_time}`)
            if (arr <= dep) { setError(`Сегмент ${i + 1}: время прибытия должно быть позже отправления`); return }
            if (i > 0) {
                const prevArr = new Date(`${segments[i - 1].arrival_date}T${segments[i - 1].arrival_time}`)
                if (dep < prevArr) { setError(`Сегмент ${i + 1}: отправление раньше прибытия предыдущего`); return }
            }
        }

        setLoading(true)
        try {
            let recurrence = formData.recurrence
            if (formData.recurrence === 'custom') recurrence = `custom:${formData.custom_days}`

            let parentId = null
            for (let i = 0; i < segments.length; i++) {
                const seg = segments[i]
                const dep = new Date(`${seg.departure_date}T${seg.departure_time}`)
                const arr = new Date(`${seg.arrival_date}T${seg.arrival_time}`)

                const result = await createSchedule({
                    train_id: parseInt(formData.train_id),
                    track_number: parseInt(seg.track_number),
                    departure_time: dep.toISOString(),
                    arrival_time: arr.toISOString(),
                    from_station_id: seg.from_station_id ? parseInt(seg.from_station_id) : null,
                    to_station_id: seg.to_station_id ? parseInt(seg.to_station_id) : null,
                    recurrence: i === 0 ? recurrence : 'none',
                    recur_count: i === 0 ? (formData.unlimited ? 999 : parseInt(formData.recur_count) || 0) : 0,
                    parent_id: parentId,
                    status: 'Scheduled'
                })
                if (i === 0) parentId = result.data.id
            }
            onSuccess(); onClose()
        } catch (err) {
            setError(err.response?.data?.error || 'Ошибка создания рейса')
        } finally { setLoading(false) }
    }

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={segments.length > 1 ? `Создание рейса (${segments.length} сегментов)` : "Создание рейса"} confirmClose={true} hasUnsavedChanges={hasUnsavedChanges}>
            <form onSubmit={handleSubmit} className="space-y-4">
                {error && <div className="bg-red-50 text-red-600 px-4 py-3 rounded-xl text-sm font-medium border border-red-100">{error}</div>}

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Поезд *</label>
                    <select className="input-field" value={formData.train_id} onChange={e => handleChange('train_id', e.target.value)} required>
                        <option value="">Выберите...</option>
                        {trains.map(t => <option key={t.id} value={t.id}>{t.number} ({typeLabels[t.type] || t.type})</option>)}
                    </select>
                </div>

                {segments.map((seg, idx) => (
                    <div key={idx} className={`p-4 rounded-xl ${segments.length > 1 ? 'bg-slate-50 border border-slate-100' : ''}`}>
                        {segments.length > 1 && (
                            <div className="flex justify-between items-center mb-3">
                                <span className="text-sm font-bold text-slate-700">Сегмент {idx + 1}</span>
                                <button type="button" onClick={() => removeSegment(idx)} className="text-red-500 hover:text-red-700 text-sm">
                                    Удалить
                                </button>
                            </div>
                        )}
                        <div className="grid grid-cols-2 gap-4 mb-3">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Откуда</label>
                                <select className="input-field" value={seg.from_station_id} onChange={e => updateSegment(idx, 'from_station_id', e.target.value)} disabled={idx > 0}>
                                    <option value="">--</option>
                                    {stations.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Куда</label>
                                <select className="input-field" value={seg.to_station_id} onChange={e => updateSegment(idx, 'to_station_id', e.target.value)}>
                                    <option value="">--</option>
                                    {getFilteredStations(seg.from_station_id).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                </select>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4 mb-3">
                            <div><label className="block text-sm font-medium text-slate-700 mb-1">Дата отправления *</label><DatePicker value={seg.departure_date} onChange={val => updateSegment(idx, 'departure_date', val)} /></div>
                            <div><label className="block text-sm font-medium text-slate-700 mb-1">Время</label><input type="time" className="input-field" value={seg.departure_time} onChange={e => updateSegment(idx, 'departure_time', e.target.value)} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4 mb-3">
                            <div><label className="block text-sm font-medium text-slate-700 mb-1">Дата прибытия *</label><DatePicker value={seg.arrival_date} onChange={val => updateSegment(idx, 'arrival_date', val)} /></div>
                            <div><label className="block text-sm font-medium text-slate-700 mb-1">Время</label><input type="time" className="input-field" value={seg.arrival_time} onChange={e => updateSegment(idx, 'arrival_time', e.target.value)} /></div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Путь</label>
                            <input type="number" className="input-field" min="1" value={seg.track_number} onChange={e => updateSegment(idx, 'track_number', e.target.value)} />
                        </div>
                    </div>
                ))}

                <button type="button" onClick={addSegment} className="w-full btn-secondary flex items-center justify-center gap-2 text-sm">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    Добавить пересадку
                </button>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Периодичность</label>
                        <select className="input-field" value={formData.recurrence} onChange={e => handleChange('recurrence', e.target.value)}>
                            <option value="none">Разовый</option>
                            <option value="daily">Ежедневно</option>
                            <option value="weekly">Еженедельно</option>
                            <option value="monthly">Ежемесячно</option>
                            <option value="custom">Другое</option>
                        </select>
                    </div>
                </div>

                {formData.recurrence === 'custom' && (
                    <div><label className="block text-sm font-medium text-slate-700 mb-1">Дни (через запятую)</label><input type="text" className="input-field" placeholder="1,15,28" value={formData.custom_days} onChange={e => handleChange('custom_days', e.target.value)} /></div>
                )}

                {formData.recurrence !== 'none' && (
                    <div className="flex items-center gap-4">
                        <div className="flex-1"><label className="block text-sm font-medium text-slate-700 mb-1">Кол-во повторений</label><input type="number" className="input-field" min="1" max="365" disabled={formData.unlimited} value={formData.recur_count} onChange={e => handleChange('recur_count', e.target.value)} /></div>
                        <label className="flex items-center gap-2 cursor-pointer mt-6"><input type="checkbox" checked={formData.unlimited} onChange={e => handleChange('unlimited', e.target.checked)} className="w-4 h-4 rounded border-slate-300" /><span className="text-sm text-slate-600">Бессрочно</span></label>
                    </div>
                )}

                <div className="pt-4 flex gap-3">
                    <button type="button" onClick={onClose} className="flex-1 btn-secondary">Отмена</button>
                    <button type="submit" disabled={loading} className="flex-1 btn-primary">{loading ? 'Создание...' : 'Создать'}</button>
                </div>
            </form>
        </Modal>
    )
}
