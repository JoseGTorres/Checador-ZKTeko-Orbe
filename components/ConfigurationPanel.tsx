import React from 'react';
import { Configuration } from '../types';

interface ConfigurationPanelProps {
    config: Configuration;
    setConfig: React.Dispatch<React.SetStateAction<Configuration>>;
}

const ConfigurationPanel: React.FC<ConfigurationPanelProps> = ({ config, setConfig }) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, type } = e.target;
        setConfig(prevConfig => ({
            ...prevConfig,
            [name]: type === 'number' ? parseInt(value, 10) : value,
        }));
    };

    return (
        <div className="bg-slate-800/50 p-6 rounded-xl border border-slate-700">
            <h2 className="text-lg font-bold text-white mb-4">1. Configuración de Horarios</h2>
            <div className="space-y-4">
                <div>
                    <label htmlFor="entryTime" className="block text-sm font-medium text-slate-400 mb-1">Hora de Entrada</label>
                    <input
                        type="time"
                        id="entryTime"
                        name="entryTime"
                        value={config.entryTime}
                        onChange={handleChange}
                        className="w-full bg-slate-700 border border-slate-600 rounded-md px-3 py-2 text-white focus:ring-indigo-500 focus:border-indigo-500"
                    />
                </div>
                <div>
                    <label htmlFor="exitTime" className="block text-sm font-medium text-slate-400 mb-1">Hora de Salida (L-J)</label>
                    <input
                        type="time"
                        id="exitTime"
                        name="exitTime"
                        value={config.exitTime}
                        onChange={handleChange}
                        className="w-full bg-slate-700 border border-slate-600 rounded-md px-3 py-2 text-white focus:ring-indigo-500 focus:border-indigo-500"
                    />
                </div>
                 <div>
                    <label htmlFor="exitTimeFriday" className="block text-sm font-medium text-slate-400 mb-1">Hora de Salida (V)</label>
                    <input
                        type="time"
                        id="exitTimeFriday"
                        name="exitTimeFriday"
                        value={config.exitTimeFriday}
                        onChange={handleChange}
                        className="w-full bg-slate-700 border border-slate-600 rounded-md px-3 py-2 text-white focus:ring-indigo-500 focus:border-indigo-500"
                    />
                </div>
            </div>
        </div>
    );
};

export default ConfigurationPanel;