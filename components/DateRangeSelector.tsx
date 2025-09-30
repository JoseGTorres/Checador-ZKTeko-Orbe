
import React, { useState, useEffect } from 'react';
import { Holiday } from '../types';

interface DateRangeSelectorProps {
    startDate: string;
    setStartDate: (date: string) => void;
    endDate: string;
    setEndDate: (date: string) => void;
    holidays: Holiday[];
    onAddHoliday: (holiday: Holiday) => void;
    onRemoveHoliday: (date: string) => void;
}

const formatDate = (date: Date): string => date.toISOString().split('T')[0];

const DateRangeSelector: React.FC<DateRangeSelectorProps> = ({ startDate, setStartDate, endDate, setEndDate, holidays, onAddHoliday, onRemoveHoliday }) => {
    const [selectedMonth, setSelectedMonth] = useState('');

    const [holidayDate, setHolidayDate] = useState('');
    const [holidayReason, setHolidayReason] = useState('');

    const handleAddHoliday = () => {
        if (holidayDate && holidayReason.trim() && !holidays.some(h => h.date === holidayDate)) {
            onAddHoliday({ date: holidayDate, reason: holidayReason.trim() });
            setHolidayDate('');
            setHolidayReason('');
        }
    };


    useEffect(() => {
        const now = new Date();
        const year = now.getFullYear();
        const month = (now.getMonth() + 1).toString().padStart(2, '0');
        setSelectedMonth(`${year}-${month}`);
    }, []);

    const handleFortnightSelection = (fortnight: 'first' | 'second') => {
        if (!selectedMonth) return;

        const [year, month] = selectedMonth.split('-').map(Number);
        const monthIndex = month - 1; // JS months are 0-indexed

        let newStartDate: Date;
        let newEndDate: Date;

        if (fortnight === 'first') {
            newStartDate = new Date(year, monthIndex, 1);
            newEndDate = new Date(year, monthIndex, 15);
        } else { // 'second'
            newStartDate = new Date(year, monthIndex, 16);
            // Get the last day of the month by going to the next month and getting day 0
            newEndDate = new Date(year, monthIndex + 1, 0);
        }
        
        setStartDate(formatDate(newStartDate));
        setEndDate(formatDate(newEndDate));
    };

    const inputClasses = "input-field";

    return (
        <div className="glass-panel p-6">
            <h2 className="text-lg font-bold mb-4">1. Seleccionar Periodo</h2>
            
            <div className="space-y-4">
                <label htmlFor="month-selector" className="block text-sm font-medium mb-1" style={{color: 'var(--color-text-secondary)'}}>Selección Rápida por Quincena</label>
                <input
                    type="month"
                    id="month-selector"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className={inputClasses}
                />
                <div className="grid grid-cols-2 gap-2">
                    <button
                        onClick={() => handleFortnightSelection('first')}
                        className="w-full btn btn-secondary text-sm"
                    >
                        1ra Quincena
                    </button>
                    <button
                        onClick={() => handleFortnightSelection('second')}
                        className="w-full btn btn-secondary text-sm"
                    >
                        2da Quincena
                    </button>
                </div>
            </div>

            <div className="space-y-4 mt-4 pt-4" style={{borderColor: 'var(--color-panel-border)', borderTopWidth: '1px'}}>
                <h3 className="text-sm font-medium -mt-2 mb-2" style={{color: 'var(--color-text-secondary)'}}>O selecciona un rango personalizado</h3>
                <div>
                    <label htmlFor="startDate" className="block text-sm font-medium mb-1" style={{color: 'var(--color-text-secondary)'}}>Fecha Inicial</label>
                    <input
                        type="date"
                        id="startDate"
                        name="startDate"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className={inputClasses}
                    />
                </div>
                <div>
                    <label htmlFor="endDate" className="block text-sm font-medium mb-1" style={{color: 'var(--color-text-secondary)'}}>Fecha Final</label>
                    <input
                        type="date"
                        id="endDate"
                        name="endDate"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className={inputClasses}
                    />
                </div>
            </div>

            {/* Holiday Justification Section */}
             <div className="mt-6 pt-6" style={{borderColor: 'var(--color-panel-border)', borderTopWidth: '1px'}}>
                <h3 className="text-md font-bold mb-4">Justificar Días Festivos (Opcional)</h3>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                    <div>
                        <label htmlFor="holiday-date" className="block text-sm font-medium mb-1" style={{color: 'var(--color-text-secondary)'}}>Fecha</label>
                        <input type="date" id="holiday-date" value={holidayDate} onChange={e => setHolidayDate(e.target.value)} className={inputClasses} />
                    </div>
                    <div>
                        <label htmlFor="holiday-reason" className="block text-sm font-medium mb-1" style={{color: 'var(--color-text-secondary)'}}>Motivo</label>
                        <input type="text" id="holiday-reason" value={holidayReason} onChange={e => setHolidayReason(e.target.value)} placeholder="Ej: Aniversario" className={inputClasses} />
                    </div>
                    <div className="sm:col-span-2">
                         <button 
                            onClick={handleAddHoliday} 
                            disabled={!holidayDate || !holidayReason.trim()}
                            className="w-full btn btn-action text-sm"
                        >
                            Agregar Día Festivo
                        </button>
                    </div>
                </div>

                {holidays.length > 0 && (
                     <div className="mt-4 pt-4" style={{borderColor: 'var(--color-input-bg)', borderTopWidth: '1px'}}>
                        <h3 className="font-semibold text-sm mb-2" style={{color: 'var(--color-text-primary)'}}>Días festivos agregados:</h3>
                        <ul className="space-y-2 max-h-24 overflow-y-auto scrollbar-thin pr-2">
                            {holidays.map(holiday => (
                                <li key={holiday.date} className="flex items-center justify-between text-sm p-2 rounded-md animate-fade-in" style={{backgroundColor: 'var(--color-input-bg)'}}>
                                    <div>
                                        <span className="font-semibold">{new Date(holiday.date + 'T00:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
                                        <span style={{color: 'var(--color-text-secondary)'}}> - {holiday.reason}</span>
                                    </div>
                                    <button onClick={() => onRemoveHoliday(holiday.date)} className="text-red-400 hover:text-red-300 font-bold text-xl px-2 leading-none" aria-label={`Remover ${holiday.reason}`}>
                                        &times;
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DateRangeSelector;