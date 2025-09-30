
import React, { useState, useMemo } from 'react';
import { ProcessedData, EmployeeData, IncidentSummaryEntry } from '../types';
import { CheckCircleIcon, XCircleIcon, ClockIcon, ExclamationTriangleIcon, ArrowRightOnRectangleIcon, MinusCircleIcon, ArrowLeftOnRectangleIcon } from './Icons';

type Tab = 'summary' | 'details' | 'incidents';

interface ResultsDisplayProps {
    data: ProcessedData;
    onJustify: (incidentId: string, reason: string) => void;
    onUnjustify: (incidentId: string) => void;
    onJustifyMultiple: (incidentIds: string[], reason: string) => void;
}

const JustificationModal: React.FC<{
    incident: IncidentSummaryEntry;
    onClose: () => void;
    onConfirm: (incidentId: string, reason: string) => void;
}> = ({ incident, onClose, onConfirm }) => {
    const [reason, setReason] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (reason.trim()) {
            onConfirm(incident.id, reason.trim());
        }
    };

    return (
        <div 
            className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fade-in"
            aria-labelledby="modal-title"
            role="dialog"
            aria-modal="true"
        >
            <div 
                className="glass-panel p-6 w-full max-w-md"
                // This is to prevent closing the modal when clicking inside it
                onClick={(e) => e.stopPropagation()} 
            >
                <form onSubmit={handleSubmit}>
                    <h3 id="modal-title" className="text-lg font-bold mb-2">Justificar Incidencia</h3>
                    <p className="text-sm mb-1" style={{color: 'var(--color-text-secondary)'}}>Empleado: <span className="font-semibold" style={{color: 'var(--color-text-primary)'}}>{incident.employee}</span></p>
                    <p className="text-sm mb-4" style={{color: 'var(--color-text-secondary)'}}>Fecha: <span className="font-semibold" style={{color: 'var(--color-text-primary)'}}>{incident.date}</span> - Tipo: <span className="font-semibold" style={{color: 'var(--color-text-primary)'}}>{incident.incidentType}</span></p>
                    
                    <div>
                        <label htmlFor="justification-reason" className="block text-sm font-medium mb-1" style={{color: 'var(--color-text-primary)'}}>
                            Motivo de la Justificación
                        </label>
                        <textarea
                            id="justification-reason"
                            rows={3}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="input-field"
                            placeholder="Ej: Cita médica, problema de transporte, etc."
                            required
                            aria-required="true"
                        />
                    </div>

                    <div className="mt-6 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary text-sm"
                        >
                            Cancelar
                        </button>
                         <button
                            type="submit"
                            disabled={!reason.trim()}
                            className="btn btn-action text-sm"
                        >
                            Confirmar Justificación
                        </button>
                    </div>
                </form>
            </div>
             {/* This is to allow closing the modal when clicking outside */}
            <div className="fixed inset-0 -z-10" onClick={onClose}></div>
        </div>
    );
};


const MultiJustificationModal: React.FC<{
    count: number;
    onClose: () => void;
    onConfirm: (reason: string) => void;
}> = ({ count, onClose, onConfirm }) => {
    const [reason, setReason] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (reason.trim()) {
            onConfirm(reason.trim());
        }
    };

    return (
        <div 
            className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fade-in"
            aria-labelledby="modal-title-multi"
            role="dialog"
            aria-modal="true"
        >
            <div 
                className="glass-panel p-6 w-full max-w-md"
                onClick={(e) => e.stopPropagation()} 
            >
                <form onSubmit={handleSubmit}>
                    <h3 id="modal-title-multi" className="text-lg font-bold mb-2">Justificar Múltiples Incidencias</h3>
                    <p className="text-sm mb-4" style={{color: 'var(--color-text-secondary)'}}>
                        Se aplicará la misma justificación a <span className="font-semibold" style={{color: 'var(--color-text-primary)'}}>{count}</span> incidencia(s) seleccionada(s).
                    </p>
                    
                    <div>
                        <label htmlFor="justification-reason-multi" className="block text-sm font-medium mb-1" style={{color: 'var(--color-text-primary)'}}>
                            Motivo de la Justificación
                        </label>
                        <textarea
                            id="justification-reason-multi"
                            rows={3}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="input-field"
                            placeholder="Ej: Vacaciones, incapacidad médica, etc."
                            required
                            aria-required="true"
                        />
                    </div>

                    <div className="mt-6 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary text-sm"
                        >
                            Cancelar
                        </button>
                         <button
                            type="submit"
                            disabled={!reason.trim()}
                            className="btn btn-action text-sm"
                        >
                            Confirmar Justificación
                        </button>
                    </div>
                </form>
            </div>
            <div className="fixed inset-0 -z-10" onClick={onClose}></div>
        </div>
    );
};


const ResultsDisplay: React.FC<ResultsDisplayProps> = ({ data, onJustify, onUnjustify, onJustifyMultiple }) => {
    const [activeTab, setActiveTab] = useState<Tab>('summary');
    const [employeeFilter, setEmployeeFilter] = useState<string>('');
    const [incidentFilter, setIncidentFilter] = useState<string>('');
    const [expandedView, setExpandedView] = useState<{ employee: string; title: string } | null>(null);
    const [justificationTarget, setJustificationTarget] = useState<IncidentSummaryEntry | null>(null);
    const [selectedIncidents, setSelectedIncidents] = useState<Set<string>>(new Set());
    const [isMultiJustifyModalOpen, setIsMultiJustifyModalOpen] = useState(false);
    
    const handleTabChange = (tabId: Tab) => {
        if (tabId !== 'incidents') {
            setIncidentFilter('');
        }
        setExpandedView(null);
        setActiveTab(tabId);
    };

    const handleOpenJustifyModal = (incident: IncidentSummaryEntry) => {
        setJustificationTarget(incident);
    };
    
    const handleConfirmJustification = (incidentId: string, reason: string) => {
        onJustify(incidentId, reason);
        setJustificationTarget(null);
    };

    const handleConfirmMultiJustification = (reason: string) => {
        onJustifyMultiple(Array.from(selectedIncidents), reason);
        setIsMultiJustifyModalOpen(false);
        setSelectedIncidents(new Set());
    };

    const handleToggleSelection = (incidentId: string) => {
        setSelectedIncidents(prev => {
            const newSet = new Set(prev);
            if (newSet.has(incidentId)) {
                newSet.delete(incidentId);
            } else {
                newSet.add(incidentId);
            }
            return newSet;
        });
    };

    const handleUnjustifyClick = (incidentId: string) => {
        onUnjustify(incidentId);
    };


    const handleCardClick = (employeeName: string, title: string) => {
        if (expandedView?.employee === employeeName && expandedView?.title === title) {
            setExpandedView(null);
        } else {
            setExpandedView({ employee: employeeName, title });
        }
    };

    const uniqueIncidentTypes = useMemo(() =>
        Array.from(new Set(data.incidentSummary.map(i => i.incidentType))).sort(),
        [data.incidentSummary]
    );

    const filteredEmployees = useMemo(() =>
        Object.values(data.employees).filter(emp =>
            emp.name.toLowerCase().includes(employeeFilter.toLowerCase())
        ),
        [data.employees, employeeFilter]
    );

    const filteredDetailedLog = useMemo(() =>
        data.detailedLog.filter(log =>
            log.employee.toLowerCase().includes(employeeFilter.toLowerCase())
        ),
        [data.detailedLog, employeeFilter]
    );

    const filteredIncidents = useMemo(() =>
        data.incidentSummary.filter(inc =>
            inc.employee.toLowerCase().includes(employeeFilter.toLowerCase()) &&
            (incidentFilter === '' || inc.incidentType === incidentFilter)
        ),
        [data.incidentSummary, employeeFilter, incidentFilter]
    );

    const handleToggleSelectAll = () => {
        const justifiableFilteredIds = filteredIncidents
            .filter(inc => isJustifiableIncident(inc) && !inc.justified)
            .map(inc => inc.id);
    
        const allFilteredSelected = justifiableFilteredIds.length > 0 && justifiableFilteredIds.every(id => selectedIncidents.has(id));
    
        setSelectedIncidents(prev => {
            const newSet = new Set(prev);
            if (allFilteredSelected) {
                justifiableFilteredIds.forEach(id => newSet.delete(id));
            } else {
                justifiableFilteredIds.forEach(id => newSet.add(id));
            }
            return newSet;
        });
    };

    const handleToggleSelectAllInView = (incidentsToToggle: IncidentSummaryEntry[]) => {
        const justifiableIdsInView = incidentsToToggle
            .filter(inc => isJustifiableIncident(inc) && !inc.justified)
            .map(inc => inc.id);

        const allInViewAreSelected = justifiableIdsInView.length > 0 && justifiableIdsInView.every(id => selectedIncidents.has(id));

        setSelectedIncidents(prev => {
            const newSet = new Set(prev);
            if (allInViewAreSelected) {
                justifiableIdsInView.forEach(id => newSet.delete(id));
            } else {
                justifiableIdsInView.forEach(id => newSet.add(id));
            }
            return newSet;
        });
    };


    const renderTabContent = () => {
        const noResults = <div className="text-center py-10" style={{color: 'var(--color-text-muted)'}}>No se encontraron resultados que coincidan con los filtros.</div>;

        switch (activeTab) {
            case 'summary':
                return filteredEmployees.length > 0 ? <SummaryView 
                    employees={filteredEmployees} 
                    allIncidents={data.incidentSummary} 
                    expandedView={expandedView}
                    onCardClick={handleCardClick}
                    onCloseExpanded={() => setExpandedView(null)}
                    onOpenJustifyModal={handleOpenJustifyModal}
                    onUnjustify={handleUnjustifyClick}
                    selectedIncidents={selectedIncidents}
                    onToggleSelection={handleToggleSelection}
                    onOpenMultiJustifyModal={() => setIsMultiJustifyModalOpen(true)}
                    onToggleSelectAllInView={handleToggleSelectAllInView}
                    /> : noResults;
            case 'details':
                 return filteredDetailedLog.length > 0 ? <DetailedLogView log={filteredDetailedLog} /> : noResults;
            case 'incidents':
                return filteredIncidents.length > 0 ? <IncidentsView 
                    incidents={filteredIncidents} 
                    onOpenJustifyModal={handleOpenJustifyModal} 
                    onUnjustify={handleUnjustifyClick}
                    selectedIncidents={selectedIncidents}
                    onToggleSelection={handleToggleSelection}
                    onToggleSelectAll={handleToggleSelectAll}
                /> : noResults;
            default:
                return null;
        }
    };
    
    const TabButton: React.FC<{tabId: Tab, children: React.ReactNode}> = ({ tabId, children }) => (
        <button
            onClick={() => handleTabChange(tabId)}
            className={`whitespace-nowrap py-3 px-1 font-medium text-sm transition-colors ${
                activeTab === tabId ? 'tab-active' : 'tab-inactive'
            }`}
        >
            {children}
        </button>
    );

    return (
        <div>
            {justificationTarget && (
                <JustificationModal
                    incident={justificationTarget}
                    onClose={() => setJustificationTarget(null)}
                    onConfirm={handleConfirmJustification}
                />
            )}
            {isMultiJustifyModalOpen && (
                <MultiJustificationModal
                    count={selectedIncidents.size}
                    onClose={() => setIsMultiJustifyModalOpen(false)}
                    onConfirm={handleConfirmMultiJustification}
                />
            )}
            <div className="mb-4" style={{borderColor: 'var(--color-panel-border)', borderBottomWidth: '1px'}}>
                <nav className="-mb-px flex space-x-4" aria-label="Tabs">
                    <TabButton tabId="summary">Resumen por Empleado</TabButton>
                    <TabButton tabId="details">Detalle de Checadas</TabButton>
                    <TabButton tabId="incidents">Resumen de Incidencias</TabButton>
                </nav>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="flex-grow">
                    <label htmlFor="employee-filter" className="sr-only">Filtrar por Empleado</label>
                    <input
                        id="employee-filter"
                        type="text"
                        placeholder="Buscar por nombre de empleado..."
                        value={employeeFilter}
                        onChange={(e) => setEmployeeFilter(e.target.value)}
                        className="input-field"
                        aria-label="Filter by employee name"
                    />
                </div>
                {activeTab === 'incidents' && (
                    <div className="flex flex-col sm:flex-row gap-4 sm:flex-grow-0">
                         <div className="flex-grow sm:max-w-xs">
                            <label htmlFor="incident-filter" className="sr-only">Filtrar por Incidencia</label>
                            <select
                                id="incident-filter"
                                value={incidentFilter}
                                onChange={(e) => setIncidentFilter(e.target.value)}
                                className="input-field"
                                aria-label="Filter by incident type"
                            >
                                <option value="">Todas las incidencias</option>
                                {uniqueIncidentTypes.map(type => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>
                        {selectedIncidents.size > 0 && (
                            <button
                                onClick={() => setIsMultiJustifyModalOpen(true)}
                                className="flex-shrink-0 btn btn-action text-sm animate-fade-in"
                            >
                                Justificar ({selectedIncidents.size})
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="overflow-auto max-h-[55vh] scrollbar-thin pr-2">
                {renderTabContent()}
            </div>
        </div>
    );
};


const Table: React.FC<{headers: (string | React.ReactNode)[], children: React.ReactNode}> = ({headers, children}) => (
     <div className="overflow-x-auto">
      <table className="min-w-full" style={{borderCollapse: 'separate', borderSpacing: 0}}>
          <thead style={{backgroundColor: 'var(--color-input-bg)'}}>
              <tr>
                  {headers.map((header, index) => (
                      <th key={index} scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{color: 'var(--color-text-secondary)'}}>
                          {header}
                      </th>
                  ))}
              </tr>
          </thead>
          <tbody className="divide-y" style={{borderColor: 'var(--color-panel-border)'}}>
              {children}
          </tbody>
      </table>
    </div>
);

// --- New StatCard Component ---
interface StatCardProps {
    label: string;
    count: number;
    totalCount: number;
    icon: React.ReactNode;
    colorClasses: string;
    onClick: () => void;
    isActive: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ label, count, totalCount, icon, colorClasses, onClick, isActive }) => {
    const disabled = totalCount === 0;
    return (
        <div 
            onClick={!disabled ? onClick : undefined}
            className={`relative p-4 rounded-xl transition-all duration-300 transform-gpu
                        ${colorClasses} 
                        ${isActive ? 'ring-2 scale-105 shadow-lg' : 'ring-0'}
                        ${disabled ? 'opacity-50 saturate-50 cursor-not-allowed' : 'cursor-pointer hover:-translate-y-1 hover:shadow-lg'}`}
            style={{ '--tw-ring-color': 'var(--color-input-focus)', boxShadow: isActive ? `0 0 15px color-mix(in srgb, var(--color-input-focus) 20%, transparent)`: 'none' } as React.CSSProperties}
            aria-disabled={disabled}
            role="button"
            tabIndex={disabled ? -1 : 0}
        >
            <div className="flex items-start justify-between">
                 <div className="flex-1">
                    <p className="text-sm font-medium truncate" style={{color: 'var(--color-text-secondary)'}}>{label}</p>
                    <p className="text-3xl font-bold">{count}</p>
                </div>
                <div style={{color: 'var(--color-text-muted)'}}>{icon}</div>
            </div>
        </div>
    );
};

// --- New Helper Function to determine if an incident can be justified ---
const isJustifiableIncident = (incident: IncidentSummaryEntry): boolean => {
    // Absences from accumulated lates cannot be justified.
    if (incident.incidentType === 'Falta' && incident.details.includes('acumulación de 3 retardos')) {
        return false;
    }
    
    // Other negative incidents can be justified.
    const negativeTypes = ['Falta', 'Retardo', 'Salida Temprana', 'Falta de Checada', 'Salida Incompleta', 'Entrada no registrada'];
    return negativeTypes.includes(incident.incidentType);
};


// --- New ExpandedIncidentsView Component ---
const ExpandedIncidentsView: React.FC<{
    title: string;
    incidents: IncidentSummaryEntry[];
    onClose: () => void;
    onOpenJustifyModal: (incident: IncidentSummaryEntry) => void;
    onUnjustify: (incidentId: string) => void;
    selectedIncidents: Set<string>;
    onToggleSelection: (incidentId: string) => void;
    onOpenMultiJustifyModal: () => void;
    // Fix: Changed prop name from onToggleSelectAllInView to onToggleSelectAll to avoid potential name shadowing.
    onToggleSelectAll: () => void;
}> = ({ title, incidents, onClose, onOpenJustifyModal, onUnjustify, selectedIncidents, onToggleSelection, onOpenMultiJustifyModal, onToggleSelectAll }) => {
    
    const justifiableIncidentsInView = useMemo(() => 
        incidents.filter(inc => isJustifiableIncident(inc) && !inc.justified),
        [incidents]
    );

    const allInViewSelected = useMemo(() => {
        if (justifiableIncidentsInView.length === 0) return false;
        return justifiableIncidentsInView.every(inc => selectedIncidents.has(inc.id));
    }, [justifiableIncidentsInView, selectedIncidents]);

    const headers = [
        <input
            type="checkbox"
            className="bg-slate-800 border-slate-600 text-indigo-500 focus:ring-indigo-600 rounded"
            style={{backgroundColor: 'var(--color-input-bg)', borderColor: 'var(--color-input-border)'}}
            checked={allInViewSelected}
            onChange={onToggleSelectAll}
            aria-label="Seleccionar todas las incidencias en esta vista"
            disabled={justifiableIncidentsInView.length === 0}
        />,
        'Fecha', 'Día', 'Hora', 'Detalles', 'Acciones'
    ];
    
    const selectedCountInView = useMemo(() => incidents.filter(inc => isJustifiableIncident(inc) && !inc.justified && selectedIncidents.has(inc.id)).length, [incidents, selectedIncidents]);
    
    return (
        <div className="mt-4 p-4 rounded-lg border animate-fade-in" style={{backgroundColor: 'var(--color-input-bg)', borderColor: 'var(--color-panel-border)'}}>
             <div className="flex justify-between items-center mb-3">
                <h4 className="font-bold text-md" style={{color: 'var(--color-text-primary)'}}>Detalle de: {title}</h4>
                <div className="flex items-center gap-4">
                    {selectedCountInView > 0 && (
                        <button
                            onClick={onOpenMultiJustifyModal}
                            className="btn btn-action text-xs animate-fade-in"
                        >
                            Justificar ({selectedCountInView})
                        </button>
                    )}
                    <button onClick={onClose} className="text-2xl leading-none" style={{color: 'var(--color-text-secondary)'}} aria-label="Cerrar vista detallada">&times;</button>
                </div>
             </div>
             <div className="max-h-60 overflow-y-auto scrollbar-thin pr-2">
                 <Table headers={headers}>
                    {incidents.map((row) => {
                        const isJustified = row.justified;
                        const canBeJustified = isJustifiableIncident(row);
                        return (
                            <tr key={row.id}>
                                <td className="px-4 py-3">
                                    {canBeJustified && !isJustified && (
                                        <input
                                            type="checkbox"
                                            className="rounded"
                                            style={{backgroundColor: 'var(--color-input-bg)', borderColor: 'var(--color-input-border)'}}
                                            checked={selectedIncidents.has(row.id)}
                                            onChange={() => onToggleSelection(row.id)}
                                            aria-label={`Seleccionar incidencia del ${row.date}`}
                                        />
                                    )}
                                </td>
                                <td className={`px-4 py-3 whitespace-nowrap text-sm ${isJustified ? 'text-incident-muted' : ''}`}>{row.date}</td>
                                <td className={`px-4 py-3 whitespace-nowrap text-sm ${isJustified ? 'text-incident-muted' : ''}`}>{row.day}</td>
                                <td className={`px-4 py-3 whitespace-nowrap text-sm ${isJustified ? 'text-incident-muted' : ''}`}>{row.time}</td>
                                <td className={`px-4 py-3 text-sm ${isJustified ? 'text-incident-muted line-through' : ''}`}>
                                    {row.details}
                                    {isJustified && row.justificationReason && (
                                        <span className="block text-xs text-accent italic mt-1">
                                            Motivo: {row.justificationReason}
                                        </span>
                                    )}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm">
                                {canBeJustified && (
                                    isJustified ? (
                                        <button
                                            onClick={() => onUnjustify(row.id)}
                                            className="btn btn-undo text-xs"
                                        >
                                            Deshacer
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => onOpenJustifyModal(row)}
                                            className="btn btn-action text-xs"
                                        >
                                            Justificar
                                        </button>
                                    )
                                )}
                                </td>
                            </tr>
                        )
                    })}
                 </Table>
            </div>
        </div>
    );
};


// --- Summary View ---
interface SummaryViewProps {
    employees: EmployeeData[];
    allIncidents: IncidentSummaryEntry[];
    expandedView: { employee: string; title: string } | null;
    onCardClick: (employeeName: string, title: string) => void;
    onCloseExpanded: () => void;
    onOpenJustifyModal: (incident: IncidentSummaryEntry) => void;
    onUnjustify: (incidentId: string) => void;
    selectedIncidents: Set<string>;
    onToggleSelection: (incidentId: string) => void;
    onOpenMultiJustifyModal: () => void;
    onToggleSelectAllInView: (incidents: IncidentSummaryEntry[]) => void;
}

const SummaryView: React.FC<SummaryViewProps> = ({ employees, allIncidents, expandedView, onCardClick, onCloseExpanded, onOpenJustifyModal, onUnjustify, selectedIncidents, onToggleSelection, onOpenMultiJustifyModal, onToggleSelectAllInView }) => (
    <div className="space-y-4">
        {employees.map(employee => {
            const hasAbsencesFromLateness = employee.summary.absencesFromLateness > 0 && employee.summary.absences > 0;
            const faltasColor = hasAbsencesFromLateness
                ? "stat-card-absence-alert"
                : "stat-card-absence";
                
            const cardData = [
                { title: 'Puntualidad', icon: <CheckCircleIcon />, incidents: allIncidents.filter(i => i.employee === employee.name && i.incidentType === 'Puntualidad'), count: employee.summary.punctuality, color: "stat-card-punctual" },
                { title: 'Faltas', icon: <XCircleIcon />, incidents: allIncidents.filter(i => i.employee === employee.name && ['Falta', 'Falta de Checada'].includes(i.incidentType)), count: employee.summary.absences, color: faltasColor },
                { title: 'Retardos', icon: <ClockIcon />, incidents: allIncidents.filter(i => i.employee === employee.name && i.incidentType === 'Retardo'), count: employee.summary.lateness, color: "stat-card-lateness" },
                { title: 'Salidas Tempranas', icon: <MinusCircleIcon />, incidents: allIncidents.filter(i => i.employee === employee.name && i.incidentType === 'Salida Temprana'), count: employee.summary.earlyDepartures, color: "stat-card-lateness" },
                { title: 'Entradas no Registradas', icon: <ArrowLeftOnRectangleIcon />, incidents: allIncidents.filter(i => i.employee === employee.name && i.incidentType === 'Entrada no registrada'), count: employee.summary.missingEntries, color: "stat-card-misc" },
                { title: 'Salidas Incompletas', icon: <ArrowRightOnRectangleIcon />, incidents: allIncidents.filter(i => i.employee === employee.name && i.incidentType === 'Salida Incompleta'), count: employee.summary.incompleteExits, color: "stat-card-misc" },
            ];

            return (
                <div key={employee.name} className="glass-panel p-4">
                    <h3 className="font-bold text-lg text-accent mb-3">{employee.name}</h3>

                    {hasAbsencesFromLateness && (
                        <div className="alert-warning mb-4 animate-fade-in" role="alert">
                            <ExclamationTriangleIcon />
                            <span>
                                <strong>Alerta:</strong> Este empleado tiene {employee.summary.absencesFromLateness} falta(s) por acumulación de retardos.
                            </span>
                        </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                        {cardData.map(card => (
                            <StatCard
                                key={card.title}
                                label={card.title}
                                count={card.count}
                                totalCount={card.incidents.length}
                                icon={card.icon}
                                colorClasses={card.color}
                                onClick={() => onCardClick(employee.name, card.title)}
                                isActive={expandedView?.employee === employee.name && expandedView?.title === card.title}
                            />
                        ))}
                    </div>
                    {expandedView?.employee === employee.name && (
                        <ExpandedIncidentsView
                            title={expandedView.title}
                            incidents={cardData.find(c => c.title === expandedView.title)?.incidents || []}
                            onClose={onCloseExpanded}
                            onOpenJustifyModal={onOpenJustifyModal}
                            onUnjustify={onUnjustify}
                            selectedIncidents={selectedIncidents}
                            onToggleSelection={onToggleSelection}
                            onOpenMultiJustifyModal={onOpenMultiJustifyModal}
                            onToggleSelectAll={() => onToggleSelectAllInView(cardData.find(c => c.title === expandedView.title)?.incidents || [])}
                        />
                    )}
                </div>
            );
        })}
    </div>
);


const DetailedLogView: React.FC<{ log: ProcessedData['detailedLog'] }> = ({ log }) => {
    const headers = ['Empleado', 'Fecha', 'Día', 'Entrada', 'Salida', 'Incidencias'];
    return (
        <Table headers={headers}>
            {log.map((row, index) => (
                <tr key={index} className="hover:bg-slate-800/50" style={{backgroundColor: index % 2 === 0 ? 'var(--color-table-row-even-bg)' : 'transparent'}}>
                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">{row.employee}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm" style={{color: 'var(--color-text-secondary)'}}>{row.date}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm" style={{color: 'var(--color-text-secondary)'}}>{row.day}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm" style={{color: 'var(--color-text-secondary)'}}>{row.entry}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm" style={{color: 'var(--color-text-secondary)'}}>{row.exit}</td>
                    <td className="px-4 py-3 text-sm" style={{color: 'var(--color-text-secondary)'}}>{row.incidents}</td>
                </tr>
            ))}
        </Table>
    );
};

interface IncidentsViewProps {
    incidents: IncidentSummaryEntry[];
    onOpenJustifyModal: (incident: IncidentSummaryEntry) => void;
    onUnjustify: (incidentId: string) => void;
    selectedIncidents: Set<string>;
    onToggleSelection: (incidentId: string) => void;
    onToggleSelectAll: () => void;
}

const IncidentsView: React.FC<IncidentsViewProps> = ({ incidents, onOpenJustifyModal, onUnjustify, selectedIncidents, onToggleSelection, onToggleSelectAll }) => {
    
    const justifiableIncidentsInView = useMemo(() => 
        incidents.filter(inc => isJustifiableIncident(inc) && !inc.justified),
        [incidents]
    );

    const allInViewSelected = useMemo(() => {
        if (justifiableIncidentsInView.length === 0) return false;
        return justifiableIncidentsInView.every(inc => selectedIncidents.has(inc.id));
    }, [justifiableIncidentsInView, selectedIncidents]);

    const headers = [
        <input
            type="checkbox"
            className="rounded"
            style={{backgroundColor: 'var(--color-input-bg)', borderColor: 'var(--color-input-border)'}}
            checked={allInViewSelected}
            onChange={onToggleSelectAll}
            aria-label="Seleccionar todas las incidencias visibles"
            disabled={justifiableIncidentsInView.length === 0}
        />,
        'Empleado', 'Fecha', 'Día', 'Tipo de Incidencia', 'Detalles', 'Acciones'
    ];
    
    const getIncidentColorClass = (type: string) => {
        switch (type) {
            case 'Falta':
                return 'text-incident-danger';
            case 'Falta de Checada':
            case 'Salida Incompleta':
            case 'Entrada no registrada':
                return 'text-incident-info';
            case 'Retardo':
            case 'Salida Temprana':
                return 'text-incident-warning';
            case 'Puntualidad':
            case 'Salida a Tiempo':
                return 'text-incident-success';
            default:
                return '';
        }
    };

    return (
        <Table headers={headers}>
            {incidents.map((row, index) => {
                const isJustified = row.justified;
                const canBeJustified = isJustifiableIncident(row);

                return (
                    <tr key={row.id} style={{backgroundColor: index % 2 === 0 ? 'var(--color-table-row-even-bg)' : 'transparent'}}>
                        <td className="px-4 py-3">
                            {canBeJustified && !isJustified && (
                                <input
                                    type="checkbox"
                                    className="rounded"
                                    style={{backgroundColor: 'var(--color-input-bg)', borderColor: 'var(--color-input-border)'}}
                                    checked={selectedIncidents.has(row.id)}
                                    onChange={() => onToggleSelection(row.id)}
                                    aria-label={`Seleccionar incidencia de ${row.employee} del ${row.date}`}
                                />
                            )}
                        </td>
                        <td className={`px-4 py-3 whitespace-nowrap text-sm font-medium ${isJustified ? 'text-incident-muted' : ''}`}>{row.employee}</td>
                        <td className={`px-4 py-3 whitespace-nowrap text-sm ${isJustified ? 'text-incident-muted' : ''}`}>{row.date}</td>
                        <td className={`px-4 py-3 whitespace-nowrap text-sm ${isJustified ? 'text-incident-muted' : ''}`}>{row.day}</td>
                        <td className={`px-4 py-3 whitespace-nowrap text-sm font-semibold ${isJustified ? 'text-incident-muted line-through' : getIncidentColorClass(row.incidentType)}`}>
                            {row.incidentType}
                        </td>
                        <td className={`px-4 py-3 text-sm ${isJustified ? 'text-incident-muted line-through' : ''}`}>
                            {row.details}
                            {isJustified && row.justificationReason && (
                                <span className="block text-xs text-accent italic mt-1">
                                    Motivo: {row.justificationReason}
                                </span>
                            )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                           {canBeJustified && (
                                isJustified ? (
                                    <button
                                        onClick={() => onUnjustify(row.id)}
                                        className="btn btn-undo text-xs"
                                    >
                                        Deshacer
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => onOpenJustifyModal(row)}
                                        className="btn btn-action text-xs"
                                    >
                                        Justificar
                                    </button>
                                )
                           )}
                        </td>
                    </tr>
                );
            })}
        </Table>
    );
};

export default ResultsDisplay;