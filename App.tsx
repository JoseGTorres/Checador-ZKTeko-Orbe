
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { ProcessedData, IncidentSummaryEntry, Holiday } from './types';
import { processFiles } from './services/fileProcessor';
import { exportToExcel, exportToPdf, exportSummaryPdf, exportDashboardPdf } from './services/exportService';

import DateRangeSelector from './components/DateRangeSelector';
import FileUpload from './components/FileUpload';
import ResultsDisplay from './components/ResultsDisplay';
import { ExcelIcon, PDFIcon, ListBulletIcon, ChartPieIcon } from './components/Icons';
import Spinner from './components/Spinner';


const App: React.FC = () => {
    const [startDate, setStartDate] = useState<string>('2025-05-15');
    const [endDate, setEndDate] = useState<string>('2025-09-09');
    const [files, setFiles] = useState<File[]>([]);
    const [processedData, setProcessedData] = useState<ProcessedData | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [justifiedIncidents, setJustifiedIncidents] = useState<Map<string, string>>(new Map());
    const [holidays, setHolidays] = useState<Holiday[]>([]);
    const [theme, setTheme] = useState<'orbe' | 'ddoo-rrhh'>('orbe');

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
    }, [theme]);

    const toggleTheme = () => {
        setTheme(prevTheme => (prevTheme === 'orbe' ? 'ddoo-rrhh' : 'orbe'));
    };

    const handleAddHoliday = (holiday: Holiday) => {
        // Prevent duplicates
        if (!holidays.some(h => h.date === holiday.date)) {
            setHolidays(prev => [...prev, holiday].sort((a, b) => a.date.localeCompare(b.date)));
        }
    };

    const handleRemoveHoliday = (date: string) => {
        setHolidays(prev => prev.filter(h => h.date !== date));
    };

    const handleFilesSelected = (selectedFiles: File[]) => {
        setFiles(selectedFiles);
        setProcessedData(null);
        setError(null);
    };

    const handleProcessClick = useCallback(async () => {
        if (files.length === 0) {
            setError("Por favor, selecciona al menos un archivo .xls para procesar.");
            return;
        }
        if (!startDate || !endDate || new Date(startDate) > new Date(endDate)) {
            setError("Por favor, selecciona un rango de fechas válido.");
            return;
        }
        setIsLoading(true);
        setError(null);
        setProcessedData(null);
        setJustifiedIncidents(new Map()); // Reset justifications on new processing

        try {
            const data = await processFiles(files, { startDate, endDate }, holidays);
            if (data.detailedLog.length === 0) {
                setError("No se encontraron registros de asistencia válidos en los archivos para el periodo seleccionado. Revisa el formato y las columnas.");
                setProcessedData(null);
            } else {
                setProcessedData(data);
            }
        } catch (err) {
            console.error(err);
            const errorMessage = err instanceof Error ? err.message : "Ocurrió un error desconocido durante el procesamiento.";
            setError(`Error al procesar los archivos: ${errorMessage}`);
        } finally {
            setIsLoading(false);
        }
    }, [files, startDate, endDate, holidays]);
    
    // This derived state recalculates summaries and derived incidents based on justifications.
    const justifiedData = useMemo(() => {
        if (!processedData) return null;

        // Create a deep copy to avoid mutating the original state
        const newData: ProcessedData = JSON.parse(JSON.stringify(processedData));

        // Re-hydrate date objects from ISO strings
        if (newData.dateRange && newData.dateRange.start) {
            newData.dateRange.start = new Date(newData.dateRange.start);
        }
        if (newData.dateRange && newData.dateRange.end) {
            newData.dateRange.end = new Date(newData.dateRange.end);
        }
        
        // The incident summary will be rebuilt from scratch to include derived incidents dynamically
        const finalIncidentSummary: IncidentSummaryEntry[] = [];

        // Recalculate summaries and derived incidents for each employee
        for (const employeeName in newData.employees) {
            const employee = newData.employees[employeeName];
            
            // 1. Get all original incidents and categorize by justification status
            const originalIncidents = processedData.incidentSummary.filter(
                (inc: IncidentSummaryEntry) => inc.employee === employeeName
            );

            const allIncidentsWithJustificationStatus = originalIncidents.map(inc => ({
                ...inc,
                justified: justifiedIncidents.has(inc.id),
                justificationReason: justifiedIncidents.get(inc.id),
            }));

            const activeIncidents = allIncidentsWithJustificationStatus.filter(inc => !inc.justified);

            // 2. Derive new incidents (Absences from Lateness) from *active* incidents
            const activeLatenesses = activeIncidents
                .filter(inc => inc.incidentType === 'Retardo')
                .sort((a, b) => a.date.localeCompare(b.date)); // Sort chronologically to find the 3rd, 6th, etc.

            const absencesToGenerate = Math.floor(activeLatenesses.length / 3);
            const generatedAbsences: IncidentSummaryEntry[] = [];

            for (let i = 0; i < absencesToGenerate; i++) {
                const latenessGroup = activeLatenesses.slice(i * 3, i * 3 + 3);
                const triggerLateness = latenessGroup[2]; // The 3rd lateness determines the date
                const details = `Falta por acumulación de 3 retardos. (1: ${latenessGroup[0].date}, 2: ${latenessGroup[1].date}, 3: ${latenessGroup[2].date})`;

                generatedAbsences.push({
                    id: `generated-absence-${triggerLateness.id}`, // A stable, derived ID
                    employee: employeeName,
                    date: triggerLateness.date,
                    day: triggerLateness.day,
                    incidentType: 'Falta',
                    details: details,
                    time: 'N/A',
                    justified: false, // Derived incidents cannot be directly justified
                });
            }
            
            // 3. Add all incidents (original with status + generated) to the final list for display
            finalIncidentSummary.push(...allIncidentsWithJustificationStatus, ...generatedAbsences);
            
            // 4. Recalculate the summary based on active and generated incidents
            const newSummary = {
                lateness: 0,
                earlyDepartures: 0,
                absences: 0,
                punctuality: 0,
                onTimeDepartures: 0,
                incompleteExits: 0,
                missingEntries: 0,
                absencesFromLateness: generatedAbsences.length,
            };

            const allActiveIncidentsForSummary = [...activeIncidents, ...generatedAbsences];

            allActiveIncidentsForSummary.forEach((incident) => {
                switch (incident.incidentType) {
                    case 'Retardo':
                        newSummary.lateness++;
                        break;
                    case 'Salida Temprana':
                        newSummary.earlyDepartures++;
                        break;
                    case 'Salida Incompleta':
                        newSummary.incompleteExits++;
                        break;
                    case 'Entrada no registrada':
                        newSummary.missingEntries++;
                        break;
                    case 'Falta': // This correctly counts both original and generated absences
                    case 'Falta de Checada':
                        newSummary.absences++;
                        break;
                    case 'Puntualidad':
                        newSummary.punctuality++;
                        break;
                    case 'Salida a Tiempo':
                        newSummary.onTimeDepartures++;
                        break;
                    default:
                        break;
                }
            });

            employee.summary = newSummary;
        }
        
        // Replace the old incident summary with the newly constructed one
        newData.incidentSummary = finalIncidentSummary;

        return newData;
    }, [processedData, justifiedIncidents]);

    const handleJustifyIncident = (incidentId: string, reason: string) => {
        setJustifiedIncidents(prev => new Map(prev).set(incidentId, reason));
    };
    
    const handleUnjustifyIncident = (incidentId: string) => {
        setJustifiedIncidents(prev => {
            const newMap = new Map(prev);
            newMap.delete(incidentId);
            return newMap;
        });
    };

    const handleJustifyMultipleIncidents = (incidentIds: string[], reason: string) => {
        setJustifiedIncidents(prev => {
            const newMap = new Map(prev);
            incidentIds.forEach(id => {
                newMap.set(id, reason);
            });
            return newMap;
        });
    };


    // Handlers for exporting data
    const handleExportExcel = useCallback(() => {
        if (!justifiedData) return;
        exportToExcel(justifiedData);
    }, [justifiedData]);

    const handleExportPdf = useCallback(() => {
        if (!justifiedData) return;
        exportToPdf(justifiedData);
    }, [justifiedData]);

    const handleExportSummaryPdf = useCallback(() => {
        if (!justifiedData) return;
        exportSummaryPdf(justifiedData);
    }, [justifiedData]);

    const handleExportDashboardPdf = useCallback(() => {
        if (!justifiedData) return;
        exportDashboardPdf(justifiedData);
    }, [justifiedData]);


    return (
        <div className="min-h-screen font-sans p-4 sm:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto">
                <header className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <h1 className="text-2xl font-bold tracking-tight">Validador de Asistencia Orbe</h1>
                    </div>
                     <button onClick={toggleTheme} className="glass-panel text-sm font-semibold py-2 px-4 flex items-center gap-2" aria-label="Cambiar tema visual">
                        {theme === 'orbe' ? (
                            <>
                                <span role="img" aria-label="cupcake">🧁</span>
                                Versión DDOO RRHH
                            </>
                        ) : (
                            <>
                                <span role="img" aria-label="crystal ball">🔮</span>
                                Versión Orbe
                            </>
                        )}
                    </button>
                </header>

                <div className="space-y-8">
                    {/* Controles */}
                    <section className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                        <div className="lg:col-span-2">
                             <DateRangeSelector
                                startDate={startDate}
                                setStartDate={setStartDate}
                                endDate={endDate}
                                setEndDate={setEndDate}
                                holidays={holidays}
                                onAddHoliday={handleAddHoliday}
                                onRemoveHoliday={handleRemoveHoliday}
                            />
                        </div>
                        <div className="lg:col-span-2">
                             <FileUpload onFilesSelected={handleFilesSelected} />
                        </div>
                       
                        <div className="lg:col-span-1 flex flex-col pt-1">
                            <div className="glass-panel p-6 flex-grow flex flex-col justify-center">
                                <h2 className="text-lg font-bold mb-4 text-center lg:text-left">3. Analizar</h2>
                                <button
                                    onClick={handleProcessClick}
                                    disabled={isLoading || files.length === 0}
                                    className="w-full btn btn-primary"
                                    aria-label="Process selected files and date range"
                                >
                                    {isLoading ? <><Spinner /> Procesando...</> : 'Analizar Asistencia'}
                                </button>
                            </div>
                        </div>
                    </section>

                    {/* Área de Resultados */}
                    <main className="glass-panel p-6 min-h-[60vh]">
                        {isLoading && (
                             <div className="flex flex-col items-center justify-center h-full">
                                <Spinner />
                                <p className="mt-2 text-lg">Analizando registros...</p>
                                <p className="text-sm text-slate-400" style={{color: 'var(--color-text-secondary)'}}>Esto puede tardar unos segundos.</p>
                            </div>
                        )}
                        {error && (
                            <div className="flex flex-col items-center justify-center h-full text-center">
                                <div className="alert-error" role="alert">
                                    <strong className="font-bold">Error: </strong>
                                    <span className="block sm:inline">{error}</span>
                                </div>
                            </div>
                        )}
                        {!isLoading && !error && !justifiedData && (
                            <div className="flex flex-col items-center justify-center h-full text-center">
                                <p className="max-w-md" style={{color: 'var(--color-text-secondary)'}}>
                                    Bienvenido. Configura el periodo, carga tus archivos de asistencia y haz clic en "Analizar" para validar los registros de tu equipo.
                                </p>
                            </div>
                        )}
                        {justifiedData && (
                            <div>
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4">
                                     <div>
                                        <h2 className="text-xl font-bold">Resultados del Análisis</h2>
                                        {justifiedData.dateRange.start && (
                                            <p className="text-sm" style={{color: 'var(--color-text-secondary)'}}>
                                                Periodo: {justifiedData.dateRange.start.toLocaleDateString('es-ES')} - {justifiedData.dateRange.end.toLocaleDateString('es-ES')}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 mt-4 sm:mt-0 flex-wrap justify-end">
                                        <button onClick={handleExportExcel} className="btn btn-export btn-export-excel text-sm">
                                            <ExcelIcon />
                                            <span>Excel</span>
                                        </button>
                                        <button onClick={handleExportPdf} className="btn btn-export btn-export-pdf text-sm">
                                            <PDFIcon />
                                            <span>Detallado</span>
                                        </button>
                                        <button onClick={handleExportSummaryPdf} className="btn btn-export btn-export-summary text-sm">
                                            <ListBulletIcon />
                                            <span>Resumen</span>
                                        </button>
                                        <button onClick={handleExportDashboardPdf} className="btn btn-export btn-export-dashboard text-sm">
                                            <ChartPieIcon />
                                            <span>Dashboard</span>
                                        </button>
                                    </div>
                                </div>
                                <ResultsDisplay 
                                    data={justifiedData} 
                                    onJustify={handleJustifyIncident}
                                    onUnjustify={handleUnjustifyIncident}
                                    onJustifyMultiple={handleJustifyMultipleIncidents}
                                />
                            </div>
                        )}
                    </main>
                </div>
            </div>
        </div>
    );
};

export default App;